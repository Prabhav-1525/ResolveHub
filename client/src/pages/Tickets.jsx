import { useCallback, useState } from 'react'
import { Search, Inbox } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { priorities, statuses, label } from '../services/ticketOptions'
import useRequest from '../hooks/useRequest'
import RequestState from '../components/RequestState'

function Filters({ params, onChange }) {
  const [search, setSearch] = useState(params.get('search') || '')

  function update(key, value) {
    const next = new URLSearchParams(params)
    next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    onChange(next)
  }

  return <div className="filters">
    <form className="input-box" onSubmit={event => {
      event.preventDefault()
      update('search', search.trim())
    }}>
      <input type="search" value={search} maxLength={100} placeholder="Search by title or number"
        aria-label="Search tickets" onChange={event => setSearch(event.target.value)} />
      <button aria-label="Search"><Search /></button>
    </form>
    <select aria-label="Status" value={params.get('status') || ''} onChange={e => update('status', e.target.value)}>
      <option value="">All statuses</option>
      {statuses.map(s => <option key={s} value={s}>{label(s)}</option>)}
    </select>
    <select aria-label="Priority" value={params.get('priority') || ''} onChange={e => update('priority', e.target.value)}>
      <option value="">All priorities</option>
      {priorities.map(p => <option key={p} value={p}>{label(p)}</option>)}
    </select>
    <button onClick={() => { setSearch(''); onChange({}) }}>Reset</button>
  </div>
}

export default function Tickets({ api }) {
  const [params, setParams] = useSearchParams()
  const load = useCallback(async signal => {
    const { data } = await api.get('/tickets', { params, signal })
    return data
  }, [api, params])
  const { data, error, retry } = useRequest(load)

  function goTo(page) {
    const next = new URLSearchParams(params)
    next.set('page', page)
    setParams(next)
  }

  return <section className="panel">
    <Filters key={params.get('search') || ''} params={params} onChange={setParams} />
    {!data ? <RequestState error={error} retry={retry} /> : <>
      {!data.tickets.length && <div className="empty"><Inbox /><p>{params.size ? 'No matching tickets. Try resetting your filters.' : 'No tickets yet.'}</p></div>}
      {data.tickets.map(ticket => (
        <details key={ticket._id} className="ticket">
          <summary>
            <span><small>{ticket.ticketNumber} &middot; {label(ticket.category)}</small>
              <strong>{ticket.title}</strong></span>
            <span><span className={'dot ' + ticket.priority} />{label(ticket.priority)}</span>
            <span className={'pill ' + ticket.status}>{label(ticket.status)}</span>
          </summary>
          <div className="details">
            <p>{ticket.description}</p>
            {ticket.resolutionNotes && <p><strong>Resolution notes</strong><br />{ticket.resolutionNotes}</p>}
            <small>Created {new Date(ticket.createdAt).toLocaleString()}</small>
          </div>
        </details>
      ))}
      {data.pagination.pages > 1 && <footer>
        <button disabled={data.pagination.page === 1} onClick={() => goTo(data.pagination.page - 1)}>Previous</button>
        Page {data.pagination.page} of {data.pagination.pages}
        <button disabled={data.pagination.page >= data.pagination.pages} onClick={() => goTo(data.pagination.page + 1)}>Next</button>
      </footer>}
    </>}
  </section>
}
