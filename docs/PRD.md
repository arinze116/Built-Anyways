# Built Anyway - Product Requirements Document

Version: 1.0
Date: 10 December 2026
Owner: Christian Arinze
Event: Netlify Unwrapped, Track 2, Year in Review
Featured primitive: Netlify AI Gateway
Supporting primitive: Netlify Database, for saved reports
Submission deadline: Monday 14 December 2026, 11:59pm PT, which is Tuesday 15 December 2026, 08:59 WAT
Status: Ready to build. Nothing is registered or submitted without Christian's explicit approval.

## 1. Name and positioning

### Project name

**Built Anyway**

Subtitle: **Your hackathon year, autopsied.**

One line description for the submission form and showcase:

> Built Anyway turns a year of hackathon wins, losses, and unfinished builds into an honest report on what the work is worth now, what to salvage, and whether the next hackathon is worth entering.

### Why this name

- It says the emotional truth in two words. The user lost, or nearly won, or did not submit, and still built something.
- It is hopeful without lying. It does not pretend losing was secretly winning.
- A judge gets it before reading any explanation.
- It works after the hackathon as a product name, a content series, and client proof.
- "Hackathon Autopsy" stays inside the product as the name of the report itself, where the sharper word helps. The product name stays warm, the report name stays honest.

### Names considered and rejected

- Hackathon Autopsy: clear and memorable, but cold as a product name and slightly medical.
- Almost Won: punchy, but it centres the loss and excludes people who did not submit.
- Lost But Shipped: honest, but longer and less ownable.
- The Losing Season: good writing title, weak product name.
- Postmortem: accurate, generic, and already used by many tools.

## 2. Summary

Built Anyway is a Year in Review app for indie builders who entered hackathons in 2026.

Most year in review tools celebrate. They count commits, streaks, and wins, and they quietly skip the entries that went nowhere. Built Anyway does the opposite job. The builder enters the hackathons they tried this year, what they built, how many days it cost, what it cost in money, and what actually happened. The app then produces an Autopsy Report with four parts:

1. The honest totals. Entries, submissions, placements, days spent, money in, money out, and how many builds are still live.
2. The pattern. What kept repeating across the year, shown with evidence from the builder's own entries, not generic advice.
3. The salvage plan. For each project, a clear call: keep it alive, turn it into client proof, archive it, or kill it, with one next action that takes two hours or less.
4. The next bet. A simple expected value check for the next hackathon the builder is considering, ending in one of three verdicts: enter, skip, or enter only if named conditions are met.

The act moment is the report itself. The builder does not get a chat answer. They get a saved, shareable report page with a verdict stamp, a salvage table, copyable proof bullets, and a markdown download they can keep.

Netlify AI Gateway powers the core. It reads the full set of entries, finds patterns across them, writes the narrative, and makes the salvage calls. Deterministic code computes every number. The model never invents a total, a prize, a user count, or a result.

## 3. Problem

Hackathon builders, especially solo and early career builders, keep entering events with no honest record of what the year cost them.

The pain shows up in four ways:

- Time blindness. A builder remembers the excitement of each event and forgets that three events ate five weeks.
- False accounting. A loss feels like total failure, even when the build is live, reusable, or good client proof. A small win feels like validation, even when it cost ten days.
- Repeated mistakes. The same pattern runs again: entering a huge field for a tiny prize, building something that only makes sense if it wins, polishing before the core works, or stacking deadlines.
- No decision rule for the next one. The next shiny event arrives and the builder decides on hope, not numbers.

Existing tools do not solve this. GitHub Wrapped style tools count activity. Spreadsheet trackers record entries but make no judgement. Generic AI chat can reflect, but it has no structure, no saved report, and no guardrails against invented numbers.

## 4. Target users

### Primary user

A solo indie builder or freelancer who entered at least two hackathons in 2026, submitted some of them, placed in few or none, and is deciding whether to keep doing this in 2027.

Named example: Christian. He has built many hackathon projects, some submitted and lost, and he now judges events by expected value, field size, and cost in time and energy. This product is built for that exact decision.

### Secondary users

