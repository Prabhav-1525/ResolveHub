import { Router } from 'express'
import { authenticate, authorize } from '../middleware/authMiddleware.js'
import { listAgents } from '../controllers/ticketController.js'

const router = Router()

router.get('/agents', authenticate, authorize('admin'), listAgents)

export default router
