import assert from 'node:assert/strict';
import test from 'node:test';
import { parseUsername, hackathonSignals, scoreRepo, deriveGithubYear, fetchGithubYear, fetchReadmes, GithubError } from '../src/github.mjs';
import { computeTotals } from '../src/year.mjs';
import { validateEntries } from '../src/validate.mjs';

test('parseUsername accepts bare, @, and profile URLs, rejects junk', () => {
  assert.equal(parseUsername('arinze116'), 'arinze116');
  assert.equal(parseUsername('@arinze116'), 'arinze116');
  assert.equal(parseUsername('github.com/arinze116'), 'arinze116');
  assert.equal(parseUsername('https://github.com/arinze116/'), 'arinze116');
  assert.equal(parseUsername('https://www.github.com/arinze116?tab=repositories'), 'arinze116');
  assert.equal(parseUsername(''), null);
  assert.equal(parseUsername('has space'), null);
  assert.equal(parseUsername('-leading'), null);
  assert.equal(parseUsername('a'.repeat(40)), null);
  assert.equal(parseUsername(null), null);
});

const user = {
  login: 'builder', name: 'Test Builder', avatar_url: 'https://avatars.example/b',
  html_url: 'https://github.com/builder', bio: 'Builds things.',
  followers: 10, following: 3, public_repos: 4, created_at: '2020-01-01T00:00:00Z',
};
const repos = [
  { name: 'netlify-unwrapped-thing', full_name: 'builder/netlify-unwrapped-thing',
    description: 'Hackathon submission for Unwrapped', html_url: 'https://github.com/builder/netlify-unwrapped-thing',
    homepage: 'https://thing.netlify.app', language: 'JavaScript', topics: ['hackathon'],
    stargazers_count: 5, forks_count: 1, archived: false, fork: false,
    created_at: '2026-12-10T00:00:00Z', pushed_at: '2026-12-12T00:00:00Z' },
  { name: 'lifehack-notes', full_name: 'builder/lifehack-notes', description: 'Notes',
    html_url: 'https://github.com/builder/lifehack-notes', homepage: '', language: 'Python',
    topics: [], stargazers_count: 0, forks_count: 0, archived: false, fork: false,
    created_at: '2026-03-01T00:00:00Z', pushed_at: '2026-03-02T00:00:00Z' },
  { name: 'old-tool', full_name: 'builder/old-tool', description: 'Old',
    html_url: 'https://github.com/builder/old-tool', homepage: 'https://old.example',
    language: 'JavaScript', topics: [], stargazers_count: 2, forks_count: 0,
    archived: true, fork: false, created_at: '2024-01-01T00:00:00Z', pushed_at: '2026-06-01T00:00:00Z' },
  { name: 'quiet', full_name: 'builder/quiet', description: null,
    html_url: 'https://github.com/builder/quiet', homepage: null, language: null,
    topics: [], stargazers_count: 0, forks_count: 0, archived: false, fork: true,
    created_at: '2023-01-01T00:00:00Z', pushed_at: '2023-02-01T00:00:00Z' },
];

test('hackathon detection is a labelled keyword heuristic', () => {
  assert.deepEqual(hackathonSignals(repos[0]).sort(), ['hackathon', 'submission', 'unwrapped']);
  assert.deepEqual(hackathonSignals(repos[1]), []);
});

test('deriveGithubYear computes 2026 totals, timeline, languages, entries', () => {
  const data = deriveGithubYear(user, repos, { fetchedAt: '2026-12-12T00:00:00.000Z' });
  assert.equal(data.totals.active_in_year, 3);
  assert.equal(data.totals.created_in_year, 2);
  assert.equal(data.totals.detected_hackathon_builds, 1);
  assert.equal(data.totals.still_live, 1);
  assert.equal(data.timeline[11].created, 1);
  assert.equal(data.timeline[11].detected, 1);
  assert.deepEqual(data.languages[0], { language: 'JavaScript', repos: 2 });
  assert.equal(data.entries[0].event_name, 'netlify-unwrapped-thing');
  assert.equal(data.entries[0].result, 'Unknown, GitHub only');
  assert.equal(data.entries[0].live_url, 'https://thing.netlify.app');
  assert.equal(data.entries[0].source, 'github');
  assert.deepEqual(data.unknowns, ['result', 'prize', 'days_spent', 'money_spent']);
  const { entries, errors } = validateEntries(data.entries);
  assert.deepEqual(errors, []);
  const totals = computeTotals(entries);
  assert.equal(totals.unknown_result, 1);
  assert.equal(totals.did_not_submit, 0);
  assert.equal(totals.submitted, 0);
});

function fakeFetch(routes) {
  return async (url) => {
    for (const [match, status, body] of routes) {
      if (String(url).includes(match)) {
        return { ok: status < 300, status, json: async () => body, text: async () => (typeof body === 'string' ? body : '') };
      }
    }
    return { ok: false, status: 500, json: async () => ({}), text: async () => '' };
  };
}

