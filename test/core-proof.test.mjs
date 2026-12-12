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

function harness({ onQuery, beforeReport } = {}) {
  let openCount = 0;
  let aiCount = 0;
  let locked = false;
  let saved;
  let reportStarted;
  let continueReport;
  const started = new Promise((resolve) => { reportStarted = resolve; });
  const reportCanFinish = new Promise((resolve) => { continueReport = resolve; });
  const logs = [];
  const releases = [];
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
          async query(statement, params) {
            const { text: sql, values, query_timeout } = typeof statement === "string"
              ? { text: statement, values: params }
              : statement;
            onQuery?.(sql, query_timeout);
            if (sql === "BEGIN" || sql.startsWith("SET LOCAL")) return {};
            if (sql.includes("pg_try_advisory_xact_lock")) {
              ownsLock = !locked;
              if (ownsLock) locked = true;
              return { rows: [{ acquired: ownsLock }] };
            }
            if (sql.includes("SELECT") && sql.includes("FROM reports")) {
              return { rows: saved?.slug === values[0] ? [saved] : [] };
            }
            if (sql.startsWith("INSERT INTO reports")) {
              const [slug, entries, totals, report, deleteHash] = values;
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
          release(withError) { releases.push(withError); },
        };
      },
    },
  };

  const handler = makeCoreProof({
    env: { BUILT_ANYWAY_PROOF_TOKEN_HASH: hash },
    openDatabase: () => { openCount += 1; return db; },
    generateReport: async ({ totals }, options) => {
      aiCount += 1;
      beforeReport?.(options);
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
    releases,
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

test("R-PROOF-STAGES logs safe stage starts and requires a committed read-back", async () => {
  const { handler, started, continueReport, logs } = harness();
  const pending = handler(request(), production);
  await started;
  const beforeGatewayResponse = [...logs];
  continueReport();
  const response = await pending;
  assert.equal(response.status, 201, "success requires a committed read-back");
  const data = await response.json();
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(data.database, "saved_and_read");
  assert.equal(data.report.verdict_stamp, "KEEP THE GOOD PARTS");
  assert.equal(data.totals.placed_or_won, 2);
  assert.equal(data.gateway.model, "gpt-4.1-mini");
  const stages = [
    "guard_passed", "database_connect", "database_check", "gateway_start",
    "gateway_done", "database_write", "database_read",
  ].map((stage) => ({ event: "core_proof_stage", request_id: requestId, stage }));
  assert.deepEqual(beforeGatewayResponse, stages.slice(0, 4), "the Gateway start log must precede its response");
  assert.deepEqual(logs.slice(0, -1), stages);
  assert.equal(logs.at(-1).event, "core_proof_saved_and_read");
  assert.equal(logs.at(-1).request_id, requestId);
  assert.ok(!JSON.stringify({ data, logs }).includes(hash));
  assert.ok(!JSON.stringify({ data, logs }).includes(credential));
  assert.ok(!Object.hasOwn(data, "delete_token_hash"));
});

test("R-PROOF-TIMEOUT keeps Gateway and SQL within the remaining proof budget", async (context) => {
  let now = 0;
  context.mock.method(performance, "now", () => now);
  let gatewayTimeout;
  let writeTimeout;
  const { handler, continueReport } = harness({
    onQuery(sql, timeout) {
      if (sql.includes("pg_try_advisory_xact_lock")) now = 9_000;
      if (sql.startsWith("INSERT INTO reports")) writeTimeout = timeout;
    },
    beforeReport(options) {
      gatewayTimeout = options?.timeoutMs;
      now = 26_000;
    },
  });
  continueReport();
  assert.equal((await handler(request(), production)).status, 201);
  assert.equal(gatewayTimeout, 18_000, "the Gateway receives the remaining proof time");
  assert.equal(writeTimeout, 1_000, "SQL shares the same deadline after the Gateway returns");
});

test("R-PROOF-STAGES identifies a Gateway timeout before any write stage", async () => {
  const { handler, continueReport, logs } = harness({
    beforeReport() {
      const error = new Error("Sensitive provider error body");
      error.code = "gateway_unavailable";
      throw error;
    },
  });
  continueReport();
  const response = await handler(request(), production);
  assert.equal(response.status, 503);
  assert.match((await response.json()).error, /^AI Gateway /);
  assert.deepEqual(logs.at(-1), {
    event: "core_proof_failed", request_id: requestId, stage: "gateway_start", code: "gateway_unavailable",
  });
  assert.ok(!logs.some(({ stage }) => stage === "database_write"));
  assert.doesNotMatch(JSON.stringify(logs), /Sensitive provider error body/);
});

test("R-PROOF-TIMEOUT discards the connection after a committed read-back times out", async () => {
  let reads = 0;
  const { handler, continueReport, releases } = harness({
    onQuery(sql) {
      if (sql.startsWith("SELECT slug") && ++reads === 2) throw new Error("Query read timeout");
    },
  });
  continueReport();
  assert.equal((await handler(request(), production)).status, 503);
  assert.deepEqual(releases, [true], "a timed-out read can still be active on the connection");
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
