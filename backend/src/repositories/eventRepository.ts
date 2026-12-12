import type { PoolClient } from 'pg';
import { pool } from '../db/pool';

export interface EventRecord {
  id: number;
  event_code: string;
  name: string;
  category: string;
  description: string;
  venue: string;
  event_date: Date;
  total_seats: number;
  available_seats: number;
  price_cents: number;
  created_by: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateEventInput {
  event_code: string;
  name: string;
  category: string;
  description: string;
  venue: string;
  event_date: string;
  total_seats: number;
  price_cents: number;
  created_by: number;
}

export interface UpdateEventRowInput {
  event_code: string;
  name: string;
  category: string;
  description: string;
  venue: string;
  event_date: string | Date;
  total_seats: number;
  available_seats: number;
  price_cents: number;
}

export interface EventFilters {
  search?: string | undefined;
  name?: string | undefined;
  venue?: string | undefined;
  category?: string | undefined;
  date?: string | undefined;
  startDate?: string | undefined;
  endDate?: string | undefined;
  minPrice?: number | undefined;
  maxPrice?: number | undefined;
}

export async function insertEvent(input: CreateEventInput): Promise<EventRecord> {
  const result = await pool.query<EventRecord>(
    `INSERT INTO events (
       event_code, name, category, description, venue, event_date,
       total_seats, available_seats, price_cents, created_by
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9)
     RETURNING *`,
    [
      input.event_code,
      input.name,
      input.category,
      input.description,
      input.venue,
      input.event_date,
      input.total_seats,
      input.price_cents,
      input.created_by,
    ]
  );

  const event = result.rows[0];
  if (!event) {
    throw new Error('Failed to create event');
  }
  return event;
}

export async function findAllEvents(
  filters: EventFilters = {}
): Promise<EventRecord[]> {
  const conditions: string[] = ['event_date > NOW()'];
  const params: unknown[] = [];

  if (filters.search) {
    params.push(`%${filters.search}%`);
    conditions.push(
      `(name ILIKE $${params.length} OR venue ILIKE $${params.length} OR event_code ILIKE $${params.length})`
    );
  }

  if (filters.name) {
    params.push(`%${filters.name}%`);
    conditions.push(`name ILIKE $${params.length}`);
  }

  if (filters.venue) {
    params.push(`%${filters.venue}%`);
    conditions.push(`venue ILIKE $${params.length}`);
  }

  if (filters.category) {
    params.push(filters.category);
    conditions.push(`LOWER(category) = LOWER($${params.length})`);
  }

  if (filters.date) {
    params.push(filters.date);
    conditions.push(
      `DATE(event_date AT TIME ZONE 'UTC') = $${params.length}::date`
    );
  }

  if (filters.startDate) {
    params.push(filters.startDate);
    conditions.push(`event_date >= $${params.length}::timestamptz`);
  }

  if (filters.endDate) {
    params.push(filters.endDate);
    conditions.push(`event_date <= $${params.length}::timestamptz`);
  }

  if (filters.minPrice !== undefined) {
    params.push(filters.minPrice);
    conditions.push(`price_cents >= $${params.length}`);
  }

  if (filters.maxPrice !== undefined) {
    params.push(filters.maxPrice);
    conditions.push(`price_cents <= $${params.length}`);
  }

  const sql = `
    SELECT *
    FROM events
    WHERE ${conditions.join(' AND ')}
    ORDER BY event_date ASC, id ASC
  `;

  const result = await pool.query<EventRecord>(sql, params);
  return result.rows;
}

export async function findEventById(id: number): Promise<EventRecord | null> {
  const result = await pool.query<EventRecord>(
    'SELECT * FROM events WHERE id = $1',
    [id]
  );
  return result.rows[0] ?? null;
}

export async function findEventByIdForUpdate(
  client: PoolClient,
  id: number
): Promise<EventRecord | null> {
  const result = await client.query<EventRecord>(
    'SELECT * FROM events WHERE id = $1 FOR UPDATE',
    [id]
  );
  return result.rows[0] ?? null;
}

export async function updateEventById(
  client: PoolClient,
  id: number,
  input: UpdateEventRowInput
): Promise<EventRecord | null> {
  const result = await client.query<EventRecord>(
    `UPDATE events
     SET event_code = $1,
         name = $2,
         category = $3,
         description = $4,
         venue = $5,
         event_date = $6,
         total_seats = $7,
         available_seats = $8,
         price_cents = $9,
         updated_at = NOW()
     WHERE id = $10
     RETURNING *`,
    [
      input.event_code,
      input.name,
      input.category,
      input.description,
      input.venue,
      input.event_date,
      input.total_seats,
      input.available_seats,
      input.price_cents,
      id,
    ]
  );
  return result.rows[0] ?? null;
}

export async function addSeatsToEventById(
  id: number,
  seatsToAdd: number
): Promise<EventRecord | null> {
  const result = await pool.query<EventRecord>(
    `UPDATE events
     SET total_seats = total_seats + $1,
         available_seats = available_seats + $1,
         updated_at = NOW()
     WHERE id = $2
     RETURNING *`,
    [seatsToAdd, id]
  );
  return result.rows[0] ?? null;
}

export async function deleteEventById(id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM events WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}