test('fetchGithubYear maps not found, rate limit, and no public repos', async () => {
  await assert.rejects(
    fetchGithubYear('ghost', { fetchImpl: fakeFetch([['/users/ghost', 404, {}]]), env: {} }),
    (e) => e instanceof GithubError && e.code === 'github_not_found' && e.status === 404);
  await assert.rejects(
    fetchGithubYear('limited', { fetchImpl: fakeFetch([['/users/limited', 403, {}]]), env: {} }),
    (e) => e.code === 'github_rate_limited');
  await assert.rejects(
    fetchGithubYear('empty', { fetchImpl: fakeFetch([['/users/empty', 200, { ...user, login: 'empty', public_repos: 0 }]]), env: {} }),
    (e) => e.code === 'github_no_public_repos');
  await assert.rejects(
    fetchGithubYear('bad name!', { fetchImpl: fakeFetch([]), env: {} }),
    (e) => e.code === 'github_bad_username');
});

test('fetchGithubYear paginates repos and derives the year', async () => {
  const fetchImpl = fakeFetch([
    ['/repos?', 200, repos],
    ['/users/builder', 200, user],
  ]);
  const data = await fetchGithubYear('https://github.com/builder', { fetchImpl, env: {} });
  assert.equal(data.profile.login, 'builder');
  assert.equal(data.totals.repos_seen, 4);
});

const baseRepo = {
  name: 'quiet-build', full_name: 'builder/quiet-build', description: '',
  html_url: 'https://github.com/builder/quiet-build', homepage: '',
  language: 'TypeScript', topics: [], stargazers_count: 0, forks_count: 0,
  archived: false, fork: false,
  created_at: '2026-12-08T00:00:00Z', pushed_at: '2026-12-08T00:00:00Z',
};
const FETCHED = '2026-12-12T00:00:00.000Z';

test('README confession surfaces a build with no other signals', () => {
  const readme = '# Paper Thing\n\n## Hackathon\n\nBuilt for Long Tail: CoinGecko API x Superteam, trading track.\n';
  const scored = scoreRepo(baseRepo, { readme, fetchedAt: FETCHED });
  assert.equal(scored.tier, 'likely');
  assert.ok(scored.reasons.some((r) => r.includes('README mentions a hackathon')));
  assert.ok(scored.reasons.some((r) => r.includes('README says what it was built for')));
  // Same repo, no README: a same-day burst alone is not detection.
  assert.equal(scoreRepo(baseRepo, { fetchedAt: FETCHED }).tier, 'not detected');
});

test('built for an audience is not built for an event', () => {
  const repo = { ...baseRepo, homepage: 'https://ledger.vercel.app' };
  const readme = 'A ledger built for night-market traders and night workers.';
  const scored = scoreRepo(repo, { readme, fetchedAt: FETCHED });
  assert.equal(scored.tier, 'possible'); // live host plus burst only
  assert.ok(!scored.reasons.some((r) => r.includes('built for')));
});

test('weak shape signals cap at possible, forks never count', () => {
  const repo = { ...baseRepo, homepage: 'https://thing.netlify.app', description: 'A thing' };
  assert.equal(scoreRepo(repo, { fetchedAt: FETCHED }).tier, 'possible');
  const fork = { ...repo, fork: true, topics: ['hackathon'] };
  assert.equal(scoreRepo(fork, { fetchedAt: FETCHED }).tier, 'not detected');
});

test('submission brief and demo video in README reach likely', () => {
  const readme = '[Live demo](https://x.vercel.app) [Watch the demo](https://youtu.be/abc) [Submission brief](./SUBMISSION.md)';
  const repo = { ...baseRepo, created_at: '2026-11-02T00:00:00Z', pushed_at: '2026-11-11T00:00:00Z' };
  const scored = scoreRepo(repo, { readme, fetchedAt: FETCHED });
  assert.equal(scored.tier, 'likely');
});

test('deriveGithubYear carries tiers, reasons, detected-only entries', () => {
  const data = deriveGithubYear(user, repos, {
    fetchedAt: FETCHED,
    readmes: { 'builder/lifehack-notes': 'Built for the Example Challenge. ## Hackathon' },
  });
  assert.equal(data.totals.likely_hackathon_builds, 2);
  assert.equal(data.entries.length, 2);
  assert.ok(data.detected.every((r) => r.detection_reasons.length > 0));
  assert.ok(data.entries[0].gave_you.includes('Detected because:'));
});

test('fetchReadmes caps at 15 and degrades on failure', async () => {
  const many = Array.from({ length: 30 }, (_, i) => ({
    ...baseRepo, name: `r${i}`, full_name: `builder/r${i}`,
    pushed_at: `2026-12-${String(28 - (i % 20)).padStart(2, '0')}T00:00:00Z`,
  }));
  let calls = 0;
  const fetchImpl = async () => {
    calls += 1;
    if (calls % 3 === 0) throw new Error('boom');
    return { ok: true, status: 200, text: async () => '# hi' };
  };
  const readmes = await fetchReadmes(many, { fetchImpl, env: {}, now: Date.parse(FETCHED) });
  assert.equal(calls, 15);
  assert.equal(readmes.size, 10);
});
