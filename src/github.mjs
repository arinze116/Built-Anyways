// GitHub public-data year derivation. Every number is computed in code
// from public REST API payloads. Results, prizes, days and money are
// not visible on GitHub, so prefilled entries carry result
// "Unknown, GitHub only" and zero days until the builder adds them.
//
// Detection is a layered, scored heuristic. Each signal adds points
// and a plain reason shown in the UI under "Detected because: ...".
// Topics and strong words count most. README text (top candidates
// only) counts next, because builders often name the event only
// there. Weak shape signals (live deploy on a typical host, short
// build burst) only ever add up to "possible", never "likely" alone.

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

const STRONG_WORDS = [
  ['hackathon', /hackathon/i],
  ['hacksgiving', /hacksgiving/i],
  ['buildathon', /buildathon/i],
  ['codefest', /codefest/i],
  ['hackfest', /hackfest/i],
  ['devpost', /devpost/i],
  ['unwrapped', /unwrapped/i],
  ['developer fest', /developer\s+fest/i],
  ['build weekend', /build\s+weekend/i],
];
const WEAK_WORDS = [
  ['submission', /\bsubmission\b/i],
  ['challenge', /\bchallenge\b/i],
  ['sprint', /\bsprint\b/i],
  ['jam', /\bjam\b/i],
  ['hack', /\bhack\b/i],
];
// "Built for Long Tail", "built for the Fe Builders Challenge".
// The capitalised name matters: "built for night-market traders"
// is an audience, not an event, and must not match.
const BUILT_FOR_RE = /\b(?:built|made|created|submission|entry|entered)\s+for\s+(?:the\s+)?[A-Z0-9]/;
const BUILT_FOR_EVENT_RE = /\b(?:built|made|created|submission|entry|entered)\s+for\b[^.\n]{0,80}\b(?:hackathon|challenge|fest|contest|track|devpost|superteam|bounty)\b/i;
const ENTRY_RE = /\b(?:hackathon|developer\s+fest|challenge|contest|competition)\s+entry\b|\bentry\s+for\b/i;

const DEPLOY_HOSTS = [
  ['vercel.app', /(^|\.)vercel\.app$/i],
  ['netlify.app', /(^|\.)netlify\.app$/i],
  ['github.io', /(^|\.)github\.io$/i],
  ['onrender.com', /(^|\.)onrender\.com$/i],
  ['railway.app', /(^|\.)railway\.app$/i],
  ['fly.dev', /(^|\.)fly\.dev$/i],
  ['streamlit.app', /(^|\.)streamlit\.app$/i],
  ['hf.space', /(^|\.)hf\.space$/i],
];

export function hackathonSignals(repo) {
  const haystack = [
    repo?.name ?? '',
    (repo?.name ?? '').replaceAll('-', ' ').replaceAll('_', ' '),
    repo?.description ?? '',
    ...(Array.isArray(repo?.topics) ? repo.topics : []),
  ].join(' ');
  const found = [];
  for (const [label, pattern] of [...STRONG_WORDS, ...WEAK_WORDS]) {
    if (pattern.test(haystack)) found.push(label);
  }
  return found;
}

const inYear = (iso, year) => typeof iso === 'string' && iso.startsWith(`${year}-`);
const monthOf = (iso) => Number(iso.slice(5, 7));
const cleanText = (v, max) => (typeof v === 'string' ? v.replaceAll('\u2014', '-').trim().slice(0, max) : '');
const DAY_MS = 86_400_000;

function deployHost(url) {
  if (typeof url !== 'string') return null;
  try {
    const host = new URL(url).hostname;
    for (const [label, pattern] of DEPLOY_HOSTS) if (pattern.test(host)) return label;
  } catch { /* not a URL */ }
  return null;
}

