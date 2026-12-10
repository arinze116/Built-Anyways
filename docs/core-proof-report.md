# Local core proof completion report

## Requested

Read Muse's review and the PRD. Finish and commit the local proof, append the phase status, and hand off the fresh Netlify team step to Christian.

## Implemented

Commit `55532d7` adds a technical hello page, a gated Netlify Function, a saved-report migration, and a proof runner. The function computes totals from six fictional entries, checks the Gateway's structured report, and reads the committed row back from PostgreSQL. A repeated proof credential reads the existing row. The README and proof guide record the stack, data rules, and production checks. [Proof guide](core-proof.md)

## Tested

| Command or check | Evidence |
| --- | --- |
| `npm ci --ignore-scripts --no-audit --no-fund` | Installed 19 packages using `package-lock.json`. |
| `npm test` | 16 passed, 0 failed, 0 skipped. |
| `npm run test:postgres` with a disposable PostgreSQL 16.15 cluster | 1 passed. The driver applied the migration, returned HTTP `409` during a concurrent proof, then read one committed row with one simulated inference call. |
| `zipFunctions()` from `@netlify/zip-it-and-ship-it@16.7.0` and `unzip -tq` | `nodejs22.x POST /api/core-proof`. The built manifest contains two requests per 60 seconds by IP and domain. ZIP integrity passed. |
| `node --check`, `git diff --cached --check`, em dash and credential signature scans | Passed for the staged implementation. |

### RED and GREEN evidence

The totals and proof faults were injected in temporary copies of the source. The Gateway tests first ran against an adapter without the guards. Both runs used `node --test --experimental-test-isolation=none --test-reporter=spec` with the affected test files. The checked-in source contains the fixed behavior.

| Rule and test | Fault injected | Actual RED excerpt | Actual GREEN excerpt |
| --- | --- | --- | --- |
| `R-TOTALS-1` totals preserve half days, outcomes and separate currency ledgers | Routed both currencies to USD. | `+ NGN: 0`, `+ USD: 9012.35` | `✔ totals preserve half days, outcomes and separate currency ledgers` |
| `R-PROOF-ACCESS-1` preview deploys and wrong credentials reach neither service | Removed the published production guard. | `201 !== 404` | `✔ preview deploys and wrong credentials reach neither service` |
| `R-PROOF-IDEMP-1` an in-flight proof conflicts and a saved proof replays without inference | Ignored the transaction lock result. | `the second call must stop before inference`, `201 !== 409` | `✔ an in-flight proof conflicts and a saved proof replays without inference` |
| `R-PROOF-RYW-1` the proof reports success only after the committed row is read | Replaced `COMMIT` with `SELECT 1`. | `success requires a committed read-back`, `503 !== 201` | `✔ the proof reports success only after the committed row is read` |
| `R-GATEWAY-IDENTITY` stops before fetching if the configured provider is outside the injected gateway origin | Allowed a mismatched origin. | `a mismatched provider must receive zero requests`, `1 !== 0` | `✔ R-GATEWAY-IDENTITY stops before fetching if the configured provider is outside the injected gateway origin` |
| `R-GATEWAY-SCHEMA` drops a finding when none of its citations match a source fact | Accepted an unsupported evidence quote. | `+ 'Fabricated customer'` | `✔ R-GATEWAY-SCHEMA drops a finding when none of its citations match a source fact` |
| `R-GATEWAY-RETRY` repairs malformed JSON once without replaying the invalid output as input | Disabled the one allowed repair. | `one invalid first attempt permits only one repair call`, `1 !== 2` | `✔ R-GATEWAY-RETRY repairs malformed JSON once without replaying the invalid output as input` |
| `R-GATEWAY-TIMEOUT` aborts a slow request within the configured budget without retrying | Omitted the abort signal. | `the stalled request must be aborted before it can finish`, `false !== true` | `✔ R-GATEWAY-TIMEOUT aborts a slow request within the configured budget without retrying` |
| `R-GATEWAY-CAP` rejects a provider envelope larger than the response byte budget | Omitted the byte limit. | `Missing expected rejection.` | `✔ R-GATEWAY-CAP rejects a provider envelope larger than the response byte budget` |

