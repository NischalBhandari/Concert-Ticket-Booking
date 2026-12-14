// Fires many simultaneous bookings at one tier to prove no overselling.
// Runs VIP (seat rows + SKIP LOCKED) then GA (conditional UPDATE), one after the other.
const API = "http://localhost:4000";

async function buy(run: string, tierId: number, quantity: number, i: number, latencies: number[]) {
  const t0 = performance.now();
  const res = await fetch(`${API}/bookings`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Idempotency-Key": `conc-${run}-${Date.now()}-${i}`,   // unique per request, so no replays
      "X-User-Id": "1",
    },
    body: JSON.stringify({ eventId: 1, items: [{ tierId, quantity }] }),
  });
  if (res.status === 400 && i === 0) console.log(await res.text());
  latencies.push(performance.now() - t0);
  return res.status;
}

async function runBurst(label: string, tierId: number, quantity: number, buyers:number) {
  const latencies: number[] = [];
  const statuses = await Promise.all(
    Array.from({ length: buyers }, (_, i) => buy(label, tierId, quantity, i, latencies))
  );
  const count = (s: number) => statuses.filter(x => x === s).length;

  latencies.sort((a, b) => a - b);
  const p = (q: number) => latencies[Math.floor(q * (latencies.length - 1))]!.toFixed(0);

  console.log(`\n${label} (qty ${quantity} each)`);
  console.log({ created: count(201), soldOut: count(409), other: statuses.filter(s => s !== 201 && s !== 409) });
  console.log(`latency p50 ${p(0.5)} ms, p95 ${p(0.95)} ms, max ${p(1)} ms`);
}

async function main() {
  await runBurst("VIP", 1, 2,200);   // seated
  await runBurst("GA", 3, 10,400);   // standing: check the GA tier id in your seed
  const tiers = await (await fetch(`${API}/events/1/tiers`)).json();
  console.log("\nRemaining:", tiers.map((t: any) => `${t.name}: ${t.remaining}`).join(", "));
}
main();