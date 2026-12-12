# System

Built Anyway helps indie builders review the time, money, and work their hackathon year produced. The first milestone proves that a Netlify Function can generate and validate the report through Netlify AI Gateway and persist it in Netlify Database.

| Measure | Value |
| --- | --- |
| User volume, peak requests, read to write ratio | Unknown. Measure after the first production deploy. |
| Entries per report | 1 to 12, product target from the PRD. |
| Gateway calls per run | 1 on success. A second call is reserved for structured output repair. No transport retries. |
| First proof | One run using six fictional entries and one saved report. |
| Saved data | Entry snapshot, computed totals, validated report, optional next bet, hashed delete token. |
| Recovery | Unknown. The proof writes a single new row and makes no changes to existing rows. |

The server computes totals before calling the model. It treats input and model text as data. The published production context and a temporary credential gate access to the proof. A database transaction lock keeps two concurrent requests from running the proof twice. Reusing the credential after a successful save reads the same row.

The gated proof holds a database transaction during inference. It allows 10 seconds to acquire a connection and gives the Gateway up to 20 seconds across the response body and any repair. Gateway work and SQL share a 27-second proof deadline, leaving room for a response ahead of the prior observed timeout. SQL calls also have a five-second client limit. An ambiguous failure after inference may have used credits even if no row was saved. Inspect the deployment logs, the Database, and AI Gateway usage before another attempt. The public autopsy and save routes will run as separate operations.

| Rule | Observable behavior |
| --- | --- |
| `R-PROOF-ACCESS-1` | A preview request or a request without the proof credential reaches neither Netlify Database nor AI Gateway. |
| `R-PROOF-STAGES` | An authorized request logs its request ID at each Database and Gateway milestone. These records contain only the request ID, event, and stage. |
| `R-PROOF-TIMEOUT` | A stalled connection or query has a local timeout. Gateway and SQL work respect the remaining proof deadline. |
| `R-PROOF-IDEMP-1` | A second request after a successful save returns the same row without spending AI credits. A concurrent request receives a conflict while the first request works. |
| `R-PROOF-RYW-1` | A proof counts as saved only after commit and an independent read query. |
| `R-TOTALS-1` | Day counts preserve halves. Money uses integer minor units and stays in its original currency. |
| `R-GATEWAY-IDENTITY` | Use one Gateway identity and reject a mismatched origin before sending entries. |
| `R-GATEWAY-SCHEMA` | Validate the report and its citations before returning it. |
| `R-GATEWAY-RETRY` | Repair invalid output once. Transport and provider failures end the run. |
| `R-GATEWAY-TIMEOUT`, `R-GATEWAY-CAP` | Bound the total inference time, completion tokens, and response bytes. |

The next phase adds browser drafts, the end-user routes, and the read-only sample. Rate limits at the proof path are defined in Netlify Function configuration. Their actual enforcement needs a deployed check. [Netlify Functions rate limiting](https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/)
