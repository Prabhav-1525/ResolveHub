import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { auth, hasTokenFormat, messageFor } from '../services/api'
import Brand from '../components/Brand'
import './auth.css'

export default function AuthPage({ register = false, onSignIn }) {
  const navigate = useNavigate()
  const { state } = useLocation()
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const action = register ? 'Create account' : 'Sign in'

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const name = form.get('name')?.trim()
    const email = form.get('email').trim()
    const password = form.get('password')
    if (register && !name) return setError('Enter your full name.')
    if (new TextEncoder().encode(password).length > 72) {
      return setError('Use a password of at most 72 bytes. Some characters count as several bytes.')
    }
    setBusy(true)
    setError('')
    try {
      if (register) {
        await auth.post('/register', { name, email, password })
        navigate('/login', { replace: true, state: { registeredEmail: email } })
      } else {
        const { data } = await auth.post('/login', { email, password })
        if (!hasTokenFormat(data?.token) || !data.user) {
          setError('Sign-in returned an incomplete session. Please try again.')
          return
        }
        onSignIn(data)
        navigate('/dashboard', { replace: true })
      }
    } catch (err) {
      setError(messageFor(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <section className="story">
        <Brand />
        <div className="story-inner">
          <img className="art" src="/tickets.svg" alt="" />
          <h2>From first report<br />to <em>resolved.</em></h2>
          <p>Report IT issues, follow progress and talk to your support team in one place.</p>
        </div>
      </section>
      <section className="entry">
        <form onSubmit={submit}>
          <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
          <p>{register ? 'Get started with your support workspace.' : 'Sign in to your ResolveHub workspace.'}</p>
          {import.meta.env.MODE === 'demo' &&
            <div className="success">Local demo. Use sample accounts only. Data is temporary.</div>}
          {state?.registeredEmail && !error && <div className="success" role="status">Account created. Sign in to continue.</div>}
          {register && <label>Full name
            <span className="input-box">
              <UserRound />
              <input name="name" required autoComplete="name" maxLength={80} placeholder="Your full name" />
            </span>
          </label>}
          <label>Email address
            <span className="input-box">
              <Mail />
              <input type="email" name="email" defaultValue={state?.registeredEmail} required
                autoComplete="email" placeholder="you@example.com" />
            </span>
          </label>
          <label htmlFor="password">Password</label>
          <div className="input-box">
            <LockKeyhole />
            <input id="password" name="password" type={visible ? 'text' : 'password'} required minLength={8}
              autoComplete={register ? 'new-password' : 'current-password'}
              placeholder={register ? 'At least 8 characters' : 'Enter your password'} />
            <button type="button" aria-label={visible ? 'Hide password' : 'Show password'}
              onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? 'Please wait...' : action} <ArrowRight size={18} /></button>
          <p className="alternative">
            {register ? 'Already have an account? ' : 'New to ResolveHub? '}
            <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link>
          </p>
        </form>
      </section>
    </main>
  )
}
