ALTER TABLE runs ADD COLUMN game_version TEXT NOT NULL DEFAULT 'legacy';
--> statement-breakpoint
CREATE INDEX runs_game_version_finished ON runs (game_version, player, score DESC, time_ms ASC) WHERE finished_at IS NOT NULL;
