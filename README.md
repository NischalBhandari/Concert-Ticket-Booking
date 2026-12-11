# Concert Ticket Booking

### Quick Start:
Start postgres: 
    ```bash
        docker compose up -d
    ```




### Stack
- Frontend: React + TypeScript (Vite)
- Backend: Node.js + TypeScript (Express)
- Database: PostgreSQL, chosen for ACID transactions and row-level locking, which are needed to prevent double-booking


### Data model
- **events**: one row per concert, so the same venue can host many shows.
- **users**: mocked, with a name only. Auth is out of scope per the brief.
- **tiers**: VIP, Front Row, GA per event...