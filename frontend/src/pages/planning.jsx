import {useEffect, useState} from 'react'
import {useOutletContext} from 'react-router-dom'
import {Bell, Leaf, Plus, Sparkles, Target} from 'lucide-react'
import {api, displayDate, rupees} from '../api'
import {Card, CurrencyInput, Empty, Feedback, Field, Load, Page, useAction, useLoad} from '../components/common'

export function Swaps() {
  const [data, setData] = useState(null)
  const [item, setItem] = useState('')
  const action = useAction()
  const {run} = action
  useEffect(() => {
    const controller = new AbortController()
    api.post('/ai/healthy-alternatives', {explain:false}, {signal:controller.signal})
      .then(setData).catch(error => {if (!controller.signal.aborted) run(() => Promise.reject(error))})
    return () => controller.abort()
  }, []) // Load rule suggestions on entry; personalized explanations are requested explicitly.

  function search(e) {
    e.preventDefault()
    action.run(() => api.post('/ai/healthy-alternatives', {item, explain:true}))
      .then(result => {if (result) setData(result)})
  }
  function dismiss(id) {
    action.run(() => api.delete('/ai/healthy-alternatives/' + id), 'Suggestion dismissed.').then(result => {
      if (result) setData({...data, explanation:null, suggestions:data.suggestions.filter(s => s.id !== id)})
    })
  }
  return <Page title="Healthy swaps" description="Compare practical food and snack alternatives. Prices are illustrative estimates and may vary locally.">
    <Card title="Find an alternative" subtitle="Suggestions can use your recent purchases and current budget.">
      <form className="inline-form" onSubmit={search}>
        <Field label="Food or drink (optional)"><input value={item} maxLength={100} onChange={e => setItem(e.target.value)} placeholder="Chips"/></Field>
        <button className="button primary" disabled={action.busy}><Sparkles size={17}/>{action.busy ? 'Please wait…' : 'Find swaps'}</button>
      </form>
      <Feedback action={action}/>
      {data?.explanation && <div className="notice info"><Sparkles size={17}/><div><strong>AI explanation</strong><p>{data.explanation}</p></div></div>}
    </Card>
    {data?.suggestions?.length ? <div className="two-col">{data.suggestions.map(swap => <Card key={swap.id}
      title={swap.alternative} subtitle={'Alternative to ' + swap.original}
      actions={<span className="stat-icon mint"><Leaf size={19}/></span>}>
      {swap.matchesPurchase && <span className="tag good">Matches a purchase or search</span>}
      <p className="body-text">{swap.reason}</p><div className="list-line"><span>Estimated price</span><strong>{swap.estimate}</strong></div>
        {swap.budgetFit && <p className="body-text">{swap.budgetFit}</p>}
      <button className="text-button section-action" disabled={action.busy} onClick={() => dismiss(swap.id)}>Dismiss</button>
    </Card>)}</div> : data ? <Card><Empty icon={Leaf} title="No remaining suggestions"/></Card> : !action.error && <Card><p role="status">Loading suggestions…</p></Card>}
  </Page>
}

function GoalForm({goal, today, onSave, onCancel, action}) {
  return <form className="form" onSubmit={e => {
    e.preventDefault()
    onSave(Object.fromEntries(new FormData(e.currentTarget)))
  }}><Field label="Goal name"><input name="name" required maxLength={100} defaultValue={goal?.name}/></Field>
    <Field label="Target amount (₹)"><CurrencyInput name="target" required defaultValue={goal?.target}/></Field>
    <div className="form-grid"><Field label="Target date"><input type="date" name="targetDate" required defaultValue={goal?.targetDate || today}/></Field>
      <Field label="Priority"><select name="priority" defaultValue={goal?.priority || 'MEDIUM'}>
        <option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></Field></div>
    <div className="inline-actions"><button className="button primary" disabled={action.busy}>{goal ? 'Save changes' : 'Create goal'}</button>
      <button className="button secondary" type="button" onClick={onCancel}>Cancel</button></div>
  </form>
}