- A builder with one big loss who wants to know if the project is worth saving.
- A freelancer who wants to turn hackathon builds into honest client proof.
- A small team lead reviewing a year of experiments before planning the next quarter.

### Not the user

- Event organisers looking for judging or registration tools.
- Builders who want a celebration card with no hard truths.
- Anyone needing financial, tax, or legal advice. The expected value check is a planning aid, not a prediction.

## 5. Goals

### Product goals

1. Give a builder a complete, honest picture of their hackathon year in under five minutes of input.
2. Turn losses into assets with a concrete salvage call for every project.
3. Give the builder a repeatable rule for the next event, based on numbers they can see and challenge.
4. Produce a report worth sharing, because the honesty is the point.

### Hackathon goals

Netlify Unwrapped judging is equal thirds: Creativity, Use of the primitive, and Polish, after a pass or fail screen for theme fit and meaningful primitive use.

- Creativity: be the one Year in Review entry that does not celebrate. The contrast is the idea.
- Use of primitive: AI Gateway must be load-bearing. Remove it and there is no pattern finding, no narrative, and no salvage judgement. A screenshot or Loom of the Gateway powered report generation goes on the submission form.
- Polish: a judge with no login, on a phone, must reach a finished sample report in under 30 seconds and understand it without instructions.

### Post-hackathon goals

- Keep the app live through 31 December 2026 at minimum, as the rules require, and keep it alive after that as client proof.
- Use Christian's own report, if he chooses to publish it, as a build in public post and a proof of honest product thinking for clients.
- Learn whether builders will pay for, or return for, a decision tool. No payment feature in version 1.

## 6. Non-goals for version 1

- No accounts, login, or passwords. Judges must not need credentials.
- No GitHub login or private data access. Public links are pasted by the user only.
- No scraping of hackathon platforms. The user enters their own record.
- No payments, subscriptions, or prize handling.
- No social feed, comments, likes, or leaderboard.
- No team collaboration. One builder, one report.
- No claim that the expected value check predicts winning. It prices the bet, nothing more.
- No medical, mental health, or therapy framing. The tone is honest and warm, never clinical about the person.

## 7. Core user journey

The complete journey is seven steps. Every step must work on a phone first.

1. Land. The first screen says what it is in one line, shows a finished sample report stamp, and offers two clear actions: "Autopsy my year" and "See a sample report".
2. Add entries. The builder adds each hackathon with a short form, or loads the sample year to try it. Drafts save automatically in the browser so a refresh loses nothing.
3. Check the totals. Before any AI runs, the app shows the plain totals it computed: entries, submitted, placed, days, money spent, money won, still live. The builder can fix mistakes here.
4. Run the autopsy. One button sends the structured entries to a server function, which calls Netlify AI Gateway once and returns a structured report.
5. Read the verdict. The report opens with a stamp verdict and a short narrative, then the pattern findings with evidence, then the salvage table.
6. Price the next bet. The builder enters the next event they are considering. The app computes expected value in plain sight and gives an enter, skip, or conditional verdict.
7. Keep it. The builder saves the report to get a shareable link, copies proof bullets for a portfolio or LinkedIn, and downloads the full report as markdown.

If the builder does nothing else, step 5 alone must feel worth it.

## 8. Functional requirements

### 8.1 Landing and sample

- FR-1: The home page states the name, subtitle, one line description, and the two actions above, with no login wall.
- FR-2: A preloaded sample report is one tap away and needs no AI call, so judges always see a finished report even if credits run low.
- FR-3: The sample is clearly labelled as a sample builder. It must not present invented results as Christian's real record.
- FR-4: The home page names the featured primitive in plain words: "The autopsy is written through Netlify AI Gateway. Every number is computed in code, never invented by the model."

### 8.2 Entry capture

Each hackathon entry has these fields:

