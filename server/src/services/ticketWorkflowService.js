import mongoose from 'mongoose'
import User from '../models/User.js'
import ActivityLog from '../models/ActivityLog.js'
import { getTicket } from './ticketService.js'
import { TicketError } from '../utils/TicketError.js'
import { assignTicketSchema, prioritySchema, statusSchema } from '../validators/ticketValidator.js'

// getTicket also enforces ownership, assignment and soft deletion.
const transitions = {
  open: { in_progress: ['agent', 'admin'] },
  in_progress: { resolved: ['agent', 'admin'] },
  resolved: { in_progress: ['user', 'admin'], closed: ['user', 'admin'] },
  closed: {}
}

function requireAdmin(actor) {
  if (actor?.role !== 'admin' || !actor.isActive) {
    throw new TicketError(403, 'Admin access required')
  }
}

export async function listAgents(actor) {
  requireAdmin(actor)
  return User.find({ role: 'agent', isActive: true })
    .select('_id name email').sort({ name: 1, _id: 1 }).lean()
}

// Commit both writes together. Reading the ticket inside the transaction makes
// a retry check the current assignee and status again before changing anything.
async function changeTicket(actor, id, action, field, applyChange) {
  return mongoose.connection.transaction(async session => {
    const ticket = await getTicket(actor, id, session)
    if (ticket.status === 'closed') throw new TicketError(409, 'Ticket is closed')

    const previousValue = ticket[field]?.toString() ?? null
    await applyChange(ticket, session)
    const newValue = ticket[field]?.toString() ?? null
    if (previousValue === newValue) return ticket

    await ticket.save({ session })
    const log = new ActivityLog({ ticket: ticket._id, actor: actor._id, action, previousValue, newValue })
    await log.save({ session })
    return ticket
  })
}

export async function assignTicket(actor, id, body) {
  requireAdmin(actor)
  const { assignedTo } = assignTicketSchema.parse(body)
  return changeTicket(actor, id, 'assigned', 'assignedTo', async (ticket, session) => {
    if (ticket.status === 'resolved') throw new TicketError(409, 'Reopen the ticket before assigning it')
    const agent = await User.exists({ _id: assignedTo, role: 'agent', isActive: true }).session(session)
    if (!agent) throw new TicketError(400, 'Choose an active support agent')
    ticket.assignedTo = agent._id
  })
}

export async function changePriority(actor, id, body) {
  requireAdmin(actor)
  const { priority } = prioritySchema.parse(body)
  return changeTicket(actor, id, 'priority_changed', 'priority', ticket => {
    ticket.priority = priority
  })
}

export async function changeStatus(actor, id, body) {
  const { status, resolutionNotes } = statusSchema.parse(body)
  return changeTicket(actor, id, 'status_changed', 'status', ticket => {
    const roles = transitions[ticket.status][status]
    if (!roles) throw new TicketError(409, 'Invalid status transition')
    if (!roles.includes(actor.role)) throw new TicketError(403, 'Access denied')

    if (status === 'in_progress') {
      if (!ticket.assignedTo) throw new TicketError(409, 'Assign an agent before starting work')
      // Retain the previous resolution text for reference until the next resolution.
      ticket.resolvedAt = null
    } else if (status === 'resolved') {
      ticket.resolutionNotes = resolutionNotes
      ticket.resolvedAt = new Date()
    } else if (status === 'closed') {
      ticket.closedAt = new Date()
    }
    ticket.status = status
  })
}
