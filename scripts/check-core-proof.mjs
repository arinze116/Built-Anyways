import assert from "node:assert/strict";
import { computeTotals, sampleEntries } from "../src/year.mjs";

function proofUrl(value) {
  const site = new URL(value);
  if (site.protocol !== "https:" || !/^[\w-]+\.netlify\.app$/.test(site.hostname) || site.port ||
      site.username || site.password || site.pathname !== "/" || site.search || site.hash) {
    throw new Error("Use the published HTTPS netlify.app site origin.");
  }
  return new URL("/api/core-proof", site);
}

async function check() {
  const token = process.env.BUILT_ANYWAY_PROOF_TOKEN;
  if (!/^[\w-]{43}$/.test(token ?? "")) {
    throw new Error("Set BUILT_ANYWAY_PROOF_TOKEN in the local shell before running the proof.");
  }

  const url = proofUrl(process.argv[2] ?? "");
  const response = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    redirect: "error",
    signal: AbortSignal.timeout(65_000),
  });
  const requestId = response.headers.get("x-nf-request-id");
  const correlation = /^[\w-]{1,80}$/.test(requestId ?? "") ? requestId : undefined;
  const result = await response.json().catch(() => null);
  if (response.status !== 201 && response.status !== 200) {
    console.error(JSON.stringify({ status: response.status, requestId: correlation, body: result }, null, 2));
    throw new Error(`Netlify returned HTTP ${response.status}${correlation ? ` for request ${correlation}` : ""}. Evidence printed above. Check the function log and database before another attempt.`);
  }

  assert.deepEqual(result.totals, computeTotals(sampleEntries), "Stored totals differ from the fixture.");
  assert.equal(result.report.chapters.length, 3);
  assert.ok(result.report.patterns.length >= 2);
  assert.ok(result.report.patterns.every(({ evidence }) => evidence.length > 0));
  assert.deepEqual(result.report.salvage.map(({ event_name }) => event_name), sampleEntries.map(({ event_name }) => event_name));
  assert.equal(result.report.proof_bullets.length, 5);
  assert.equal(result.database, response.status === 201 ? "saved_and_read" : "already_saved");
  assert.match(result.slug, /^[0-9a-f]{40}$/);
  if (response.status === 201) {
    assert.equal(result.gateway?.apiPath, "/v1/chat/completions");
    assert.match(result.gateway.model, /^gpt-4\.1-mini(?:-2025-04-14)?$/);
    assert.ok([1, 2].includes(result.gateway.attempts));
  }

  console.log(JSON.stringify({
    site: url.hostname,
    requestId: correlation,
    status: response.status,
    database: result.database,
    slug: result.slug,
    totals: result.totals,
    verdict: result.report.verdict_stamp,
    gateway: result.gateway,
  }, null, 2));
}

try {
  await check();
} catch (error) {
  console.error(error instanceof assert.AssertionError ? "The proof response failed the fixture checks." : error.message);
  process.exitCode = 1;
}
