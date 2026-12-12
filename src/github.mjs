// GitHub public-data year derivation. Every number here is computed in
// code from the public REST API payloads. Nothing is invented: results,
// prizes, days and money are not visible on GitHub, so prefilled entries
// carry result "Unknown, GitHub only" and zero days until the builder
// adds what GitHub cannot see.

export class GithubError extends Error {
  constructor(code, status, message) {
    super(message);
    this.name = 'GithubError';
    this.code = code;
    this.status = status;
  }
}

const USERNAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

export function parseUsername(input) {
  if (typeof input !== 'string') return null;
  let text = input.trim();
  if (!text) return null;
  text = text.replace(/^@/, '');
  const urlMatch = text.match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+)\/?(?:[?#].*)?$/i);
  if (urlMatch) text = urlMatch[1];
  text = text.replace(/\/+$/, '');
  return USERNAME_RE.test(text) ? text : null;
}

const HACKATHON_SIGNALS = [
  ['hackathon', /\bhackathon\b/i],
  ['hack', /\bhack\b/i],
  ['devpost', /devpost/i],
  ['submission', /\bsubmission\b/i],
  ['buildathon', /buildathon/i],
  ['codefest', /codefest/i],
  ['hackfest', /hackfest/i],
  ['sprint', /\bsprint\b/i],
  ['jam', /\bjam\b/i],
  ['unwrapped', /unwrapped/i],
  ['challenge', /\bchallenge\b/i],
];

export function hackathonSignals(repo) {
  const haystack = [
    repo?.name ?? '',
    (repo?.name ?? '').replaceAll('-', ' ').replaceAll('_', ' '),
    repo?.description ?? '',
    ...(Array.isArray(repo?.topics) ? repo.topics : []),
  ].join(' ');
  const found = [];
  for (const [label, pattern] of HACKATHON_SIGNALS) {
    if (pattern.test(haystack)) found.push(label);
  }
  // "hack" alone in a name like "lifehack" is weak; the word-boundary
  // patterns above already require a separate word after splitting.
  return found;
}

const inYear = (iso, year) => typeof iso === 'string' && iso.startsWith(`${year}-`);
const monthOf = (iso) => Number(iso.slice(5, 7));
const cleanText = (v, max) => (typeof v === 'string' ? v.replaceAll('\u2014', '-').trim().slice(0, max) : '');

function repoView(repo, year) {
  const signals = hackathonSignals(repo);
  return {
    name: cleanText(repo.name, 80),
    full_name: cleanText(repo.full_name, 120),
    description: cleanText(repo.description, 240),
    html_url: repo.html_url,
    homepage: typeof repo.homepage === 'string' && /^https?:\/\//.test(repo.homepage) ? repo.homepage : null,
    language: repo.language ?? null,
    topics: Array.isArray(repo.topics) ? repo.topics.slice(0, 8) : [],
    stars: repo.stargazers_count ?? 0,
    forks: repo.forks_count ?? 0,
    archived: repo.archived === true,
    fork: repo.fork === true,
    created_at: repo.created_at,
    pushed_at: repo.pushed_at,
    created_in_year: inYear(repo.created_at, year),
    pushed_in_year: inYear(repo.pushed_at, year),
    hackathon_signals: signals,
    detected_hackathon: signals.length > 0,
  };
}

export function deriveGithubYear(user, repos, { year = 2026, fetchedAt = new Date().toISOString(), truncated = false } = {}) {
  const views = repos.map((repo) => repoView(repo, year));
  const active = views.filter((r) => r.created_in_year || r.pushed_in_year);
  const created = views.filter((r) => r.created_in_year);
  const detected = active.filter((r) => r.detected_hackathon);
  const withHomepage = active.filter((r) => r.homepage);
  const stillLive = withHomepage.filter((r) => !r.archived);

  const timeline = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1, created: 0, pushed: 0, detected: 0,
  }));
  for (const repo of views) {
    if (repo.created_in_year) timeline[monthOf(repo.created_at) - 1].created += 1;
    if (repo.pushed_in_year) timeline[monthOf(repo.pushed_at) - 1].pushed += 1;
    if (repo.detected_hackathon && (repo.created_in_year || repo.pushed_in_year)) {
      const stamp = repo.created_in_year ? repo.created_at : repo.pushed_at;
      timeline[monthOf(stamp) - 1].detected += 1;
    }
  }

  const languageCounts = new Map();
  for (const repo of active) {
    if (repo.language) languageCounts.set(repo.language, (languageCounts.get(repo.language) ?? 0) + 1);
  }
  const languages = [...languageCounts.entries()]
    .map(([language, reposCount]) => ({ language, repos: reposCount }))
    .sort((a, b) => b.repos - a.repos || a.language.localeCompare(b.language));

  const byRecent = (a, b) => String(b.pushed_at).localeCompare(String(a.pushed_at));
  // Prefilled entries: detected hackathon builds first, then other
  // active 2026 repos, capped at the report limit of twelve.
  const chosen = [...detected.sort(byRecent),
    ...active.filter((r) => !r.detected_hackathon).sort(byRecent)].slice(0, 12);
  const entries = chosen.map((repo) => ({
    event_name: repo.name,
    month: monthOf(repo.created_in_year ? repo.created_at : repo.pushed_at),
    build: repo.description || `Public GitHub repo ${repo.name}, active in ${year}.`,
    days_spent: 0,
    result: 'Unknown, GitHub only',
    still_live: Boolean(repo.homepage) && !repo.archived,
    ...(repo.homepage && { live_url: repo.homepage }),
    repo_url: repo.html_url,
    source: 'github',
    ...(repo.detected_hackathon
      ? { gave_you: `Detected as a possible hackathon build from GitHub signals: ${repo.hackathon_signals.join(', ')}.` }
      : {}),
  }));

  return {
    source: 'GitHub public data',
    fetched_at: fetchedAt,
    year,
    profile: {
      login: user.login,
      name: cleanText(user.name, 80) || user.login,
      avatar_url: user.avatar_url,
      html_url: user.html_url,
      bio: cleanText(user.bio, 240),
      followers: user.followers ?? 0,
      following: user.following ?? 0,
      public_repos: user.public_repos ?? views.length,
      created_at: user.created_at,
    },
    totals: {
      repos_seen: views.length,
      repos_truncated: truncated,
      active_in_year: active.length,
      created_in_year: created.length,
      pushed_in_year: views.filter((r) => r.pushed_in_year).length,
      detected_hackathon_builds: detected.length,
      with_live_homepage: withHomepage.length,
      still_live: stillLive.length,
      archived_active: active.filter((r) => r.archived).length,
      forks_active: active.filter((r) => r.fork).length,
      stars_on_active: active.reduce((sum, r) => sum + r.stars, 0),
      forks_of_active: active.reduce((sum, r) => sum + r.forks, 0),
    },
    timeline,
    languages,
    detected: detected.sort(byRecent).slice(0, 24),
    recent_active: [...active].sort(byRecent).slice(0, 24),
    entries,
    unknowns: ['result', 'prize', 'days_spent', 'money_spent'],
    limits: [
      'Public repos only. Private work is invisible here.',
      'Hackathon detection is a keyword heuristic over repo name, description and topics. It is labelled detected, never certain.',
      'GitHub cannot see results, prizes, days or money. Those stay unknown until you add them.',
      'Commit counts are not fetched per repo, to stay inside GitHub rate limits.',
      ...(truncated ? ['Repo list was capped, so older repos may be missing from these counts.'] : []),
    ],
  };
}

