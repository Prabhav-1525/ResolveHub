import { expect, it } from 'vitest'
import {
  assignTicketSchema, commentSchemaFor, createTicketSchema, listTicketsSchema,
  prioritySchema, statusSchema, ticketParamsSchema, updateTicketSchema
} from '../src/validators/ticketValidator.js'

const id = '507f1f77bcf86cd799439011'
const data = { title: '  Wi-Fi drops  ', description: 'Every hour', category: 'network' }

it('trims text and defaults to medium priority', () => {
  expect(createTicketSchema.parse(data)).toMatchObject({ title: 'Wi-Fi drops', priority: 'medium' })
})

it('rejects client-controlled fields at creation', () => {
  for (const key of ['createdBy', 'assignedTo', 'ticketNumber', 'status', 'deletedAt', 'role']) {
    expect(createTicketSchema.safeParse({ ...data, [key]: id }).success).toBe(false)
  }
})

it('enforces required text and category constraints', () => {
  for (const patch of [{ title: ' ' }, { description: 'x'.repeat(5001) }, { category: 'misc' }]) {
    expect(createTicketSchema.safeParse({ ...data, ...patch }).success).toBe(false)
  }
})

it('accepts a partial edit but rejects empty edits and privileged changes', () => {
  expect(updateTicketSchema.parse({ title: 'Printer' })).toEqual({ title: 'Printer' })
  for (const change of [{}, { status: 'closed' }, { priority: 'high' }, { assignedTo: id }]) {
    expect(updateTicketSchema.safeParse(change).success).toBe(false)
  }
  expect(prioritySchema.parse({ priority: 'critical' }).priority).toBe('critical')
})

it('validates ticket and agent IDs', () => {
  expect(ticketParamsSchema.parse({ id }).id).toBe(id)
  expect(assignTicketSchema.parse({ assignedTo: id }).assignedTo).toBe(id)
  expect(ticketParamsSchema.safeParse({ id: 'RH-1001' }).success).toBe(false)
  expect(assignTicketSchema.safeParse({ assignedTo: 'invalid' }).success).toBe(false)
})

it('requires notes only when resolving', () => {
  expect(statusSchema.safeParse({ status: 'resolved' }).success).toBe(false)
  expect(statusSchema.safeParse({ status: 'resolved', resolutionNotes: ' ' }).success).toBe(false)
  expect(statusSchema.safeParse({ status: 'closed', resolutionNotes: 'Late' }).success).toBe(false)
  expect(statusSchema.safeParse({ status: 'resolved', resolutionNotes: 'Replaced cable' }).success).toBe(true)
})

it('only staff may mark a comment internal', () => {
  const note = { body: 'Staff update', isInternal: true }
  expect(commentSchemaFor('user').safeParse(note).success).toBe(false)
  expect(commentSchemaFor('user').parse({ body: 'Hello' }).isInternal).toBe(false)
  for (const role of ['agent', 'admin']) expect(commentSchemaFor(role).parse(note)).toEqual(note)
})

it('parses query strings and rejects invalid pagination or unknown filters', () => {
  expect(listTicketsSchema.parse({})).toEqual({ page: 1, limit: 10 })
  expect(listTicketsSchema.parse({ page: '2', limit: '100' })).toEqual({ page: 2, limit: 100 })
  for (const query of [{ page: '0' }, { limit: '101' }, { page: '1.5' }, { createdBy: id }]) {
    expect(listTicketsSchema.safeParse(query).success).toBe(false)
  }
})
