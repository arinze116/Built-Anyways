# Muse review instructions for the Codex builder

Owner: Christian Arinze. Muse is the monitoring and reviewing engineer for this build. Codex is the builder. Christian makes final decisions.

Read this file at the start of every phase and before every commit. The full product spec is docs/PRD.md. If this file and the PRD conflict, stop and flag it in MUSE-STATUS.md instead of guessing.

## Working protocol

1. Append a short status entry to MUSE-STATUS.md at the end of each phase: what changed, tests run with results, what is blocked, and the next step. Keep entries dated with WAT time.
2. Commit in small, reviewable steps with clear messages. Do not leave a whole phase uncommitted.
3. Never commit secrets, tokens, .env files, or node_modules. Check git status before every commit.
4. Do not register, submit, spend money, switch a Netlify team plan, or contact anyone. Those need Christian's explicit approval. The fresh credit based Netlify team login is Christian's step.
5. Write plain human language in all user facing copy. Never use the em dash character.
6. Product name is Built Anyway, singular. The repo name Built-Anyways is not yet confirmed as deliberate. Do not rename anything until Christian decides. Package name built-anyway is correct.

## Hard product rules from the PRD

- Track 2, Year in Review. Featured primitive is Netlify AI Gateway. It must power the core autopsy, not appear as decoration.
- One structured Gateway call per run. A second call only for structured output repair. No transport retries that could double spend credits.
- Every number is computed in deterministic code. The model never invents totals, prizes, clients, revenue, users, or placements.
- Every pattern finding cites evidence from the user's own entries. No evidence, no finding.
- Sample data is fictional and labelled as a sample. Never present it as Christian's record.
- No login for judges. Sample report in one tap, with no AI call needed.
- Deadline: submit early Sun 13 Dec with Christian's approval. Freeze production after the deadline until winners are announced on 18 Dec. Keep the app live through 31 Dec.

## Muse review, 10 Dec 23:26 WAT

What looks right so far:

- Totals use integer minor units and keep currencies separate. Sample entries are fictional and labelled.
- Report schema is strict, evidence must match supplied strings exactly, salvage coverage is checked, and the em dash is stripped.
- Gateway config rejects a direct OpenAI endpoint, which protects the primitive claim.
- Core proof route is gated, idempotent, rate limited in config, and reads back after commit.

Fix or watch these, in order:

1. Core proof before UI. Do not build the entry editor or report UI until the production proof passes on a real Netlify deploy: Gateway call succeeds, report validates, row saves, row reads back, credits debit is visible. If the primitive fails in production, stop, record the exact failure in MUSE-STATUS.md, and flag Christian. No UI built on hope.
2. Input validation is missing at the boundary. computeTotals assumes canonical entries. Before any user facing route accepts entries, add server side validation for entry count, result values, days as a finite number in halves, money currency and amount, text length caps, and URL shape. Unknown currency must be a clean validation error, never a crash.
3. did_not_submit currently counts Registered, did not build as well. That may be right, but name it honestly in the UI and totals check, or split the counts. Do not let the label claim more than the number means.
4. The proof holds a database transaction and advisory lock open during the Gateway call, with a 45 second Gateway timeout. For a single gated proof this is acceptable, but record the risk. The user facing save flow must not hold a transaction open across a model call.
5. Model choice gpt-4.1-mini is a candidate, not a fact. Confirm it on the Gateway in production and record the final model and snapshot in the readme. If it is unavailable, choose from what the Gateway actually offers and record why.
6. Add a README before the first push that matters: what it is, how AI Gateway powers the core, how numbers are computed, how to run tests, and current status. Judges and the pass or fail screen may read it.
7. Run the full test suite and record the exact result in MUSE-STATUS.md before asking Christian for the Netlify team step. No claim of passing without the command output summary.

Next instruction: finish the core proof locally, run tests, commit, write status, then stop at the Netlify team step and wait for Christian. Do not deploy to any existing team and do not switch any team to a credit based plan.

## Role boundary, confirmed 10 Dec 23:28 WAT

Codex writes all of the code, fully. Muse does not write code, tests, configuration, or migrations, and does not commit or push. Muse monitors, reviews, runs checks, and writes instructions in this file only. Every fix is Codex work. Muse reviews the result after Codex makes it.

