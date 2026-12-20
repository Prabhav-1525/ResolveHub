import mongoose from 'mongoose'

const commentSchema = new mongoose.Schema({
  ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true, immutable: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  body: { type: String, required: true, trim: true, maxlength: 3000 },
  isInternal: { type: Boolean, required: true, default: false, immutable: true }
}, { timestamps: true, strict: 'throw' })

commentSchema.index({ ticket: 1, createdAt: 1, _id: 1 })

// Call only after checking access to the active ticket. Use the authenticated role.
commentSchema.statics.forTicket = function (ticketId, role) {
  const filter = { ticket: ticketId }
  if (role !== 'agent' && role !== 'admin') filter.isInternal = false
  return this.find(filter).sort({ createdAt: 1, _id: 1 })
}

export default mongoose.model('Comment', commentSchema)
