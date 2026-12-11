import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { registerUser } from '../services/authService';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export async function register(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: parsed.error.issues[0]?.message ?? 'Invalid input',
      });
      return;
    }

    const { name, email, password } = parsed.data;
    const result = await registerUser(name, email, password);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}
