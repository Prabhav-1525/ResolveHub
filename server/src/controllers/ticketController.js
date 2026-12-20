import * as workflow from '../services/ticketWorkflowService.js'
import * as service from '../services/ticketService.js'

function sendTicket(res, ticket, status = 200) {
  return res.status(status).json({
    success: true,
    ticket: ticket.toObject({ versionKey: false })
  })
}

export async function createTicket(req, res) {
  const ticket = await service.createTicket(req.user, req.body)
  return sendTicket(res, ticket, 201)
}

export async function listTickets(req, res) {
  const result = await service.listTickets(req.user, req.query)
  return res.json({ success: true, ...result })
}

export async function getTicket(req, res) {
  const ticket = await service.getTicket(req.user, req.params.id)
  return sendTicket(res, ticket)
}

export async function updateTicket(req, res) {
  const ticket = await service.updateTicket(req.user, req.params.id, req.body)
  return sendTicket(res, ticket)
}

export async function deleteTicket(req, res) {
  await service.deleteTicket(req.user, req.params.id)
  return res.json({ success: true, message: 'Ticket deleted' })
}

export async function listAgents(req, res) {
  const agents = await workflow.listAgents(req.user)
  return res.json({ success: true, agents })
}

export async function assignTicket(req, res) {
  const ticket = await workflow.assignTicket(req.user, req.params.id, req.body)
  return sendTicket(res, ticket)
}

export async function changePriority(req, res) {
  const ticket = await workflow.changePriority(req.user, req.params.id, req.body)
  return sendTicket(res, ticket)
}

export async function changeStatus(req, res) {
  const ticket = await workflow.changeStatus(req.user, req.params.id, req.body)
  return sendTicket(res, ticket)
}
