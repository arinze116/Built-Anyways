CREATE TABLE reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  entries_json jsonb NOT NULL,
  totals_json jsonb NOT NULL,
  report_json jsonb NOT NULL,
  next_bet_json jsonb,
  delete_token_hash text NOT NULL CHECK (delete_token_hash ~ '^[0-9a-f]{64}$')
);
