import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/AppError';
import {
  cancelBooking,
  createBooking,
  listUserBookings,
} from '../services/bookingService';

const createBookingSchema = z.object({
  event_id: z.number().int().positive('Valid event_id is required'),
  seat_count: z.number().int().min(1, 'seat_count must be at least 1'),
});

function parseBookingId(req: Request): number {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = Number(rawId);

  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid booking ID', 400);
  }
  return id;
}

export async function handleCreateBooking(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Unauthorized', 401);
    }

    const parsed = createBookingSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid input',
      });
      return;
    }

    const { event_id, seat_count } = parsed.data;
    const booking = await createBooking(req.user.userId, event_id, seat_count);
    res.status(201).json({ booking });
  } catch (err) {
    next(err);
  }
}

export async function handleListMyBookings(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Unauthorized', 401);
    }

    const bookings = await listUserBookings(req.user.userId);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}

export async function handleCancelBooking(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Unauthorized', 401);
    }

    const bookingId = parseBookingId(req);
    const booking = await cancelBooking(req.user.userId, bookingId);
    res.status(200).json({ booking });
  } catch (err) {
    next(err);
  }
}
