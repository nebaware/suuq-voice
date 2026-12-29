-- Suuq Voice - D1 (SQLite at the edge) production schema.
-- The MVP demo runs on the stateless Memory+KV store (src/core/store.js).
-- This schema is the deployment path: same entities as the ERD in the SDLC blueprint.
-- Apply with: npx wrangler d1 execute suuq-db --file schema.sql

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,           -- stable id (telegram id or agent handle)
  handle        TEXT UNIQUE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL,              -- seller | buyer | driver | agent | admin
  lang          TEXT NOT NULL DEFAULT 'am', -- en | am | orm | som
  consent_voice TEXT,                       -- ISO timestamp of voice-processing consent, NULL until given
  banned        INTEGER NOT NULL DEFAULT 0,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS listings (
  id              TEXT PRIMARY KEY,         -- LST-0001
  seller_id       TEXT NOT NULL REFERENCES users(id),
  product_code    TEXT NOT NULL,            -- dictionary key: mango, banana, ...
  quantity        REAL NOT NULL,
  unit            TEXT NOT NULL,            -- kg | box
  unit_price_birr REAL NOT NULL,
  location        TEXT NOT NULL,            -- market id: ashewa | taiwan | kefira
  status          TEXT NOT NULL,            -- draft | active | expired | sold | banned
  lang_source     TEXT NOT NULL,
  title_en        TEXT, title_am TEXT, title_orm TEXT, title_som TEXT,
  provenance      TEXT,                     -- JSON: voice fixture id, extractor, prompt version, confirmedBy
  price_flag      TEXT,                     -- NULL | out_of_range
  expires_at      TEXT,
  created_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id             TEXT PRIMARY KEY,          -- ORD-0001
  listing_id     TEXT NOT NULL REFERENCES listings(id),
  buyer_id       TEXT NOT NULL REFERENCES users(id),
  quantity       REAL NOT NULL,
  total_birr     REAL NOT NULL,
  status         TEXT NOT NULL,             -- state machine: reserved | paid | awaiting_pickup | dispatched | delivered | rated | cancelled | expired | failed | refunded
  method         TEXT,                      -- telebirr_mock | cash
  lock_expires_at TEXT,                     -- 60-minute reservation lock
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payments (
  id           TEXT PRIMARY KEY,
  order_id     TEXT NOT NULL REFERENCES orders(id),
  provider     TEXT NOT NULL,
  provider_ref TEXT UNIQUE,
  amount_birr  REAL NOT NULL,
  status       TEXT NOT NULL,               -- session_open | paid | failed
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS receipts (
  id         TEXT PRIMARY KEY,              -- SV-20261204-0001
  order_id   TEXT NOT NULL UNIQUE REFERENCES orders(id),
  body       TEXT NOT NULL,                 -- JSON snapshot: items, parties, amounts
  issued_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS deliveries (
  id          TEXT PRIMARY KEY,             -- TRP-0001 (a trip can bundle several orders)
  driver_id   TEXT NOT NULL REFERENCES users(id),
  order_ids   TEXT NOT NULL,                -- JSON array
  pickup_zone TEXT NOT NULL,
  drop_zone   TEXT NOT NULL,
  fee_birr    REAL NOT NULL,
  status      TEXT NOT NULL,                -- dispatched | picked_up | delivered | failed
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ledger_entries (   -- append-only, hash-chained (tamper-evident)
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  ts         TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  order_id   TEXT,
  type       TEXT NOT NULL,                 -- order_reserved | order_paid | delivery_fee | cash_confirmed | refund
  amount_birr REAL,
  payload    TEXT,
  prev_hash  TEXT NOT NULL,
  hash       TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id  TEXT NOT NULL REFERENCES orders(id),
  author_id TEXT NOT NULL,
  target_id TEXT NOT NULL,
  rating    INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment   TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_events (     -- who / what / when / on-behalf-of
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ts          TEXT NOT NULL,
  actor_id    TEXT NOT NULL,
  on_behalf_of TEXT,
  action      TEXT NOT NULL,
  detail      TEXT
);
