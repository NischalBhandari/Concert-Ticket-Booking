# Concert Ticket Booking

This concert booking app allows users to book tickets for three tiers GA, VIP and front row based on the number of tickets available and their price, the payment is simulated for now that can be simulated with either success or failure.

## Prerequisites
- Node.js 20+
- Docker Desktop


## Run locally
```bash

git clone https://github.com/NischalBhandari/Concert-Ticket-Booking.git

cd Concert-Ticket-Booking

```

```bash
docker compose up -d                 # Postgres on localhost:5433 (schema + seed load automatically)

## for backend
cd backend
cp .env.example .env 
## for windows cmd use copy .env.example .env
npm install
npm run dev                          # API on http://localhost:4000

## for frontend
# in another terminal go to frontend folder 
cd frontend
## for windows cmd use copy .env.example .env
npm install
npm run dev                          # UI on http://localhost:5173
```



### Stack
- Frontend: React + TypeScript (Vite)
- Backend: Node.js + TypeScript (Express)
- Database: PostgreSQL, chosen for ACID transactions and row-level locking, which are needed to prevent double-booking



## Architecture

```
┌──────────────┐   HTTP/JSON   ┌──────────────────────────────────┐   SQL    ┌────────────┐
│ React + TS   │ ────────────▶ │ Express API (Node + TS)          │ ───────▶ │ PostgreSQL │
│ (Vite)       │               │  routes → controllers            │          │            │
│useBookingFlow│ ◀──────────── │        → services (transactions) │ ◀─────── │            │
└──────────────┘               │        → repositories (1 query)  │          └────────────┘
                               │  + expiry sweeper (every 30s)    │
                               └──────────────────────────────────┘
```

- **Controllers**: parse/validate the request, map errors to HTTP codes (400/404/409).
- **Services**: own the transaction (BEGIN/COMMIT/ROLLBACK) and business rules.
- **Repositories**: one SQL statement each; they receive the connection from the service, so all queries in a booking run in the same transaction.

### Data model

| Table | Purpose |
|---|---|
| `users` | Mock users (no auth) |
| `events` | The concert |
| `tiers` | VIP / Front Row / GA, price, `kind` = seated or standing, `available` counter for GA |
| `seats` | One row per seat for seated tiers; `booking_id` NULL = free |
| `bookings` | One purchase: status, `idempotency_key` (unique), `expires_at` for holds |
| `booking_items` | Tier + quantity + price snapshot per booking |

**Why two inventory models?**
- **Seated (VIP, Front Row)**: each ticket is a real, distinct seat, so it's a row. `seats.booking_id` is the single source of truth: a seat can only point to one booking, so double-booking a seat is impossible by design.
- **Standing (GA)**: tickets are interchangeable, so a single counter (`available`) is simpler and faster than 3,000 rows. It's decremented with a conditional `UPDATE ... WHERE available >= qty`, so it can never go below zero.


## Booking flow

1. **Hold**: `POST /bookings` (header `Idempotency-Key`) reserves seats / GA tickets for 15 minutes. Status `pending`.
2. **Pay**: `POST /bookings/:id/confirm` with `{ "simulate": "success" | "failure" }`.
   - success → `confirmed`, tickets kept
   - failure → `failed`, tickets released immediately
3. **Abandoned holds**: a sweeper runs every 30s and releases holds past `expires_at` → `expired`.

```mermaid
stateDiagram-v2
  [*] --> pending: create hold
  pending --> confirmed: payment success
  pending --> failed: payment failure
  pending --> expired: hold timed out (sweeper)
  confirmed --> [*]
  failed --> [*]
  expired --> [*]
```
Only `pending` can transition; the other states are final.



## Concurrency and No double booking (Critical)

Double booking happens when two requests both check "is it free ?" before either one takes it
I avoid that gap by making  every check-and-write a single atomic step in postgres

**Seated tiers (VIP, front-row)** : each seat is its own row. The  booking selects free seats with `FOR UPDATE SKIP LOCKED`, which locks them for this transaction. Concurrent buyers donot look for this row and skip them and lock other free seats. A seat stores one `booking_id` so it can never belong to two booking ids

**Standing tier(GA)**: here tickets are interchangeable, so it's one counter. The check and the decrement are atomic and same statement. `UPDATE tiers SET available = available - $qty WHERE id = $1 AND available >= $qty`.
If 0 rows are updated, the tier is sold out and the API returns 409. The counter can't go below 0