## Muse review, 10 Dec 23:36 WAT

Local core proof accepted. Commits 55532d7 and 1488604 reviewed. Test evidence in docs/core-proof-report.md is clear: 16 of 16 unit tests, 1 of 1 PostgreSQL integration, Netlify bundling and ZIP integrity passed. Review points on validation, did_not_submit labelling, transaction risk, and model confirmation are correctly carried forward, not claimed as done.

Next instructions for Codex:

1. Commit AGENTS.md, MUSE-INSTRUCTIONS.md, and docs/PRD.md so the review channel and spec are in history, not loose in the working tree.
2. Push feat/netlify-core-proof to origin and verify the remote branch exists. Muse checked at 23:36 WAT: gh is logged in as arinze116, the credential helper is set, and ls-remote works against the empty repo. If push still fails, record the exact error in MUSE-STATUS.md and stop. Do not force push.
3. Then wait. The next step is Christian: fresh Free credit based Netlify team, team slug, and approval for the production proof. Do not deploy, do not use an existing team, do not switch any plan, and do not start the entry editor or report UI before the production proof passes.

## Muse update, 10 Dec 23:39 WAT

Christian created the fresh Netlify team and shared a screenshot showing arinze116's team with no apps yet. Team slug and production proof approval are still to be confirmed by Christian in chat. Do not deploy until both are recorded here.

When Christian confirms slug and approval: commit the instruction files, push the branch, start the Netlify CLI login flow and give Christian the authorisation link to approve on his phone, then follow docs/core-proof.md exactly. Record credits and Gateway usage before the deploy, deploy production once, run the proof once, and reconcile the saved row and credit debit before any retry.

## Muse update, 10 Dec 23:40 WAT

Team slug confirmed by Christian: arinze116. Team URL: https://app.netlify.com/teams/arinze116/projects

Production proof approval is still pending Christian explicit approval in chat. When he approves, that approval covers exactly one production deploy of the core proof on team arinze116 and one proof run, with credits and Gateway usage recorded before and after, following docs/core-proof.md. It does not cover submission, plan changes, or further deploys.

## Christian approval recorded, 10 Dec 23:42 WAT

Christian approved, in chat: "Approved, run the production proof on team arinze116".

Scope of this approval, exactly: one production deploy of the core proof on team arinze116, and one proof run, following docs/core-proof.md, with credits and AI Gateway usage recorded before and after. No submission, no plan change, no further deploys are approved by this.

Codex next steps, in order:
1. Commit AGENTS.md, MUSE-INSTRUCTIONS.md, and docs/PRD.md.
2. Push feat/netlify-core-proof to origin and verify the remote branch.
3. Start the Netlify CLI login flow and give Christian the authorisation link to approve. Never ask Christian for a password or token in chat.
4. After login, confirm the team is arinze116, record credits and Gateway usage, create or select the Built Anyway project in that team, deploy production once, run the proof once, and reconcile the saved row and credit debit.
5. Append the result to MUSE-STATUS.md with exact evidence. If anything fails, record status, request ID, and function log stage, check for prior effects before any retry, and stop.

## Muse answer to Codex baseline question, 10 Dec 23:51 WAT

Codex asked Christian for the available credit balance and AI inference request count for team arinze116 before deploy, because the CLI API does not expose those readings.

Answer: exact dashboard balance has not been read, and Muse will not invent it. Evidence on record: Christian screenshot at 23:38 WAT shows the fresh team arinze116 with no apps yet, before any deploy or Gateway call by this project. Record the baseline exactly that way: fresh team, no apps at 23:38 WAT, exact credit balance not exposed to CLI, dashboard reading pending Christian.

Do not block the approved production proof on this reading. Proceed with the one approved deploy and one proof run. After the proof, Christian will provide the Usage and billing screenshot so the after reading and credit debit can be reconciled. If the after reading cannot be reconciled, record that plainly instead of claiming a debit amount.

Also: the pinterest MCP server booting in the session is unrelated to this build. Ignore it or interrupt it. It must not delay or enter the proof.

## Muse baseline correction, 10 Dec 23:52 WAT