const cache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_REPOS = 300;

async function githubJson(fetchImpl, path, env) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'built-anyway',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  let response;
  try {
    response = await fetchImpl(`https://api.github.com${path}`, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new GithubError('github_unavailable', 502, 'GitHub could not be reached just now. Try again in a minute.');
  }
  if (response.status === 404) {
    throw new GithubError('github_not_found', 404, 'No public GitHub user with that username. Check the spelling, or add your entries by hand below.');
  }
  if (response.status === 403 || response.status === 429) {
    throw new GithubError('github_rate_limited', 429, 'GitHub rate limit hit for now. Wait a few minutes, read the sample report, or add your entries by hand.');
  }
  if (!response.ok) {
    throw new GithubError('github_unavailable', 502, 'GitHub returned an error just now. Try again in a minute.');
  }
  return response.json();
}

export async function fetchGithubYear(input, { fetchImpl = fetch, env = process.env, now = Date.now() } = {}) {
  const username = parseUsername(input);
  if (!username) {
    throw new GithubError('github_bad_username', 400, 'That does not look like a GitHub username. Paste a username like arinze116, or a github.com profile link.');
  }
  const key = username.toLowerCase();
  const hit = cache.get(key);
  if (hit && now - hit.at < CACHE_TTL_MS) return hit.data;

  const user = await githubJson(fetchImpl, `/users/${encodeURIComponent(username)}`, env);
  if ((user.public_repos ?? 0) === 0) {
    throw new GithubError('github_no_public_repos', 422, 'That GitHub account has no public repos, so there is no public year to read. Private work stays private. Add your entries by hand below.');
  }
  const repos = [];
  let truncated = false;
  for (let page = 1; page <= Math.ceil(MAX_REPOS / 100); page += 1) {
    const batch = await githubJson(
      fetchImpl,
      `/users/${encodeURIComponent(username)}/repos?per_page=100&page=${page}&sort=pushed&direction=desc&type=owner`,
      env,
    );
    if (!Array.isArray(batch)) break;
    repos.push(...batch);
    if (batch.length < 100) break;
    if (page === Math.ceil(MAX_REPOS / 100)) truncated = (user.public_repos ?? 0) > repos.length;
  }
  const data = deriveGithubYear(user, repos.slice(0, MAX_REPOS), {
    fetchedAt: new Date(now).toISOString(),
    truncated,
  });
  if (cache.size > 200) cache.clear();
  cache.set(key, { at: now, data });
  return data;
}
