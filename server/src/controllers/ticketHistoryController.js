import * as history from '../services/ticketHistoryService.js'

export async function addComment(req, res) {
  const comment = await history.addComment(req.user, req.params.id, req.body)
  return res.status(201).json({ success: true, comment })
}

export async function listComments(req, res) {
  const result = await history.listComments(req.user, req.params.id, req.query)
  return res.json({ success: true, ...result })
}

export async function listActivity(req, res) {
  const result = await history.listActivity(req.user, req.params.id, req.query)
  return res.json({ success: true, ...result })
}
