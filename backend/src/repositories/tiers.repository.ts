import { pool } from "../db";
import { PoolClient } from "pg";
export interface TierAvailability 
{ id: number, name:string, kind: "seated" | "standing", price_cents:number, remaining:number}


export async function getTiersWithAvailability(eventId: number): Promise<TierAvailability[]> {
    const { rows } = await pool.query(`
        select t.id, t.name, t.kind, t.price_cents, CASE WHEN t.kind = 'standing' 
        THEN t.available ELSE COUNT(s.id) FILTER (WHERE s.booking_id IS NULL) END::int as remaining 
         from tiers t left join seats s on s.tier_id = t.id where t.event_id = 1 
         GROUP BY t.id ORDER BY t.price_cents DESC`);   
    return rows;
}

