# Netlify core proof

## Local PostgreSQL check

Use a local PostgreSQL installation with `pg_config`, `initdb`, and `pg_ctl`. Run from the repository root. The test applies the migration to an empty database and drives the proof handler with a simulated Gateway response.

```bash
BUILT_ANYWAY_PG_BIN="$(pg_config --bindir)"
BUILT_ANYWAY_PG_DIR="$(mktemp -d /tmp/built-anyway-postgres.XXXXXX)"
"$BUILT_ANYWAY_PG_BIN/initdb" -D "$BUILT_ANYWAY_PG_DIR/data" -A trust --no-locale -E UTF8 -U postgres
"$BUILT_ANYWAY_PG_BIN/pg_ctl" -D "$BUILT_ANYWAY_PG_DIR/data" \
  -l "$BUILT_ANYWAY_PG_DIR/postgres.log" -o "-h '' -k $BUILT_ANYWAY_PG_DIR -p 54401" -w start
BUILT_ANYWAY_TEST_DATABASE_URL="postgresql://postgres@localhost:54401/postgres?host=$BUILT_ANYWAY_PG_DIR" \
  npm run test:postgres
"$BUILT_ANYWAY_PG_BIN/pg_ctl" -D "$BUILT_ANYWAY_PG_DIR/data" -m fast -w stop
```

## Christian's Netlify team step

Use Christian's existing Netlify account to create and sign in to a fresh Free credit-based team. Record the team slug. The published proof needs Christian's explicit approval and an authenticated CLI session for that team. [Netlify credit plan FAQ](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/) · [Official Unwrapped rules](https://www.netlify.com/unwrapped/rules/)

## After Christian approves the production proof

1. Select or create the Built Anyway project in the fresh team and copy its project ID. Record the current credits and AI Gateway usage. Netlify's published rate is 15 credits per production deploy plus metered model and Database usage. [Billing FAQ](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/#how-do-credits-work-for-production-deploys-ai-inference-compute-forms-submissions-bandwidth-and-web-requests)
2. Set `BUILT_ANYWAY_SITE_ID` to that project ID in your local shell. Generate a temporary proof credential. Only the SHA-256 hash goes to Netlify as a deploy-scoped environment variable.

   ```bash
   set +x
   export BUILT_ANYWAY_PROOF_TOKEN="$(node -p 'require("node:crypto").randomBytes(32).toString("base64url")')"
   BUILT_ANYWAY_PROOF_TOKEN_HASH="$(node -p 'require("node:crypto").createHash("sha256").update(process.env.BUILT_ANYWAY_PROOF_TOKEN).digest("hex")')"
   npx --yes netlify-cli@27.27.0 deploy --prod --context production \
     --site "$BUILT_ANYWAY_SITE_ID" --env "BUILT_ANYWAY_PROOF_TOKEN_HASH=$BUILT_ANYWAY_PROOF_TOKEN_HASH"
   ```

3. Open the published hello page and check the Database migration in the deploy log. Use the published `netlify.app` origin to run the proof in the same shell.

   ```bash
   npm run proof -- "https://your-site.netlify.app"
   ```

4. Require HTTP `201`, `saved_and_read`, correct fixture totals, a validated report, a Gateway model and request count, and a matching Database row. Inspect the row's `report_json` in the Database dashboard and confirm the AI Gateway credit debit in the team dashboard. A confirmed saved proof can be read again with the same command. It returns HTTP `200` and `already_saved`. Record the application Gateway hostname, model snapshot, API path, and Netlify request ID.
5. If a proof fails, record the status, request ID, and function log stage. Check Gateway usage and the Database for a prior effect before any retry. Record the blocker in `MUSE-STATUS.md` and flag it to Christian. [AI Gateway activation and usage](https://docs.netlify.com/build/ai-gateway/overview/) · [Netlify Database migrations](https://docs.netlify.com/build/data-and-storage/netlify-database/migrations/)
6. Clear the local proof values when finished. The proof page and function are specific to this milestone.

   ```bash
   unset BUILT_ANYWAY_PROOF_TOKEN BUILT_ANYWAY_PROOF_TOKEN_HASH
   ```