**Retries/ double clicks**: each checkout sends an `Idempotency-Key`. It is stored in the table with UNIQUE constraint.
so a repeated request with the same key returns the original booking instead.

**Payments vs expiry**: confirm, fail and expire all use `WHERE status = 'pending'`. If a payment and expiry sweeper hit the same booking at once, only one update matches the other gets 0 rows. 
Everything in a booking runs in one transaction, so any error rolls back and nothing stays held.

**Proof** (with the API running)
```bash
cd backend && npm run test:concurrency

Fires 200 simultaneous bookings at a tier with fewer seats than buyers:


{ created: 98, soldOut: 102, other: [] }   # 98 free VIP seats → exactly 98 sold, 0 oversold
```
Also run against GA (quantity 10 each): sales stop exactly at the limit and `available` never goes negative.

## Scaling to 1 Million DAU(Daily Active Users) / 50k concurrent 

1M DAU and 50k concurrent users (assumption that users make every 1 req every 10 seconds)
this turns out to be 5k req/sec 

- **Stateless api behind a load balancer, scaled horizontally**
    We could use nginx(or k8s) that spreads incoming requests into many copies of the API so that requests are handled by different copies , we could use multiple machines, since the state is not shared in memory and everything is handled by the database this becomes much easier

    Capacity : 1 node  can handle 1-2K req/seconds, for  5k req/s you run 5-10 instances

    Availability: load balancer can check /health if one api crashes traffic goes to other healthy instances

    Stateless: Since the state is not in any instance of the node, any node can handle the request, the node that is available can handle the request for the user

    Connection Pooling: Since multiple api nodes will hit the postgres this will create a flood of connections to the postgres server which can cause issues in processing speed, so we can use PgBouncer which queues small pool of connections as per the capability of the postgres server and it can handle multiple node servers.

- **Read Replication**
    Browsing (events, availability) reads from replicas; holds, confirms and the sweeper write to the primary, using two pooled endpoints. Replica lag can make displayed counts briefly stale but never oversells: the primary's atomic check decides. 

- **Cloudflare**
    For most of the javascript, html and other static content like images and videos (which will be added to the website) we could use cloudflare's CDN feature.

- **Bot protection**
    We could use ratelimits on IPs so that bots are actively shutdown who try to book tickets. This can be done via ratelimit like 5 req/minute limit on certain api like booking api 

- **Redis**
    If our database is having more load than expected then we could usually use InMemory Database like Redis and cache the remaining seats for 1-2 seconds so that the database is given some room to breathe.

- **Queue**
    During a spike, each user is placed in a first-come-first-served queue in Redis and sees
    their position on a waiting page. Users are let into checkout at a rate the system can
    handle. Every queue call returns immediately, so this protects p95 instead of hurting it.
    

## 99.99% availability 

API : For api availability we can use multiple instances load distributed by a load balancer like cloudflare (which itself is replicated). We should also add these api in multiple locations to make sure that downtime in one location does not affect the uptime

Database: Database can be a single point of failure in case of one primary write database so we would use a service like RDS Multi-AZ or Patroni to promote a standby replica to the primary in case of 30-60s of downtime of primary which would be in another zone


Graceful Degradation: In case of issues in Redis, the system falls back to primary db reading 

Monitoring + alerts: monitoring service that gives alerts to admins if any site or any service is down, it would also monitor error rates, p95, replica lag etc.

Backups: Keep regular backup of database in case of failure (because replication can cause issues in all the replicas at once)


## p95 < 500ms

Target is to keep 95% of the request finish under 500ms.
We have conducted some things in here that allows us to reach this target

**Short Transactions and SKIP LOCKED**
a few small indexed statements per transaction when writing and does not hold lock for the whole table and SKIP LOCKED is used so that other requests go to non locked rows

**Indexing**
We are using partial index for requests like booking that are pending which speeds up the lookup time

**Sweeper runs in the background in batches**
Sweeper runs in batches of 100 which is easily handled by the database so it never locks the database when sweeping expired bookings.

**Read Replicas and Caching**
Since majority of the database requests are normally reads in a system so when we have caching using Redis and Multiple Read replicas enabled these handle a spike in usage and horizontal scaling helps us give consistent latency numbers.

**Waiting Rooms**
If the system is unable to handle a spike in users a queue for users could enable us to regulate the entry of users trying to book a ticket

