-- Jazz knowledge base schema (SQLite).
-- Dates are stored as ISO-8601 text: 'YYYY-MM-DD', or 'YYYY-MM' / 'YYYY' when only partly known.

CREATE TABLE IF NOT EXISTS musician (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    name               TEXT NOT NULL,
    primary_instrument TEXT NOT NULL,
    other_instruments  TEXT,
    birth_date         TEXT,
    death_date         TEXT,
    birth_place        TEXT,
    bio                TEXT
);

CREATE TABLE IF NOT EXISTS band (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT NOT NULL,
    formed_year    INTEGER,
    disbanded_year INTEGER,
    style          TEXT,
    origin         TEXT,
    description    TEXT
);

CREATE TABLE IF NOT EXISTS album (
    id                 INTEGER PRIMARY KEY AUTOINCREMENT,
    title              TEXT NOT NULL,
    release_date       TEXT,
    recorded           TEXT,
    label              TEXT,
    band_id            INTEGER REFERENCES band (id) ON DELETE SET NULL,
    leader_musician_id INTEGER REFERENCES musician (id) ON DELETE SET NULL,
    description        TEXT
);

-- A jazz festival or a well-known venue.
CREATE TABLE IF NOT EXISTS venue (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    name         TEXT NOT NULL,
    kind         TEXT NOT NULL CHECK (kind IN ('FESTIVAL', 'VENUE')),
    city         TEXT,
    country      TEXT,
    founded_year INTEGER,
    description  TEXT
);

CREATE TABLE IF NOT EXISTS band_member (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    band_id     INTEGER NOT NULL REFERENCES band (id) ON DELETE CASCADE,
    musician_id INTEGER NOT NULL REFERENCES musician (id) ON DELETE CASCADE,
    role        TEXT,
    start_year  INTEGER,
    end_year    INTEGER
);

CREATE TABLE IF NOT EXISTS album_credit (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    album_id    INTEGER NOT NULL REFERENCES album (id) ON DELETE CASCADE,
    musician_id INTEGER NOT NULL REFERENCES musician (id) ON DELETE CASCADE,
    instrument  TEXT
);

-- A dated performance at a festival or venue, optionally by a named band.
CREATE TABLE IF NOT EXISTS performance (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    venue_id         INTEGER NOT NULL REFERENCES venue (id) ON DELETE CASCADE,
    performance_date TEXT NOT NULL,
    title            TEXT,
    band_id          INTEGER REFERENCES band (id) ON DELETE SET NULL,
    notes            TEXT
);

CREATE TABLE IF NOT EXISTS performance_musician (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    performance_id INTEGER NOT NULL REFERENCES performance (id) ON DELETE CASCADE,
    musician_id    INTEGER NOT NULL REFERENCES musician (id) ON DELETE CASCADE,
    instrument     TEXT
);
