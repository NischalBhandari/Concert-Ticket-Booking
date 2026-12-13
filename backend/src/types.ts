export type BookingStatus = "pending" | "confirmed" | "cancelled" | "failed" | "expired";


export interface BookingRow {
    id: string;
    user_id: string;
    event_id: number;
    idempotency_key: string;
    total_cents: number;
    status: BookingStatus;
    created_at: Date;
    updated_at: Date;
}

export interface BookingRowItem{
    id: number;
    booking_id: string;
    item_price_cents: number;
    quantity: number;
    tier_id: number;
    created_at: Date;
}



export interface BookingItemInput {
  tierId: number;
  quantity: number;
}


export interface BookingRequestBody {
    eventId: number;
    items: BookingItemInput[];
};



export interface TierRow{
    id: number;
    name: string;
    kind: "seated" | "standing";
    price_cents: number;
};