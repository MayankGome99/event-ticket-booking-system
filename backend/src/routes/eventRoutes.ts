import { Router } from 'express';
import { handleCreateBooking } from '../controllers/bookingController';
import {
  handleCreateEvent,
  handleDeleteEvent,
  handleGetEventById,
  handleListEvents,
  handleUpdateEvent,
} from '../controllers/eventController';
import { authenticate, requireAdmin } from '../middleware/authMiddleware';

const eventRouter = Router();

eventRouter.get('/', handleListEvents);
eventRouter.get('/:id', handleGetEventById);
eventRouter.post('/:id/book', authenticate, handleCreateBooking);
eventRouter.post('/', authenticate, requireAdmin, handleCreateEvent);
eventRouter.put('/:id', authenticate, requireAdmin, handleUpdateEvent);
eventRouter.delete('/:id', authenticate, requireAdmin, handleDeleteEvent);

export default eventRouter;
