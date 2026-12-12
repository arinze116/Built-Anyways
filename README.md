# Built Anyway

**Your hackathon year, opened up.**

Built Anyway turns a year of hackathon wins, losses, and unfinished builds into an honest report on what the work is worth now, what to salvage, and whether the next hackathon is worth entering.

Live: https://built-anyway.netlify.app · Netlify Unwrapped, Track 2, Year in Review. No login, free to use.

## The journey

1. Land and paste your GitHub username (or profile link). No form filling first. Or read the labelled fictional sample report in one tap.
2. The server reads your public GitHub repos and derives your 2026 year in code: repos created and pushed, a month timeline, language mix, stars, live homepages, and detected likely or possible hackathon builds from a scored set of signals: topics, name and description keywords, README text for the top candidates (event names, submission links, demo videos), live deploy hosts, and short build bursts. Every pick shows its reasons and score in the preview, and the builder unticks anything wrong. Likely means strong signals, possible means weak ones, neither is a certainty.
3. Write the report straight from the ticked builds, or open "Add what GitHub cannot see" to correct result, prize, days and money in the prefilled editor. GitHub cannot see those, so they stay marked unknown, never invented, until you add them.
3. Check the honest totals, computed in deterministic code.
4. Write the report. One structured call through Netlify AI Gateway writes the verdict, chapters, pattern findings with evidence, salvage calls, proof bullets, and one rule for next year.
5. Price the next bet with an expected value calculator that shows its working. Day value is optional with no default, so time is never priced silently.
6. Save the report to Netlify Database for a shareable link, copy proof bullets, or download markdown.

## How the featured primitive powers the core

Netlify AI Gateway is load-bearing. The autopsy function (`src/autopsy.mjs`) instantiates the official OpenAI SDK with no arguments, so it reads the `OPENAI_API_KEY` and `OPENAI_BASE_URL` that Netlify injects for the Gateway. There is no external API key anywhere in this project. Remove the Gateway and there is no pattern finding, no narrative, and no salvage judgement. The model is `gpt-4.1-mini` (snapshot `gpt-4.1-mini-2025-04-14` in production), one capped structured call per run, SDK retries off so credits cannot double-spend, one repair attempt only if validation rejects the output.

Honesty rules enforced in code, not just the prompt:

- Every number is computed in `src/year.mjs` in integer minor units, USD and NGN kept separate, never converted silently. The model receives totals as facts.
- Pattern evidence must match exact strings built from the builder's own entries, or the finding is dropped.
- Free prose with digits is rejected, so the model cannot invent users, revenue, or prizes in words.
- A "Kill it kindly" salvage row must name what to keep. If the model leaves it empty, code repairs it deterministically from the entry's own recorded lesson.
- The sample report is fictional and labelled as a sample everywhere it appears.

Netlify Database is the supporting primitive: saved reports only, migration in `netlify/database/migrations/`, unguessable slug, delete token shown once. No accounts, no email collected.

## Abuse protection

Server-side entry validation with length caps, per-IP and global in-memory rate limits on autopsy runs and saves, plus Netlify function `rateLimit` config. Honest limit: serverless instances do not share memory, so the in-memory limiter slows abuse per instance rather than guaranteeing a global cap. The sample report and calculator need no AI call, so they keep working if credits run low.

## Run it

Node.js 22 and npm.

```bash
npm ci --ignore-scripts
npm test
```

Deploy with the Netlify CLI on a credit-based team so AI Gateway injection is available:

```bash
netlify deploy --prod
```

The gated `/api/core-proof` route is the original production proof harness and stays token-gated. The public journey uses `/api/github-year`, `/api/autopsy`, `/api/next-bet`, and `/api/reports`.

## GitHub data and its limits

`/api/github-year?username=` calls the GitHub public REST API unauthenticated (a server-side `GITHUB_TOKEN`, if set, is used only to raise rate limits and is never exposed). Responses are cached in memory for ten minutes. Clear error states cover unknown username, rate limiting, and accounts with no public repos. Limits, stated in the product too: public repos only, private work is invisible; hackathon detection is a scored heuristic with reasons shown per build; results, prizes, days and money are not on GitHub; commit counts are not fetched per repo, to stay inside rate limits; the repo list is capped at 300 most recently pushed.