```text
ℹ tests 16
ℹ pass 16
ℹ fail 0
✔ the Netlify Database driver migrates PostgreSQL and reads one committed proof
ℹ tests 1
ℹ pass 1
ℹ fail 0
```

## Passed

| Item | Status | Evidence |
| --- | --- | --- |
| Local inference contract | Passed | Provider transport was simulated. Contract tests cover evidence, schema, retry, deadline, and bounds. |
| Local report persistence | Passed | Real PostgreSQL with the Netlify Database package. Migration and committed read-back passed. |
| Local function packaging | Passed | Netlify's bundler discovered the v2 function, route, runtime, and rate rule. |
| Fresh Free credit-based Netlify team | Blocked | Christian owns team creation and sign-in. |
| Production Gateway, Database, and usage | Pending | Fresh-team deploy and the live probe are required. |
| Entry editor, report UI, and judge flow | Pending | The PRD requires the production proof first. |

## Failed

`git pull` reached GitHub and failed authentication. The implementation is committed on the local feature branch. `org_task.py start` reported eight existing organisation memory lint errors, so no organisation task record was opened. The local verification commands passed after the isolated PostgreSQL socket ran with the required access.

## Incomplete and not verified

The application provider is Netlify AI Gateway, with OpenAI `gpt-4.1-mini` as the candidate. The adapter uses `OPENAI_BASE_URL` with the injected `NETLIFY_AI_GATEWAY_URL` origin and `NETLIFY_AI_GATEWAY_KEY`. The documented provider API is OpenAI Chat Completions `/v1/chat/completions`. The effective production hostname, model snapshot, structured response, metered inference, migration, runtime rate limit, and row in Netlify Database need a live check. [Netlify AI Gateway documentation](https://docs.netlify.com/build/ai-gateway/overview/)

The proof accepts a fixed fixture. Entry field validation is required before a user-facing route accepts entries. In the product, label `did_not_submit` as "Entries without a submission" because it includes registrations that never became builds. The model can still make an unsupported claim in plain words. Inspect the generated prose as part of the live proof.

## Risks

The gated proof holds a database transaction across a Gateway call for up to the 45-second model budget. Inference could use credits before a write fails. Check the function log, Database, and usage before a retry. The user-facing save should start after report generation finishes.

## Next step

Christian creates or signs in to the fresh Free credit-based Netlify team and shares the team slug. After Christian approves the production proof, record the credit baseline, deploy the proof, run it once, and reconcile its saved row and AI Gateway usage. [Proof guide](core-proof.md)

## Scorecard evidence

| Criterion | Evidence |
| --- | --- |
| Engineering | Fault-injection results, 16 passing unit tests, a PostgreSQL integration test, and a valid Netlify function archive. |
| Design | Product UI and breakpoint checks are pending the production proof. |
| Branding | Built Anyway is used in the README and hello page. The report refers to a fictional sample builder. |
| Video | Demo recording and frame review are pending a live report. |
| Research | Official rules confirm Track 2, the eligible services, and the deadline and freeze. Netlify docs confirm Gateway activation after a production deploy. [Rules](https://www.netlify.com/unwrapped/rules/) · [Gateway](https://docs.netlify.com/build/ai-gateway/overview/) |
| Productivity | Local code, tests, and handoff are committed before the production team step. |
| Memory | Core and cited records were read. Proposed record below. |

## Retrospective and proposed memory update

Testing with the official database driver exposed the only host dependency of the local round trip. Using Netlify's bundler then verified that the rate limit and route appear in the deploy artifact. Credit usage and the production identity still require the approved deploy.

```bash
python3 /home/ubuntu/organisation/tools/orgmem.py add --type fact \
  --title 'Built Anyway Netlify core proof verified locally' \
  --authority verified --confidence verified --stability temporary \
  --source 'Built Anyway commit 55532d7 and docs/core-proof-report.md' \
  --body 'The local Built Anyway proof passed 16 unit tests, one PostgreSQL integration test, and Netlify function packaging. Production Gateway, credit usage, and Database remain pending the fresh-team handoff. Review after production proof.'
```
