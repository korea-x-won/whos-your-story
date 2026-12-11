CREATE TABLE IF NOT EXISTS answer_totals (
  language TEXT NOT NULL CHECK (language IN ('ja', 'ko', 'en')),
  character_version TEXT NOT NULL CHECK (character_version IN ('male', 'female')),
  question_id TEXT NOT NULL,
  answer INTEGER NOT NULL CHECK (answer IN (0, 1)),
  total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (language, character_version, question_id, answer)
);

CREATE TABLE IF NOT EXISTS result_totals (
  language TEXT NOT NULL CHECK (language IN ('ja', 'ko', 'en')),
  character_version TEXT NOT NULL CHECK (character_version IN ('male', 'female')),
  result_id TEXT NOT NULL CHECK (result_id IN ('r10', 'r15', 'r20', 'r25', 'r30', 'r35', 'r40', 'r45')),
  total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (language, character_version, result_id)
);

CREATE TABLE IF NOT EXISTS route_totals (
  language TEXT NOT NULL CHECK (language IN ('ja', 'ko', 'en')),
  character_version TEXT NOT NULL CHECK (character_version IN ('male', 'female')),
  result_id TEXT NOT NULL CHECK (result_id IN ('r10', 'r15', 'r20', 'r25', 'r30', 'r35', 'r40', 'r45')),
  route_key TEXT NOT NULL,
  total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (language, character_version, result_id, route_key)
);

CREATE INDEX IF NOT EXISTS route_totals_by_count ON route_totals(total DESC);

CREATE TABLE IF NOT EXISTS context_totals (
  dimension TEXT NOT NULL CHECK (dimension IN ('country','region','os','device','day')),
  bucket TEXT NOT NULL,
  language TEXT NOT NULL CHECK (language IN ('ja','ko','en')),
  result_id TEXT NOT NULL CHECK (result_id IN ('r10','r15','r20','r25','r30','r35','r40','r45')),
  total INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
  PRIMARY KEY (dimension, bucket, language, result_id)
);
