import type { Tier } from "../api";

type Props = { tiers: Tier[]; cart: Record<number, number>; onCheckout: () => void; busy: boolean };

export function Cart({ tiers, cart, onCheckout, busy }: Props) {
  // Derived from cart + tiers on every render, so it can never go stale
  const lines = tiers.filter(t => (cart[t.id] ?? 0) > 0).map(t => ({ tier: t, qty: cart[t.id] }));
  const total = lines.reduce((sum, l) => sum + l.tier.price_cents * l.qty, 0);

  return (
    <aside className="cart">
      <h2>Your order</h2>
      {lines.length === 0 ? (
        <p className="muted">No tickets selected</p>
      ) : (
        lines.map(l => (
          <p key={l.tier.id}>{l.tier.name} × {l.qty} <span style={{ float: "right" }}>${(l.tier.price_cents * l.qty / 100).toFixed(2)}</span></p>
        ))
      )}
      <hr />
      <p><b>Total <span style={{ float: "right" }}>${(total / 100).toFixed(2)}</span></b></p>
      <button className="btn btn-primary" onClick={onCheckout} disabled={busy || lines.length === 0}>
        {busy ? "Reserving tickets..." : "Checkout"}
      </button>
    </aside>
  );
}