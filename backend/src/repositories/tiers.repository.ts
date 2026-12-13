import { pool } from "../db";
import { Pool, PoolClient } from "pg";
import { TierRow } from "../types";
export interface TierAvailability 
{ id: number, name:string, kind: "seated" | "standing", price_cents:number, remaining:number}


export async function getTiersWithAvailability(eventId: number): Promise<TierAvailability[]> {
    const { rows } = await pool.query(`
        select t.id, t.name, t.kind, t.price_cents, CASE WHEN t.kind = 'standing' 
        THEN t.available ELSE COUNT(s.id) FILTER (WHERE s.booking_id IS NULL) END::int as remaining 
         from tiers t left join seats s on s.tier_id = t.id where t.event_id = $1 
         GROUP BY t.id ORDER BY t.price_cents DESC`,[eventId]);   
    return rows;
}


/**
 * This decrements the number of available avaialble tickets
 * @param client 
 * @param tierId 
 * @param quantity 
 * @returns 
 */
export async function decrementStanding(client: PoolClient, tierId: number, quantity: number): Promise<boolean> {
    const {rowCount} = await client.query("UPDATE tiers SET available = available - $1 WHERE id = $2 AND kind = 'standing' AND available >= $1", [quantity, tierId]);
    if (rowCount === 0) {
        return false;
    }
    return true;
}

export async function incrementStanding(client:PoolClient, bookingId: string){
    const res = await client.query("Update tiers SET available = available + bi.quantity FROM booking_items bi WHERE bi.booking_id = $1  AND bi.tier_id = tiers.id AND kind = 'standing' ", [ bookingId]);
    return res.rowCount ?? 0;
}


/**
 * This function gives the number of tiers based on the number of passed tierIds, used as basic check
 * to see  if the tierIds passed on by the frontend is valid for the event or not
 * @param client 
 * @param eventId 
 * @param tierIds 
 * @returns 
 */
export async function getTiersForEvent(client: PoolClient, eventId: number, tierIds: number[]): Promise<TierRow[]> {
    const { rows } = await client.query<TierRow>(
    `SELECT id, name, kind, price_cents
    FROM tiers
    WHERE event_id = $1 AND id = ANY($2::int[])`,
    [eventId, tierIds]          
    );
    return rows;
}