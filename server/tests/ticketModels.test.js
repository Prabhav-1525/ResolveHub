import { afterAll, beforeAll, expect, it } from 'vitest'
import { MongoMemoryServer } from 'mongodb-memory-server'
import mongoose from 'mongoose'
import Ticket from '../src/models/Ticket.js'
import Counter from '../src/models/Counter.js'
import { nextTicketNumber } from '../src/services/ticketNumberService.js'

let db
const details = {
  title: 'Office Wi-Fi keeps disconnecting',
  description: 'The connection drops every five minutes.',
  category: 'network',
  createdBy: new mongoose.Types.ObjectId()
}

beforeAll(async () => {
  db = await MongoMemoryServer.create()
  await mongoose.connect(db.getUri('resolvehub_ticket_tests'))
  await Promise.all([Ticket.init(), Counter.init()])
}, 120000)

afterAll(async () => {
  await mongoose.disconnect()
  await db?.stop()
}, 30000)

it('defaults to open, medium priority and unassigned', async () => {
  const ticket = new Ticket({ ...details, ticketNumber: 'RH-1001' })
  await ticket.validate()
  expect(ticket).toMatchObject({
    status: 'open', priority: 'medium', assignedTo: null, deletedAt: null
  })
})

it('rejects invalid fields and a missing owner', async () => {
  const ticket = new Ticket({
    ...details, ticketNumber: 'bad', title: ' ', category: 'misc',
    priority: 'urgent', status: 'done', createdBy: undefined
  })
  const error = await ticket.validate().catch(err => err)
  expect(error).toBeInstanceOf(mongoose.Error.ValidationError)
  for (const key of ['ticketNumber', 'title', 'category', 'priority', 'status', 'createdBy']) {
    expect(error.errors[key]).toBeDefined()
  }
})

it('allocates 50 different numbers under concurrent creation', async () => {
  const tickets = await Promise.all(Array.from({ length: 50 }, async () =>
    Ticket.create({ ...details, ticketNumber: await nextTicketNumber() })
  ))
  expect(tickets.map(t => t.ticketNumber).sort()).toEqual(
    Array.from({ length: 50 }, (_, i) => 'RH-' + (1001 + i))
  )
  await Ticket.updateOne({ ticketNumber: 'RH-1001' }, { deletedAt: new Date() })
  expect(await nextTicketNumber()).toBe('RH-1051')
}, 15000)

it('rejects duplicate ticket numbers at the database level', async () => {
  const data = { ...details, ticketNumber: 'RH-9000' }
  await Ticket.create(data)
  await expect(Ticket.create(data)).rejects.toMatchObject({ code: 11000 })
})

it('hides soft-deleted tickets from active queries and keeps the record', async () => {
  const ticket = await Ticket.create({ ...details, ticketNumber: 'RH-9001' })
  ticket.deletedAt = new Date()
  await ticket.save()
  expect(await Ticket.findById(ticket.id).active()).toBeNull()
  expect(await Ticket.findById(ticket.id)).not.toBeNull()
})
