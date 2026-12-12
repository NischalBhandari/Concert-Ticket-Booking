import {pool} from "../db";
import { BookingItemInput } from "../types";
import * as repo from "../repositories/bookings.repository";

export class SoldOutError extends Error {}
export class NotFoundError extends Error {}


export async function createBooking(userId:number, eventId: number, key:string, items:BookingItemInput[]){
    
    const client = await pool.connect();

    try{
        const existing = await repo.findBookingByKey(client, key);
        if (existing) return { booking: existing, replayed: true };

        const sorted = [...items].sort((a, b) => a.tierId - b.tierId);
        await client.query("BEGIN");

        const tiers = await repo.getTiersForEvent(client, eventId, sorted.map(i => i.tierId));

        if (tiers.length !== sorted.length) {
            throw new NotFoundError("invalid tierId");
        }

        const total = sorted.reduce((sum, item) => sum + tiers.find(t => t.id === item.tierId)!.price_cents * item.quantity, 0);
        const booking = await repo.insertBooking(client, userId, eventId, key, total);

        for (const item of sorted) {
            const tier = tiers.find(t => t.id === item.tierId)!;
            if(tier.kind === "seated") {
                // lock the free seats up 

                const held = await repo.holdSeats(client, tier.id, item.quantity, booking.id);
                if (held < item.quantity){
                    throw new SoldOutError(`not enough ${tier.name} seats available`);
                }
            }
            else{
                const ok = await repo.decrementStanding(client, tier.id, item.quantity);
                if (!ok) {
                    throw new SoldOutError(`not enough ${tier.name} tickets available`);
                }
            }
        await repo.insertBookingItem(client, booking.id, tier.id, item.quantity, tier.price_cents);

        }
        await client.query("COMMIT");
        return { booking, replayed: false };    
    }
    catch (error:any) {
        await client.query("ROLLBACK");
        if (error.code === "23505") {
            const winner = await repo.findBookingByKey(client, key);
            if (winner) return { booking: winner, replayed: true };
        }
        throw error;
    }
    finally {
        client.release();
    }
}