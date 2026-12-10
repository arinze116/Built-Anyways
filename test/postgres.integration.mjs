import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { getDatabase } from "@netlify/database";
import { makeCoreProof } from "../src/core-proof.mjs";
import { computeTotals, sampleEntries } from "../src/year.mjs";

test("the Netlify Database driver migrates PostgreSQL and reads one committed proof", async () => {
  const connection = new URL(process.env.BUILT_ANYWAY_TEST_DATABASE_URL);
  assert.equal(connection.protocol, "postgresql:");
  assert.equal(connection.hostname, "localhost");
  assert.match(connection.searchParams.get("host") ?? "", /^\/tmp\/built-anyway-postgres\.[A-Za-z0-9]+$/);
  const db = getDatabase({ connectionString: connection.href });

  try {
    const migration = await readFile(new URL("../netlify/database/migrations/0001_create_reports.sql", import.meta.url), "utf8");
    await db.pool.query(migration);
    const token = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const production = { deploy: { context: "production", published: true } };
    const request = () => new Request("https://test.local/api/core-proof", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const report = { verdict_stamp: "Save what works" };
    let inferenceCalls = 0;
    let enteredGateway;
    let resolveGateway;
    const started = new Promise((resolve) => { enteredGateway = resolve; });
    const gatewayResponse = new Promise((resolve) => { resolveGateway = resolve; });
    const handler = makeCoreProof({
      openDatabase: () => db,
      generateReport: async () => {
        if (++inferenceCalls === 1) {
          enteredGateway();
          await gatewayResponse;
        }
        return { report, gateway: { model: "fixture" } };
      },
      env: { BUILT_ANYWAY_PROOF_TOKEN_HASH: tokenHash },
      log: () => {},
    });

    const first = handler(request(), production);
    const waiting = await Promise.race([started.then(() => true), first.then(() => false)]);
    assert.ok(waiting, "the PostgreSQL transaction must reach inference");
    try {
      assert.equal((await handler(request(), production)).status, 409);
    } finally {
      resolveGateway();
      await first;
    }
    const response = await first;
    assert.equal(response.status, 201);
    const saved = await response.json();
    assert.deepEqual(saved.report, report);
    assert.deepEqual(saved.totals, computeTotals(sampleEntries));

    const repeat = await handler(request(), production);
    assert.equal(repeat.status, 200);
    assert.equal((await repeat.json()).slug, saved.slug);
    assert.equal(inferenceCalls, 1);

    const { rows } = await db.pool.query("SELECT slug, entries_json, next_bet_json, delete_token_hash FROM reports");
    assert.equal(rows.length, 1);
    assert.equal(rows[0].slug, saved.slug);
    assert.deepEqual(rows[0].entries_json, sampleEntries);
    assert.equal(rows[0].next_bet_json, null);
    assert.match(rows[0].delete_token_hash, /^[0-9a-f]{64}$/);
  } finally {
    await db.pool.end();
  }
});
