import mongoose from 'mongoose'
import Comment from '../models/Comment.js'
import ActivityLog from '../models/ActivityLog.js'
import Ticket from '../models/Ticket.js'
import { TicketError } from '../utils/TicketError.js'
import { commentSchemaFor, historyQuerySchema } from '../validators/ticketValidator.js'
import { getTicket, ticketScope } from './ticketService.js'

export async function addComment(actor, id, body) {
  const { body: text, isInternal } = commentSchemaFor(actor.role).parse(body)

  return mongoose.connection.transaction(async session => {
    const ticket = await getTicket(actor, id, session)
    if (ticket.status === 'closed') throw new TicketError(409, 'Ticket is closed')

    // Write to the ticket as well: a concurrent reassignment or deletion must
    // conflict and retry authorization. Private notes leave public timestamps alone.
    const result = await Ticket.updateOne(
      { _id: ticket._id, ...ticketScope(actor) },
      { $inc: { __v: 1 } },
      { session, timestamps: !isInternal }
    )
    if (result.matchedCount !== 1) throw new TicketError(404, 'Ticket not found')

    const comment = new Comment({ ticket: ticket._id, author: actor._id, body: text, isInternal })
    await comment.save({ session })
    const event = new ActivityLog({
      ticket: ticket._id,
      actor: actor._id,
      action: isInternal ? 'internal_note' : 'commented'
    })
    await event.save({ session })

    return {
      ...comment.toObject({ versionKey: false }),
      author: { _id: actor._id, name: actor.name, role: actor.role }
    }
  })
}

async function readPage(actor, id, query, Model, personField) {
  const { page: requestedPage, limit } = historyQuerySchema.parse(query)
  return mongoose.connection.transaction(async session => {
    // Verify the parent ticket first. Read rows and totals from the same snapshot.
    const ticket = await getTicket(actor, id, session)
    const visible = Model.forTicket(ticket._id, actor.role)
    const total = await Model.countDocuments(visible.getFilter()).session(session)
    // Determine the last page from this viewer's visible rows in the same snapshot.
    const pages = Math.ceil(total / limit)
    const page = requestedPage === 'latest' ? Math.max(1, pages) : requestedPage
    const rows = await visible.session(session)
      .select('-__v').skip((page - 1) * limit).limit(limit)
      .populate(personField, '_id name role').lean()

    return { rows, pagination: { page, limit, total, pages } }
  }, { readConcern: { level: 'snapshot' } })
}

export async function listComments(actor, id, query) {
  const { rows, pagination } = await readPage(actor, id, query, Comment, 'author')
  return { comments: rows, pagination }
}

export async function listActivity(actor, id, query) {
  const { rows, pagination } = await readPage(actor, id, query, ActivityLog, 'actor')
  return { activity: rows, pagination }
}
