const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export type Tier = { id: number; name: string; kind: "seated" | "standing"; price_cents: number; remaining: number | null };
export type CartItem = { tierId: number; quantity: number };
export type Booking = { id: string; status: string; total_cents: number; expires_at: string };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body as T;
}

export function getTiers(eventId: number) {
  return request<Tier[]>(`/events/${eventId}/tiers`);
}



export function createBooking(userId: number, eventId: number, items: CartItem[], key: string) {
  return request<{ booking: Booking; replayed: boolean }>(`/bookings`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-User-Id": String(userId), "Idempotency-Key": key },
    body: JSON.stringify({ eventId, items }),
  });
}


export function confirmBooking(id: string, simulate: "success" | "failure") {
  return request<{ booking?: Booking; status?: string }>(`/bookings/${id}/confirm`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ simulate }),
  });
}

export type User = { id: number; name: string };
export async function getUsers(): Promise<User[]> {
  const res = await fetch(`${API}/users`);
  if (!res.ok) throw new Error("Failed to load users");
  return res.json();
}