export function scoreRepo(repo, { year = 2026, readme = '', fetchedAt = new Date().toISOString() } = {}) {
  const reasons = [];
  const signals = [];
  let score = 0;
  const add = (points, signal, reason) => {
    score += points;
    signals.push(signal);
    reasons.push(reason);
  };

  if (repo?.fork === true) {
    return { score: 0, tier: 'not detected', reasons: ['A fork, so not counted as your own build'], signals: [] };
  }

  const topics = Array.isArray(repo?.topics) ? repo.topics : [];
  const nameText = `${repo?.name ?? ''} ${(repo?.name ?? '').replaceAll('-', ' ').replaceAll('_', ' ')}`;
  const desc = repo?.description ?? '';

  const topicHit = topics.find((t) => STRONG_WORDS.some(([, p]) => p.test(t)) || /^(hack|jam|sprint|challenge)$/i.test(t));
  if (topicHit) add(45, `topic:${topicHit}`, `Topic says "${topicHit}"`);

  let keywordPoints = 0;
  for (const [label, pattern] of STRONG_WORDS) {
    if (keywordPoints >= 45) break;
    const pts = Math.min(40, 45 - keywordPoints);
    if (pattern.test(nameText)) { add(pts, label, `Name says "${label}"`); keywordPoints += pts; }
    else if (pattern.test(desc)) { add(pts, label, `Description says "${label}"`); keywordPoints += pts; }
  }
  if (keywordPoints === 0) {
    for (const [label, pattern] of WEAK_WORDS) {
      if (pattern.test(nameText) || pattern.test(desc)) {
        add(15, label, `Name or description says "${label}"`);
        keywordPoints += 15;
        break;
      }
    }
  }
  if (BUILT_FOR_RE.test(desc) || BUILT_FOR_EVENT_RE.test(desc) || ENTRY_RE.test(desc)) {
    add(35, 'built-for', 'Description says it was built or entered for an event');
  }

  if (readme) {
    let readmePoints = 0;
    const readmeAdd = (points, signal, reason) => {
      if (readmePoints >= 55) return;
      const capped = Math.min(points, 55 - readmePoints);
      readmePoints += capped;
      add(capped, signal, reason);
    };
    if (/\bhackathon\b/i.test(readme)) {
      readmeAdd(40, 'readme:hackathon', 'README mentions a hackathon');
    }
    if (BUILT_FOR_RE.test(readme) || BUILT_FOR_EVENT_RE.test(readme)) {
      readmeAdd(35, 'readme:built-for', 'README says what it was built for');
    }
    if (/submission\s+(brief|for|to)\b|devpost\.com|dorahacks|superteam\.fun\/earn|ethglobal/i.test(readme)) {
      readmeAdd(30, 'readme:submission', 'README links a submission or event page');
    }
    if (/(demo\s+video|watch\s+the\s+(demo|video)|loom\.com|youtu\.be|youtube\.com\/watch)/i.test(readme)) {
      readmeAdd(15, 'readme:demo', 'README links a demo video');
    }
    const readmeHost = (readme.match(/https?:\/\/[^\s)>\]]+/g) ?? []).map(deployHost).find(Boolean);
    if (readmeHost && !deployHost(repo?.homepage)) {
      readmeAdd(10, 'readme:live', `README links a live build on ${readmeHost}`);
    }
  }

  const host = deployHost(repo?.homepage);
  if (host) add(18, `host:${host}`, `Live on ${host}, where hackathon builds usually land`);
  else if (repo?.homepage && desc) add(8, 'homepage', 'Has a live homepage and a description');

  if (inYear(repo?.created_at, year) && repo?.pushed_at) {
    const spanDays = Math.max(0, Math.round((Date.parse(repo.pushed_at) - Date.parse(repo.created_at)) / DAY_MS));
    if (spanDays <= 3) add(14, 'burst', `Created and last pushed ${spanDays === 0 ? 'on the same day' : `${spanDays} day${spanDays === 1 ? '' : 's'} apart`} in ${year}`);
    else if (spanDays <= 14) add(10, 'burst', `Created and last pushed ${spanDays} days apart in ${year}, a short burst`);
    else if (spanDays <= 31) add(6, 'burst', `Created and last pushed inside one month in ${year}`);
    const quietDays = Math.round((Date.parse(fetchedAt) - Date.parse(repo.pushed_at)) / DAY_MS);
    if (spanDays <= 14 && quietDays >= 21) {
      add(4, 'quiet', `Quiet for ${quietDays} days since, like a finished event build`);
    }
  }

  score = Math.min(100, score);
  const tier = score >= 45 ? 'likely' : score >= 25 ? 'possible' : 'not detected';
  return { score, tier, reasons, signals };
}

function repoView(repo, year, readme, fetchedAt) {
  const { score, tier, reasons, signals } = scoreRepo(repo, { year, readme, fetchedAt });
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
    detection_score: score,
    detection_tier: tier,
    detection_reasons: reasons,
    detected_hackathon: tier !== 'not detected',
  };
}

export function entryFromRepoView(repo, year) {
  return {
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
      ? { gave_you: `Detected as a ${repo.detection_tier} hackathon build (score ${repo.detection_score}). Detected because: ${repo.detection_reasons.slice(0, 3).join('; ')}.` }
      : {}),
  };
}

