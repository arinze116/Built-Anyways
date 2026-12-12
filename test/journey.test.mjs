import test from 'node:test';
import assert from 'node:assert/strict';
import { validateEntries, validateReport } from '../src/validate.mjs';
import { priceNextBet } from '../src/ev.mjs';
import { makeApi, makeRateLimiter } from '../src/api.mjs';
import { sampleEntries } from '../src/year.mjs';

test('validateEntries cleans and caps, rejects bad result and 13 entries', () => {
  const ok = validateEntries(sampleEntries);
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.entries.length, 6);
  assert.ok(validateEntries(Array(13).fill(sampleEntries[0])).errors.length);
  assert.ok(validateEntries([{ ...sampleEntries[0], result: 'Almost' }]).errors.length);
  assert.ok(validateEntries([{ ...sampleEntries[0], live_url: 'javascript:alert(1)' }]).errors.length);
  const long = validateEntries([{ ...sampleEntries[0], event_name: 'x'.repeat(200) }]);
  assert.equal(long.entries[0].event_name.length, 80);
});

test('EV small niche beats huge open, day value optional', () => {
  const small = priceNextBet({ prize_pool: 20000, prizes: 5, entrants: 80, days: 4, entry_cost: 0, day_value: 100, free_to_build: true, worth_if_loses: true });
  assert.equal(small.chance_fraction, '5 of 80');
  assert.equal(small.expected_prize, 250);
  assert.equal(small.time_cost, 400);
  const huge = priceNextBet({ prize_pool: 100000, prizes: 10, entrants: 5000, days: 10, entry_cost: 0, day_value: 100, free_to_build: true, worth_if_loses: false });
  assert.equal(huge.expected_prize, 20);
  assert.equal(huge.verdict, 'Skip');
  const noDay = priceNextBet({ prize_pool: 1000, prizes: 1, entrants: 10, days: 3, free_to_build: true, worth_if_loses: true });
  assert.equal(noDay.time_cost, null);
  assert.ok(noDay.conditions.some((c) => c.includes('Price one day')));
});

test('rate limiter blocks per IP', () => {
  const allow = makeRateLimiter({ perIp: 2, global: 10, windowMs: 1000 });
  assert.equal(allow('1.1.1.1', 0), true);
  assert.equal(allow('1.1.1.1', 1), true);
  assert.equal(allow('1.1.1.1', 2), false);
  assert.equal(allow('2.2.2.2', 2), true);
});

function fakeDb() {
  const rows = new Map();
  return {
    rows,
    openDatabase: () => ({
      pool: {
        connect: async () => ({
          query: async (sql, values) => {
            if (sql.startsWith('INSERT')) {
              rows.set(values[0], {
                slug: values[0], created_at: 'now', entries_json: JSON.parse(values[1]),
                totals_json: JSON.parse(values[2]), report_json: JSON.parse(values[3]),
                next_bet_json: values[4] ? JSON.parse(values[4]) : null,
                delete_token_hash: values[5],
              });
              return { rows: [] };
            }
            if (sql.startsWith('DELETE')) { rows.delete(values[0]); return { rows: [] }; }
            const row = rows.get(values[0]);
            return { rows: row ? [row] : [] };
          },
          release() {},
        }),
      },
    }),
  };
}

const fakeReport = {
  verdict_stamp: 'Lost some, kept plenty', verdict_line: 'Honest.',
  chapters: [{ title: 'a', body: 'b' }, { title: 'c', body: 'd' }, { title: 'e', body: 'f' }],
  patterns: [{ title: 'p', finding: 'f', evidence: ['x'], cost: 'c' }, { title: 'q', finding: 'g', evidence: ['y'], cost: 'd' }],
  salvage: sampleEntries.map((e) => ({ event_name: e.event_name, call: 'Keep alive', reason: 'r', next_action: 'Do it (30 minutes)', keep_this: '' })),
  proof_bullets: ['1', '2', '3', '4', '5'], one_rule: 'Rule.', share_post: 'Post.',
};

test('api autopsy validates, save/read/delete round trip', async () => {
  const db = fakeDb();
  const api = makeApi({
    openDatabase: db.openDatabase,
    generateReport: async ({ entries, totals }) => ({ report: fakeReport, gateway: { model: 'gpt-4.1-mini-2025-04-14', attempts: 1 } }),
    allowRun: () => true,
    allowSave: () => true,
  });
  const post = (path, body, headers = {}) => api(new Request(`https://x.test${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  }), { ip: '9.9.9.9' });

  const bad = await post('/api/autopsy', { entries: [] });
  assert.equal(bad.status, 400);
  const run = await post('/api/autopsy', { entries: sampleEntries });
  assert.equal(run.status, 200);
  const runBody = await run.json();
  assert.equal(runBody.totals.entries, 6);
  assert.equal(runBody.totals.placed_or_won, 2);

  const save = await post('/api/reports', { entries: sampleEntries, report: fakeReport });
  assert.equal(save.status, 201);
  const saved = await save.json();
  const read = await api(new Request(`https://x.test/api/reports/${saved.slug}`), { ip: '9.9.9.9' });
  assert.equal(read.status, 200);
  assert.equal((await read.json()).report.verdict_stamp, 'Lost some, kept plenty');
  const wrong = await api(new Request(`https://x.test/api/reports/${saved.slug}`, {
    method: 'DELETE', headers: { 'x-delete-token': 'wrong-token-wrong-token-wrong' },
  }), { ip: '9.9.9.9' });
  assert.equal(wrong.status, 403);
  const del = await api(new Request(`https://x.test/api/reports/${saved.slug}`, {
    method: 'DELETE', headers: { 'x-delete-token': saved.delete_token },
  }), { ip: '9.9.9.9' });
  assert.equal(del.status, 200);
});

test('validateReport rejects mismatched salvage', () => {
  assert.deepEqual(validateReport(fakeReport, sampleEntries), []);
  assert.ok(validateReport({ ...fakeReport, salvage: [] }, sampleEntries).length);
});
