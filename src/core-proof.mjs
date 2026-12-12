import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { computeTotals, sampleEntries } from "./year.mjs";

const readReport = `SELECT slug, created_at, totals_json, report_json
FROM reports
WHERE slug = $1`;

const insertReport = `INSERT INTO reports
  (slug, entries_json, totals_json, report_json, delete_token_hash)
VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5)`;

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function proofSlug(token, expected) {
  if (!/^[a-f0-9]{64}$/.test(expected ?? "")) return null;
  if (!timingSafeEqual(Buffer.from(sha256(token), "hex"), Buffer.from(expected, "hex"))) {
    return null;
  }
  return sha256(`built-anyway/core-proof/${token}`).slice(0, 40);
}

function json(data, status, headers = {}) {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function savedProof(row, database, gateway) {
  return {
    sample: "Fictional sample builder",
    slug: row.slug,
    saved_at: row.created_at,
    totals: row.totals_json,
    report: row.report_json,
    database,
    ...(gateway && { gateway }),
  };
}

function errorEvidence(error) {
  const status = error?.providerStatus;
  const code = error?.code;
  const issue = error?.issue;
  return {
    ...(typeof code === "string" && /^(gateway_[a-z_]+|invalid_report|[0-9A-Z]{5})$/.test(code)
      && { code }),
    ...(code === "invalid_report" && typeof issue === "string" && /^[a-z_]{1,40}$/.test(issue) && { issue }),
    ...(Number.isInteger(status) && status >= 400 && status <= 599 && { provider_status: status }),
    ...(error?.gateway && { gateway: error.gateway }),
  };
}

export function makeCoreProof({ openDatabase, generateReport, env = process.env, log = console.info }) {
  return async function coreProof(request, context) {
    if (request.method !== "POST") {
      return json({ error: "Use POST for the proof." }, 405, { Allow: "POST" });
    }

    const netlifyRequestId = context?.requestId;
    const requestId = typeof netlifyRequestId === "string" && /^[\w-]{1,80}$/.test(netlifyRequestId)
      ? netlifyRequestId
      : undefined;
    function denyProof(code) {
      log({ event: "core_proof_denied", request_id: requestId, code });
      return json({ error: "The proof route is unavailable." }, 404);
    }

    const token = request.headers.get("authorization")?.match(/^Bearer ([\w-]{43})$/)?.[1];
    if (!token) return denyProof("token_missing");
    const slug = proofSlug(token, env.BUILT_ANYWAY_PROOF_TOKEN_HASH);
    if (!slug) return denyProof("token_mismatch");
    if (context?.deploy?.context !== "production") return denyProof("wrong_context");
    if (context.deploy.published !== true) return denyProof("not_published");

    let stage = "database_connect";
    let client;
    let inTransaction = false;
    let releaseWithError = false;
    try {
      client = await openDatabase().pool.connect();
      await client.query("BEGIN");
      inTransaction = true;
      await client.query("SET LOCAL statement_timeout = '5s'");
      await client.query("SET LOCAL idle_in_transaction_session_timeout = '55s'");

      stage = "database_check";
      const lock = await client.query(
        "SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS acquired",
        [slug],
      );
      if (!lock.rows[0].acquired) {
        return json({ error: "The proof is already running." }, 409);
      }
      const prior = await client.query(readReport, [slug]);
      if (prior.rows.length) return json(savedProof(prior.rows[0], "already_saved"), 200);

      stage = "gateway";
      const totals = computeTotals(sampleEntries);
      const { report, gateway } = await generateReport({ entries: sampleEntries, totals });

      stage = "database_write";
      await client.query(insertReport, [
        slug,
        JSON.stringify(sampleEntries),
        JSON.stringify(totals),
        JSON.stringify(report),
        sha256(randomBytes(32)),
      ]);
      await client.query("COMMIT");
      inTransaction = false;

      stage = "database_read";
      const { rows: [stored] } = await client.query(readReport, [slug]);
      if (!stored) throw new Error("Saved proof could not be read.");
      log({ event: "core_proof_saved_and_read", request_id: requestId, gateway, slug });
      return json(savedProof(stored, "saved_and_read", gateway), 201);
    } catch (error) {
      log({ event: "core_proof_failed", request_id: requestId, stage, ...errorEvidence(error) });
      const service = stage === "gateway" ? "AI Gateway" : "Netlify Database";
      return json({ error: `${service} could not finish the proof. Check the function log before retrying.` }, 503);
    } finally {
      if (inTransaction) {
        try {
          await client.query("ROLLBACK");
        } catch {
          releaseWithError = true;
        }
      }
      client?.release(releaseWithError);
    }
  };
}