- Event name, required.
- Month, required, chosen from a list. Exact dates are not required.
- What you built, required, one or two lines.
- Days spent, required, number, halves allowed.
- Money spent, optional, number with currency choice of USD or NGN. Default zero.
- Result, required, one of: Won, Placed, Submitted, did not place, Built, did not submit, Registered, did not build.
- Prize won, optional, number and currency. Default zero.
- Still live, required, yes or no, with optional live URL.
- Repo URL, optional.
- What it gave you, optional, short text. Examples: users, a client, a skill, a reusable component, nothing yet.
- Hardest lesson, optional, short text.
- Would you enter this event again, optional, yes, no, or only if it changes.

Rules:

- FR-5: Minimum one entry, maximum twelve entries per report. The form explains the cap in plain words.
- FR-6: Add, edit, duplicate, and delete entries. Deleting asks for confirmation only when the entry has content.
- FR-7: Drafts autosave to browser storage on every change and restore on reload.
- FR-8: A "Load sample year" action fills six sample entries so a judge can run the full flow without typing.
- FR-9: Validation is inline and specific. No silent failures, no generic error banners for field mistakes.
- FR-10: Money is never converted between currencies silently. Totals are shown per currency. If the user mixes currencies, the report shows both lines and says so.

### 8.3 Honest totals, computed in code

- FR-11: The app computes, in deterministic code only: total entries, submitted count, placed or won count, did not submit count, total days, total money spent per currency, total prize money per currency, net money per currency, live builds count, and average days per submitted entry.
- FR-12: Placement rate is shown as a plain fraction with its base, for example "1 of 5 submitted entries placed", never as a bare percentage with no base.
- FR-13: These computed totals are passed to the model as facts. The model is instructed to use them exactly and never recompute or round them differently.
- FR-14: A totals check screen appears before the autopsy runs, so the user owns the numbers.

### 8.4 The autopsy, powered by Netlify AI Gateway

- FR-15: One structured AI Gateway call per autopsy run. No chain of hidden calls. This keeps cost predictable and makes the primitive use easy to show on the submission form.
- FR-16: The server function sends the structured entries and computed totals, and requests structured JSON back with the exact fields in section 10. Free text outside the schema is rejected and retried once, then a clear error is shown with the draft preserved.
- FR-17: The report contains: a verdict stamp line, a three chapter narrative, two to four pattern findings each with evidence, a salvage call per project, five proof bullets, and one rule for next year written in the builder's voice.
- FR-18: Every pattern finding must cite at least one entry by name as evidence. A finding with no evidence is dropped by validation code before display.
- FR-19: The model must not invent employers, clients, revenue, users, prizes, placements, or metrics. If the user did not provide it, the report cannot claim it. This rule is in the prompt and checked in validation where practical.
- FR-20: Tone rules are in the prompt: honest, warm, lightly funny, no mocking, no empty praise, no therapy language, plain everyday words, no em dash character.
- FR-21: Loading state shows what is happening in plain steps, for example "Reading your year", "Looking for the pattern", "Making the salvage calls". No fake progress percentages.
- FR-22: If the Gateway call fails, the user keeps their entries, sees a plain explanation, and can retry. The sample report remains available.

### 8.5 Salvage plan

- FR-23: Each project gets exactly one call: Keep alive, Turn into client proof, Archive with pride, or Kill it kindly.
- FR-24: Each call has a one line reason tied to that entry's facts, and one next action sized at two hours or less.
- FR-25: "Kill it kindly" must say what to keep from the project, such as a component, a write-up, or a lesson, so killing never means the work was worthless.

### 8.6 Next bet calculator

Inputs: event name, total prize pool, number of prizes, expected number of entrants or teams, days it will cost, entry cost if any, and an optional value for one day of the builder's time.

- FR-26: The calculator shows its working in plain sight. Chance of a prize is prizes divided by entrants, shown as a fraction and a percentage. Expected prize value is that chance multiplied by the average prize, and the app must state that real prizes are uneven, so this is a rough price for the bet, not a forecast.
- FR-27: Time cost is days multiplied by the optional day value. If no day value is given, time is shown in days only and never priced silently.
- FR-28: Verdict logic is deterministic code, not model judgement. Enter when expected value clears time and entry cost with room to spare and the build has value if it loses. Skip when the field is huge, the prize is small, and the build only makes sense if it wins. Conditional otherwise, with the conditions listed from the inputs, such as a smaller track, a reusable build, or a hard day cap.
- FR-29: Two questions are always asked and shown in the verdict: "Is it free to build?" and "Is the build worth having if it wins nothing?" A no to either pushes the verdict toward skip or conditional, and the report says why.
- FR-30: Preset examples are provided with honest labels, for example a small niche event and a huge open event, so judges see the contrast fast. Presets are labelled as examples, not live event data.

