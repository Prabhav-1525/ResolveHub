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
  for (const name of ['alice', 'bob', 'agent', 'admin']) {
    const role = ['alice', 'bob'].includes(name) ? 'user' : name
    const user = await User.create({ name, role, email: name + '@example.com', passwordHash: 'unused' })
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
