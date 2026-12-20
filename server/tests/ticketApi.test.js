import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import app from '../src/app.js'
import User from '../src/models/User.js'
import Ticket from '../src/models/Ticket.js'
import Counter from '../src/models/Counter.js'
import ActivityLog from '../src/models/ActivityLog.js'

let db
const url = '/api/tickets'
const actors = {}
const details = { title: 'Wi-Fi drops', description: 'Every hour', category: 'network' }

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'))
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  await mongoose.connect(db.getUri('ticket_api_tests'))
  await Promise.all([User.init(), Ticket.init(), Counter.init(), ActivityLog.init()])
  for (const name of ['alice', 'bob', 'agent', 'agent2', 'disabled', 'admin']) {
    const role = ['alice', 'bob'].includes(name) ? 'user' : (name === 'admin' ? 'admin' : 'agent')
    const user = await User.create({ name, role, isActive: name !== 'disabled', email: name + '@example.com', passwordHash: 'unused' })
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '5m' })
    actors[name] = { id: user.id, token }
  }
}, 120000)

beforeEach(async () => {
  // This test process connects only to the temporary replica set above.
  await Promise.all([Ticket.deleteMany({}), ActivityLog.deleteMany({}), Counter.deleteMany({})])
})

afterAll(async () => {
  await mongoose.disconnect()
  await db?.stop()
  vi.unstubAllEnvs()
}, 30000)

function api(name, method, suffix = '') {
  return request(app)[method](url + suffix).auth(actors[name].token, { type: 'bearer' })
}

async function create(name = 'alice', data = details) {
  const res = await api(name, 'post').send(data).expect(201)
  return res.body.ticket
}

it('requires authentication and rejects malformed IDs', async () => {
  await request(app).get(url).expect(401)
  await api('alice', 'get', '/not-an-id').expect(400)
})

it('creates an open ticket for the authenticated user and logs creation', async () => {
  const ticket = await create()
  expect(ticket).toMatchObject({ ticketNumber: 'RH-1001', status: 'open', createdBy: actors.alice.id })
  const log = await ActivityLog.findOne({ ticket: ticket._id })
  expect(log.action).toBe('created')
  expect(log.actor.toString()).toBe(actors.alice.id)
})

it('rejects ownership overrides and disallows agent creation', async () => {
  await api('alice', 'post').send({ ...details, createdBy: actors.bob.id }).expect(400)
  await api('agent', 'post').send(details).expect(403)
  expect(await Ticket.countDocuments()).toBe(0)
})

it('does not expose other users tickets in detail, updates or list totals', async () => {
  const ticket = await create()
  await api('bob', 'get', '/' + ticket._id).expect(404)
  await api('bob', 'patch', '/' + ticket._id).send({ title: 'Other' }).expect(404)
  const list = await api('bob', 'get').expect(200)
  expect(list.body.tickets).toEqual([])
  expect(list.body.pagination.total).toBe(0)
})

it('only shows agents their assignments and disallows edits to the description', async () => {
  const assigned = await create()
  const other = await create('bob')
  await Ticket.findByIdAndUpdate(assigned._id, { assignedTo: actors.agent.id })
  await api('agent', 'get', '/' + assigned._id).expect(200)
  await api('agent', 'get', '/' + other._id).expect(404)
  await api('agent', 'patch', '/' + assigned._id).send({ description: 'Changed' }).expect(403)
  const list = await api('agent', 'get').expect(200)
  expect(list.body.tickets.map(t => t._id)).toEqual([assigned._id])
  expect(list.body.pagination.total).toBe(1)
})

it('edits open tickets, logs changes once and protects reserved fields', async () => {
  const path = '/' + (await create())._id
  const result = await api('alice', 'patch', path).send({ title: 'New title' }).expect(200)
  expect(result.body.ticket.title).toBe('New title')
  await api('alice', 'patch', path).send({ title: 'New title' }).expect(200)
  await api('alice', 'patch', path).send({ status: 'closed' }).expect(400)
  expect(await ActivityLog.countDocuments({ action: 'updated' })).toBe(1)
})

