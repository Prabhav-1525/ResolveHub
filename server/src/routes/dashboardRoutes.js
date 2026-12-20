import { Router } from 'express'
import { authenticate } from '../middleware/authMiddleware.js'
import { getStats, getActivity } from '../controllers/dashboardController.js'

const router = Router()

router.use(authenticate)
router.get('/stats', getStats)
router.get('/activity', getActivity)

export default router
