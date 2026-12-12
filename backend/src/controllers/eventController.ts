import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/AppError';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  getEventById,
  listEvents,
  updateEvent,
} from '../services/eventService';

const createEventSchema = z.object({
  event_code: z.string().trim().min(1, 'Event code is required').max(50),
  name: z.string().trim().min(1, 'Name is required').max(200),
  category: z.string().trim().min(1, 'Category is required').max(100),
  description: z.string().trim().optional().default(''),
  venue: z.string().trim().min(1, 'Venue is required').max(200),
  event_date: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid event_date is required'),
  total_seats: z.number().int().min(1, 'total_seats must be at least 1'),
  price_cents: z.number().int().min(0, 'price_cents cannot be negative'),
});

const updateEventSchema = z
  .object({
    event_code: z.string().trim().min(1, 'Event code cannot be empty').max(50).optional(),
    name: z.string().trim().min(1, 'Name cannot be empty').max(200).optional(),
    category: z.string().trim().min(1, 'Category cannot be empty').max(100).optional(),
    description: z.string().trim().optional(),
    venue: z.string().trim().min(1, 'Venue cannot be empty').max(200).optional(),
    event_date: z
      .string()
      .refine((val) => !Number.isNaN(Date.parse(val)), 'Valid event_date is required')
      .optional(),
    total_seats: z.number().int().min(1, 'total_seats must be at least 1').optional(),
    price_cents: z.number().int().min(0, 'price_cents cannot be negative').optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided to update',
  });

const addSeatsSchema = z.object({
  seats: z.number().int().min(1, 'seats must be at least 1'),
});

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((val) => (val && val.length > 0 ? val : undefined));

const optionalPrice = z.preprocess((val) => {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isNaN(num) ? val : num;
}, z.number().int().min(0).optional());

const optionalDateFilter = optionalNonEmptyString.refine(
  (val) => val === undefined || !Number.isNaN(Date.parse(val)),
  'Invalid date filter'
);

const listEventsQuerySchema = z.object({
  search: optionalNonEmptyString,
  name: optionalNonEmptyString,
  venue: optionalNonEmptyString,
  category: optionalNonEmptyString,
  date: optionalNonEmptyString.refine(
    (val) => val === undefined || /^\d{4}-\d{2}-\d{2}$/.test(val),
    'date must be in YYYY-MM-DD format'
  ),
  startDate: optionalDateFilter,
  endDate: optionalDateFilter,
  minPrice: optionalPrice,
  maxPrice: optionalPrice,
});

function parseEventId(req: Request): number {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid event ID', 400);
  }
  return id;
}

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
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = listEventsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid query parameters',
      });
      return;
    }

    const events = await listEvents(parsed.data);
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
    const id = parseEventId(req);
    const event = await getEventById(id);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function handleUpdateEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = parseEventId(req);

    const parsed = updateEventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid input',
      });
      return;
    }

    const event = await updateEvent(id, parsed.data);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function handleAddSeats(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = parseEventId(req);

    const parsed = addSeatsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid input',
      });
      return;
    }

    const event = await addSeatsToEvent(id, parsed.data.seats);
    res.status(200).json({ event });
  } catch (err) {
    next(err);
  }
}

export async function handleDeleteEvent(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const id = parseEventId(req);
    await deleteEvent(id);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