### 8.7 Save, share, and export

- FR-31: Saving a report stores it in Netlify Database and returns a shareable link with an unguessable slug. No account needed.
- FR-32: The saved page shows the full report and a clear note that it was generated with Built Anyway. It does not show the builder's email or any private field, because none is collected.
- FR-33: Copy buttons for the proof bullets, the one rule for next year, and a short share post written from the report facts.
- FR-34: Markdown download of the full report, including totals, findings, salvage table, and next bet working.
- FR-35: A delete action for a saved report, available from the save confirmation screen with the delete link shown once and explained plainly.

### 8.8 Guardrails and abuse protection

- FR-36: Server side rate limiting per IP for autopsy runs and saves, with a plain message when hit.
- FR-37: Input length caps on every text field, enforced on the server as well as the client.
- FR-38: No personal data collection beyond what the user types into entries. No analytics that fingerprint users. If basic page counts are used, they must not collect entry content.
- FR-39: The app must stay publicly accessible and free to use through 31 December 2026, with no install and no payment, per the event rules.

## 9. Screens

1. Home. Name, subtitle, one line, two actions, a small sample verdict stamp, and the primitive note.
2. Your year. Entry list with add, edit, delete, sample load, and running totals that update as entries change.
3. Totals check. The computed totals in large plain numbers, with edit links back to entries, and the Run the autopsy button.
4. Report. Verdict stamp, narrative chapters, pattern findings with evidence, salvage table, proof bullets, one rule for next year, save and export actions.
5. Next bet. Calculator inputs, shown working, verdict with conditions. Reachable from the report and from home, because some users will come only for this.
6. Saved report. The shareable read only version.
7. Sample report. The preloaded finished report, clearly labelled.

Navigation is a simple top bar with Home, Your year, Next bet, and Sample. No hamburger menu needed at this size.

## 10. AI Gateway contract

### Request

The server function builds one request containing:

- The computed totals object, marked as facts to use exactly.
- The entries array, with only the fields the user provided.
- Instructions covering role, tone, honesty rules, evidence rules, and the output schema.

### Response schema

```json
{
  "verdict_stamp": "string, six words or fewer",
  "verdict_line": "string, one honest sentence",
  "chapters": [
    { "title": "string", "body": "string, 60 to 110 words" }
  ],
  "patterns": [
    {
      "title": "string",
      "finding": "string",
      "evidence": ["entry name plus the fact that supports it"],
      "cost": "string, what this pattern cost in days or chances"
    }
  ],
  "salvage": [
    {
      "event_name": "string, must match an entry",
      "call": "Keep alive | Turn into client proof | Archive with pride | Kill it kindly",
      "reason": "string",
      "next_action": "string, two hours or less",
      "keep_this": "string, required when call is Kill it kindly"
    }
  ],
  "proof_bullets": ["five strings, each grounded in entry facts"],
  "one_rule": "string, a rule for next year in the builder voice",
  "share_post": "string, short, honest, no invented numbers"
}
```

Exactly three chapters. Two to four patterns. One salvage row per entry. Exactly five proof bullets.

### Validation in code

- Parse JSON strictly. Retry once on parse failure with a repair instruction.
- Check chapter count, pattern count, salvage coverage against entry names, and proof bullet count.
- Reject or strip any pattern with empty evidence.
- Scan output for the em dash character and replace it before display.
- Check that any number in the narrative that matches a totals field matches it exactly. Where a mismatch is found, prefer showing the computed totals prominently and log the mismatch for review. Do not silently edit the narrative numbers without a rule.
- Cap output length so a runaway response cannot break the page or burn credits.

### Model choice

