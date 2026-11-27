import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { api } from './api'
import './styles.css'

const AuthContext = createContext(null)
const useAuth = () => useContext(AuthContext)

function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('taskflow_token'))
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('taskflow_user') || 'null') } catch { return null }
  })
  const [loading, setLoading] = useState(Boolean(token && !user))

  useEffect(() => {
    if (!token || user) return
    api.me(token).then((profile) => {
      setUser(profile)
      localStorage.setItem('taskflow_user', JSON.stringify(profile))
    }).catch(() => {
      localStorage.removeItem('taskflow_token')
      setToken(null)
    }).finally(() => setLoading(false))
  }, [token, user])

  const value = useMemo(() => ({
    token, user, loading,
    signIn: (newToken, profile) => {
      localStorage.setItem('taskflow_token', newToken)
      localStorage.setItem('taskflow_user', JSON.stringify(profile))
      setToken(newToken); setUser(profile)
    },
    signOut: () => {
      localStorage.removeItem('taskflow_token'); localStorage.removeItem('taskflow_user')
      setToken(null); setUser(null)
    },
  }), [token, user, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

const navItems = [
  { id: 'tickets', label: 'My tickets', icon: '▤', roles: ['customer', 'agent'] },
  { id: 'new', label: 'New request', icon: '＋', roles: ['customer'] },
  { id: 'inbox', label: 'Agent inbox', icon: '⌑', roles: ['agent'] },
]

function App() {
  const auth = useAuth()
  const [page, setPage] = useState(auth.token ? 'tickets' : 'login')
  const [authPage, setAuthPage] = useState('login')
  const [notice, setNotice] = useState('')
  const [mobileNav, setMobileNav] = useState(false)

  useEffect(() => {
    if (auth.token && auth.user) setPage(auth.user.role === 'agent' ? 'inbox' : 'tickets')
    if (!auth.token) setPage(authPage)
  }, [auth.token, auth.user])

  const navigate = (next) => { setPage(next); setMobileNav(false); setNotice('') }
  const handleSignedIn = (profile) => {
    auth.signIn(profile.token, profile.user)
    setPage(profile.user.role === 'agent' ? 'inbox' : 'tickets')
    setNotice(`Welcome back, ${profile.user.name.split(' ')[0]}.`)
  }

  if (!auth.token) return <AuthScreen mode={page === 'register' ? 'register' : 'login'} onMode={(mode) => { setAuthPage(mode); setPage(mode) }} onSuccess={handleSignedIn} />
  if (auth.loading || !auth.user) return <div className="loading-screen"><span className="spinner" /> Loading your workspace…</div>

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#home" onClick={(event) => { event.preventDefault(); navigate(auth.user.role === 'agent' ? 'inbox' : 'tickets') }}>
        <span className="brand-mark">t<span>·</span></span><span>taskflow<span className="brand-sub">SUPPORT PORTAL</span></span>
      </a>
      <div className="workspace-label">WORKSPACE</div>
      <nav>{navItems.filter((item) => item.roles.includes(auth.user.role)).map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)}><span className="nav-icon">{item.icon}</span>{item.label}{page === item.id && <span className="nav-arrow">↗</span>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><span className="help-spark">✳</span><strong>Here when you need us.</strong><span>Send a request and our team will be in touch.</span></div><div className="profile-row"><div className="avatar">{initials(auth.user.name)}</div><div className="profile-copy"><strong>{auth.user.name}</strong><span>{auth.user.role === 'agent' ? 'Support agent' : 'Customer'}</span></div><button className="signout" title="Sign out" onClick={() => { auth.signOut(); setPage('login') }}>↪</button></div></div>
    </aside>
    {mobileNav && <button aria-label="Close menu" className="mobile-scrim" onClick={() => setMobileNav(false)} />}
    <main className="main-content">
      <header className="topbar"><button className="menu-toggle" aria-label="Open menu" onClick={() => setMobileNav(true)}>☰</button><div className="crumb">Workspace <span>/</span> <strong>{navItems.find((i) => i.id === page)?.label || 'Overview'}</strong></div><div className="topbar-right"><span className="status-dot" /> All systems operational <div className="mini-avatar">{initials(auth.user.name)}</div></div></header>
      <section className="page-wrap">
        {notice && <div className="toast"><span>✓</span>{notice}<button onClick={() => setNotice('')}>×</button></div>}
        {page === 'new' && auth.user.role === 'customer' && <NewTicket token={auth.token} onCreated={() => { setPage('tickets'); setNotice('Your request has been submitted.') }} />}
        {page === 'tickets' && <TicketList token={auth.token} role={auth.user.role} />}
        {page === 'inbox' && auth.user.role === 'agent' && <AgentInbox token={auth.token} />}
      </section>
      <footer>© 2026 TaskFlow Software <span>Support that moves work forward.</span></footer>
    </main>
  </div>
}

function AuthScreen({ mode, onMode, onSuccess }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'customer' })
  const register = mode === 'register'
  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))

  async function submit(event) {
    event.preventDefault(); setError('')
    if (register && !form.name.trim()) return setError('Enter your name.')
    if (!form.email.trim() || !/^\S+@\S+\.\S+$/.test(form.email)) return setError('Enter a valid email address.')
    if (!form.password || (register && form.password.length < 8)) return setError(register ? 'Password must be at least 8 characters.' : 'Enter your password.')
    setBusy(true)
    try {
      const data = register ? await api.register({ ...form, name: form.name.trim(), email: form.email.trim() }) : await api.login({ email: form.email.trim(), password: form.password })
      const profile = data.user ? data.user : await api.me(data.token)
      onSuccess({ token: data.token, user: profile })
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return <div className="auth-layout"><div className="auth-art"><a className="brand auth-brand"><span className="brand-mark">t<span>·</span></span><span>taskflow</span></a><div className="art-content"><div className="eyebrow"><span /> YOUR SUPPORT, IN ONE PLACE</div><h1>Better conversations.<br /><em>Better outcomes.</em></h1><p>A thoughtful space to raise a request, keep track of progress, and get back to what matters.</p><div className="art-bottom"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orbit-core">t<span>·</span></div><div className="floating-card card-a"><span className="tiny-check">✓</span><span>Request received</span><b>Just now</b></div><div className="floating-card card-b"><span className="tiny-avatar">A</span><span>Team is on it</span><b>● Active</b></div></div></div><span className="auth-legal">© 2026 TaskFlow Software</span></div><div className="auth-panel"><div className="auth-form-wrap"><div className="mobile-brand"><span className="brand-mark">t<span>·</span></span> taskflow</div><div className="auth-kicker">{register ? 'GET STARTED' : 'WELCOME BACK'}</div><h2>{register ? 'Create your account' : 'Sign in to TaskFlow'}</h2><p className="auth-desc">{register ? 'A better support experience starts here.' : 'Your support workspace is ready when you are.'}</p>
    <form onSubmit={submit} noValidate>{register && <><label htmlFor="name">Full name</label><input id="name" autoComplete="name" placeholder="e.g. Alex Morgan" value={form.name} onChange={set('name')} /></>}<label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" placeholder="you@company.com" value={form.email} onChange={set('email')} /><div className="label-line"><label htmlFor="password">Password</label>{!register && <span>Minimum 8 characters</span>}</div><input id="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} placeholder="••••••••••" value={form.password} onChange={set('password')} />{register && <><label htmlFor="role">Account type</label><select id="role" value={form.role} onChange={set('role')}><option value="customer">Customer</option><option value="agent">Support agent</option></select><p className="role-note">Agent registration is open for this demo API.</p></>}{error && <div className="form-error" role="alert">⚠ {error}</div>}<button className="primary-button auth-submit" disabled={busy}>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}<span>→</span></button></form><div className="auth-switch">{register ? 'Already have an account?' : 'New to TaskFlow?'} <button onClick={() => { setError(''); onMode(register ? 'login' : 'register') }}>{register ? 'Sign in' : 'Create an account'}</button></div><div className="secure-note"><span>⌑</span> Your information is encrypted and secure</div></div></div></div>
}

