import type { PoolClient } from 'pg';

export interface BookingRecord {
  id: number;
  user_id: number;
  event_id: number;
  seat_count: number;
  total_price_cents: number;
  status: 'CONFIRMED' | 'CANCELLED';
  created_at: Date;
}

export interface LockedEventRow {
  id: number;
  available_seats: number;
  price_cents: number;
}

export async function lockEventForUpdate(
  client: PoolClient,
  eventId: number
): Promise<LockedEventRow | null> {
  const result = await client.query<LockedEventRow>(
    `SELECT id, available_seats, price_cents
     FROM events
     WHERE id = $1
     FOR UPDATE`,
    [eventId]
  );
  return result.rows[0] ?? null;
}

export async function decrementEventSeats(
  client: PoolClient,
  eventId: number,
  seatCount: number
): Promise<void> {
  await client.query(
    `UPDATE events
     SET available_seats = available_seats - $1,
         updated_at = NOW()
     WHERE id = $2`,
    [seatCount, eventId]
  );
}

export async function insertBooking(
  client: PoolClient,
  userId: number,
  eventId: number,
  seatCount: number,
  totalPriceCents: number
): Promise<BookingRecord> {
  const result = await client.query<BookingRecord>(
    `INSERT INTO bookings (user_id, event_id, seat_count, total_price_cents, status)
     VALUES ($1, $2, $3, $4, 'CONFIRMED')
     RETURNING *`,
    [userId, eventId, seatCount, totalPriceCents]
  );

  const booking = result.rows[0];
  if (!booking) {
    throw new Error('Failed to create booking');
  }
  return booking;
}
