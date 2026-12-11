CREATE TABLE runs (
  id TEXT PRIMARY KEY NOT NULL,
  player TEXT NOT NULL,
  started_at INTEGER NOT NULL,
  finished_at INTEGER,
  time_ms INTEGER,
  score INTEGER
);
--> statement-breakpoint
CREATE INDEX runs_player_best ON runs (player, score DESC, time_ms ASC) WHERE finished_at IS NOT NULL;
--> statement-breakpoint
CREATE INDEX runs_active_expiry ON runs (started_at) WHERE finished_at IS NULL;
