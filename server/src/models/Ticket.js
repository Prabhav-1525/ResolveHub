import mongoose from 'mongoose'

export const CATEGORIES = ['hardware', 'software', 'network', 'account', 'other']
export const PRIORITIES = ['low', 'medium', 'high', 'critical']
export const STATUSES = ['open', 'in_progress', 'resolved', 'closed']

const ticketSchema = new mongoose.Schema({
  ticketNumber: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
    match: /^RH-[1-9]\d{3,}$/
  },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  description: { type: String, required: true, trim: true, maxlength: 5000 },
  category: { type: String, required: true, enum: CATEGORIES },
  priority: { type: String, required: true, enum: PRIORITIES, default: 'medium' },
  status: { type: String, required: true, enum: STATUSES, default: 'open' },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    immutable: true
  },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  resolutionNotes: { type: String, trim: true, maxlength: 3000, default: '' },
  resolvedAt: { type: Date, default: null },
  closedAt: { type: Date, default: null },
  deletedAt: { type: Date, default: null }
}, { timestamps: true, optimisticConcurrency: true })

// Use this filter for active lists, scoped detail queries and dashboard counts.
ticketSchema.query.active = function () {
  return this.where({ deletedAt: null })
}

ticketSchema.index({ createdBy: 1, deletedAt: 1, createdAt: -1 })
ticketSchema.index({ assignedTo: 1, deletedAt: 1, createdAt: -1 })
ticketSchema.index({ deletedAt: 1, createdAt: -1 })

export default mongoose.model('Ticket', ticketSchema)
