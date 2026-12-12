import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { computeTotals, sampleEntries } from "./year.mjs";

const PROOF_TIMEOUT_MS = 27_000;
const DATABASE_QUERY_TIMEOUT_MS = 5_000;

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
    ...(typeof code === "string" && /^(gateway_[a-z_]+|invalid_report|proof_timeout|[0-9A-Z]{5})$/.test(code)
      && { code }),
    ...(code === "invalid_report" && typeof issue === "string" && /^[a-z_]{1,40}$/.test(issue) && { issue }),
    ...(Number.isInteger(status) && status >= 400 && status <= 599 && { provider_status: status }),
    ...(typeof error?.providerCode === "string" && /^[a-z0-9_.-]{1,64}$/i.test(error.providerCode)
      && { provider_code: error.providerCode }),
    ...(error?.envPresent && typeof error.envPresent === "object" && {
      env_present: Object.fromEntries(
        ["OPENAI_API_KEY", "OPENAI_BASE_URL", "NETLIFY_AI_GATEWAY_KEY", "NETLIFY_AI_GATEWAY_URL"]
          .map((name) => [name, error.envPresent[name] === true]),
      ),
    }),
    ...(error?.gateway && { gateway: error.gateway }),
  };
}

export function makeCoreProof({ openDatabase, generateReport, pingGateway, env = process.env, log = console.info }) {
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

    if (request.headers.get("x-built-anyway-ping") === "1") {
      log({ event: "core_proof_stage", request_id: requestId, stage: "gateway_ping" });
      try {
        const ping = await pingGateway();
        log({ event: "core_proof_ping_done", request_id: requestId, gateway: ping.gateway, latency_ms: ping.latency_ms });
        return json({ ping: true, ...ping }, 200);
      } catch (error) {
        log({ event: "core_proof_failed", request_id: requestId, stage: "gateway_ping", ...errorEvidence(error) });
        return json({
          error: "AI Gateway ping failed. Check the function log before retrying.",
          stage: "gateway_ping",
          ...errorEvidence(error),
        }, 503);
      }
    }

    const deadline = performance.now() + PROOF_TIMEOUT_MS;
    let stage;
    let client;
    let inTransaction = false;
    let releaseWithError = false;
    function startStage(name) {
      stage = name;
      log({ event: "core_proof_stage", request_id: requestId, stage });
    }
    function remainingTime() {
      const remaining = Math.floor(deadline - performance.now());
      if (remaining <= 0) {
        throw Object.assign(new Error("The proof ran out of time."), { code: "proof_timeout" });
      }
      return remaining;
    }
    function query(text, values) {
      return client.query({ text, values, query_timeout: Math.min(DATABASE_QUERY_TIMEOUT_MS, remainingTime()) });
    }

    try {
      startStage("guard_passed");
      startStage("database_connect");
      client = await openDatabase().pool.connect();
      startStage("database_check");
      inTransaction = true;
      await query("BEGIN");
      await query("SET LOCAL statement_timeout = '5s'");
      await query("SET LOCAL idle_in_transaction_session_timeout = '25s'");

      const lock = await query(
        "SELECT pg_try_advisory_xact_lock(hashtextextended($1, 0)) AS acquired",
        [slug],
      );
      if (!lock.rows[0].acquired) {
        return json({ error: "The proof is already running." }, 409);
      }
      const prior = await query(readReport, [slug]);
      if (prior.rows.length) return json(savedProof(prior.rows[0], "already_saved"), 200);

      startStage("gateway_start");
      const totals = computeTotals(sampleEntries);
      const { report, gateway } = await generateReport(
        { entries: sampleEntries, totals },
        { timeoutMs: remainingTime() },
      );
      startStage("gateway_done");

      startStage("database_write");
      await query(insertReport, [
        slug,
        JSON.stringify(sampleEntries),
        JSON.stringify(totals),
        JSON.stringify(report),
        sha256(randomBytes(32)),
      ]);
      await query("COMMIT");
      inTransaction = false;

      startStage("database_read");
      const { rows: [stored] } = await query(readReport, [slug]);
      if (!stored) throw new Error("Saved proof could not be read.");
      log({ event: "core_proof_saved_and_read", request_id: requestId, gateway });
      return json(savedProof(stored, "saved_and_read", gateway), 201);
    } catch (error) {
      releaseWithError = !inTransaction;
      log({ event: "core_proof_failed", request_id: requestId, stage, ...errorEvidence(error) });
      const service = stage === "gateway_start" ? "AI Gateway" : "Netlify Database";
      return json({
        error: `${service} could not finish the proof. Check the function log before retrying.`,
        stage,
        ...errorEvidence(error),
      }, 503);
    } finally {
      if (inTransaction) {
        try {
          await query("ROLLBACK");
        } catch {
          releaseWithError = true;
        }
      }
      client?.release(releaseWithError);
    }
  };
}
