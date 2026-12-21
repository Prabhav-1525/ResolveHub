import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { MongoMemoryReplSet } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import jwt from 'jsonwebtoken'
import request from 'supertest'
import app from '../src/app.js'
import User from '../src/models/User.js'
import Ticket from '../src/models/Ticket.js'
import Comment from '../src/models/Comment.js'
import ActivityLog from '../src/models/ActivityLog.js'

let db
let ticket
let number = 5000
const users = {}
const tokens = {}

beforeAll(async () => {
  vi.stubEnv('JWT_SECRET', randomBytes(32).toString('hex'))
  db = await MongoMemoryReplSet.create({ replSet: { count: 1 } })
  await mongoose.connect(db.getUri('discussion_test'))
  await Promise.all([User.init(), Ticket.init(), Comment.init(), ActivityLog.init()])
  for (const [name, role] of Object.entries({
    owner: 'user', other: 'user', agent: 'agent', backup: 'agent', admin: 'admin'
  })) {
    const user = await User.create({ name, role, email: name + '@example.com', passwordHash: 'unused' })
    users[name] = user
    tokens[name] = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '5m' })
  }
}, 120000)

afterAll(async () => {
  await mongoose.disconnect()
  await db?.stop()
  vi.unstubAllEnvs()
}, 30000)

beforeEach(async () => {
  ticket = await Ticket.create({
    ticketNumber: 'RH-' + (++number), title: 'Printer', description: 'Paper jam',
    category: 'hardware', createdBy: users.owner._id, assignedTo: users.agent._id
  })
})

function call(name, method, endpoint) {
  const req = request(app)[method]('/api/tickets/' + ticket.id + '/' + endpoint)
  return name ? req.auth(tokens[name], { type: 'bearer' }) : req
}

const post = (name, body) => call(name, 'post', 'comments').send(body)
const comments = name => call(name, 'get', 'comments')
const activity = name => call(name, 'get', 'activity')

it('requires login for all three endpoints', async () => {
  await comments(null).expect(401)
  await activity(null).expect(401)
  await post(null, { body: 'Hello' }).expect(401)
})

it('stores a trimmed public reply with its authenticated author', async () => {
  const res = await post('owner', { body: '  Help  ' }).expect(201)
  expect(res.body.comment).toMatchObject({ body: 'Help', isInternal: false })
  expect(res.body.comment.author).toEqual({ _id: users.owner.id, name: 'owner', role: 'user' })
  const thread = await comments('agent').expect(200)
  expect(thread.body.comments[0].author).toEqual(res.body.comment.author)
  const log = await activity('owner').expect(200)
  expect(log.body.activity[0].actor).toEqual(res.body.comment.author)
  expect(log.body.activity[0].action).toBe('commented')
})

it('rejects forged authors, empty replies and oversized text', async () => {
  for (const data of [{ body: 'Hi', author: users.admin.id }, { body: '  ' }, { body: 'x'.repeat(3001) }]) {
    await post('owner', data).expect(400)
  }
  expect(await Comment.countDocuments({ ticket: ticket.id })).toBe(0)
})

it('does not let a ticket owner write internal notes or forge a role', async () => {
  await post('owner', { body: 'Staff', isInternal: true }).expect(400)
  await post('owner', { body: 'Staff', isInternal: true, role: 'admin' }).expect(400)
  expect(await ActivityLog.countDocuments({ ticket: ticket.id })).toBe(0)
})

it('hides internal notes, events and totals from the owner', async () => {
  await post('agent', { body: 'Internal detail', isInternal: true }).expect(201)
  await post('admin', { body: 'Private follow-up', isInternal: true }).expect(201)
  const current = await Ticket.findById(ticket.id)
  expect(current.updatedAt).toEqual(ticket.updatedAt)
  const thread = await comments('owner').expect(200)
  const events = await activity('owner').expect(200)
  expect(thread.body.comments).toEqual([])
  expect(events.body.activity).toEqual([])
  expect(thread.body.pagination.total).toBe(0)
  expect(events.body.pagination.total).toBe(0)
  expect((await comments('agent').expect(200)).body.comments).toHaveLength(2)
  const staff = await activity('admin').expect(200)
  expect(staff.body.activity.map(e => e.action)).toEqual(['internal_note', 'internal_note'])
  expect(JSON.stringify(staff.body)).not.toContain('Internal detail')
})

