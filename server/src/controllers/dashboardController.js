import { dashboardStats, recentActivity } from '../services/dashboardService.js'
import { statsQuerySchema, activityQuerySchema } from '../validators/dashboardValidator.js'

export async function getStats(req, res) {
  statsQuerySchema.parse(req.query)
  const stats = await dashboardStats(req.user)
  return res.set('Cache-Control', 'no-store').json({ success: true, stats })
}

export async function getActivity(req, res) {
  const { limit } = activityQuerySchema.parse(req.query)
  const activity = await recentActivity(req.user, limit)
  return res.set('Cache-Control', 'no-store').json({ success: true, activity })
}
