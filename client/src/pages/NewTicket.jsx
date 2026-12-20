import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { toast } from 'react-hot-toast'
import { messageFor } from '../services/api'
import { categories, priorities, label } from '../services/ticketOptions'

export default function NewTicket({ api }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const input = Object.fromEntries(new FormData(event.currentTarget))
    if (!input.title.trim() || !input.description.trim()) return setError('Enter a title and description.')
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post('/tickets', input)
      toast.success(data.ticket.ticketNumber + ' created')
      navigate('/tickets', { replace: true })
    } catch (err) {
      setError(messageFor(err))
      setBusy(false)
    }
  }

  return <form className="panel compose" onSubmit={submit}>
    <h2>Report an issue</h2>
    <label>Title
      <input name="title" required maxLength={150} placeholder="What is going wrong?" />
    </label>
    <label>Description
      <textarea name="description" rows={6} maxLength={5000} required
        placeholder="Include when it started and what you have tried. Leave out passwords and other sensitive details." />
    </label>
    <div className="pair">
      <label>Category
        <select name="category" required defaultValue="">
          <option value="" disabled>Choose a category</option>
          {categories.map(item => <option key={item} value={item}>{label(item)}</option>)}
        </select>
      </label>
      <label>Priority
        <select name="priority" defaultValue="medium">
          {priorities.map(item => <option key={item} value={item}>{label(item)}</option>)}
        </select>
      </label>
    </div>
    {error && <p role="alert">{error}</p>}
    <footer><Link to="/tickets">Cancel</Link>
      <button className="primary" disabled={busy}>{busy ? 'Creating...' : 'Create ticket'}</button>
    </footer>
  </form>
}
