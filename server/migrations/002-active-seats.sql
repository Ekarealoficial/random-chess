CREATE TABLE IF NOT EXISTS active_seats (
 player_id uuid PRIMARY KEY REFERENCES players,
 game_id uuid NOT NULL REFERENCES games
);
INSERT INTO active_seats(player_id,game_id)
 SELECT white_id,id FROM games WHERE NOT finished ON CONFLICT DO NOTHING;
INSERT INTO active_seats(player_id,game_id)
 SELECT black_id,id FROM games WHERE NOT finished ON CONFLICT DO NOTHING;
