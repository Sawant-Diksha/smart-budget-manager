import React, {lazy, Suspense, useEffect, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter, Routes, Route, NavLink, Navigate, Link, Outlet, useLocation, useNavigate} from 'react-router-dom'
import {LayoutDashboard, WalletCards, ReceiptText, Sparkles, Calculator, Leaf, Target, ChartNoAxesCombined, FileText, Settings,
  Bell, Menu, X, Plus, LogOut, Wallet, CircleCheck, ChevronDown, ShieldCheck} from 'lucide-react'
import {api} from './api'
import {Feedback, Field, Loading, Failed, useAction, useLoad} from './components/common'
import {BudgetPage, ExpensePage, Assistant, Simulator} from './pages/transactions'
import {Swaps, Goals, Notifications, Profile} from './pages/planning'
import './styles.css'

const Dashboard = lazy(() => import('./pages/dashboard').then(module => ({default: module.Dashboard})))
const Analytics = lazy(() => import('./pages/dashboard').then(module => ({default: module.Analytics})))
const Reports = lazy(() => import('./pages/dashboard').then(module => ({default: module.Reports})))

const nav = [
  ['Dashboard', '/dashboard', LayoutDashboard], ['My Budget', '/budget', WalletCards], ['Expenses', '/expenses', ReceiptText],
  ['AI Assistant', '/assistant', Sparkles], ['Spending Simulator', '/simulator', Calculator], ['Healthy Swaps', '/swaps', Leaf],
  ['Savings Goals', '/goals', Target], ['Analytics', '/analytics', ChartNoAxesCombined], ['Reports', '/reports', FileText],
  ['Settings', '/settings', Settings]
]

function Brand() {
  return <Link className="brand" to="/"><span className="brand-icon"><Wallet size={21}/></span><span>SmartSpend <em>AI</em></span></Link>
}
function Landing() {
  return <div className="landing"><header><Brand/><nav><Link className="button secondary" to="/login">Sign in</Link>
    <Link className="button primary" to="/register">Get started</Link></nav></header>
    <main className="landing-main">
      <div className="landing-copy"><span className="landing-kicker"><WalletCards size={17}/> Student budget planner</span>
        <h1>Know what you can spend <em>today.</em></h1>
        <p>Turn your monthly allowance into a daily spending plan. Set money aside for bills and goals, log purchases, and see what you can safely spend.</p>
        <Link className="button primary" to="/register">Create your account</Link>
        <div className="landing-checks"><span><CircleCheck size={17}/> Daily spending limits</span><span><ShieldCheck size={17}/> Private by account</span></div>
      </div>
      <div className="landing-art">
        <div className="landing-orbit first"/><div className="landing-orbit second"/>
        <div className="preview-card"><span><WalletCards size={20}/> Daily spending plan</span><h2>Make your allowance last.</h2>
          <div><span><CircleCheck size={17}/> Reserve upcoming bills</span><span><CircleCheck size={17}/> Set aside an emergency buffer</span>
            <span><CircleCheck size={17}/> Plan for the days ahead</span></div></div>
      </div>
    </main>
    <div className="landing-features">{[[Calculator,'Try a purchase first','See how a surprise expense would change your budget.'],
      [Sparkles,'Log in plain language','Type a purchase and review the expense draft before saving.'],
      [Target,'Save toward a goal','Fund a goal from your budget and track your progress.']].map(([Icon,title,copy]) =>
      <section key={title}><Icon size={22}/><h2>{title}</h2><p>{copy}</p></section>)}</div>
  </div>
}

function Auth({register, onLogin}) {
  const navigate = useNavigate()
  const action = useAction(data => {onLogin(data); navigate('/dashboard', {replace: true})})
  function submit(e) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.currentTarget))
    action.run(() => api.post(register ? '/auth/register' : '/auth/login', values))
  }
  return <main className="auth-page"><Brand/><div className="auth-panel">
    <div className="auth-art"><WalletCards size={31}/><h2>A budget for the whole month.</h2>
      <p>Track what you spend and see what you can afford each day.</p></div>
    <form className="auth-form" onSubmit={submit}>
      <h1>{register ? 'Create your account' : 'Welcome back'}</h1>
      <p>{register ? 'Set up your personal spending plan.' : 'Sign in to your SmartSpend dashboard.'}</p>
      {register && <Field label="Full name"><input name="fullName" autoComplete="name" required maxLength={100}/></Field>}
      <Field label="Email"><input type="email" name="email" autoComplete="email" required maxLength={254}/></Field>
      <Field label="Password"><input type="password" name="password" autoComplete={register ? 'new-password' : 'current-password'} required minLength={register ? 8 : undefined} maxLength={72}/></Field>
      {register && <Field label="Confirm password"><input type="password" name="confirmPassword" autoComplete="new-password" required minLength={8} maxLength={72}/></Field>}
      <Feedback action={action}/>
      <button className="button primary" disabled={action.busy}>{action.busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</button>
      <p>{register ? 'Already have an account?' : 'New to SmartSpend?'} <Link to={register ? '/login' : '/register'}>{register ? 'Sign in' : 'Create an account'}</Link></p>
    </form>
  </div></main>
}

