import { useState } from 'react'
import { label, priorities } from '../services/ticketOptions'

function AdminControls({ ticket, agents, save, busy }) {
  const [assignedTo, setAssignedTo] = useState(ticket.assignedTo || '')
  const [priority, setPriority] = useState(ticket.priority)

  return <>
    {ticket.status !== 'resolved' && <label>Assigned agent
      <select value={assignedTo} onChange={e => setAssignedTo(e.target.value)}>
        <option value="" disabled>{agents.length ? 'Choose an agent' : 'No active agents'}</option>
        {agents.map(agent => <option key={agent._id} value={agent._id}>{agent.name}</option>)}
      </select>
    </label>}
    {ticket.status !== 'resolved' && assignedTo && assignedTo !== ticket.assignedTo &&
      <button className="secondary" disabled={busy}
        onClick={() => save('assign', { assignedTo }, 'Agent assigned')}>Save assignment</button>}
    <label>Priority
      <select value={priority} onChange={e => setPriority(e.target.value)}>
        {priorities.map(p => <option key={p} value={p}>{label(p)}</option>)}
      </select>
    </label>
    {priority !== ticket.priority && <button className="secondary" disabled={busy}
      onClick={() => save('priority', { priority }, 'Priority updated')}>Save priority</button>}
  </>
}

export default function TicketActions({ ticket, role, agents, save, busy }) {
  const admin = role === 'admin'
  const staff = admin || role === 'agent'
  const start = () => save('status', { status: 'in_progress' }, 'Ticket in progress')
  const close = () => save('status', { status: 'closed' }, 'Ticket closed')

  function resolve(event) {
    event.preventDefault()
    const resolutionNotes = new FormData(event.currentTarget).get('notes').trim()
    save('status', { status: 'resolved', resolutionNotes }, 'Resolution submitted')
  }

  return <section className="panel actions">
    <h2>Ticket status</h2>
    {admin && ticket.status !== 'closed' && <AdminControls {...{ ticket, agents, save, busy }} />}
    {ticket.status === 'open' && <p>{ticket.assignedTo ? 'Assigned to support.' : 'Waiting for assignment.'}</p>}
    {ticket.status === 'open' && staff && ticket.assignedTo &&
      <button className="primary" disabled={busy} onClick={start}>Start work</button>}
    {ticket.status === 'in_progress' && (staff ?
      <form onSubmit={resolve}>
        <label>Resolution notes
          <textarea name="notes" rows={4} maxLength={3000} required placeholder="How did you fix the issue?"
            onChange={event => event.target.setCustomValidity(event.target.value.trim() ? '' : 'Enter a resolution.')} />
        </label>
        <button className="primary" disabled={busy}>Resolve ticket</button>
      </form> : <p>Support is working on your request.</p>)}
    {ticket.status === 'resolved' && (role === 'agent' ?
      <p>Waiting for the customer to confirm the fix.</p> : <>
        <p>Close the ticket if the fix worked. Closed tickets cannot be reopened.</p>
        <button className="primary" disabled={busy} onClick={close}>Accept and close</button>
        <button className="secondary" disabled={busy} onClick={start}>Reopen ticket</button>
      </>)}
    {ticket.status === 'closed' && <p>Closed on {new Date(ticket.closedAt).toLocaleString()}. The conversation is read-only.</p>}
  </section>
}
