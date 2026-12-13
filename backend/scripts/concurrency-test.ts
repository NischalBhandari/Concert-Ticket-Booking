// Fires many simultaneous bookings at one tier to prove no overselling.
const API = "http://localhost:4000";
const TIER_ID = 3;      // VIP (seated)
const BUYERS = 200;     // more buyers than free seats

async function buy(i: number) {
  const res = await fetch(`${API}/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": `conc-${Date.now()}-${i}`, "X-User-Id": "1" },
    body: JSON.stringify({ eventId: 1, items: [{ tierId: TIER_ID, quantity: 10 }] }),
  });
  if (res.status === 400 && i === 0) console.log(await res.text());
  return res.status;
}

async function main() {
  const statuses = await Promise.all(Array.from({ length: BUYERS }, (_, i) => buy(i)));
  const count = (s: number) => statuses.filter(x => x === s).length;
  console.log({ created: count(201), soldOut: count(409), other: statuses.filter(s => s !== 201 && s !== 409) });
}
main();