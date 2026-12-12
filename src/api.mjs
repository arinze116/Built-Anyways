import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { computeTotals } from './year.mjs';
import { validateEntries, validateReport } from './validate.mjs';
import { priceNextBet } from './ev.mjs';
import { fetchGithubYear, GithubError } from './github.mjs';

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

// In-memory rate limiting. Honest limit: serverless instances do not share
// memory, so this slows abuse per instance rather than guaranteeing a global
// cap. Netlify function rateLimit config adds a platform-level guard.
export function makeRateLimiter({ perIp = 6, global = 120, windowMs = 3_600_000 } = {}) {
  const hits = new Map();
  let globalHits = [];
  return function allow(ip, now = Date.now()) {
    globalHits = globalHits.filter((t) => now - t < windowMs);
    const mine = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
    if (mine.length >= perIp || globalHits.length >= global) {
      hits.set(ip, mine);
      return false;
    }
    mine.push(now);
    globalHits.push(now);
    hits.set(ip, mine);
    if (hits.size > 5000) hits.clear();
    return true;
  };
}

const sha256 = (v) => createHash('sha256').update(v).digest('hex');

async function readJson(request) {
  const text = await request.text();
  if (text.length > 65_536) throw new Error('too_large');
  return JSON.parse(text);
}

export function makeApi({ openDatabase, generateReport, allowRun, allowSave, allowGithub = () => true, githubYear = fetchGithubYear }) {
  return async function api(request, context) {
    const url = new URL(request.url);
    const ip = context?.ip || request.headers.get('x-nf-client-connection-ip') || 'unknown';
    try {
      if (url.pathname === '/api/github-year' && request.method === 'GET') {
        if (!allowGithub(ip)) {
          return json({ error: 'That is enough GitHub lookups from here for now. Try the sample report, or come back in an hour.' }, 429);
        }
        const data = await githubYear(url.searchParams.get('username') ?? '');
        return json(data);
      }

      if (url.pathname === '/api/autopsy' && request.method === 'POST') {
        if (!allowRun(ip)) {
          return json({ error: 'That is enough autopsies from here for now. Try the sample report, or come back in an hour.' }, 429);
        }
        const body = await readJson(request);
        const { entries, errors } = validateEntries(body?.entries);
        if (errors.length) return json({ error: errors.join(' '), errors }, 400);
        const totals = computeTotals(entries);
        let github;
        if (typeof body?.github_username === 'string' && body.github_username) {
          try { github = await githubYear(body.github_username); } catch { github = undefined; }
        }
        const { report, gateway } = await generateReport({ entries, totals, github }, {});
        return json({ entries, totals, report, ...(github && { github }),
          gateway: { model: gateway.model, attempts: gateway.attempts } });
      }

      if (url.pathname === '/api/next-bet' && request.method === 'POST') {
        const body = await readJson(request);
        const result = priceNextBet(body ?? {});
        if (result.errors.length) return json({ error: result.errors.join(' '), errors: result.errors }, 400);
        return json(result);
      }

      if (url.pathname === '/api/reports' && request.method === 'POST') {
        if (!allowSave(ip)) return json({ error: 'Too many saves from here for now. Come back in an hour.' }, 429);
        const body = await readJson(request);
        const { entries, errors } = validateEntries(body?.entries);
        if (errors.length) return json({ error: errors.join(' '), errors }, 400);
        const reportErrors = validateReport(body?.report, entries);
        if (reportErrors.length) return json({ error: reportErrors.join(' '), errors: reportErrors }, 400);
        const totals = computeTotals(entries);
        const slug = randomBytes(12).toString('hex');
        const deleteToken = randomBytes(24).toString('base64url');
        const nextBet = body?.next_bet && typeof body.next_bet === 'object'
          && JSON.stringify(body.next_bet).length <= 4096 ? body.next_bet : null;
        const githubSummary = body?.github && typeof body.github === 'object'
          && typeof body.github.profile?.login === 'string'
          && JSON.stringify(body.github).length <= 16384 ? body.github : null;
        const storedReport = githubSummary
          ? { ...body.report, github_year: githubSummary } : body.report;
        const client = await openDatabase().pool.connect();
        try {
          await client.query(
            `INSERT INTO reports (slug, entries_json, totals_json, report_json, next_bet_json, delete_token_hash)
             VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6)`,
            [slug, JSON.stringify(entries), JSON.stringify(totals), JSON.stringify(storedReport),
              nextBet ? JSON.stringify(nextBet) : null, sha256(deleteToken)],
          );
        } finally {
          client.release();
        }
        return json({ slug, url: `/r/${slug}`, delete_token: deleteToken }, 201);
      }

      const match = url.pathname.match(/^\/api\/reports\/([0-9a-f]{24})$/);
      if (match && request.method === 'GET') {
        const client = await openDatabase().pool.connect();
        try {
          const { rows } = await client.query(
            'SELECT slug, created_at, entries_json, totals_json, report_json, next_bet_json FROM reports WHERE slug = $1',
            [match[1]],
          );
          if (!rows.length) return json({ error: 'That report link does not exist, or it was deleted.' }, 404);
          const row = rows[0];
          return json({
            slug: row.slug, saved_at: row.created_at, entries: row.entries_json,
            totals: row.totals_json, report: row.report_json, next_bet: row.next_bet_json,
          });
        } finally {
          client.release();
        }
      }
      if (match && request.method === 'DELETE') {
        const token = request.headers.get('x-delete-token') ?? '';
        if (!/^[\w-]{20,64}$/.test(token)) return json({ error: 'Delete token missing.' }, 401);
        const client = await openDatabase().pool.connect();
        try {
          const { rows } = await client.query(
            'SELECT delete_token_hash FROM reports WHERE slug = $1', [match[1]],
          );
          if (!rows.length) return json({ error: 'That report link does not exist, or it was deleted.' }, 404);
          const expected = Buffer.from(rows[0].delete_token_hash, 'hex');
          const actual = Buffer.from(sha256(token), 'hex');
          if (!timingSafeEqual(expected, actual)) return json({ error: 'That delete token does not match.' }, 403);
          await client.query('DELETE FROM reports WHERE slug = $1', [match[1]]);
          return json({ deleted: true });
        } finally {
          client.release();
        }
      }
      return json({ error: 'Not found.' }, 404);
    } catch (error) {
      if (error instanceof GithubError) return json({ error: error.message, code: error.code }, error.status);
      if (error?.message === 'too_large') return json({ error: 'That request is too large.' }, 413);
      if (error instanceof SyntaxError) return json({ error: 'That request was not valid JSON.' }, 400);
      if (typeof error?.code === 'string' && error.code.startsWith('gateway_')) {
        return json({
          error: 'The autopsy could not run just now. Your entries are saved in this browser. Try again in a minute, or read the sample report.',
          code: error.code,
          ...(error.issue && { issue: error.issue }),
        }, 503);
      }
      if (error?.code === 'invalid_report') {
        return json({
          error: 'The autopsy came back in a shape we could not check, so we did not show it. Your entries are saved. Try once more.',
          code: error.code,
          ...(error.issue && { issue: error.issue }),
        }, 503);
      }
      console.error('api_error', error?.code ?? error?.name ?? 'unknown');
      return json({ error: 'Something failed on our side. Your draft is saved in this browser.' }, 500);
    }
  };
}
