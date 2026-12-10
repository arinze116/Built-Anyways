# Built Anyway

**Your hackathon year, autopsied.**

Built Anyway turns a year of hackathon wins, losses, and unfinished builds into an honest report on what the work is worth now, what to salvage, and whether the next hackathon is worth entering.

The first milestone is a technical proof for Netlify Unwrapped, Track 2, Year in Review. It uses six fictional entries. The product interface starts after the live proof passes.

## How the proof works

1. A Node.js Netlify Function computes the year totals from the entries. It adds money in integer minor units and reports USD and NGN separately. It counts all entries without a submission, including registrations that never became builds. The average uses time spent on submitted entries.
2. Netlify AI Gateway receives the entries, totals, and report schema. One call writes the narrative, findings, and salvage decisions. Invalid output can trigger one repair. The server checks citations against the supplied facts and excludes unsupported numbers from free prose.
3. The function writes the validated report to Netlify Database and reads it back after commit. The migration lives in `netlify/database/migrations/`.

The Gateway candidate is `gpt-4.1-mini`, using the OpenAI Chat Completions `/v1` API through Netlify-managed credentials. Live model availability, the response snapshot, and credit use await the production proof. [Stack decision](docs/adr/0001-netlify-proof-stack.md) · [Netlify AI Gateway](https://docs.netlify.com/build/ai-gateway/overview/)

## Local checks

Use Node.js 22 and npm.

```bash
npm ci --ignore-scripts
npm test
```

The suite covers totals, report validation and retry behavior, and the proof route's access and save behavior. Run the separate PostgreSQL test against a disposable local database by following the proof guide. [Verification guide](docs/core-proof.md)
