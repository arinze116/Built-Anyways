import assert from 'node:assert/strict';
import test from 'node:test';
import { parseUsername, hackathonSignals, deriveGithubYear, fetchGithubYear, GithubError } from '../src/github.mjs';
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
  assert.equal(totals.unknown_result, 3);
  assert.equal(totals.did_not_submit, 0);
  assert.equal(totals.submitted, 0);
});

function fakeFetch(routes) {
  return async (url) => {
    for (const [match, status, body] of routes) {
      if (String(url).includes(match)) {
        return { ok: status < 300, status, json: async () => body };
      }
    }
    return { ok: false, status: 500, json: async () => ({}) };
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
