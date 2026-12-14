import {Pool, PoolClient} from "pg"
import {BookingRow, BookingRowItem} from "../types"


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


export async function  getBookingById(client: PoolClient, id: string): Promise<BookingRow|null>{
    const {rows} = await client.query("SELECT * from bookings WHERE id = $1", [id]);
    const row =  rows[0];
    if (!row) return null;
    return row;
}


/**
 * This  function locks the seats that are selected from here so that other threads cannot use them
 * After being selected from here they are updated in another function 
 * 
 * Concurrency: FOR UPDATE locks the chosen seats for this transaction; SKIP LOCKED makes
 * concurrent buyers skip seats another transaction is holding instead of waiting,
 * so two buyers can never claim the same seat and nobody blocks.
 * @param client 
 * @param tierId 
 * @param quantity 
 * @param bookingId 
 * @returns 
 */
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






export async function insertBookingItem(
  client: PoolClient, bookingId: string, tierId: number, quantity: number, unitPriceCents: number
): Promise<void> {
  await client.query(
    `INSERT INTO booking_items (booking_id, tier_id, quantity, item_price_cents)
     VALUES ($1, $2, $3, $4)`,
    [bookingId, tierId, quantity, unitPriceCents]
  );
}

export async function getBookingItems(client:PoolClient, bookingId: string): Promise<BookingRowItem[]>{
    const {rows} = await client.query(`SELECT * FROM booking_items where booking_id = $1`, [bookingId]);
    return rows;
}


// Concurrency: status='pending' guard — only a live hold can be released. If the sweeper and a
// failed payment race, one UPDATE matches and the other gets 0 rows, so tickets are freed once.
export async function markReleased(client: PoolClient, bookingId: string, state: string): Promise<boolean>{

   const res =  await client.query(`UPDATE bookings set STATUS = $1 WHERE id = $2 AND status='pending' Returning *`, [state, bookingId])  ;  
   return (res.rowCount ?? 0) > 0
}

// Concurrency: confirm only if still pending AND not expired. A payment arriving after the hold
// expired (or after the sweeper released it) updates 0 rows, so it can't confirm freed tickets.
export async function markConfirmed(client: PoolClient, bookingId: string): Promise<boolean>{
   const res =  await client.query(`UPDATE bookings set STATUS = 'confirmed' WHERE id = $1 AND status = 'pending' AND expires_at > now() Returning *`, [ bookingId])  ;  
   return (res.rowCount ?? 0) > 0
}


export async function freeSeats(client:PoolClient, bookingId: string): Promise<number>{

    const res  = await client.query(`UPDATE seats set booking_id = NULL where booking_id = $1 `, [bookingId]) ;
    return res.rowCount ?? 0;
}



export async function findExpiredIds(db: Pool | PoolClient, limit = 100): Promise<string[]> {
  const { rows } = await db.query<{ id: string }>(
    `SELECT id FROM bookings WHERE status = 'pending' AND expires_at < now() LIMIT $1`, [limit]);
  return rows.map(r => r.id);
}