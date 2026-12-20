import mongoose from 'mongoose'
import Ticket from '../models/Ticket.js'
import ActivityLog from '../models/ActivityLog.js'
import { TicketError } from '../utils/TicketError.js'
import { nextTicketNumber } from './ticketNumberService.js'
import {
  createTicketSchema, updateTicketSchema, ticketParamsSchema, listTicketsSchema
} from '../validators/ticketValidator.js'

// The actor comes from authenticate(). Apply the same scope to counts and records.
export function ticketScope(actor) {
  if (!actor?._id || !actor.isActive) throw new TicketError(401, 'Login required')
  const filter = { deletedAt: null }
  switch (actor.role) {
    case 'user': return { ...filter, createdBy: actor._id }
    case 'agent': return { ...filter, assignedTo: actor._id }
    case 'admin': return filter
    default: throw new TicketError(403, 'Access denied')
  }
}

export async function getTicket(actor, id, session = null) {
  ticketParamsSchema.parse({ id })
  const ticket = await Ticket.findOne({ ...ticketScope(actor), _id: id }).session(session)
  // Inaccessible tickets and nonexistent tickets have the same response.
  if (!ticket) throw new TicketError(404, 'Ticket not found')
  return ticket
}

export async function listTickets(actor, query) {
  const { page, limit, search, ...filters } = listTicketsSchema.parse(query)
  const filter = { ...ticketScope(actor), ...filters }
  if (search) {
    const pattern = new RegExp(RegExp.escape(search), 'i')
    filter.$or = [{ title: pattern }, { ticketNumber: pattern }]
  }

  const [tickets, total] = await Promise.all([
    Ticket.find(filter).sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit).limit(limit).select('-__v').lean(),
    Ticket.countDocuments(filter)
  ])
  return { tickets, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
}

async function record(ticket, actor, action, session) {
  const event = new ActivityLog({ ticket: ticket._id, actor: actor._id, action })
  await event.save({ session })
}

export async function createTicket(actor, body) {
  ticketScope(actor)
  if (actor.role === 'agent') throw new TicketError(403, 'Agents cannot create tickets')
  const data = createTicketSchema.parse(body)
  // Allocate once outside the transaction. Failed saves can leave number gaps.
  const ticketNumber = await nextTicketNumber()
  return mongoose.connection.transaction(async session => {
    const ticket = new Ticket({ ...data, ticketNumber, createdBy: actor._id })
    await ticket.save({ session })
    await record(ticket, actor, 'created', session)
    return ticket
  })
}

export async function updateTicket(actor, id, body) {
  const changes = updateTicketSchema.parse(body)
  return mongoose.connection.transaction(async session => {
    const ticket = await getTicket(actor, id, session)
    if (actor.role === 'agent') throw new TicketError(403, 'Agents cannot edit ticket details')
    if (ticket.status !== 'open') throw new TicketError(409, 'Only open tickets can be edited')

    ticket.set(changes)
    if (!ticket.isModified()) return ticket
    await ticket.save({ session })
    await record(ticket, actor, 'updated', session)
    return ticket
  })
}

export async function deleteTicket(actor, id) {
  if (actor?.role !== 'admin') throw new TicketError(403, 'Admin access required')
  return mongoose.connection.transaction(async session => {
    const ticket = await getTicket(actor, id, session)
    ticket.deletedAt = new Date()
    await ticket.save({ session })
    await record(ticket, actor, 'deleted', session)
  })
}