export function deriveGithubYear(user, repos, { year = 2026, fetchedAt = new Date().toISOString(), truncated = false, readmes = {} } = {}) {
  const readmeFor = (repo) => (readmes instanceof Map ? readmes.get(repo.full_name) : readmes[repo.full_name]) ?? '';
  const views = repos.map((repo) => repoView(repo, year, readmeFor(repo), fetchedAt));
  const active = views.filter((r) => r.created_in_year || r.pushed_in_year);
  const created = views.filter((r) => r.created_in_year);
  const detected = active.filter((r) => r.detected_hackathon);
  const likely = detected.filter((r) => r.detection_tier === 'likely');
  const possible = detected.filter((r) => r.detection_tier === 'possible');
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
  const byScore = (a, b) => b.detection_score - a.detection_score || byRecent(a, b);
  // Prefilled entries: detected builds only, strongest first, capped
  // at twelve. Random active repos are not dressed up as hackathon
  // entries. Only when nothing is detected do recent active repos
  // prefill, so the journey still works.
  const chosen = (detected.length ? [...detected].sort(byScore) : [...active].sort(byRecent)).slice(0, 12);
  const entries = chosen.map((repo) => entryFromRepoView(repo, year));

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
      likely_hackathon_builds: likely.length,
      possible_hackathon_builds: possible.length,
      with_live_homepage: withHomepage.length,
      still_live: stillLive.length,
      archived_active: active.filter((r) => r.archived).length,
      forks_active: active.filter((r) => r.fork).length,
      stars_on_active: active.reduce((sum, r) => sum + r.stars, 0),
      forks_of_active: active.reduce((sum, r) => sum + r.forks, 0),
    },
    timeline,
    languages,
    detected: [...detected].sort(byScore).slice(0, 24),
    recent_active: [...active].sort(byRecent).slice(0, 24),
    entries,
    unknowns: ['result', 'prize', 'days_spent', 'money_spent'],
    limits: [
      'Public repos only. Private work is invisible here.',
      'Detection is a scored guess from topics, names, descriptions, README text, live links and build timing. Likely means strong signals. Possible means weak ones. Untick anything wrong.',
      'GitHub cannot see results, prizes, days or money. Those stay unknown until you add them.',
      'Commit counts are not fetched per repo, to stay inside GitHub rate limits.',
      ...(truncated ? ['Repo list was capped, so older repos may be missing from these counts.'] : []),
    ],
  };
}

const cache = new Map();
const readmeCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_REPOS = 300;
const MAX_READMES = 15;
const README_MAX_CHARS = 80_000;

function githubHeaders(env, accept = 'application/vnd.github+json') {
  const headers = {
    Accept: accept,
    'User-Agent': 'built-anyway',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  return headers;
}

async function githubJson(fetchImpl, path, env) {
  let response;
  try {
    response = await fetchImpl(`https://api.github.com${path}`, {
      headers: githubHeaders(env),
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

// READMEs for the most promising active repos only. Any failure
// (no README, rate limit, timeout) means that repo is scored
// without README signals. Detection degrades, it never blocks.
export async function fetchReadmes(repos, { fetchImpl = fetch, env = process.env, now = Date.now(), year = 2026 } = {}) {
  const fetchedAt = new Date(now).toISOString();
  const candidates = repos
    .filter((r) => r.fork !== true && (inYear(r.created_at, year) || inYear(r.pushed_at, year)))
    .map((r) => ({ repo: r, pre: scoreRepo(r, { year, fetchedAt }).score }))
    .sort((a, b) => b.pre - a.pre || String(b.repo.pushed_at).localeCompare(String(a.repo.pushed_at)))
    .slice(0, MAX_READMES)
    .map(({ repo }) => repo);

  const readmes = new Map();
  let index = 0;
  async function worker() {
    while (index < candidates.length) {
      const repo = candidates[index];
      index += 1;
      const hit = readmeCache.get(repo.full_name);
      if (hit && now - hit.at < CACHE_TTL_MS) {
        if (hit.text) readmes.set(repo.full_name, hit.text);
        continue;
      }
      let text = '';
      try {
        const response = await fetchImpl(
          `https://api.github.com/repos/${repo.full_name}/readme`,
          { headers: githubHeaders(env, 'application/vnd.github.raw+json'), signal: AbortSignal.timeout(6_000) },
        );
        if (response.ok) text = (await response.text()).slice(0, README_MAX_CHARS);
      } catch { text = ''; }
      if (readmeCache.size > 500) readmeCache.clear();
      readmeCache.set(repo.full_name, { at: now, text });
      if (text) readmes.set(repo.full_name, text);
    }
  }
  await Promise.all(Array.from({ length: Math.min(5, candidates.length) }, worker));
  return readmes;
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
  const sliced = repos.slice(0, MAX_REPOS);
  const readmes = await fetchReadmes(sliced, { fetchImpl, env, now });
  const data = deriveGithubYear(user, sliced, {
    fetchedAt: new Date(now).toISOString(),
    truncated,
    readmes,
  });
  if (cache.size > 200) cache.clear();
  cache.set(key, { at: now, data });
  return data;
}
