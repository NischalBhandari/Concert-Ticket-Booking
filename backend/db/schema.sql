CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL
);

CREATE TABLE events (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    start_time TIMESTAMPTZ  NOT NULL,
    end_time TIMESTAMPTZ  NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE tiers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    price_cents INTEGER NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('seated', 'standing')),
    event_id INT NOT NULL REFERENCES events(id),
    -- nullable for seated tiers
    capacity INT,
    available INT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(event_id, name),
    CHECK ((kind = 'seated' AND capacity IS NULL AND available IS NULL) OR 
    ( kind = 'standing' AND  capacity IS NOT NULL AND available BETWEEN 0 AND capacity))
);


CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id INT NOT NULL REFERENCES users(id),
    event_id INT NOT NULL REFERENCES events(id),
    idempotency_key TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'cancelled', 'expired', 'failed')),
    total_cents INTEGER NOT NULL,
    expires_at TIMESTAMPTZ  NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()

);

CREATE TABLE seats (
    id SERIAL PRIMARY KEY,
    tier_id INT NOT NULL REFERENCES tiers(id),
    label TEXT NOT NULL,
    booking_id UUID REFERENCES bookings(id),
    UNIQUE (tier_id, label)
);

CREATE TABLE booking_items(
    id SERIAL PRIMARY KEY,
    booking_id UUID NOT NULL REFERENCES bookings(id),
    item_price_cents INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK(quantity > 0),
    tier_id INT NOT NULL REFERENCES tiers(id),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (booking_id, tier_id)
);

CREATE INDEX seats_free_idx ON seats (tier_id) WHERE booking_id IS NULL;

CREATE INDEX bookings_pending_expiry_idx ON bookings (expires_at) WHERE status = 'pending';


--- SEED DATA ---

INSERT INTO users (name) VALUES
  ('Alice (US)'),
  ('Bikash (Nepal)'),
  ('Chen (Singapore)');


INSERT INTO events (name, description, start_time, end_time) VALUES
  ('Winter Rock Night', 'Live concert', '2027-01-15 19:00+05:45', '2027-01-15 23:00+05:45');

INSERT INTO tiers (event_id, name, price_cents, kind, capacity, available) VALUES
  (1, 'VIP',       10000, 'seated',   NULL, NULL),
  (1, 'Front Row',  5000, 'seated',   NULL, NULL),
  (1, 'GA',         1000, 'standing', 3000, 3000);

INSERT INTO seats (tier_id, label)
SELECT 1, 'VIP-' || lpad(g::text, 3, '0') FROM generate_series(1, 100) g;


INSERT INTO seats (tier_id, label)
SELECT 2, 'FR-' || lpad(g::text, 3, '0') FROM generate_series(1, 500) g;