function NewTicket({ token, onCreated }) {
  const [form, setForm] = useState({ title: '', description: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault(); setError('')
    if (!form.title.trim() || !form.description.trim()) return setError('Please complete both fields before sending.')
    if (form.title.trim().length > 255 || form.description.trim().length > 10000) return setError('Title is limited to 255 characters and details to 10,000.')
    setBusy(true)
    try { await api.createTicket(token, { title: form.title.trim(), description: form.description.trim() }); onCreated() }
    catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return <><div className="page-heading"><div><div className="eyebrow dark"><span /> SUPPORT REQUEST</div><h1>How can we help?</h1><p>Tell us what’s happening and we’ll get back to you as soon as we can.</p></div><div className="heading-art">✳</div></div><div className="form-card"><div className="form-card-head"><span className="step-badge">01</span><div><strong>Tell us about it</strong><span>Give us a few details so we can help faster.</span></div></div><form onSubmit={submit} noValidate><label htmlFor="ticket-title">Subject</label><input id="ticket-title" maxLength="255" placeholder="e.g. I can't access my account" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /><div className="label-line"><label htmlFor="ticket-description">What’s going on?</label><span>{form.description.length}/10,000</span></div><textarea id="ticket-description" rows="7" maxLength="10000" placeholder="Share any details that might help us understand the issue…" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />{error && <div className="form-error" role="alert">⚠ {error}</div>}<div className="form-actions"><span>We typically respond within one business day.</span><button className="primary-button" disabled={busy}>{busy ? 'Sending…' : 'Send request'} <span>→</span></button></div></form></div></>
}

function TicketList({ token, role }) {
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const pageSize = 6
  useEffect(() => { load() }, [token])
  async function load() { setLoading(true); setError(''); try { const data = await api.tickets(token); setTickets(Array.isArray(data) ? data : data.data || []) } catch (err) { setError(err.message) } finally { setLoading(false) } }
  const filtered = tickets.filter((ticket) => `${ticket.title} ${ticket.description} ${ticket.status}`.toLowerCase().includes(query.toLowerCase()) && (status === 'all' || ticket.status === status))
  const pages = Math.max(1, Math.ceil(filtered.length / pageSize))
  const shown = filtered.slice((page - 1) * pageSize, page * pageSize)
  useEffect(() => setPage(1), [query, status])
  const openCount = tickets.filter((t) => t.status === 'open').length
  return <><div className="page-heading list-heading"><div><div className="eyebrow dark"><span /> {role === 'agent' ? 'SUPPORT OPERATIONS' : 'YOUR ACCOUNT'}</div><h1>{role === 'agent' ? 'All tickets' : 'Your requests'}</h1><p>{role === 'agent' ? 'Every customer request, in one place.' : 'Keep an eye on your conversations with our team.'}</p></div><div className="heading-art">▤</div></div><div className="stats-row"><Stat label="Total requests" value={tickets.length} tone="lavender" icon="▤" /><Stat label="Open" value={openCount} tone="mint" icon="◷" /><Stat label="Resolved" value={tickets.length - openCount} tone="peach" icon="✓" /></div><div className="ticket-panel"><div className="panel-toolbar"><div><h2>Recent requests</h2><span>{filtered.length} {filtered.length === 1 ? 'request' : 'requests'} found</span></div><div className="filters"><div className="search-box"><span>⌕</span><input aria-label="Search tickets" placeholder="Search requests…" value={query} onChange={(e) => setQuery(e.target.value)} /></div><select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="all">All statuses</option><option value="open">Open</option><option value="closed">Resolved</option></select><button className="refresh-button" aria-label="Refresh tickets" onClick={load}>↻</button></div></div>{error && <div className="inline-error" role="alert">{error}<button onClick={load}>Retry</button></div>}{loading ? <div className="empty-state"><span className="spinner" /> Loading requests…</div> : shown.length ? <div className="ticket-list">{shown.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} />)}</div> : <div className="empty-state"><div className="empty-icon">⌑</div><strong>{tickets.length ? 'No matching requests' : 'Nothing here yet'}</strong><span>{tickets.length ? 'Try a different search or status filter.' : 'When you submit a support request, it’ll appear here.'}</span></div>}{!loading && filtered.length > 0 && <div className="pagination"><span>Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span><div><button disabled={page <= 1} onClick={() => setPage(page - 1)}>← <span>Previous</span></button><span className="page-number">{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)}><span>Next</span> →</button></div></div>}</div></>
}