it('blocks detail edits after work begins', async () => {
  const ticket = await create()
  await Ticket.findByIdAndUpdate(ticket._id, { status: 'in_progress' })
  await api('alice', 'patch', '/' + ticket._id).send({ title: 'Another' }).expect(409)
})

it('lets admins see all active tickets and soft-delete without losing history', async () => {
  const { _id } = await create()
  await create('bob')
  const all = await api('admin', 'get').expect(200)
  expect(all.body.pagination.total).toBe(2)
  await api('alice', 'delete', '/' + _id).expect(403)
  await api('agent', 'delete', '/' + _id).expect(403)
  await api('admin', 'delete', '/' + _id).expect(200)
  await api('admin', 'get', '/' + _id).expect(404)
  await api('alice', 'get', '/' + _id).expect(404)
  expect((await Ticket.findById(_id)).deletedAt).toBeInstanceOf(Date)
  expect(await ActivityLog.countDocuments({ ticket: _id })).toBe(2)
  const remaining = await api('admin', 'get').expect(200)
  expect(remaining.body.pagination.total).toBe(1)
})

it('treats search text literally, filters priority and paginates results', async () => {
  await create()
  const item = await create('alice', { ...details, title: 'Printer [A]', priority: 'high' })
  const found = await api('alice', 'get').query({ search: '[a]', priority: 'high' }).expect(200)
  expect(found.body.tickets.map(t => t._id)).toEqual([item._id])
  const number = await api('alice', 'get').query({ search: 'rh-1002' }).expect(200)
  expect(number.body.pagination.total).toBe(1)
  const page = await api('alice', 'get').query({ page: 2, limit: 1 }).expect(200)
  expect(page.body.pagination).toMatchObject({ total: 2, page: 2, pages: 2 })
  expect(page.body.tickets).toHaveLength(1)
})

it('rolls back a ticket if recording its creation fails', async () => {
  const save = vi.spyOn(ActivityLog.prototype, 'save').mockRejectedValueOnce(new Error('private detail'))
  try {
    const result = await api('alice', 'post').send(details).expect(500)
    expect(result.body.message).toBe('Internal Server Error')
    expect(await Ticket.countDocuments()).toBe(0)
  } finally {
    save.mockRestore()
  }
})

function patch(name, id, action, data) {
  return api(name, 'patch', '/' + id + '/' + action).send(data)
}

function assign(id, agent = 'agent') {
  return patch('admin', id, 'assign', { assignedTo: actors[agent].id })
}

function status(name, id, next, resolutionNotes) {
  return patch(name, id, 'status', { status: next, resolutionNotes })
}

it('restricts the active-agent directory to admins and returns safe fields', async () => {
  const directory = '/api/users/agents'
  await request(app).get(directory).expect(401)
  await request(app).get(directory).auth(actors.alice.token, { type: 'bearer' }).expect(403)
  const res = await request(app).get(directory).auth(actors.admin.token, { type: 'bearer' }).expect(200)
  expect(res.body.agents).toEqual(['agent', 'agent2'].map(name => ({
    _id: actors[name].id, name, email: name + '@example.com'
  })))
})

it('only allows admins to assign and change priority', async () => {
  const { _id } = await create()
  for (const name of ['alice', 'agent']) {
    await patch(name, _id, 'assign', { assignedTo: actors.agent.id }).expect(403)
    await patch(name, _id, 'priority', { priority: 'critical' }).expect(403)
  }
})

it('rejects non-agents, inactive agents and unknown agent IDs', async () => {
  const { _id } = await create()
  for (const target of ['alice', 'admin', 'disabled']) await assign(_id, target).expect(400)
  await patch('admin', _id, 'assign', { assignedTo: new mongoose.Types.ObjectId().toString() }).expect(400)
  expect((await Ticket.findById(_id)).assignedTo).toBeNull()
})

