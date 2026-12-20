import Counter from '../models/Counter.js'

// One atomic increment per allocation. Failed ticket saves can leave gaps.
// Numbers are never recycled when a ticket is deleted.
export async function nextTicketNumber() {
  const counter = await Counter.findOneAndUpdate(
    { _id: 'ticket' },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  )

  return 'RH-' + (1000 + counter.seq)
}
