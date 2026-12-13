import { useEffect, useState } from "react";
import { getTiers, createBooking, confirmBooking, type Tier, type Booking } from "../api";

// Owns the whole purchase flow: shop → checkout (hold) → done
export function useBookingFlow(eventId: number) {
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [userId, setUserId] = useState(1);
  const [step, setStep] = useState<"shop" | "checkout" | "done">("shop");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [result, setResult] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checkoutKey, setCheckoutKey] = useState(() => crypto.randomUUID());

  useEffect(() => { getTiers(eventId).then(setTiers).catch(e => setError(e.message)); }, [eventId]);

  const setQty = (tierId: number, q: number) => setCart(c => ({ ...c, [tierId]: q }));

async function checkout() {
  setBusy(true); setError(null);
  try {
    const items = Object.entries(cart)
      .filter(([, q]) => q > 0)
      .map(([tierId, quantity]) => ({ tierId: Number(tierId), quantity }));
    // Same key on retry/double-click → backend returns the same hold, not a second one
    const res = await createBooking(userId, eventId, items, checkoutKey);
    setBooking(res.booking);
    setStep("checkout");
  } catch (e: any) {
    setError(e.message);
  } finally {
    setBusy(false);
  }
}

async function pay(simulate: "success" | "failure") {
  if (!booking) return;
  try {
    await confirmBooking(booking.id, simulate);
    setResult(simulate === "success"
      ? "Payment successful 🎉 Your tickets are confirmed."
      : "Payment failed. Your tickets were released.");
  } catch (e: any) {
    setResult(e.message);   // e.g. 409: hold expired
  }
  setStep("done");
}

function startOver() {
  setCart({}); setBooking(null); setResult(""); setError(null);
  setStep("shop");
  setCheckoutKey(crypto.randomUUID());   // new purchase → new key
  getTiers(eventId).then(setTiers);      // refresh availability
}
  return { tiers, cart, setQty, userId, setUserId, step, booking, result, error, busy, checkout, pay, startOver };
}