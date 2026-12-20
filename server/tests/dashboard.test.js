import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, it, expect, vi } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import app from '../src/app.js'
import User from '../src/models/User.js'
import Ticket from '../src/models/Ticket.js'
import ActivityLog from '../src/models/ActivityLog.js'
import { dashboardStats } from '../src/services/dashboardService.js'

let db
const users = {}
const tokens = {}
let tickets
const url = '/api/dashboard/'
const get = (name, path) => request(app).get(url + path).auth(tokens[name], { type: 'bearer' })

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'))
  db = await MongoMemoryServer.create()
  await mongoose.connect(db.getUri('dashboard_test'))
  for (const [name, role] of Object.entries({
    alice: 'user', bob: 'user', empty: 'user', agent: 'agent', admin: 'admin'
  })) {
    users[name] = await User.create({ name, role, email: name + '@example.com', passwordHash: 'unused' })
    tokens[name] = jwt.sign({ sub: users[name].id }, process.env.JWT_SECRET, { expiresIn: '5m' })
  }

  // The first and second pairs straddle two local midnights. The seven-day
  // window in the trend test runs from Jan 1 through Jan 7 in India.
  const cases = [
    ['alice', 'open', 'critical', 'network', '2025-12-31T18:29:59.999Z'],
    ['bob', 'in_progress', 'high', 'hardware', '2025-12-31T18:30:00.000Z'],
    ['alice', 'resolved', 'medium', 'network', '2026-01-06T18:29:59.999Z'],
    ['bob', 'closed', 'critical', 'other', '2026-01-06T18:30:00.000Z'],
    ['alice', 'open', 'low', 'account', '2026-01-07T00:00:00.000Z']
  ]
  tickets = await Ticket.insertMany(cases.map(([owner, status, priority, category, time], i) => ({
    ticketNumber: 'RH-' + (1001 + i), title: 'Issue ' + i, description: 'Private details',
    createdBy: users[owner]._id, assignedTo: [1, 2, 4].includes(i) ? users.agent._id : null,
    status, priority, category, createdAt: new Date(time), deletedAt: i === 4 ? new Date(time) : null
  })))

  // A newer hidden event should never displace the owner's last public event.
  const events = [
    [0, 'created', 'alice'], [1, 'assigned', 'admin'], [2, 'commented', 'agent'],
    [2, 'internal_note', 'agent'], [4, 'deleted', 'admin']
  ]
  await ActivityLog.insertMany(events.map(([index, action, name], i) => ({
    ticket: tickets[index]._id, actor: users[name]._id, action,
    createdAt: new Date(Date.UTC(2026, 0, 7, 10, i))
  })))
}, 120000)

afterAll(async () => {
  await mongoose.disconnect()
  await db?.stop()
  vi.unstubAllEnvs()
}, 30000)

it('requires a valid session on both dashboard endpoints', async () => {
  await request(app).get(url + 'stats').expect(401)
  await request(app).get(url + 'activity').expect(401)
})

it('counts non-deleted tickets including closed ones for admins', async () => {
  const { body } = await get('admin', 'stats').expect(200)
  expect(body.stats.total).toBe(4)
  expect(body.stats.byStatus).toEqual({ open: 1, in_progress: 1, resolved: 1, closed: 1 })
})

it('distinguishes critical workload from all critical tickets', async () => {
  const { body } = await get('admin', 'stats').expect(200)
  expect(body.stats.byPriority).toEqual({ critical: 2, high: 1, medium: 1, low: 0 })
  expect(body.stats.activeCritical).toBe(1)
  expect(body.stats.byCategory).toEqual({ network: 2, hardware: 1, other: 1, account: 0, software: 0 })
})

it('matches the visible ticket list for each role', async () => {
  for (const name of Object.keys(tokens)) {
    const list = await request(app).get('/api/tickets').auth(tokens[name], { type: 'bearer' }).expect(200)
    const res = await get(name, 'stats').expect(200)
    expect(res.body.stats.total).toBe(list.body.pagination.total)
  }
})

it('limits user charts to owned tickets', async () => {
  const { body } = await get('alice', 'stats').expect(200)
  expect(body.stats.byStatus).toEqual({ open: 1, in_progress: 0, resolved: 1, closed: 0 })
  expect(body.stats.byCategory.hardware).toBe(0)
})

it('limits agent charts to currently assigned tickets', async () => {
  const { body } = await get('agent', 'stats').expect(200)
  expect(body.stats.byStatus).toEqual({ open: 0, in_progress: 1, resolved: 1, closed: 0 })
  expect(body.stats.byPriority.critical).toBe(0)
})

it('includes today and six previous Indian calendar days with zeros', async () => {
  const stats = await dashboardStats(users.admin, new Date('2026-01-07T04:00:00Z'))
  expect(stats.timeZone).toBe('Asia/Kolkata')
  expect(stats.createdLast7Days).toEqual([1, 0, 0, 0, 0, 1, 1].map((count, i) => ({
    date: '2026-01-0' + (i + 1), count
  })))
  const own = await dashboardStats(users.alice, new Date('2026-01-07T04:00:00Z'))
  expect(own.createdLast7Days.map(row => row.count)).toEqual([0, 0, 0, 0, 0, 1, 0])
})

it('returns usable empty charts and an empty feed for a new user', async () => {
  const { body } = await get('empty', 'stats').expect(200)
  expect(body.stats.total).toBe(0)
  expect(body.stats.activeCritical).toBe(0)
  expect(body.stats.createdLast7Days.map(row => row.count)).toEqual(Array(7).fill(0))
  expect((await get('empty', 'activity').expect(200)).body.activity).toEqual([])
})

it('hides internal notes before limiting the owner feed', async () => {
  const { body } = await get('alice', 'activity?limit=1').expect(200)
  expect(body.activity).toHaveLength(1)
  expect(body.activity[0].action).toBe('commented')
  expect(body.activity[0].ticket.ticketNumber).toBe('RH-1003')
  const full = await get('alice', 'activity').expect(200)
  expect(full.body.activity.map(e => e.action)).toEqual(['commented', 'created'])
})

it('shows staff events newest first without exposing emails, hashes or descriptions', async () => {
  const { body } = await get('agent', 'activity').expect(200)
  expect(body.activity.map(e => e.action)).toEqual(['internal_note', 'commented', 'assigned'])
  expect(body.activity[0].actor).toEqual({ _id: users.agent.id, name: 'agent', role: 'agent' })
  expect(body.activity[0].ticket).toEqual({ _id: tickets[2].id, title: 'Issue 2', ticketNumber: 'RH-1003' })
  const admin = await get('admin', 'activity').expect(200)
  expect(admin.body.activity.map(e => e.action)).toEqual(['internal_note', 'commented', 'assigned', 'created'])
})

it('rejects role overrides and limits outside the allowed range', async () => {
  await get('alice', 'stats?role=admin').expect(400)
  for (const q of ['limit=0', 'limit=51', 'limit=1.5', 'createdBy=someone']) {
    await get('alice', 'activity?' + q).expect(400)
  }
})

it('removes old activity and counts immediately after reassignment', async () => {
  await Ticket.updateOne({ _id: tickets[2]._id }, { assignedTo: null })
  try {
    expect((await get('agent', 'stats').expect(200)).body.stats.total).toBe(1)
    const res = await get('agent', 'activity').expect(200)
    expect(res.body.activity.map(e => e.action)).toEqual(['assigned'])
  } finally {
    await Ticket.updateOne({ _id: tickets[2]._id }, { assignedTo: users.agent._id })
  }
})
