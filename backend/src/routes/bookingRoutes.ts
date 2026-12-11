import { Router } from 'express';
import { handleCreateBooking } from '../controllers/bookingController';
import { authenticate } from '../middleware/authMiddleware';

const bookingRouter = Router();

bookingRouter.post('/', authenticate, handleCreateBooking);

export default bookingRouter;
