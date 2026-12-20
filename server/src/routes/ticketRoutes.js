import { Router } from 'express'
import { authenticate, authorize } from '../middleware/authMiddleware.js'
import {
  createTicket, listTickets, getTicket, updateTicket, deleteTicket,
  assignTicket, changePriority, changeStatus
} from '../controllers/ticketController.js'
import { addComment, listComments, listActivity } from '../controllers/ticketHistoryController.js'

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

router.post('/:id/comments', addComment)
router.get('/:id/comments', listComments)
router.get('/:id/activity', listActivity)

export default router
