import type { Tier } from "../api";

type Props = { tiers: Tier[]; cart: Record<number, number>; onCheckout: () => void; busy: boolean };

export function Cart({ tiers, cart, onCheckout, busy }: Props) {
  // Derived, not stored: computed from cart + tiers on every render, so it can never go stale
  const lines = tiers.filter(t => (cart[t.id] ?? 0) > 0)
                     .map(t => ({ tier: t, qty: cart[t.id] }));
  const total = lines.reduce((sum, l) => sum + l.tier.price_cents * l.qty, 0);

  if (lines.length === 0) return <aside><h2>Cart</h2><p>No tickets yet</p></aside>;
  return (
    <aside>
      <h2>Cart</h2>
      {lines.map(l => <p key={l.tier.id}>{l.tier.name} × {l.qty}</p>)}
      <p><b>Total: ${(total / 100).toFixed(2)}</b></p>
      <button onClick={onCheckout} disabled={busy}>{busy ? "Holding..." : "Checkout"}</button>
    </aside>
  );
}