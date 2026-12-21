import { useCallback } from 'react'
import { Archive, ArrowUpRight, CircleCheck, CircleDashed, Clock3, Inbox, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { label } from '../services/ticketOptions'
import useRequest from '../hooks/useRequest'
import RequestState from '../components/RequestState'

const actions = {
  created: 'created', updated: 'edited', assigned: 'assigned',
  priority_changed: 'changed priority on', status_changed: 'changed status on',
  commented: 'replied to', internal_note: 'added a staff note to',
}

const dayLabel = new Intl.DateTimeFormat('en', { weekday: 'short', timeZone: 'UTC' })

function Trend({ days }) {
  const max = Math.max(1, ...days.map(day => day.count))
  return <section className="panel">
    <h2>Tickets created</h2>
    <small>Last 7 days &middot; India time</small>
    <div className="trend">
      {days.map(day => <div key={day.date} title={day.date}>
        <strong>{day.count}</strong>
        <div className="bar" style={{ height: (day.count / max) * 110 }} />
        <small>{dayLabel.format(new Date(day.date))}</small>
      </div>)}
    </div>
  </section>
}

function Activity({ events }) {
  return <section className="panel">
    <h2>Recent activity</h2>
    {!events.length && <div className="empty"><Inbox /><p>No activity yet</p></div>}
    {events.map(event => (
      <div className="event" key={event._id}>
        <span className="avatar">{(event.actor?.name || 'System')[0].toUpperCase()}</span>
        <div>
          <strong>{event.actor?.name || 'System'}</strong> {actions[event.action]} <Link
            to={'/tickets/' + event.ticket._id}>
            {event.ticket.ticketNumber}
          </Link>
          {['status_changed', 'priority_changed'].includes(event.action) && event.newValue &&
            <span> to <strong>{label(event.newValue)}</strong></span>}
          <small>{event.ticket.title} &middot; {new Date(event.createdAt).toLocaleString()}</small>
        </div>
      </div>
    ))}
  </section>
}

export default function Dashboard({ api }) {
  const load = useCallback(async signal => {
    const [counts, events] = await Promise.all([
      api.get('/dashboard/stats', { signal }),
      api.get('/dashboard/activity?limit=5', { signal }),
    ])
    return { stats: counts.data.stats, events: events.data.activity }
  }, [api])
  const { data, error, retry } = useRequest(load)
  if (!data) return <RequestState error={error} retry={retry} />
  const { stats, events } = data
  const metrics = [
    ['All tickets', stats.total, Inbox, 'purple', ''],
    ['Open', stats.byStatus.open, CircleDashed, 'blue', 'open'],
    ['In progress', stats.byStatus.in_progress, Clock3, 'gold', 'in_progress'],
    ['Resolved', stats.byStatus.resolved, CircleCheck, 'green', 'resolved'],
    ['Closed', stats.byStatus.closed, Archive, 'closed', 'closed'],
  ]

  return <>
    <section className="metrics" aria-label="Ticket counts">
      {metrics.map(([label, count, Icon, color, status]) =>
        <Link className="panel" key={label} to={status ? '/tickets?status=' + status : '/tickets'}>
          <span className={'icon ' + color}><Icon /></span>
          <span>{label}<strong>{count}</strong></span>
          <ArrowUpRight size={16} />
        </Link>
      )}
    </section>
    <div className="split">
      <Trend days={stats.createdLast7Days} />
      <section className="panel">
        <h2>Priority breakdown</h2>
        <small><Zap size={14} />{stats.activeCritical} active critical</small>
        {Object.entries(stats.byPriority).reverse().map(([priority, count]) => (
          <Link className="priority-row" key={priority} to={'/tickets?priority=' + priority}>
            <span className={'dot ' + priority} />{priority}<strong>{count}</strong>
          </Link>
        ))}
      </section>
    </div>
    <Activity events={events} />
  </>
}
