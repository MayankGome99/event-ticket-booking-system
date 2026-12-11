import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/AppError';
import { createEvent, getEventById, listEvents } from '../services/eventService';

const createEventSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().optional().default(''),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  event_date: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid event_date is required'),
  total_seats: z.number().int().min(1, 'total_seats must be at least 1'),
  price_cents: z.number().int().min(0, 'price_cents cannot be negative'),
});

export async function handleCreateEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Unauthorized', 401);
    }

    const parsed = createEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid input',
      });
      return;
    }

    const event = await createEvent({
      ...parsed.data,
      created_by: req.user.userId,
    });

    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function handleListEvents(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const events = await listEvents();
    res.status(200).json({ events });
  } catch (err) {
    next(err);
  }
}

export async function handleGetEventById(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid event ID', 400);
    }

    const event = await getEventById(id);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}
