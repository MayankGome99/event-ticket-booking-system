import { pool } from '../db/pool';
import type { PoolClient } from 'pg';



export interface EventRecord {
  id: number;
  title: string;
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
  title: string;
  description: string;
  venue: string;
  event_date: string;
  total_seats: number;
  price_cents: number;
  created_by: number;
}

export interface UpdateEventRowInput {
  title: string;
  description: string;
  venue: string;
  event_date: string | Date;
  total_seats: number;
  available_seats: number;
  price_cents: number;
}

export async function insertEvent(input: CreateEventInput): Promise<EventRecord> {
  const result = await pool.query<EventRecord>(
    `INSERT INTO events (
       title, description, venue, event_date,
       total_seats, available_seats, price_cents, created_by
     )
     VALUES ($1, $2, $3, $4, $5, $5, $6, $7)
     RETURNING *`,
    [
      input.title,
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

export async function findAllEvents(): Promise<EventRecord[]> {
  const result = await pool.query<EventRecord>(
    'SELECT * FROM events ORDER BY event_date ASC, id ASC'
  );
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
     SET title = $1,
         description = $2,
         venue = $3,
         event_date = $4,
         total_seats = $5,
         available_seats = $6,
         price_cents = $7,
         updated_at = NOW()
     WHERE id = $8
     RETURNING *`,
    [
      input.title,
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

export async function deleteEventById(id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM events WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}
