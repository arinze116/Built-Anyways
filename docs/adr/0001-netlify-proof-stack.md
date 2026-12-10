# ADR 0001. Netlify Functions and JavaScript for the production proof

**Decision.** Use Node.js 22 ECMAScript modules, the built-in HTTP and test APIs, and the official `@netlify/database` driver. Netlify serves a static hello page and a serverless proof function. A SQL migration defines the saved report table.

**Why.** The production question is whether Netlify injects working Gateway credentials and can apply the report migration. Node matches the documented Functions runtime and shares the totals code with the eventual browser app. The PostgreSQL transaction keeps the proof row consistent if two authorized requests arrive together. [Functions overview](https://docs.netlify.com/build/functions/overview/) · [Netlify Database API](https://docs.netlify.com/build/data-and-storage/netlify-database/api/)

**Alternative considered.** Start with a framework that bundles client and server routes. The proof has one static page and one function. Revisit the client framework when the production proof passes and the entry editor needs routing and render state.

**Model candidate.** OpenAI `gpt-4.1-mini` through Netlify AI Gateway. Netlify lists the model and OpenAI documents strict Structured Outputs. Select the final model after the production run returns a valid report and Netlify shows its usage. [Gateway model list](https://docs.netlify.com/build/ai-gateway/overview/#model-availability) · [OpenAI model reference](https://developers.openai.com/api/docs/models/gpt-4.1-mini)
