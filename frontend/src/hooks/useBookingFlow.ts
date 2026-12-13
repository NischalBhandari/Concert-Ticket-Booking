import { useEffect, useState } from "react";
import { getTiers, createBooking, confirmBooking, type Tier, type Booking, type User, getUsers } from "../api";

type Step = "shop" | "checkout" | "done";

// Owns the whole purchase flow: shop → checkout (hold) → done.
// Components only render; all state and API calls live here.
export function useBookingFlow(eventId: number) {
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [cart, setCart] = useState<Record<number, number>>({});   // tierId → qty
  const [userId, setUserId] = useState(1);
  const [step, setStep] = useState<Step>("shop");
  const [booking, setBooking] = useState<Booking | null>(null);
  const [result, setResult] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const [checkoutKey, setCheckoutKey] = useState(() => crypto.randomUUID());
  const [users, setUsers] = useState<User[]>([]);

  useEffect(() => {
    getTiers(eventId).then(setTiers).catch(e => setError(e.message));
  }, [eventId]);
  useEffect(() => {
  getUsers().then(setUsers).catch(e => setError(e.message));
}, [])

  const setQty = (tierId: number, q: number) => setCart(c => ({ ...c, [tierId]: q }));

  async function checkout() {
    setBusy(true);
    setError(null);
    try {
      const items = Object.entries(cart)
        .filter(([, q]) => q > 0)
        .map(([tierId, quantity]) => ({ tierId: Number(tierId), quantity }));
      // Same key on retry/double-click → backend returns the same hold, not a second one
      const res = await createBooking(userId, eventId, items, checkoutKey);
      setBooking(res.booking);
      setStep("checkout");
    } catch (e: any) {
      setError(e.message);   // e.g. 409 sold out
    } finally {
      setBusy(false);
    }
  }

  async function pay(simulate: "success" | "failure") {
    if (!booking) return;
    try {
      await confirmBooking(booking.id, simulate);
      setPaid(simulate === "success");
      setResult(simulate === "success"
        ? "Payment successful. Your tickets are confirmed."
        : "Payment failed. Your tickets were released.");
    } catch (e: any) {
      setPaid(false);
      setResult(e.message);  // e.g. 409: hold expired
    }
    setStep("done");
  }

  // Only place the cart is cleared, so the done screen can still build the PDF
  function startOver() {
    setCart({});
    setBooking(null);
    setResult("");
    setError(null);
    setPaid(false);
    setStep("shop");
    setCheckoutKey(crypto.randomUUID());   // new purchase → new key
    getTiers(eventId).then(setTiers).catch(e => setError(e.message));   // refresh availability
  }

  return {
    tiers, cart, setQty, users, userId, setUserId, step, booking,
    result, error, busy, paid, checkout, pay, startOver,
  };
}