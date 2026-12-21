import mongoose from 'mongoose'
import { z } from 'zod'
import { CATEGORIES, PRIORITIES, STATUSES } from '../models/Ticket.js'

const objectId = z.string().refine(value => mongoose.isObjectIdOrHexString(value), {
  message: 'Expected a 24-character MongoDB ID'
})
const text = max => z.string().trim().min(1).max(max)
const editable = {
  title: text(150),
  description: text(5000),
  category: z.enum(CATEGORIES)
}

export const ticketParamsSchema = z.strictObject({ id: objectId })

export const createTicketSchema = z.strictObject({
  ...editable,
  priority: z.enum(PRIORITIES).default('medium')
})

// Priority, assignment and status have separate actions with their own permissions.
export const updateTicketSchema = z.strictObject(editable).partial()
  .refine(data => Object.values(data).some(value => value !== undefined),
    'Provide at least one editable field')

export const assignTicketSchema = z.strictObject({ assignedTo: objectId })
export const prioritySchema = z.strictObject({ priority: z.enum(PRIORITIES) })

// The service checks the current status and the caller's permissions.
export const statusSchema = z.strictObject({
  status: z.enum(STATUSES),
  resolutionNotes: text(3000).optional()
}).superRefine((data, ctx) => {
  if (data.status === 'resolved' && !data.resolutionNotes) {
    ctx.addIssue({ code: 'custom', path: ['resolutionNotes'], message: 'Explain how the issue was resolved' })
  }
  if (data.status !== 'resolved' && data.resolutionNotes !== undefined) {
    ctx.addIssue({ code: 'custom', path: ['resolutionNotes'], message: 'Only include notes when resolving' })
  }
})

const publicComment = z.strictObject({
  body: text(3000),
  isInternal: z.literal(false).default(false)
})
const staffComment = z.strictObject({
  body: text(3000),
  isInternal: z.boolean().default(false)
})

// Supply req.user.role from authentication, never a role from the request body.
export function commentSchemaFor(role) {
  return role === 'agent' || role === 'admin' ? staffComment : publicComment
}

const positiveInt = max => z.string().regex(/^[1-9]\d*$/)
  .transform(Number).pipe(z.number().int().max(max))

export const listTicketsSchema = z.strictObject({
  page: positiveInt(10000).default(1),
  limit: positiveInt(100).default(10),
  search: text(100).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  category: z.enum(CATEGORIES).optional()
})

export const historyQuerySchema = z.strictObject({
  page: z.union([z.literal('latest'), positiveInt(10000)]).default(1),
  limit: positiveInt(100).default(10)
})
