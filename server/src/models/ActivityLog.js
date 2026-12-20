import mongoose from 'mongoose'
import { PRIORITIES, STATUSES } from './Ticket.js'

const actions = [
  'created', 'updated', 'assigned', 'priority_changed', 'status_changed',
  'commented', 'internal_note', 'deleted'
]

// Only store the changed status, priority or agent ID. Never copy comment text.
function validChangeValue(value) {
  if (value == null) return true
  if (this.action === 'status_changed') return STATUSES.includes(value)
  if (this.action === 'priority_changed') return PRIORITIES.includes(value)
  if (this.action === 'assigned') return mongoose.isObjectIdOrHexString(value)
  return false
}

const activitySchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  action: { type: String, enum: actions, required: true },
  previousValue: { type: String, default: null, validate: validChangeValue },
  newValue: { type: String, default: null, validate: validChangeValue }
}, { timestamps: { createdAt: true, updatedAt: false }, strict: 'throw' })

activitySchema.index({ ticket: 1, createdAt: 1, _id: 1 })

// The service must check ticket ownership or assignment first.
activitySchema.statics.forTicket = function (ticketId, role) {
  const filter = { ticket: ticketId }
  if (role !== 'agent' && role !== 'admin') filter.action = { $ne: 'internal_note' }
  return this.find(filter).sort({ createdAt: 1, _id: 1 })
}

export default mongoose.model('ActivityLog', activitySchema)
