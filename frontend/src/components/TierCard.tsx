import type { Tier } from "../api";


type Props = { tier: Tier; qty: number; onChange: (qty: number) => void };

// Props flow down, changes flow up through onChange: the card doesn't own the cart
export function TierCard({ tier, qty, onChange }: Props) {
  const max = Math.min(10, tier.remaining ?? 10);
  return (
    <div className="card">
      <h3>{tier.name}</h3>
      <p>${(tier.price_cents / 100).toFixed(2)}</p>
    <p className="muted">{tier.remaining === 0 ? "Sold out" : `${tier.remaining} left`}</p>

      <button disabled={qty <= 0} onClick={() => onChange(qty - 1)}>−</button>
      <span> {qty} </span>
      <button disabled={qty >= max} onClick={() => onChange(qty + 1)}>+</button>
    </div>
  );
}