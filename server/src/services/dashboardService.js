import Ticket, { CATEGORIES, PRIORITIES, STATUSES } from '../models/Ticket.js'
import ActivityLog from '../models/ActivityLog.js'
import User from '../models/User.js'
import { ticketScope } from './ticketService.js'

const DAY = 24 * 60 * 60 * 1000
// ResolveHub uses Indian Standard Time, independent of the server's local zone.
const IST_OFFSET = 330 * 60 * 1000
const TIME_ZONE = 'Asia/Kolkata'

function groupBy(field) {
  return { $group: { _id: field, count: { $sum: 1 } } }
}

function counts(keys, rows) {
  const values = new Map(rows.map(row => [row._id, row.count]))
  return Object.fromEntries(keys.map(key => [key, values.get(key) ?? 0]))
}

export async function dashboardStats(actor, now = new Date()) {
  const today = Math.floor((now.getTime() + IST_OFFSET) / DAY) * DAY
  const firstDate = today - 6 * DAY
  const start = new Date(firstDate - IST_OFFSET)
  const dates = Array.from({ length: 7 }, (_, i) =>
    new Date(firstDate + i * DAY).toISOString().slice(0, 10)
  )

  // Scope once, before all counters, so even totals cannot reveal other tickets.
  const [result] = await Ticket.aggregate([
    { $match: ticketScope(actor) },
    { $facet: {
      statuses: [groupBy('$status')],
      priorities: [groupBy('$priority')],
      categories: [groupBy('$category')],
      activeCritical: [
        { $match: { priority: 'critical', status: { $in: ['open', 'in_progress'] } } },
        { $count: 'count' }
      ],
      daily: [
        { $match: { createdAt: { $gte: start, $lte: now } } },
        groupBy({ $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: TIME_ZONE } })
      ]
    } }
  ])

  const byStatus = counts(STATUSES, result.statuses)
  const daily = counts(dates, result.daily)
  return {
    total: Object.values(byStatus).reduce((sum, n) => sum + n, 0),
    byStatus,
    byPriority: counts(PRIORITIES, result.priorities),
    byCategory: counts(CATEGORIES, result.categories),
    activeCritical: result.activeCritical[0]?.count ?? 0,
    timeZone: TIME_ZONE,
    createdLast7Days: dates.map(date => ({ date, count: daily[date] }))
  }
}

export async function recentActivity(actor, limit) {
  const scope = ticketScope(actor)
  // Filter notes before limiting so hidden events never displace public ones.
  const visibility = actor.role === 'user' ? { action: { $ne: 'internal_note' } } : {}
  return Ticket.aggregate([
    { $match: scope },
    { $project: { title: 1, ticketNumber: 1 } },
    { $lookup: {
      from: ActivityLog.collection.name,
      localField: '_id',
      foreignField: 'ticket',
      pipeline: [
        { $match: visibility },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: limit }
      ],
      as: 'event'
    } },
    { $unwind: '$event' },
    { $sort: { 'event.createdAt': -1, 'event._id': -1 } },
    { $limit: limit },
    { $lookup: {
      from: User.collection.name,
      localField: 'event.actor',
      foreignField: '_id',
      pipeline: [{ $project: { name: 1, role: 1 } }],
      as: 'author'
    } },
    { $project: {
      _id: '$event._id',
      ticket: { _id: '$_id', ticketNumber: '$ticketNumber', title: '$title' },
      actor: { $ifNull: [{ $first: '$author' }, null] },
      action: '$event.action',
      previousValue: '$event.previousValue',
      newValue: '$event.newValue',
      createdAt: '$event.createdAt'
    } }
  ])
}
