import { pool } from "../db";
import { findExpiredIds } from "../repositories/bookings.repository";
import { CannotReleaseError, releaseBooking } from "../services/bookings.service";

// Releases expired holds in batches of 100 to keep each transaction short.
export function startSweeper(invervalMs = 30_000){
    let running = false;
    setInterval(async () => {
        if(running) return;
        running = true;
        let ids: string[];
        try {
            do {
                ids = await findExpiredIds(pool, 100);
                for(const id of ids){
                    try { await releaseBooking(id, "expired")}
                    catch(err) { if (!(err instanceof CannotReleaseError)) console.error(err); }
                }
            } while(ids.length == 100);
        }
        catch(err){
            console.error("sweeper failed", err);
        }
        finally{
            running = false;
        }
    }, invervalMs);
}