it('reassignment transfers access and records both agent IDs', async () => {
  const { _id } = await create()
  await assign(_id).expect(200)
  await assign(_id).expect(200)
  await status('agent', _id, 'in_progress').expect(200)
  await assign(_id, 'agent2').expect(200)
  await api('agent', 'get', '/' + _id).expect(404)
  await status('agent', _id, 'resolved', 'Old assignment').expect(404)
  await status('agent2', _id, 'resolved', 'Repaired').expect(200)
  const logs = await ActivityLog.find({ ticket: _id, action: 'assigned' }).sort({ _id: 1 })
  expect(logs).toHaveLength(2)
  expect(logs[1]).toMatchObject({ previousValue: actors.agent.id, newValue: actors.agent2.id })
})

it('logs priority changes once and rejects invalid values', async () => {
  const { _id } = await create()
  await patch('admin', _id, 'priority', { priority: 'urgent' }).expect(400)
  for (let i = 0; i < 2; i++) {
    await patch('admin', _id, 'priority', { priority: 'critical' }).expect(200)
  }
  const logs = await ActivityLog.find({ action: 'priority_changed' })
  expect(logs).toHaveLength(1)
  expect(logs[0]).toMatchObject({ previousValue: 'medium', newValue: 'critical' })
})

it('prevents skipping stages or starting an unassigned ticket', async () => {
  const { _id } = await create()
  await status('admin', _id, 'in_progress').expect(409)
  await status('admin', _id, 'resolved', 'Premature').expect(409)
  await status('alice', _id, 'closed').expect(409)
  await assign(_id).expect(200)
  await status('alice', _id, 'in_progress').expect(403)
  await status('agent2', _id, 'in_progress').expect(404)
})

it('requires resolution notes and prevents owners from resolving tickets', async () => {
  const { _id } = await create()
  await assign(_id).expect(200)
  await status('agent', _id, 'in_progress').expect(200)
  await status('agent', _id, 'resolved', '   ').expect(400)
  await status('alice', _id, 'resolved', 'Done').expect(403)
  expect((await Ticket.findById(_id)).status).toBe('in_progress')
})

it('lets the owner reopen a resolution, then close the next resolution', async () => {
  const { _id } = await create()
  await assign(_id).expect(200)
  await status('agent', _id, 'in_progress').expect(200)
  const first = await status('agent', _id, 'resolved', 'Replaced cable').expect(200)
  expect(first.body.ticket.resolvedAt).toBeTruthy()
  await status('bob', _id, 'closed').expect(404)
  await status('agent', _id, 'closed').expect(403)
  await assign(_id, 'agent2').expect(409)
  const reopened = await status('alice', _id, 'in_progress').expect(200)
  expect(reopened.body.ticket.resolvedAt).toBeNull()
  expect(reopened.body.ticket.assignedTo).toBe(actors.agent.id)
  await status('agent', _id, 'resolved', 'Replaced router').expect(200)
  const closed = await status('alice', _id, 'closed').expect(200)
  expect(closed.body.ticket.closedAt).toBeTruthy()
  expect(closed.body.ticket.resolutionNotes).toBe('Replaced router')
  expect(await ActivityLog.countDocuments({ action: 'status_changed' })).toBe(5)
})

it('allows admin transitions and locks closed tickets', async () => {
  const { _id } = await create()
  await assign(_id).expect(200)
  await status('admin', _id, 'in_progress').expect(200)
  await status('admin', _id, 'resolved', 'Fixed').expect(200)
  await status('admin', _id, 'closed').expect(200)
  await status('admin', _id, 'in_progress').expect(409)
  await assign(_id).expect(409)
  await patch('admin', _id, 'priority', { priority: 'low' }).expect(409)
})

it('rejects changes to deleted tickets', async () => {
  const { _id } = await create()
  await api('admin', 'delete', '/' + _id).expect(200)
  await assign(_id).expect(404)
  await status('admin', _id, 'in_progress').expect(404)
  await patch('admin', _id, 'priority', { priority: 'high' }).expect(404)
})

it('rolls back a priority change if activity logging fails', async () => {
  const { _id } = await create()
  const save = vi.spyOn(ActivityLog.prototype, 'save').mockRejectedValueOnce(new Error('private detail'))
  try {
    await patch('admin', _id, 'priority', { priority: 'critical' }).expect(500)
    expect((await Ticket.findById(_id)).priority).toBe('medium')
  } finally {
    save.mockRestore()
  }
})
