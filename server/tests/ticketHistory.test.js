import { afterAll, beforeAll, expect, it } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import Comment from '../src/models/Comment.js'
import ActivityLog from '../src/models/ActivityLog.js'

let db
const ticket = new mongoose.Types.ObjectId()
const actor = new mongoose.Types.ObjectId()
const other = new mongoose.Types.ObjectId()

beforeAll(async () => {
  db = await MongoMemoryServer.create()
  await mongoose.connect(db.getUri('resolvehub_history_tests'))
  await Comment.create([
    { ticket, author: actor, body: '  Public reply  ' },
    { ticket, author: actor, body: 'Staff note', isInternal: true },
    { ticket: other, author: actor, body: 'Different ticket' }
  ])
  await ActivityLog.create([
    { ticket, actor, action: 'status_changed', previousValue: 'open', newValue: 'in_progress' },
    { ticket, actor, action: 'internal_note' },
    { ticket: other, actor, action: 'created' }
  ])
}, 120000)

afterAll(async () => {
  await mongoose.disconnect()
  await db?.stop()
}, 30000)

it('keeps private comments out of the public view', async () => {
  const comments = await Comment.forTicket(ticket, 'user')
  expect(comments.map(c => c.body)).toEqual(['Public reply'])
  expect(await Comment.forTicket(ticket, 'agent')).toHaveLength(2)
})

it('keeps staff-only events out of the public timeline', async () => {
  const events = await ActivityLog.forTicket(ticket, 'user')
  expect(events.map(e => e.action)).toEqual(['status_changed'])
  expect(await ActivityLog.forTicket(ticket, 'admin')).toHaveLength(2)
})

it('rejects blank comments and client-supplied log text', async () => {
  await expect(Comment.create({ ticket, author: actor, body: '  ' }))
    .rejects.toMatchObject({ name: 'ValidationError' })
  await expect(ActivityLog.create({ ticket, actor, action: 'commented', newValue: 'Private text' }))
    .rejects.toMatchObject({ name: 'ValidationError' })
})

it('allows a valid agent ID and rejects incorrect priority labels', async () => {
  const log = await ActivityLog.create({ ticket: other, actor, action: 'assigned', newValue: actor.toString() })
  expect(log.newValue).toBe(actor.toString())
  await expect(ActivityLog.create({ ticket, actor, action: 'priority_changed', newValue: 'urgent' }))
    .rejects.toMatchObject({ name: 'ValidationError' })
})
