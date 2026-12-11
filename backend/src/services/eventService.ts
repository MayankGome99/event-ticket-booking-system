import { AppError } from '../errors/AppError';
import {
  findAllEvents,
  findEventById,
  insertEvent,
  type CreateEventInput,
  type EventRecord,
} from '../repositories/eventRepository';

export async function createEvent(input: CreateEventInput): Promise<EventRecord> {
  return insertEvent(input);
}

export async function listEvents(): Promise<EventRecord[]> {
  return findAllEvents();
}

export async function getEventById(id: number): Promise<EventRecord> {
  const event = await findEventById(id);
  if (!event) {
    throw new AppError('Event not found', 404);
  }
  return event;
}