function Shell({profile: initialProfile, logout}) {
  const [profile, setProfile] = useState(initialProfile)
  const [mobile, setMobile] = useState(false)
  const [revision, setRevision] = useState(0)
  const location = useLocation()
  const calendar = useLoad('/calendar')
  const unread = useLoad('/notifications', location.key + revision)
  const [currentDate, setCurrentDate] = useState(null)
  const today = currentDate || calendar.data?.today
  useEffect(() => {
    if (!today) return
    const controller = new AbortController()
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      api.get('/calendar', {signal:controller.signal}).then(data => {
        if (!controller.signal.aborted && data.today !== today) {
          setCurrentDate(data.today)
          setRevision(value => value + 1)
        }
      }).catch(() => {}) // Preserve the last known date while the network is unavailable.
    }
    const timer = window.setInterval(refresh, 60000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [today])
  const initial = (profile?.fullName || 'U').split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
  const title = nav.find(([, path]) => location.pathname.startsWith(path))?.[0] || 'Notifications'
  const changed = () => setRevision(v => v + 1)
  return <div className="app-shell">
    {mobile && <button aria-label="Close navigation" className="mobile-overlay" onClick={() => setMobile(false)}/>}
    <aside className={'sidebar' + (mobile ? ' open' : '')}>
      <div className="sidebar-brand"><Brand/><button aria-label="Close navigation" className="icon-button mobile-toggle" onClick={() => setMobile(false)}><X size={21}/></button></div>
      <nav aria-label="Main navigation">{nav.map(([label, href, Icon], i) =>
        <div key={href} className={i === 7 || i === 9 ? 'nav-divider' : ''}>
          <NavLink to={href} onClick={() => setMobile(false)}><Icon size={18}/>{label}</NavLink>
        </div>)}</nav>
      <div className="sidebar-bottom"><button className="sign-out" onClick={logout}><LogOut size={17}/> Sign out</button>
        <div className="sidebar-account"><div className="avatar">{initial}</div><div><strong>{profile?.fullName}</strong><small>Personal account</small></div></div></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="topbar-title"><button className="icon-button mobile-toggle" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu size={22}/></button>
        <span>{title}</span></div>
        <div className="topbar-actions"><Link className="icon-button bell" to="/notifications" aria-label="Notifications"><Bell size={19}/>
          {unread.data?.some(n => !n.read) && <i/>}</Link>
          <Link className="button primary header-add" to="/expenses/new"><Plus size={17}/> <span>Add expense</span></Link>
          <Link className="header-profile" to="/settings" aria-label="Account settings"><span className="avatar">{initial}</span><ChevronDown size={14}/></Link>
        </div>
      </header>
      <main className="content">
        {calendar.loading ? <Loading/> : calendar.error ? <Failed error={calendar.error}/> :
          calendar.data && <Suspense fallback={<Loading/>}><Outlet context={{today, profile, revision, changed, setProfile, logout}}/></Suspense>}
      </main>
    </div>
  </div>
}

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem('smartspend-token'))
  const profile = useLoad(token ? '/auth/me' : null, token)
  function logout() {sessionStorage.removeItem('smartspend-token'); setToken(null)}
  function login(data) {sessionStorage.setItem('smartspend-token', data.token); setToken(data.token)}
  useEffect(() => {
    window.addEventListener('smartspend-session-ended', logout)
    return () => window.removeEventListener('smartspend-session-ended', logout)
  }, [])
  const privateLayout = !token ? <Navigate to="/login" replace/> : profile.loading ? <Loading/> :
    profile.error ? <Failed error={profile.error}/> : profile.data ? <Shell profile={profile.data} logout={logout}/> : <Loading/>
  return <Routes>
    <Route path="/" element={token ? <Navigate to="/dashboard" replace/> : <Landing/>}/>
    <Route path="/login" element={token ? <Navigate to="/dashboard" replace/> : <Auth key="login" onLogin={login}/>}/>
    <Route path="/register" element={token ? <Navigate to="/dashboard" replace/> : <Auth key="register" register onLogin={login}/>}/>
    <Route element={privateLayout}>
      <Route path="/dashboard" element={<Dashboard/>}/><Route path="/budget" element={<BudgetPage/>}/>
      <Route path="/expenses" element={<ExpensePage/>}/><Route path="/expenses/new" element={<ExpensePage formOnly/>}/>
      <Route path="/assistant" element={<Assistant/>}/><Route path="/simulator" element={<Simulator/>}/>
      <Route path="/swaps" element={<Swaps/>}/><Route path="/goals" element={<Goals/>}/>
      <Route path="/analytics" element={<Analytics/>}/><Route path="/reports" element={<Reports/>}/>
      <Route path="/notifications" element={<Notifications/>}/><Route path="/settings" element={<Profile/>}/>
    </Route>
    <Route path="*" element={<Navigate to="/" replace/>}/>
  </Routes>
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App/></BrowserRouter>)
