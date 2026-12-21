import { NavLink, Outlet, Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, LogOut, Plus, Tickets } from 'lucide-react'
import Brand from './Brand'

const roles = { user: 'Customer', agent: 'Support agent', admin: 'Administrator' }

export default function Workspace({ user, onSignOut }) {
  const { pathname } = useLocation()
  const title = pathname === '/dashboard' ? 'Overview'
    : pathname === '/tickets/new' ? 'New ticket'
    : pathname === '/tickets' ? 'Tickets' : 'Ticket details'
  return (
    <div className="shell">
      <aside>
        <Brand />
        <nav aria-label="Workspace">
          <NavLink to="/dashboard"><LayoutDashboard /> Overview</NavLink>
          <NavLink to="/tickets"><Tickets /> Tickets</NavLink>
        </nav>
        <div className="profile">
          <span className="avatar">{user.name.slice(0, 1).toUpperCase()}</span>
          <div><strong>{user.name}</strong><small>{roles[user.role]}</small></div>
          <button onClick={onSignOut} title="Sign out" aria-label="Sign out"><LogOut /></button>
        </div>
      </aside>
      <main className="content">
        <header>
          <div><small>{roles[user.role]} workspace</small><h1>{title}</h1></div>
          {user.role !== 'agent' && pathname !== '/tickets/new' &&
            <Link to="/tickets/new" className="primary"><Plus />New ticket</Link>}
        </header>
        <Outlet />
      </main>
    </div>
  )
}
