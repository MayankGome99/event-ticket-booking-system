import { pool } from '../db/pool';
import { AppError } from '../errors/AppError';
import {
  decrementEventSeats,
  insertBooking,
  lockEventForUpdate,
  type BookingRecord,
} from '../repositories/bookingRepository';

export async function createBooking(
  userId: number,
  eventId: number,
  seatCount: number
): Promise<BookingRecord> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const event = await lockEventForUpdate(client, eventId);
    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (event.available_seats < seatCount) {
      throw new AppError('Not enough available seats', 409);
    }

    await decrementEventSeats(client, eventId, seatCount);

    const totalPriceCents = event.price_cents * seatCount;
    const booking = await insertBooking(
      client,
      userId,
      eventId,
      seatCount,
      totalPriceCents
    );

    await client.query('COMMIT');
    return booking;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
