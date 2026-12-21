import { useCallback, useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster, toast } from 'react-hot-toast'
import { createClient, messageFor } from './services/api'
import AuthPage from './pages/AuthPage'
import Workspace from './components/Workspace'
import Dashboard from './pages/Dashboard'
import TicketDetail from './pages/TicketDetail'
import Tickets from './pages/Tickets'
import NewTicket from './pages/NewTicket'

const sessionKey = 'resolvehub.session'

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem(sessionKey))
  const [user, setUser] = useState(null)
  const [error, setError] = useState('')

  const signOut = useCallback(() => {
    sessionStorage.removeItem(sessionKey)
    setToken(null)
    setUser(null)
    setError('')
  }, [])

  const api = useMemo(() => createClient(token, () => {
    // Ignore late responses from a previous sign-in.
    if (token && sessionStorage.getItem(sessionKey) === token) {
      signOut()
      toast.error('Session expired. Sign in again.')
    }
  }), [token, signOut])

  useEffect(() => {
    if (!api) {
      if (token !== null && sessionStorage.getItem(sessionKey) === token) {
        sessionStorage.removeItem(sessionKey)
      }
      return
    }
    if (user || error) return
    const request = new AbortController()
    api.get('/auth/me', { signal: request.signal })
      .then(({ data }) => setUser(data.user))
      .catch(err => {
        if (!request.signal.aborted && err.response?.status !== 401) setError(messageFor(err))
      })
    return () => request.abort()
  }, [api, token, user, error])

  function signIn(session) {
    sessionStorage.setItem(sessionKey, session.token)
    setToken(session.token)
    setUser(session.user)
  }

  const canCreate = user?.role === 'user' || user?.role === 'admin'

  if (api && !user) {
    return <main className="centered" role="status">
      {error ? <>
        <p>{error}</p>
        <button className="primary" onClick={() => setError('')}>Try again</button>
        <button onClick={signOut}>Sign out</button>
      </> : 'Restoring your session...'}
    </main>
  }

  return (
    <BrowserRouter>
      <Toaster position="top-center" />
      <Routes>
        {user ? (
          <Route element={<Workspace user={user} onSignOut={signOut} canCreate={canCreate} />}>
            <Route path="/dashboard" element={<Dashboard api={api} />} />
            <Route path="/tickets" element={<Tickets api={api} />} />
            <Route path="/tickets/:id" element={<TicketDetail api={api} user={user} />} />
            <Route path="/tickets/new" element={
              canCreate ? <NewTicket api={api} /> : <Navigate to="/tickets" replace />
            } />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        ) : <>
          <Route path="/login" element={<AuthPage key="login" onSignIn={signIn} />} />
          <Route path="/register" element={<AuthPage key="register" register />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </>}
      </Routes>
    </BrowserRouter>
  )
}
