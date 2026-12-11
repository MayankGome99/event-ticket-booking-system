import { pool } from '../db/pool';
import { AppError } from '../errors/AppError';
import {
  decrementEventSeats,
  findBookingsByUserId,
  incrementEventSeats,
  insertBooking,
  lockBookingForUpdate,
  lockEventForUpdate,
  markBookingCancelled,
  type BookingRecord,
  type BookingWithEvent,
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

    if (new Date(event.event_date).getTime() <= Date.now()) {
      throw new AppError('Cannot book tickets for a past event', 400);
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

export async function listUserBookings(
  userId: number
): Promise<BookingWithEvent[]> {
  return findBookingsByUserId(userId);
}

export async function cancelBooking(
  userId: number,
  bookingId: number
): Promise<BookingRecord> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const booking = await lockBookingForUpdate(client, bookingId);
    if (!booking) {
      throw new AppError('Booking not found', 404);
    }

    if (booking.user_id !== userId) {
      throw new AppError('You can only cancel your own bookings', 403);
    }

    if (booking.status === 'CANCELLED') {
      throw new AppError('Booking is already cancelled', 409);
    }

    const event = await lockEventForUpdate(client, booking.event_id);
    if (!event) {
      throw new AppError('Event not found', 404);
    }

    if (new Date(event.event_date).getTime() <= Date.now()) {
      throw new AppError('Cannot cancel booking after the event has started', 400);
    }

    const cancelled = await markBookingCancelled(client, bookingId);
    await incrementEventSeats(client, booking.event_id, booking.seat_count);

    await client.query('COMMIT');
    return cancelled;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