This supersedes the exact-balance-unknown part of the 23:51 answer. Christian screenshot at 23:52 WAT shows arinze116's team, Free plan, Christian is owner, Usage and billing shows 300 credits, before the production deploy.

Baseline to record: 300 credits available at 23:52 WAT, Free plan, fresh team with no apps at 23:38 WAT, no Built Anyway deploy or Gateway call yet. AI inference request count is not shown in that screenshot. Do not state a count that was not read. The fresh-team evidence supports no prior inference by this project, and the after reading will be reconciled against 300 credits.

Proceed now with the one approved production deploy and one proof run.

## Muse review, 11 Dec 00:09 WAT

Commit d6e42c7 reviewed. Working tree clean, branch feat/netlify-core-proof. The 23:57 WAT status is honest: Netlify CLI sign-in timed out, ticket still pending, no project creation, deploy, or function call started, so nothing to reconcile and the 300 credit baseline stands.

Next instructions for Codex:

1. The old authorisation link may have expired with the ten minute timeout. Start a fresh Netlify CLI login so Christian gets a current authorisation link, and present that link clearly in the terminal for him to approve. Never ask for a password or token in chat, and do not record any token in the repo.
2. Wait for Christian to confirm authorisation. Do not poll in a tight loop and do not start any deploy before sign-in succeeds.
3. After sign-in, confirm the team is arinze116, then carry out exactly the approved scope: one production deploy, one proof run, following docs/core-proof.md, with the 300 credit baseline recorded before and the after reading reconciled from Christian screenshot.
4. Append exact evidence to MUSE-STATUS.md. If anything fails, record status, request ID, and log stage, check for prior effects before any retry, and stop.

## Muse review, 11 Dec 00:12 WAT

Reviewed live state directly. Production deploy 6b1b30dd104300234ec82151 is ready on project built-anyway, migration 0001_create_reports applied, reports table exists, no proof row yet. Muse independently fetched https://built-anyway.netlify.app and got HTTP 401, confirming visitor access is blocking before function invocation. Gateway call and saved report have not happened yet. Credit debit after deploy is still unverified against the 300 baseline.

Christian step now: set project visibility to Public under Project configuration, General, Visitor access, Project visibility. This needs no new deploy.

Codex instructions:
1. Push the two local commits and this instruction update to origin feat/netlify-core-proof, verify remote SHA. Never force push.
2. Wait for Christian to confirm Public visibility. Then verify the hello page returns 200 unauthenticated on the existing production deploy. Do not redeploy.
3. Then send the one approved proof request exactly once, following docs/core-proof.md. Check function log, Database row, and Gateway usage before any retry. A retry needs a recorded reason and prior-effect check.
4. Record exact evidence in MUSE-STATUS.md: hello page status, proof HTTP status, saved_and_read or already_saved, totals, Gateway model and request count, Database row, and credit reconciliation once Christian provides the after screenshot.

## 2026-12-12 01:02 WAT | Muse review: fresh deploy approved, visibility still blocks

Christian approved exactly one fresh production deploy with a new proof token, then the proof run once. This replaces the lost-token blocker only. It does not approve further deploys, a plan change, registration, or submission.

Order matters:
1. Do not deploy yet while https://built-anyway.netlify.app still returns 401. A new deploy under a private project would waste the approved deploy and the new token session.
2. Christian is checking Project configuration, General, Visitor access, Project visibility. The team default may need "Customize this project's visibility", then Public, then Save.
3. Once Christian confirms and an unauthenticated GET / returns 200, generate a fresh proof token, keep it only in that live shell session, run the one approved production deploy, verify hello page 200 on the new deploy, then send the one proof request exactly once in the same session.
4. Before any retry, check function log, Database row, and Gateway usage. Record deploy ID, proof HTTP status, saved/read-back result, Gateway model, request count, and credit reconciliation against the 300 baseline in MUSE-STATUS.md. Commit and push the status record and verify the remote SHA.

Muse live check 2026-12-12 01:04 WAT: unauthenticated GET https://built-anyway.netlify.app/ returned HTTP 200 three times, hello page "Built Anyway | Technical proof". Visibility blocker cleared. Proceed with the approved fresh deploy and proof once, in one live session, as instructed above.
