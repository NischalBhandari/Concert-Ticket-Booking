import { useBookingFlow } from "./hooks/useBookingFlow";
import { TierCard } from "./components/TierCard";

import { Cart } from "./components/cart";
import { Checkout } from "./components/Checkout";

const EVENT_ID = 1;

export default function App() {
  const f = useBookingFlow(EVENT_ID);

  return (
    <div style={{ maxWidth: 960, margin: "0 auto", padding: 24 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1>Concert Tickets</h1>
        <select
          value={f.userId}
          onChange={e => f.setUserId(Number(e.target.value))}
          disabled={f.step !== "shop"}   // don't switch user mid-purchase
        >
          {[1, 2, 3, 4, 5].map(id => <option key={id} value={id}>User {id}</option>)}
        </select>
      </header>

      {f.error && <p style={{ color: "red" }}>{f.error}</p>}

      {f.step === "shop" && (
        <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
          <div style={{ flex: 2 }}>
            {f.tiers.map(t => (
              <TierCard
                key={t.id}
                tier={t}
                qty={f.cart[t.id] ?? 0}
                onChange={q => f.setQty(t.id, q)}
              />
            ))}
          </div>
          <div style={{ flex: 1 }}>
            <Cart tiers={f.tiers} cart={f.cart} busy={f.busy} onCheckout={f.checkout} />
          </div>
        </div>
      )}

      {f.step === "checkout" && f.booking && (
        <Checkout booking={f.booking} onPay={f.pay} />
      )}

      {f.step === "done" && (
        <div>
          <h2>{f.result}</h2>
          <button onClick={f.startOver}>Buy more tickets</button>
        </div>
      )}
    </div>
  );
}