import {PoolClient} from "pg"
import {BookingRow} from "../types"

/**
 * 
 * @param userId userId that created the booking
 * @param eventId the event that the booking is of
 * @param idempotencyKey the idempotency key for the booking
 * @returns 
 */
export  async function insertBooking(client: PoolClient, userId: number, eventId: number, idempotencyKey: string, total_cents: number, status: string = "pending"): Promise<BookingRow> {
   const {rows} = await client.query("INSERT INTO bookings (user_id, event_id, idempotency_key, total_cents, status, expires_at) VALUES ($1, $2, $3, $4, $5, now() + interval '15 minutes') RETURNING *", [userId, eventId, idempotencyKey, total_cents, status]);
   return rows[0];
}   

export async function holdSeats(client: PoolClient, tierId: number, quantity: number, bookingId: string): Promise<number> {
    const {rows} = await client.query(`UPDATE seats SET booking_id = $1
                                        WHERE id IN (
                                        SELECT id FROM seats
                                        WHERE tier_id = $2 AND booking_id IS NULL
                                        ORDER BY id
                                        LIMIT $3
                                        FOR UPDATE SKIP LOCKED      -- lock these rows; if another txn has them locked, skip to the next free ones
                                        )
                                        RETURNING id, label`, [bookingId, tierId, quantity]);
    return rows.length;
}


export async  function findBookingByKey(client: PoolClient, idempotencyKey: string): Promise<BookingRow | null> {
    const {rows} = await client.query("SELECT * FROM bookings WHERE idempotency_key = $1", [idempotencyKey]);
    return rows[0] ?? null;
}

export async function decrementStanding(client: PoolClient, tierId: number, quantity: number): Promise<boolean> {
    const {rowCount} = await client.query("UPDATE tiers SET available = available - $1 WHERE id = $2 AND kind = 'standing' AND available >= $1", [quantity, tierId]);
    if (rowCount === 0) {
        return false;
    }
    return true;
}

export interface TierRow{
    id: number;
    name: string;
    kind: "seated" | "standing";
    price_cents: number;
};

export async function getTiersForEvent(client: PoolClient, eventId: number, tierIds: number[]): Promise<TierRow[]> {
    const { rows } = await client.query<TierRow>(
    `SELECT id, name, kind, price_cents
    FROM tiers
    WHERE event_id = $1 AND id = ANY($2::int[])`,
    [eventId, tierIds]          
    );
    return rows;
}


export async function insertBookingItem(
  client: PoolClient, bookingId: string, tierId: number, quantity: number, unitPriceCents: number
): Promise<void> {
  await client.query(
    `INSERT INTO booking_items (booking_id, tier_id, quantity, item_price_cents)
     VALUES ($1, $2, $3, $4)`,
    [bookingId, tierId, quantity, unitPriceCents]
  );
}