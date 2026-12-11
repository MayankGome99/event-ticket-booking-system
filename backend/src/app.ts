import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import authRouter from './routes/authRoutes';
import eventRouter from './routes/eventRoutes';
import bookingRouter from './routes/bookingRoutes';
import { AppError } from './errors/AppError';

const app = express();

app.use(
  cors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api/events', eventRouter);
app.use('/api/bookings', bookingRouter);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: 'Internal server error' });
});

export default app;