Use a model available through Netlify AI Gateway that supports structured JSON output reliably. The exact model is chosen during the core proof step on a real production deploy, based on what the Gateway offers on the credit based plan, and recorded in the repo readme. No external API keys are used. That is the point of the primitive, and the submission proof shows it.

## 11. Data model

Netlify Database holds saved reports only. Drafts live in the browser.

Table: reports

- id, primary key.
- slug, unique, unguessable, indexed.
- created_at, timestamp.
- entries_json, the entries as submitted.
- totals_json, the computed totals.
- report_json, the validated model output.
- next_bet_json, nullable, the calculator inputs and verdict if run before saving.
- delete_token_hash, hash of the one time delete token shown to the creator.

No user table. No email column. Nothing to leak that the user did not choose to save.

## 12. Design direction

The look is a case file meets a lab report. It must not look like a generic AI tool.

- Background: warm paper off white for the report, deep ink black for the home hero. True black where black is used, not grey.
- Type: a strong editorial serif for headlines and verdicts, a clean sans for interface text, and a mono font for labels, totals, and stamps.
- Accent: one stamp red, used only for the verdict stamp, the run button, and warnings. No gradients. No purple. No glass effects.
- Report pages look like a filed document: ruled lines, numbered findings, evidence quoted in mono, and a rotated verdict stamp.
- Salvage calls are shown as stamped labels, each with its own plain colour and text label, never colour alone.
- Mobile first. Every screen works at phone width with no sideways scrolling. Tables become stacked labelled rows on small screens.
- Delight comes from the writing and the stamp moment, not animation. One small stamp animation when the report lands is enough, and it must respect reduced motion settings.

### Accessibility

- Colour contrast meets WCAG 2.2 AA for all text.
- Every form field has a visible label. Errors are text, linked to the field, not colour only.
- Full keyboard path through entry capture, run, and report.
- Focus is visible at all times.
- The verdict stamp text is real text, readable by screen readers, not only an image.
- Reduced motion is respected.

## 13. Technical plan

- Framework: a single web app deployed on Netlify, chosen for fast build and clean server functions. The repo readme records the choice and why.
- Server functions: autopsy run, save report, read report, delete report. All secrets and Gateway access stay server side.
- Featured primitive proof: the autopsy function calls Netlify AI Gateway with no external API key. The submission form gets a screenshot or Loom showing the report generation and the Gateway usage, plus one clear line on how the primitive powers the core.
- Database: Netlify Database for saved reports, with migrations committed in the repo so the primitive use is auditable.
- Credit based plan: use a fresh Netlify team on a credit based plan. Do not switch an existing legacy team, because that switch is permanent.
- Credit safety: one AI call per run, capped output, rate limits, and a preloaded sample that needs no call. If free credits run out, the sample and calculator still work, and the rules protect eligibility for a credit pause, but the aim is to never need that protection.
- Repo: public, with a readme covering what it is, how the primitive is used, how numbers are computed, and how to run it. Code link is optional for submission, but providing it helps the pass or fail screen trust the primitive use.

## 14. Build plan

Today is Thursday 10 December 2026, late evening WAT. Paper vs Real is due the same day Netlify closes, so this build must finish early and freeze.

- Fri 11 Dec, core proof first. Fresh Netlify team, deploy a hello page to production, wire AI Gateway in a server function, run one real structured call with sample entries, confirm credits debit as expected, and wire Netlify Database with one save and read. If the primitive fails in production, stop and re-scope the same day. No UI built on hope.
- Sat 12 Dec, complete journey. Entry capture with autosave, totals in code, autopsy run, report screen, sample report. End of day: a stranger can go from home to finished report on a phone.
- Sun 13 Dec, completeness then polish. Next bet calculator, save and share, markdown export, copy buttons, accessibility pass, de-slop design pass, error states, rate limits. Record the Loom or take the screenshot for primitive proof. Submit early with Christian's approval, then freeze production deploys.
- Mon 14 Dec, buffer only. No new features. Fix only a blocker that stops judging. Remember the freeze rule: no production deploys after the deadline until winners are announced on 18 December, or the entry risks disqualification.
- Tue 15 Dec, 08:59 WAT, deadline. The app stays live and untouched through judging and through 31 December.

