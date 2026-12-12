import { pool } from '../db/pool';
import { AppError } from '../errors/AppError';
import {
  addSeatsToEventById,
  deleteEventById,
  findAllEvents,
  findEventById,
  findEventByIdForUpdate,
  insertEvent,
  updateEventById,
  type CreateEventInput,
  type EventFilters,
  type EventRecord,
} from '../repositories/eventRepository';

export interface UpdateEventInput {
  event_code?: string | undefined;
  name?: string | undefined;
  category?: string | undefined;
  description?: string | undefined;
  venue?: string | undefined;
  event_date?: string | undefined;
  total_seats?: number | undefined;
  price_cents?: number | undefined;
}

function isPgError(err: unknown): err is { code: string } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    typeof (err as { code: unknown }).code === 'string'
  );
}

function assertFutureDate(eventDate: string): void {
  if (new Date(eventDate).getTime() <= Date.now()) {
    throw new AppError('Event date must be in the future', 400);
  }
}

export async function createEvent(input: CreateEventInput): Promise<EventRecord> {
  assertFutureDate(input.event_date);

  try {
    return await insertEvent(input);
  } catch (err) {
    if (isPgError(err) && err.code === '23505') {
      throw new AppError('Event code already exists', 409);
    }
    throw err;
  }
}

export async function listEvents(
  filters: EventFilters = {}
): Promise<EventRecord[]> {
  return findAllEvents(filters);
}

export async function getEventById(id: number): Promise<EventRecord> {
  const event = await findEventById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }
  return event;
}

export async function updateEvent(
  id: number,
  input: UpdateEventInput
): Promise<EventRecord> {
  if (input.event_date !== undefined) {
    assertFutureDate(input.event_date);
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const existing = await findEventByIdForUpdate(client, id);
    if (!existing) {
      throw new AppError('Event not found', 404);
    }

    const bookedSeats = existing.total_seats - existing.available_seats;
    const newTotalSeats = input.total_seats ?? existing.total_seats;

    if (newTotalSeats < bookedSeats) {
      throw new AppError(
        'Cannot reduce total_seats below already booked seats',
        400
      );
    }

    const newAvailableSeats = newTotalSeats - bookedSeats;

    const updated = await updateEventById(client, id, {
      event_code: input.event_code ?? existing.event_code,
      name: input.name ?? existing.name,
      category: input.category ?? existing.category,
      description: input.description ?? existing.description,
      venue: input.venue ?? existing.venue,
      event_date: input.event_date ?? existing.event_date,
      total_seats: newTotalSeats,
      available_seats: newAvailableSeats,
      price_cents: input.price_cents ?? existing.price_cents,
    });

    if (!updated) {
      throw new AppError('Event not found', 404);
    }

    await client.query('COMMIT');
    return updated;
  } catch (err) {
    await client.query('ROLLBACK');
    if (isPgError(err) && err.code === '23505') {
      throw new AppError('Event code already exists', 409);
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function addSeatsToEvent(
  id: number,
  seats: number
): Promise<EventRecord> {
  if (!Number.isInteger(seats) || seats <= 0) {
    throw new AppError('seats must be a positive integer', 400);
  }

  const updated = await addSeatsToEventById(id, seats);
  if (!updated) {
    throw new AppError('Event not found', 404);
  }
  return updated;
}

export async function deleteEvent(id: number): Promise<void> {
  try {
    const deleted = await deleteEventById(id);
    if (!deleted) {
      throw new AppError('Event not found', 404);
    }
  } catch (err) {
    if (isPgError(err) && err.code === '23503') {
      throw new AppError('Cannot delete an event that has existing bookings', 409);
    }
    throw err;
  }
}
