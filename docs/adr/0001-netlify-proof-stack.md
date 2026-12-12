# ADR 0001. Netlify Functions and JavaScript for the production proof

**Decision.** Use Node.js 22 ECMAScript modules, the built-in HTTP and test APIs, and the official `@netlify/database` driver. Netlify serves a static hello page and a serverless proof function. A SQL migration defines the saved report table.

**Why.** The production question is whether Netlify injects working Gateway credentials and can apply the report migration. Node matches the documented Functions runtime and shares the totals code with the eventual browser app. The PostgreSQL transaction keeps the proof row consistent if two authorized requests arrive together. [Functions overview](https://docs.netlify.com/build/functions/overview/) · [Netlify Database API](https://docs.netlify.com/build/data-and-storage/netlify-database/api/)

**Alternative considered.** Start with a framework that bundles client and server routes. The proof has one static page and one function. Revisit the client framework when the production proof passes and the entry editor needs routing and render state.

**Model candidate.** OpenAI `gpt-4.1-mini` through Netlify AI Gateway. Netlify lists the model and OpenAI documents strict Structured Outputs. Select the final model after the production run returns a valid report and Netlify shows its usage. [Gateway model list](https://docs.netlify.com/build/ai-gateway/overview/#model-availability) · [OpenAI model reference](https://developers.openai.com/api/docs/models/gpt-4.1-mini)

## Proof time limits and transport

The 12 December diagnostic run returned HTTP 504 in about 30 seconds. Netlify documents a 60-second synchronous execution limit. The stage that produced the 504 is unverified. The proof sets a 27-second deadline with a 10-second Database connection limit and a 20-second shared Gateway limit. This gives the function time to report the active stage when a dependency stalls. The Netlify Database driver supplies its runtime-specific pool. The function configures the pool's documented `connectionTimeoutMillis` option before the first checkout. [Functions limits](https://docs.netlify.com/build/functions/configuration/#default-configuration) · [Database API](https://docs.netlify.com/build/data-and-storage/netlify-database/api/#getdatabase) · [PostgreSQL pool options](https://node-postgres.com/apis/pool)

The proof uses Netlify's documented Bearer-authenticated REST request to the injected OpenAI base URL and checks the origin against the dedicated Gateway URL. Native fetch shares one abort signal across the response and any structured-output repair. The output budget allocates tokens to the narrative and to each salvage row. Local stub tests cover path prefixes, the strict schema, and the cap for the six-entry proof. [Netlify AI Gateway REST API](https://docs.netlify.com/build/ai-gateway/overview/#using-official-rest-apis)