**Timeouts**
Timeouts for database queries could be added so that they fail fast instead of piling up

We could prove these numbers by doing load testing, virtual users and report the p95 

**Payment outside the hold transaction**
Hold and confirm are separate fast requests, so a slow payment provider never holds database locks.



## Global users
- Static frontend served from a CDN (Cloudflare) edge near each user.
- API instances in multiple regions; read replicas per region for browsing.
- Bookings for an event go to that event's primary region, keeping one source of truth;
  users far away pay a little extra latency only on the hold/confirm calls.
- Times stored in UTC (`timestamptz`), shown in the user's local time.

## Trade-offs

We have taken some design decisions when building this system.

**SEATS FOR VIP AND Front Row VS  GA**
Seats and row locking were used for VIP and Front Row in anticipation of future feature of per seat booking where like in movie ticket booking each seat also has the location in it. Since GA is standing and does not have any specific seat assigned to it, it does not make sense to hold a seat for it, all of the GA tickets are interchangeable. Hence two different booking mechanisms for standing and seating categories

**Postgres locking vs Redis**
All inventory checks and locks happen in Postgres (`SKIP LOCKED`, conditional `UPDATE`), so there is a single durable, ACID source of truth and nothing to keep in sync. Redis-based locking/counters would take load off the database, but an in-memory store can lose data on failover, and syncing it back to Postgres adds a new way to double-book.
The cost is that every booking hits the primary database, which is the write bottleneck at very large scale (mitigated by the waiting room, and sharding by event if needed).


**15 Minute hold**
Since payments can take time after booking we are providing 15 minute of time, this creates an issue that even if somebody with no intention of paying can book a ticket and hold it for 15 minutes but that is a price we have to pay so that real payers can take the time to pay via payment providers

**NO Auth / Mock Users**
Since the scope did not ask for any authentication and said that it could be mocked hence a simple user selection has been provided. The API are not secure, we would add JWT authentication which would then send a token and that could provide the authentication and real userId

**Simulated Payments**
Since the scope asked to simulate payment and not use a real payment provider hence payments are also mocked as success and failure. The tradeoff is that real payment providers provide webhook which is not implemented here.

**Booking Items**
Since price of any ticket can change over time to keep the history of payment of each ticket booking_items table has been added so that each booking's information can be used for future upgrades. The tradeoff is that it causes slight data duplication.


## Latency Tests

**VIP burst (seat rows + SKIP LOCKED):** 200 concurrent buyers → 50 booked, 150 sold out,
0 double-booked; p50 470 ms, p95 572 ms (single instance, pg pool of 10, all requests at the same instant).


## Load & latency tests
All runs: single API instance + Postgres in Docker on a laptop (load generator on the same machine), pg pool of 10.

**Reads** (`npx autocannon -c 100 -d 20 http://localhost:4000/events/1/tiers`):
p50 27 ms, p97.5 194 ms (so p95 < 194 ms), p99 224 ms; ~1.7k req/s average (35k requests in 20s).

**Booking burst** (`npm run test:concurrency`; all requests fired at the same instant, single API
instance + Postgres on a laptop, pg pool of 20; single run, latency varies ±100 ms between runs):

| Tier | Buyers × qty | Stock | Booked | Sold out | Remaining | p50 / p95 |
|---|---|---|---|---|---|---|
| VIP (seat rows + SKIP LOCKED) | 200 × 2 | 100 | 50 | 150 | 0 | 565 / 687 ms |
| GA (conditional UPDATE) | 400 × 10 | 3,000 | 300 | 100 | 0 | 745 / 1016 ms |

This is a deliberate worst case: every request arrives in the same millisecond, so latency is mostly
queueing for a DB connection (doubling the pool from 10 to 20 roughly halved it). In normal traffic,
reads measured p95 < 194 ms, and in production the waiting room admits bookings at a rate each instance
can serve within 500 ms.


## Future improvements
- Real auth (JWT) instead of the mock `X-User-Id` header
- Real payment provider with webhooks (confirm on webhook, not on a client call)
- Seat map so users can pick specific seats (the seat-row model already supports it)
- Waiting room + Redis cache for hot on-sales; rate limiting per user and IP
- Read/write pool split (replicas + PgBouncer), DB statement timeouts
- Automated tests (unit + the concurrency test in CI) and k6 load tests against staging
- Ticket emails / QR codes; admin page to create events and tiers