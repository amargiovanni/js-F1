-- Dati della parte online. "player" è l'impronta SHA-256 dell'identificativo casuale del browser.
CREATE TABLE ghosts (id TEXT PRIMARY KEY, player TEXT NOT NULL, time_ms INTEGER NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL);
CREATE TABLE daily (day TEXT NOT NULL, player TEXT NOT NULL, attempts INTEGER NOT NULL, open INTEGER NOT NULL, best_ms INTEGER, PRIMARY KEY (day, player));
CREATE TABLE leagues (code TEXT PRIMARY KEY, created INTEGER NOT NULL);
CREATE TABLE league_times (code TEXT NOT NULL, week TEXT NOT NULL, player TEXT NOT NULL, best_ms INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY (code, week, player));
CREATE INDEX ghosts_player ON ghosts (player);
CREATE INDEX ghosts_created ON ghosts (created);
CREATE INDEX daily_player ON daily (player);
CREATE INDEX league_times_player ON league_times (player);
