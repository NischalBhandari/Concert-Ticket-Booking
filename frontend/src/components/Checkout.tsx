import { useEffect, useState } from "react";
import type { Booking } from "../api";

export function Checkout({ booking, onPay }: { booking: Booking; onPay: (s: "success" | "failure") => void }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);   // cleanup: stop the timer when this screen closes
  }, []);
  const left = Math.max(0, new Date(booking.expires_at).getTime() - now);
  const mm = Math.floor(left / 60000), ss = Math.floor((left % 60000) / 1000);

  return (
    <div>
      <h2>Complete payment</h2>
      <p>Total: ${(booking.total_cents / 100).toFixed(2)}</p>
      <p>Tickets held for {mm}:{String(ss).padStart(2, "0")}</p>
      <button disabled={left === 0} onClick={() => onPay("success")}>Pay (success)</button>
      <button disabled={left === 0} onClick={() => onPay("failure")}>Pay (fail)</button>
    </div>
  );
}