it('keeps unrelated users and unassigned agents out of all three endpoints', async () => {
  for (const name of ['other', 'backup']) {
    await comments(name).expect(404)
    await activity(name).expect(404)
    await post(name, { body: 'Hello' }).expect(404)
  }
})

it('transfers private-note visibility on reassignment', async () => {
  await post('agent', { body: 'Handoff', isInternal: true }).expect(201)
  await call('admin', 'patch', 'assign').send({ assignedTo: users.backup.id }).expect(200)
  await comments('agent').expect(404)
  await activity('agent').expect(404)
  await post('agent', { body: 'Late update' }).expect(404)
  const res = await comments('backup').expect(200)
  expect(res.body.comments[0].body).toBe('Handoff')
})

it('paginates only visible items, oldest first', async () => {
  await post('owner', { body: 'First' }).expect(201)
  await post('admin', { body: 'Hidden', isInternal: true }).expect(201)
  await post('agent', { body: 'Second' }).expect(201)
  const res = await comments('owner').query({ limit: 1, page: 2 }).expect(200)
  expect(res.body.comments.map(c => c.body)).toEqual(['Second'])
  expect(res.body.pagination).toEqual({ limit: 1, page: 2, pages: 2, total: 2 })
  const log = await activity('owner').query({ limit: 1, page: 2 }).expect(200)
  expect(log.body.activity[0].actor.name).toBe('agent')
  expect(log.body.pagination).toEqual(res.body.pagination)
})

it('finds the latest page after removing staff-only entries', async () => {
  await post('owner', { body: 'Initial question' }).expect(201)
  await post('agent', { body: 'Public reply' }).expect(201)
  await post('agent', { body: 'Handoff', isInternal: true }).expect(201)
  const query = { page: 'latest', limit: 1 }
  const customer = await comments('owner').query(query).expect(200)
  expect(customer.body.pagination).toEqual({ page: 2, pages: 2, total: 2, limit: 1 })
  expect(customer.body.comments[0].body).toBe('Public reply')
  const events = await activity('owner').query(query).expect(200)
  expect(events.body.pagination).toEqual(customer.body.pagination)
  expect(events.body.activity[0].action).toBe('commented')
  const staff = await comments('agent').query(query).expect(200)
  expect(staff.body.pagination.page).toBe(3)
  expect(staff.body.comments[0].body).toBe('Handoff')
})

it('returns a valid latest page for an empty conversation', async () => {
  const res = await comments('owner').query({ page: 'latest' }).expect(200)
  expect(res.body.pagination).toEqual({ page: 1, pages: 0, total: 0, limit: 10 })
  expect(res.body.comments).toEqual([])
  await comments('owner').query({ page: 'invalid' }).expect(400)
})

it('rejects visibility overrides and invalid pagination', async () => {
  await comments('owner').query({ isInternal: true }).expect(400)
  await activity('admin').query({ page: 0 }).expect(400)
  await comments('agent').query({ limit: 101 }).expect(400)
})

it('keeps a closed ticket readable and blocks new posts', async () => {
  await post('agent', { body: 'Resolved' }).expect(201)
  await Ticket.updateOne({ _id: ticket.id }, { status: 'closed' })
  await post('owner', { body: 'Late' }).expect(409)
  await post('admin', { body: 'Late note', isInternal: true }).expect(409)
  expect((await comments('owner').expect(200)).body.comments).toHaveLength(1)
  await activity('owner').expect(200)
})

it('blocks thread access for deleted tickets, including admins', async () => {
  await Ticket.updateOne({ _id: ticket.id }, { deletedAt: new Date() })
  await comments('admin').expect(404)
  await activity('agent').expect(404)
  await post('owner', { body: 'Hello' }).expect(404)
})

it('rolls back the comment if the activity write fails', async () => {
  const stub = vi.spyOn(ActivityLog.prototype, 'save').mockRejectedValueOnce(new Error('private detail'))
  try {
    const res = await post('owner', { body: 'Hello' }).expect(500)
    expect(res.body.message).toBe('Internal Server Error')
    expect(await Comment.countDocuments({ ticket: ticket.id })).toBe(0)
    expect((await Ticket.findById(ticket.id)).updatedAt).toEqual(ticket.updatedAt)
  } finally {
    stub.mockRestore()
  }
})
