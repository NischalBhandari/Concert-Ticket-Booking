import { useBookingFlow } from "./hooks/useBookingFlow";
import { TierCard } from "./components/TierCard";
import { Checkout } from "./components/Checkout";
import { Cart } from "./components/cart";
import { downloadTicket } from "./ticketPdft";

const EVENT_ID = 1;

export default function App() {
  const f = useBookingFlow(EVENT_ID);

  // Items the user bought, for the ticket PDF
  const purchased = f.tiers
    .filter(t => (f.cart[t.id] ?? 0) > 0)
    .map(t => ({ tier: t, qty: f.cart[t.id] }));

  return (
    <div className="app">
      <header className="header">
        <h1>Concert Tickets</h1>
        <select
          className="user-select"
          value={f.userId}
          onChange={e => f.setUserId(Number(e.target.value))}
          disabled={f.step !== "shop"}   // don't switch user mid-purchase
        >
          {[1, 2, 3, 4, 5].map(id => <option key={id} value={id}>User {id}</option>)}
        </select>
      </header>

      {f.error && <p className="error">{f.error}</p>}

      {f.step === "shop" && (
        <div className="layout">
          <div>
            {f.tiers.map(t => (
              <TierCard
                key={t.id}
                tier={t}
                qty={f.cart[t.id] ?? 0}
                onChange={q => f.setQty(t.id, q)}
              />
            ))}
          </div>
          <Cart tiers={f.tiers} cart={f.cart} busy={f.busy} onCheckout={f.checkout} />
        </div>
      )}

      {f.step === "checkout" && f.booking && (
        <Checkout booking={f.booking} onPay={f.pay} />
      )}

      {f.step === "done" && (
        <div className="panel">
          <h2>{f.result}</h2>
          {f.paid && f.booking && (
            <p className="muted">Booking {f.booking.id.slice(0, 8)}</p>
          )}
          <div className="btn-row">
            {f.paid && f.booking && (
              <button
                className="btn btn-primary"
                style={{ width: "auto" }}
                onClick={() => downloadTicket({ ...f.booking!, status: "confirmed" }, f.userId, purchased)}
              >
                Download ticket (PDF)
              </button>
            )}
            <button className="btn btn-outline" onClick={f.startOver}>Buy more tickets</button>
          </div>
        </div>
      )}
    </div>
  );
}