function AgentInbox({ token }) {
  const [tickets, setTickets] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState(null)
  const [reply, setReply] = useState('')
  const [saving, setSaving] = useState(false)
  const [filter, setFilter] = useState('open')
  const [success, setSuccess] = useState('')
  async function load() { setLoading(true); setError(''); try { const data = await api.tickets(token); const list = Array.isArray(data) ? data : data.data || []; setTickets(list); setSelected((prev) => list.find((t) => t.id === prev?.id) || list.find((t) => t.status === 'open') || list[0] || null) } catch (err) { setError(err.message) } finally { setLoading(false) } }
  useEffect(() => { load() }, [token])
  const visible = tickets.filter((t) => filter === 'all' || t.status === filter)
  async function sendReply(event) {
    event.preventDefault(); if (!selected || !reply.trim()) return
    setSaving(true); setError(''); setSuccess('')
    try {
      const createdReply = await api.replyToTicket(token, selected.id, reply.trim())
      const updated = { ...selected, replies: [...(selected.replies || []), createdReply] }
      setTickets((prev) => prev.map((t) => t.id === updated.id ? updated : t)); setSelected(updated); setReply(''); setSuccess('Reply added to the ticket conversation.')
    } catch (err) { setError(err.message) } finally { setSaving(false) }
  }
  async function toggleStatus() {
    if (!selected) return
    try { const updated = await api.updateTicket(token, selected.id, { status: selected.status === 'open' ? 'closed' : 'open' }); setTickets((prev) => prev.map((t) => t.id === updated.id ? updated : t)); setSelected(updated) }
    catch (err) { setError(err.message) }
  }
  return <><div className="page-heading list-heading"><div><div className="eyebrow dark"><span /> AGENT WORKSPACE</div><h1>Good work starts here.</h1><p>Read the room, reply with care, keep things moving.</p></div><div className="heading-art">⌑</div></div><div className="inbox-layout"><section className="inbox-list-panel"><div className="inbox-list-head"><div><h2>Inbox</h2><span>{tickets.filter((t) => t.status === 'open').length} waiting for a reply</span></div><button className="refresh-button" onClick={load} aria-label="Refresh inbox">↻</button></div><div className="inbox-tabs"><button className={filter === 'open' ? 'selected' : ''} onClick={() => setFilter('open')}>Open <b>{tickets.filter((t) => t.status === 'open').length}</b></button><button className={filter === 'closed' ? 'selected' : ''} onClick={() => setFilter('closed')}>Resolved</button><button className={filter === 'all' ? 'selected' : ''} onClick={() => setFilter('all')}>All</button></div>{error && <div className="inline-error">{error}<button onClick={load}>Retry</button></div>}{loading ? <div className="empty-state"><span className="spinner" /></div> : visible.length ? visible.map((ticket) => <button key={ticket.id} className={`inbox-item ${selected?.id === ticket.id ? 'chosen' : ''}`} onClick={() => { setSelected(ticket); setSuccess('') }}><div className="inbox-item-top"><span className={`status-pill ${ticket.status}`}>{ticket.status === 'open' ? 'Open' : 'Resolved'}</span><span>#{ticket.id}</span></div><strong>{ticket.title}</strong><span>{ticket.description.slice(0, 76)}{ticket.description.length > 76 ? '…' : ''}</span><small>{formatDate(ticket.created_at)}</small></button>) : <div className="empty-state compact">No tickets in this view.</div>}</section><section className="conversation-panel">{selected ? <><div className="conversation-head"><div><span className="ticket-ref">REQUEST #{selected.id}</span><h2>{selected.title}</h2><span className="conversation-date">Received {formatDate(selected.created_at)}</span></div><button className={`status-pill ${selected.status}`} onClick={toggleStatus}>{selected.status === 'open' ? 'Mark resolved ✓' : 'Reopen ↗'}</button></div><div className="conversation-body"><div className="message customer-message"><div className="message-avatar">C</div><div className="message-content"><div><strong>Customer</strong><span>{formatDate(selected.created_at)}</span></div><p>{selected.description}</p></div></div>{(selected.replies || []).map((item) => <div className="message reply-message" key={item.id}><div className="message-avatar agent-avatar">{initials(item.user?.name || 'Agent')}</div><div className="message-content"><div><strong>{item.user?.name || 'Support agent'}</strong><span>{formatDate(item.created_at)}</span></div><p>{item.message}</p></div></div>)}</div>{success && <div className="success-line">✓ {success}</div>}{error && <div className="inline-error" role="alert">{error}</div>}<form className="reply-form" onSubmit={sendReply}><label htmlFor="reply">Write a reply</label><textarea id="reply" rows="5" maxLength="10000" placeholder="Be kind, be clear. What can you do to help?" value={reply} onChange={(e) => setReply(e.target.value)} /><div className="reply-actions"><span>Reply is saved in the conversation history.</span><button className="primary-button" disabled={saving || !reply.trim()}>{saving ? 'Sending…' : 'Send reply'} <span>→</span></button></div></form></> : <div className="empty-state conversation-empty"><div className="empty-icon">⌑</div><strong>Select a request</strong><span>Choose a ticket from the inbox to read and reply.</span></div>}</section></div></>
}

function TicketRow({ ticket }) { return <article className="ticket-row"><div className="ticket-type-icon">{ticket.status === 'open' ? '◷' : '✓'}</div><div className="ticket-main"><div className="ticket-title-row"><strong>{ticket.title}</strong><span className={`status-pill ${ticket.status}`}>{ticket.status === 'open' ? 'Open' : 'Resolved'}</span></div><p>{ticket.description}</p><div className="ticket-meta"><span>Request #{ticket.id}</span><span className="meta-dot">·</span><span>{formatDate(ticket.created_at)}</span></div></div><span className="row-chevron">↗</span></article> }
function Stat({ label, value, tone, icon }) { return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><span>{label}</span><strong>{value}</strong><i>{label === 'Open' ? 'Needs attention' : label === 'Resolved' ? 'Successfully closed' : 'Across your account'}</i></div> }
function initials(name = '') { return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'T' }
function formatDate(value) { if (!value) return 'Just now'; const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Recently' : new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(date) }

createRoot(document.getElementById('root')).render(<React.StrictMode><AuthProvider><App /></AuthProvider></React.StrictMode>)
