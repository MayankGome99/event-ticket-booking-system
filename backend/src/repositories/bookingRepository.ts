import type { PoolClient } from 'pg';
import { pool } from '../db/pool';

export interface BookingRecord {
  id: number;
  user_id: number;
  event_id: number;
  seat_count: number;
  total_price_cents: number;
  status: 'CONFIRMED' | 'CANCELLED';
  created_at: Date;
}

export interface BookingWithEvent extends BookingRecord {
  event_title: string;
  event_venue: string;
  event_date: Date;
}

export interface LockedEventRow {
  id: number;
  available_seats: number;
  price_cents: number;
  event_date: Date;
}

export async function lockEventForUpdate(
  client: PoolClient,
  eventId: number
): Promise<LockedEventRow | null> {
  const result = await client.query<LockedEventRow>(
    `SELECT id, available_seats, price_cents, event_date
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

export async function incrementEventSeats(
  client: PoolClient,
  eventId: number,
  seatCount: number
): Promise<void> {
  await client.query(
    `UPDATE events
     SET available_seats = available_seats + $1,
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

export async function findBookingsByUserId(
  userId: number
): Promise<BookingWithEvent[]> {
  const result = await pool.query<BookingWithEvent>(
    `SELECT b.id,
            b.user_id,
            b.event_id,
            b.seat_count,
            b.total_price_cents,
            b.status,
            b.created_at,
            e.title AS event_title,
            e.venue AS event_venue,
            e.event_date AS event_date
     FROM bookings b
     JOIN events e ON e.id = b.event_id
     WHERE b.user_id = $1
     ORDER BY b.created_at DESC, b.id DESC`,
    [userId]
  );
  return result.rows;
}

export async function lockBookingForUpdate(
  client: PoolClient,
  bookingId: number
): Promise<BookingRecord | null> {
  const result = await client.query<BookingRecord>(
    `SELECT *
     FROM bookings
     WHERE id = $1
     FOR UPDATE`,
    [bookingId]
  );
  return result.rows[0] ?? null;
}

export async function markBookingCancelled(
  client: PoolClient,
  bookingId: number
): Promise<BookingRecord> {
  const result = await client.query<BookingRecord>(
    `UPDATE bookings
     SET status = 'CANCELLED'
     WHERE id = $1
     RETURNING *`,
    [bookingId]
  );
  

  const booking = result.rows[0];
  if (!booking) {
    throw new Error('Failed to cancel booking');
  }
  return booking;
}
