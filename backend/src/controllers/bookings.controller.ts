import {NextFunction, Request, Response} from "express";

import  {BookingItemInput, BookingRequestBody} from "../types";
import { createBooking, NotFoundError, SoldOutError, paymentDone, releaseBooking, ConflictError, CannotReleaseError } from "../services/bookings.service";




/**
 * The main function is to create a booking as per the user request. It will take in 
 * @param req 
 * @param res 
 * @returns 
 */
export  async function createBookings(req: Request<BookingRequestBody>, res: Response) {
    const key  = req.header("idempotency-key");
    const userId = Number(req.header("X-User-Id"));

    
    const { eventId, items } = (req.body ?? {}) as Partial<BookingRequestBody>;
    if (!key) {
        return res.status(400).json({ error: "Idempotency-Key header required" });
    }
    if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(400).json({ error: "invalid X-User-Id" });
    }
    if (typeof eventId !== "number" || !Number.isInteger(eventId)) {
        return res.status(400).json({ error: "invalid eventId" });
    }

    try{
    const bookingItems = Array.isArray(items) && items.length > 0 && items.every(i=> Number.isInteger(i.tierId) && Number.isInteger(i.quantity) && i.quantity >=1 && i.quantity<=10);
    if(!bookingItems){
        return res.status(400).json({ error: "items must be [{tierId, quantity 1-10}]" });
    }

    const {booking, replayed} = await createBooking(userId, eventId, key, items);

    return res.status(replayed ? 200 : 201).json({ booking, replayed });
    }
    catch (err: any) {
        if (err instanceof SoldOutError) return res.status(409).json({ error: err.message });
        if (err instanceof NotFoundError) return res.status(404).json({ error: err.message });
        throw err;
     }









}


export async function confirmBooking(req: Request, res: Response, next: NextFunction) {
  const { id } = req.params;
  const { simulate } = req.body ?? {};
    if (typeof id !== "string") {
    return res.status(400).json({ error: "invalid booking id" });
    }
  if (simulate !== "success" && simulate !== "failure") {
    return res.status(400).json({ error: 'simulate must be "success" or "failure"' });
  }

  try {
    if (simulate === "success") {
      const booking = await paymentDone(id);
      return res.status(200).json({ booking });
    }
    await releaseBooking(id, "failed");
    return res.status(200).json({ bookingId: id, status: "failed" });
  } catch (err) {
    if (err instanceof NotFoundError) return res.status(404).json({ error: err.message });
    // Lost the race to the sweeper or a previous confirm/fail: booking is no longer pending
    if (err instanceof ConflictError || err instanceof CannotReleaseError) {
      return res.status(409).json({ error: err.message });
    }
    next(err); 
  }
}