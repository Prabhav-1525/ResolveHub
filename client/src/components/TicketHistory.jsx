import { useCallback, useState } from 'react'
import { LockKeyhole, Send } from 'lucide-react'
import useRequest from '../hooks/useRequest'
import { label } from '../services/ticketOptions'
import RequestState from './RequestState'

function describe(event) {
  switch (event.action) {
    case 'created': return 'created the ticket'
    case 'updated': return 'edited the ticket'
    case 'assigned': return event.previousValue ? 'reassigned the ticket' : 'assigned the ticket'
    case 'commented': return 'posted a reply'
    case 'internal_note': return 'added an internal note'
    case 'status_changed':
    case 'priority_changed':
      return 'changed ' + event.action.split('_')[0] + ' from ' +
        label(event.previousValue) + ' to ' + label(event.newValue)
    default: return 'updated the ticket'
  }
}

function HistoryPage({ api, url, activity }) {
  const [page, setPage] = useState(1)
  const load = useCallback(async signal => {
    const { data } = await api.get(url, { params: { page, limit: 10 }, signal })
    return data
  }, [api, page, url])
  const { data, error, retry } = useRequest(load)
  if (!data) return <RequestState error={error} retry={retry} />

  const rows = activity ? data.activity : data.comments
  return <>
    {!rows.length && <p className="empty">No messages yet.</p>}
    {rows.map(row => (
      <article key={row._id} className={row.isInternal ? 'private' : ''}>
        {row.isInternal && <small><LockKeyhole />Internal note</small>}
        {activity ? <p><strong>{row.actor?.name || 'System'}</strong> {describe(row)}</p> :
          <><strong>{row.author?.name || 'Former member'}</strong><p>{row.body}</p></>}
        <small>{new Date(row.createdAt).toLocaleString()}</small>
      </article>
    ))}
    {data.pagination.pages > 1 && <footer>
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      {page} / {data.pagination.pages}
      <button disabled={page >= data.pagination.pages} onClick={() => setPage(page + 1)}>Next</button>
    </footer>}
  </>
}

export default function TicketHistory({ api, path, staff, version, closed, busy, save }) {
  const [activity, setActivity] = useState(false)
  const [internal, setInternal] = useState(false)
  const [body, setBody] = useState('')
  const url = path + (activity ? '/activity' : '/comments')

  async function submit(event) {
    event.preventDefault()
    const sent = await save('comments', { body: body.trim(), isInternal: internal },
      internal ? 'Internal note added' : 'Reply sent')
    if (sent) {
      setInternal(false)
      setBody('')
    }
  }

  return <section className="panel thread">
    <div className="switcher">
      <button aria-pressed={!activity} onClick={() => setActivity(false)}>Conversation</button>
      <button aria-pressed={activity} onClick={() => setActivity(true)}>Activity</button>
    </div>
    <HistoryPage key={url + version} api={api} url={url} activity={activity} />
    {!activity && !closed && <form onSubmit={submit} className={internal ? 'private' : ''}>
      {staff && <label className="note-toggle">
        <input type="checkbox" checked={internal} disabled={busy} onChange={e => setInternal(e.target.checked)} />
        Internal note (staff only)
      </label>}
      <textarea aria-label={internal ? 'Internal note' : 'Reply'} maxLength={3000} rows={3} required
        value={body} disabled={busy} onChange={e => setBody(e.target.value)}
        placeholder={internal ? 'Only support staff can read this note.' : 'Write a reply...'} />
      <button className="primary" disabled={!body.trim() || busy}>
        <Send />{internal ? 'Add internal note' : 'Send reply'}
      </button>
    </form>}
  </section>
}
