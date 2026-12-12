import { Router } from 'express';
import {
  handleCancelBooking,
  handleListMyBookings,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';

const bookingRouter = Router();

bookingRouter.get('/me', authenticate, handleListMyBookings);
bookingRouter.post('/:id/cancel', authenticate, handleCancelBooking);

export default bookingRouter;
