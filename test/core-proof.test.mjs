import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { makeCoreProof } from "../src/core-proof.mjs";

const credential = "A".repeat(43);
const hash = createHash("sha256").update(credential).digest("hex");
const requestId = "01M9KSYR33EY0XKPGPP40HFK1A";
const production = { requestId, deploy: { context: "production", published: true } };
const preview = { requestId, deploy: { context: "deploy-preview", published: false } };
const unpublished = { requestId, deploy: { context: "production", published: false } };
const gateway = {
  hostname: "gateway.test",
  model: "gpt-4.1-mini",
  apiPath: "/v1/chat/completions",
  attempts: 1,
  usage: { prompt_tokens: 500, completion_tokens: 550 },
};

function request(token = credential, method = "POST") {
  return new Request("https://example.test/api/core-proof", {
    method,
    headers: token === null ? undefined : { Authorization: `Bearer ${token}` },
  });
}

function harness() {
  let openCount = 0;
  let aiCount = 0;
  let locked = false;
  let saved;
  let reportStarted;
  let continueReport;
  const started = new Promise((resolve) => { reportStarted = resolve; });
  const reportCanFinish = new Promise((resolve) => { continueReport = resolve; });
  const logs = [];
  const db = {
    pool: {
      async connect() {
        let ownsLock = false;
        let pending;
        const releaseLock = () => {
          if (ownsLock) locked = false;
          ownsLock = false;
        };
        return {
          async query(sql, params) {
            if (sql === "BEGIN" || sql.startsWith("SET LOCAL")) return {};
            if (sql.includes("pg_try_advisory_xact_lock")) {
              ownsLock = !locked;
              if (ownsLock) locked = true;
              return { rows: [{ acquired: ownsLock }] };
            }
            if (sql.includes("SELECT") && sql.includes("FROM reports")) {
              return { rows: saved?.slug === params[0] ? [saved] : [] };
            }
            if (sql.startsWith("INSERT INTO reports")) {
              const [slug, entries, totals, report, deleteHash] = params;
              pending = {
                slug,
                entries_json: JSON.parse(entries),
                totals_json: JSON.parse(totals),
                report_json: JSON.parse(report),
                delete_token_hash: deleteHash,
                created_at: "2026-12-11T08:00:00Z",
              };
              return { rowCount: 1 };
            }
            if (sql === "COMMIT") {
              if (pending) saved = pending;
              releaseLock();
              return {};
            }
            if (sql === "ROLLBACK") {
              releaseLock();
              return {};
            }
            throw new Error(`Unexpected database query: ${sql}`);
          },
          release() {},
        };
      },
    },
  };

  const handler = makeCoreProof({
    env: { BUILT_ANYWAY_PROOF_TOKEN_HASH: hash },
    openDatabase: () => { openCount += 1; return db; },
    generateReport: async ({ totals }) => {
      aiCount += 1;
      if (aiCount === 1) {
        reportStarted();
        await reportCanFinish;
      }
      return { report: { verdict_stamp: "KEEP THE GOOD PARTS", totals }, gateway };
    },
    log: (event) => logs.push(event),
  });

  return {
    handler,
    started,
    continueReport,
    openCount: () => openCount,
    aiCount: () => aiCount,
    logs,
  };
}

const denials = [
  ["missing authorization", null, production, "token_missing"],
  ["malformed bearer credential", "malformed", production, "token_missing"],
  ["wrong bearer credential", "B".repeat(43), production, "token_mismatch"],
  ["preview deploy", credential, preview, "wrong_context"],
  ["unpublished production deploy", credential, unpublished, "not_published"],
];

for (const [name, token, context, code] of denials) {
  test(`R-PROOF-ACCESS-1 logs ${code} for ${name}`, async () => {
    const { handler, openCount, aiCount, continueReport, logs } = harness();
    continueReport();
    const response = await handler(request(token), context);

    assert.equal(response.status, 404);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(await response.json(), { error: "The proof route is unavailable." });
    assert.equal(openCount(), 0);
    assert.equal(aiCount(), 0);
    assert.deepEqual(logs, [{ event: "core_proof_denied", request_id: requestId, code }]);
  });
}

test("non-POST requests reach neither service", async () => {
  const { handler, openCount, aiCount, continueReport } = harness();
  continueReport();
  assert.equal((await handler(request(credential, "GET"), production)).status, 405);
  assert.equal(openCount(), 0);
  assert.equal(aiCount(), 0);
});

test("the proof reports success only after the committed row is read", async () => {
  const { handler, continueReport, logs } = harness();
  continueReport();
  const response = await handler(request(), production);
  assert.equal(response.status, 201, "success requires a committed read-back");
  const data = await response.json();
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(data.database, "saved_and_read");
  assert.equal(data.report.verdict_stamp, "KEEP THE GOOD PARTS");
  assert.equal(data.totals.placed_or_won, 2);
  assert.equal(data.gateway.model, "gpt-4.1-mini");
  assert.deepEqual(logs.map(({ event, request_id }) => ({ event, request_id })), [
    { event: "core_proof_saved_and_read", request_id: requestId },
  ]);
  assert.ok(!JSON.stringify({ data, logs }).includes(hash));
  assert.ok(!JSON.stringify({ data, logs }).includes(credential));
  assert.ok(!Object.hasOwn(data, "delete_token_hash"));
});

test("an in-flight proof conflicts and a saved proof replays without inference", async () => {
  const { handler, started, continueReport, aiCount } = harness();
  const first = handler(request(), production);
  await started;
  try {
    const duplicate = await handler(request(), production);
    assert.equal(duplicate.status, 409, "the second call must stop before inference");
  } finally {
    continueReport();
    await first;
  }
  const original = await (await first).json();
  const reread = await handler(request(), production);
  assert.equal(reread.status, 200);
  const replay = await reread.json();
  assert.equal(replay.database, "already_saved");
  assert.equal(replay.slug, original.slug);
  assert.deepEqual(replay.report, original.report);
  assert.equal(aiCount(), 1);
});
