import { Router } from 'express'
import { authenticate, authorize } from '../middleware/authMiddleware.js'
import {
  createTicket, listTickets, getTicket, updateTicket, deleteTicket,
  assignTicket, changePriority, changeStatus
} from '../controllers/ticketController.js'

const router = Router()

router.use(authenticate)
router.get('/', listTickets)
router.post('/', authorize('user', 'admin'), createTicket)
router.get('/:id', getTicket)
router.patch('/:id', authorize('user', 'admin'), updateTicket)
router.delete('/:id', authorize('admin'), deleteTicket)

router.patch('/:id/assign', authorize('admin'), assignTicket)
router.patch('/:id/priority', authorize('admin'), changePriority)
router.patch('/:id/status', changeStatus)

export default router
