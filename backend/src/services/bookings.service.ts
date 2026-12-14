import {pool} from "../db";
import { BookingItemInput, BookingRow } from "../types";
import * as repo from "../repositories/bookings.repository";
import * as tierRepo from '../repositories/tiers.repository';

export class SoldOutError extends Error {}
export class NotFoundError extends Error {}
export class ConflictError extends Error {}
export class CannotReleaseError extends Error {}


export async function createBooking(userId:number, eventId: number, key:string, items:BookingItemInput[]){
    
    const client = await pool.connect();

    try{
        const existing = await repo.findBookingByKey(client, key);
        if (existing) return { booking: existing, replayed: true };

        // Concurrency: lock tiers in a consistent order (by tierId) so two multi-tier bookings
        // can't each hold one lock and wait on the other (deadlock).
        const sorted = [...items].sort((a, b) => a.tierId - b.tierId);
        await client.query("BEGIN");

        const tiers = await tierRepo.getTiersForEvent(client, eventId, sorted.map(i => i.tierId));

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
                const ok = await tierRepo.decrementStanding(client, tier.id, item.quantity);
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
    // Idempotency: bookings.idempotency_key is UNIQUE. If a retry/double-click with the same key
    // races us, the insert fails with 23505 (unique violation); we roll back and return the
    // original booking instead of creating a duplicate.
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


export async function paymentDone(bookingId: string){
    const client = await pool.connect();
    try{
        await client.query("BEGIN");
        let ok = await repo.markConfirmed(client, bookingId);

        let booking = await repo.getBookingById(client, bookingId);
        if(!booking){
            throw new NotFoundError("No booking with this id");
        }
        if (!ok) throw new ConflictError(`booking is ${booking.status}`);
        await client.query("COMMIT");
        return booking

    }
    catch(err: any){
        await client.query("ROLLBACK");
        throw err;
    }
    finally{
        client.release();
    }

}


export async function releaseBooking(bookingId:string, status:"failed"| "expired"){
    const client = await pool.connect();
    try{
        await client.query("BEGIN");
        const released = await repo.markReleased(client, bookingId, status );
        if(!released) throw new CannotReleaseError("Cannot release the booking");
        await repo.freeSeats(client, bookingId);
        await tierRepo.incrementStanding(client, bookingId);
        
        
        await client.query("COMMIT");

    }
    catch(err:any){
        await client.query("ROLLBACK");
        throw err;

    }
    finally {
        client.release();
    }
}