export function Goals() {
  const {today, revision, changed} = useOutletContext()
  const goals = useLoad('/savings-goals', revision)
  const [form, setForm] = useState(null)
  const action = useAction(changed)
  function save(values) {
    action.run(() => form.id ? api.put('/savings-goals/' + form.id,values) : api.post('/savings-goals',values), 'Goal saved.')
      .then(result => {if (result) setForm(null)})
  }
  function contribute(e, goal) {
    e.preventDefault()
    const form = e.currentTarget
    action.run(() => api.post('/savings-goals/' + goal.id + '/contributions',{amount:new FormData(form).get('amount')}), 'Contribution recorded.')
      .then(result => {if (result) form.reset()})
  }
  return <Page title="Savings goals" description="Money you contribute is set aside from your current monthly budget."
    action={<button className="button primary" onClick={() => setForm({})}><Plus size={17}/> New goal</button>}>
    <Feedback action={action}/>
    {form && <Card title={form.id ? 'Edit ' + form.name : 'Create a savings goal'} className="form-card">
      <GoalForm key={form.id || 'new'} goal={form.id ? form : null} today={today} onSave={save} onCancel={() => setForm(null)} action={action}/></Card>}
    <Load query={goals}>{list => list.length ? <div className="two-col">{list.map(goal => <Card key={goal.id} title={goal.name}
      subtitle={'Target date ' + displayDate(goal.targetDate,{day:'numeric',month:'short',year:'numeric'})}
      actions={<button className="text-button" onClick={() => setForm(goal)}>Edit</button>}>
      <div className="goal-meta"><span className={'tag ' + (goal.status === 'COMPLETE' ? 'good' : '')}>
        {goal.status === 'COMPLETE' ? 'Complete' : 'In progress'}</span><span className="category-tag">{goal.priority.toLowerCase()} priority</span></div>
      <div className="goal-mini"><div><strong>{rupees(goal.saved)} of {rupees(goal.target)}</strong><span>{goal.percent}%</span></div>
        <progress max={100} value={goal.percent}/></div>
      <div className="split-values"><span>Remaining <strong>{rupees(goal.remaining)}</strong></span>
        <span>Suggested monthly contribution <strong>{rupees(goal.monthlyContribution)}</strong></span></div>
      {goal.status !== 'COMPLETE' && <form className="inline-form section-action" onSubmit={e => contribute(e,goal)}>
        <Field label="Contribution (₹)"><CurrencyInput name="amount" required max={goal.remaining}/></Field>
        <button className="button secondary" disabled={action.busy}>Contribute</button></form>}
    </Card>)}</div> : <Card><Empty icon={Target} title="No savings goals yet" detail="Choose a goal and start setting money aside."/></Card>}</Load>
  </Page>
}

export function Notifications() {
  const {revision, changed} = useOutletContext()
  const query = useLoad('/notifications', revision)
  const action = useAction(changed)
  return <Page title="Notifications" description="Review daily spending and monthly budget alerts."><Feedback action={action}/>
    <Card title="Active alerts"><Load query={query}>{items => items.length ? items.map(item =>
      <div className="list-line" key={item.id}><span className="stat-icon peach"><Bell size={17}/></span>
        <p className="grow">{item.message}</p>{item.read ? <span className="category-tag">Read</span> :
        <button className="text-button" disabled={action.busy} onClick={() => action.run(() => api.put('/notifications/' + item.id + '/read'))}>Mark read</button>}</div>) :
      <Empty icon={Bell} title="You're all caught up" detail="Active budget warnings will appear here."/>}</Load></Card>
  </Page>
}

export function Profile() {
  const {profile, setProfile, logout} = useOutletContext()
  const action = useAction(setProfile)
  function save(e) {
    e.preventDefault()
    const fullName = new FormData(e.currentTarget).get('fullName')
    action.run(() => api.put('/auth/me', {fullName}), 'Profile updated.')
  }
  return <Page title="Profile and settings" description="Manage your SmartSpend account details.">
    <Card className="form-card" title="Personal account">
      <form className="form" onSubmit={save}>
        <Field label="Full name"><input name="fullName" defaultValue={profile.fullName} maxLength={100} required/></Field>
        <Field label="Sign-in email"><input readOnly value={profile.email}/></Field>
        <Feedback action={action}/>
        <div className="inline-actions">
          <button className="button primary" disabled={action.busy}>Save profile</button>
          <button className="button secondary" type="button" onClick={logout}>Sign out</button>
        </div>
      </form>
    </Card>
  </Page>
}
