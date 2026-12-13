import { jsPDF } from "jspdf";
import type { Booking, Tier } from "./api";

export function downloadTicket(booking: Booking, userId: number, lines: { tier: Tier; qty: number }[]) {
  const doc = new jsPDF();
  doc.setFontSize(22); doc.text("Concert Ticket", 20, 25);
  doc.setFontSize(11);
  doc.text(`Booking ID: ${booking.id}`, 20, 40);
  doc.text(`User: ${userId}`, 20, 48);
  doc.text(`Status: ${booking.status}`, 20, 56);
  let y = 72;
  lines.forEach(l => { doc.text(`${l.tier.name} x ${l.qty}   $${(l.tier.price_cents * l.qty / 100).toFixed(2)}`, 20, y); y += 8; });
  doc.setFontSize(13); doc.text(`Total: $${(booking.total_cents / 100).toFixed(2)}`, 20, y + 6);
  doc.save(`ticket-${booking.id.slice(0, 8)}.pdf`);
}