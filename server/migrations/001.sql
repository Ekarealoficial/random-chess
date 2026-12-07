CREATE TABLE IF NOT EXISTS players (
 id uuid PRIMARY KEY, secret_hash text UNIQUE NOT NULL, profile jsonb NOT NULL
);
CREATE TABLE IF NOT EXISTS games (
 id uuid PRIMARY KEY, white_id uuid NOT NULL REFERENCES players, black_id uuid NOT NULL REFERENCES players,
 state jsonb NOT NULL, finished boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (white_id <> black_id)
);
CREATE INDEX IF NOT EXISTS games_white ON games(white_id,created_at DESC);
CREATE INDEX IF NOT EXISTS games_black ON games(black_id,created_at DESC);
CREATE INDEX IF NOT EXISTS games_active ON games(finished) WHERE NOT finished;
