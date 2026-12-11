import { Router } from 'express';
import {
  handleCancelBooking,
  handleCreateBooking,
  handleListMyBookings,
} from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';

const bookingRouter = Router();

bookingRouter.get('/me', authenticate, handleListMyBookings);
bookingRouter.post('/', authenticate, handleCreateBooking);
bookingRouter.patch('/:id/cancel', authenticate, handleCancelBooking);

export default bookingRouter;