## 15. Testing and acceptance

### Acceptance criteria

- A judge with no login reaches the sample report in one tap and understands the product in under 30 seconds.
- A new user adds three entries on a phone, sees correct totals, runs the autopsy, and gets a report where every salvage row matches an entry and every pattern cites evidence.
- Totals are correct in tests covering mixed currencies, zero entries blocked, twelve entry cap, halves of days, and did not submit results.
- The next bet calculator shows correct working for the two presets and for a hand checked case.
- A saved report link opens the same report in a private browser window. Delete removes it.
- AI failure, rate limit, and invalid output states show plain messages and preserve the draft.
- No em dash character appears anywhere in the interface or generated report.
- Keyboard only completion of the full journey is possible. Contrast checks pass.

### Test types

- Unit tests for totals, placement rate, expected value, and verdict logic.
- Contract tests for AI output validation using recorded sample responses, including a broken one.
- One end to end pass on a real phone width and one on desktop, logged out.
- A cold judge test: give the live link to someone who has not seen it and watch where they hesitate.

## 16. Risks and mitigations

- Year in Review is crowded. Mitigation: the anti-celebration angle is in the name, the first screen, and the sample. If a judge reads one line, it must not sound like Wrapped.
- The model invents a number or a client. Mitigation: numbers computed in code, facts passed in, evidence required, validation checks, and a visible note on how numbers are handled.
- AI Gateway setup eats the build window. Mitigation: core proof on day one in production, before UI. Re-scope the same day if it fails.
- Credits run out during judging. Mitigation: one capped call per run, rate limits, sample needs no call, calculator needs no call.
- Tone lands wrong and feels like mockery. Mitigation: tone rules in the prompt, sample written and reviewed by Christian, and salvage calls that always name what to keep.
- Deadline collision with Paper vs Real. Mitigation: finish and submit on 13 December, freeze, and treat 14 December as buffer only. Skipping Netlify remains an allowed decision if Paper vs Real needs the time.
- Saved reports expose something private. Mitigation: no accounts, no email, unguessable slugs, delete token, and a plain warning before saving that the link can be opened by anyone who has it.

## 17. Success metrics

For the hackathon:

- Passes the pass or fail screen on theme fit and primitive use.
- A judge can describe the product back in one sentence after one visit.
- The sample report gets opened and the autopsy gets run by real visitors during judging week, within credit limits.

After the hackathon:

- Christian publishes his own report or a build in public post, if he chooses.
- At least a few builders save and share reports without being asked.
- The app becomes a client proof piece: a live product with honest numbers, a clear user, and a decision tool inside it.
- A clear answer, within a month, on whether to grow it, keep it as proof, or archive it with pride, using its own salvage logic.

## 18. Submission checklist

- Live Netlify URL, public, free, no login, works logged out on a phone.
- Theme: Year in Review. Primitive: Netlify AI Gateway.
- One line description from section 1.
- Screenshot or Loom showing the primitive in action, plus one clear line on how it powers the core.
- Netlify team slug from the fresh credit based team.
- Code repo URL, public, readme complete.
- No test credentials needed, because there is no login. State that plainly if the form asks.
- Submit early on 13 December, only with Christian's approval. Then freeze production until 18 December.
- Keep the app live through 31 December 2026.

## 19. Open decisions for Christian

1. Name: Built Anyway, with Hackathon Autopsy as the report name. Confirm or change before the repo is created, because the name goes in the URL, readme, and submission.
2. Sample builder: use a clearly labelled fictional sample, or Christian's real year with his approval on every number. Recommendation: fictional sample for judges, real report only if Christian wants to publish it.
3. Day value in the calculator: leave optional with no default, so the app never prices a person's time silently. Recommendation: keep optional.
4. Share post tone: honest and lightly funny, written from report facts only. Confirm before launch, because it carries the user's name when they post it.

## 20. One rule for this build

Never build something that only makes sense if it wins. Built Anyway passes that test. Win or lose, Christian ends the week with a live decision tool, an honest record of his hackathon year, proof bullets he can use with clients, and a rule for the next event that protects his time.
