import { Router } from 'express';
import {
  handleCreateEvent,
  handleGetEventById,
  handleListEvents,
} from '../controllers/eventController';
import { authenticate, requireAdmin } from '../middleware/authMiddleware';

const eventRouter = Router();

eventRouter.get('/', handleListEvents);
eventRouter.get('/:id', handleGetEventById);
eventRouter.post('/', authenticate, requireAdmin, handleCreateEvent);

export default eventRouter;
