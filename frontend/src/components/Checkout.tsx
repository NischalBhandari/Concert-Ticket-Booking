import { useEffect, useState } from "react";
import type { Booking } from "../api";

type Props = { booking: Booking; onPay: (s: "success" | "failure") => void };

export function Checkout({ booking, onPay }: Props) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);   // stop the timer when this screen closes
  }, []);

  const left = Math.max(0, new Date(booking.expires_at).getTime() - now);
  const mm = Math.floor(left / 60000);
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");

  return (
    <div className="panel">
      <h2>Complete payment</h2>
      <p>Total: <b>${(booking.total_cents / 100).toFixed(2)}</b></p>
      <p className="muted">Your tickets are held for</p>
      <p className="timer" style={{ color: left < 60000 ? "#b91c1c" : undefined }}>{mm}:{ss}</p>
      {left === 0 && <p className="muted">Hold expired. Please start again.</p>}
      <div className="btn-row">
        <button className="btn btn-success" disabled={left === 0} onClick={() => onPay("success")}>Pay (success)</button>
        <button className="btn btn-danger" disabled={left === 0} onClick={() => onPay("failure")}>Pay (fail)</button>
      </div>
    </div>
  );
}