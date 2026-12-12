# Module contracts

| Module | Owns | Boundary behavior |
| --- | --- | --- |
| `src/year.mjs` | Fictional fixture and deterministic totals | Accepts one to twelve canonical entries. Produces per-currency spent, prize, and net totals without rounding across currencies. |
| `src/autopsy.mjs` | Gateway transport and report validation | Accepts canonical entries and computed totals. Shares one deadline across the REST request, response body, and any repair. Emits a validated report and sanitized Gateway metadata, or a classified failure. |
| `netlify/functions/core-proof.mjs`, `src/core-proof.mjs` | Published production proof route and operation | Authorizes `POST /api/core-proof`, logs each stage with the request ID, and budgets the Database and Gateway work. Returns the committed report pulled from Netlify Database. |
| `netlify/database/migrations/0001_create_reports.sql` | Saved report schema | The unique slug resolves the shareable record. Database access uses parameterized values. |
| `scripts/check-core-proof.mjs` | One production proof request | Accepts an HTTPS Netlify site origin and a proof credential in the process environment. It sends one request and returns sanitized evidence. |
