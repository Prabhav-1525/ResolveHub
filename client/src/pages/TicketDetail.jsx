import { useCallback, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ArrowLeft, RefreshCw } from 'lucide-react'
import { toast } from 'react-hot-toast'
import RequestState from '../components/RequestState'
import TicketActions from '../components/TicketActions'
import TicketHistory from '../components/TicketHistory'
import { label } from '../services/ticketOptions'
import { messageFor } from '../services/api'
import useRequest from '../hooks/useRequest'
import './ticket.css'

function Ticket({ api, user, initial, agents }) {
  const [ticket, setTicket] = useState(initial)
  const [version, setVersion] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const path = '/tickets/' + ticket._id

  async function save(action, body, message) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      const url = path + '/' + action
      if (action === 'comments') {
        await api.post(url, body)
      } else {
        const { data } = await api.patch(url, body)
        setTicket(data.ticket)
      }
      setVersion(n => n + 1)
      toast.success(message, { id: 'ticket-update' })
      return true
    } catch (err) {
      setError(messageFor(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  return <>
    {error && <p role="alert">{error}</p>}
    <div className="ticket-grid">
      <section className="panel issue">
        <div className="meta">
          <strong>{ticket.ticketNumber}</strong>
          <span className={'pill ' + ticket.status}>{label(ticket.status)}</span>
          <span><span className={'dot ' + ticket.priority} />{label(ticket.priority)}</span>
        </div>
        <h2>{ticket.title}</h2>
        <small>{label(ticket.category)} &middot; Created {new Date(ticket.createdAt).toLocaleString()}</small>
        <p>{ticket.description}</p>
        {ticket.resolutionNotes && <div className="resolution">
          <strong>{ticket.resolvedAt ? 'Resolution' : 'Previous resolution'}</strong>
          <p>{ticket.resolutionNotes}</p>
        </div>}
      </section>
      <TicketActions ticket={ticket} role={user.role} agents={agents} save={save} busy={busy} />
      <TicketHistory api={api} path={path} version={version} staff={user.role !== 'user'}
        closed={ticket.status === 'closed'} save={save} busy={busy} />
    </div>
  </>
}

export default function TicketDetail({ api, user }) {
  const { id } = useParams()
  const { state } = useLocation()
  const valid = /^[a-f0-9]{24}$/i.test(id)
  const load = useCallback(async signal => {
    if (!valid) return null
    const [detail, directory] = await Promise.all([
      api.get('/tickets/' + id, { signal }),
      user.role === 'admin' ? api.get('/users/agents', { signal }) : null,
    ])
    return { ticket: detail.data.ticket, agents: directory?.data.agents || [] }
  }, [api, id, user.role, valid])
  const { data, error, retry } = useRequest(load)

  return <>
    <div className="ticket-nav">
      <Link to={state?.back ? '/tickets?' + state.back : '/tickets'}><ArrowLeft />Back to tickets</Link>
      {data && <button onClick={retry}><RefreshCw />Refresh</button>}
    </div>
    {!valid ? <p role="alert">Invalid ticket ID.</p> : data ?
      <Ticket key={id} api={api} user={user} initial={data.ticket} agents={data.agents} /> :
      <RequestState error={error} retry={retry} />}
  </>
}
