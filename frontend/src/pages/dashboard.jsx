import {useState} from 'react'
import {Link, useOutletContext} from 'react-router-dom'
import {Wallet, WalletCards, ReceiptText, ShieldCheck, CalendarDays, Sparkles, ChartNoAxesCombined, CircleAlert, Target, Bell, Banknote}
  from 'lucide-react'
import {Area, AreaChart, CartesianGrid, Pie, PieChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import {api, rupees, displayDate} from '../api'
import {Card, Empty, Feedback, Load, MonthPicker, Page, TransactionTable, useAction, useLoad} from '../components/common'

const colors = ['#3498db', '#45bda3', '#9ab9ee', '#eabd65', '#667eea', '#dc8fa1']
const periodName = month => displayDate(month, {month:'long', year:'numeric'})

function Stat({icon: Icon, label, amount, color = 'blue'}) {
  return <div className="stat"><span className={'stat-icon ' + color}><Icon size={19}/></span><span>{label}</span>
    <strong>{rupees(amount)}</strong></div>
}

function Alerts({items}) {
  return <Card title="Financial alerts" actions={<Link className="text-button" to="/notifications">View all</Link>}>
    {items?.length ? <div className="alert-list">{items.slice(0, 3).map(item =>
      <div key={item.id}><span><CircleAlert size={18}/></span><p>{item.message}</p></div>)}</div>
      : <div className="quiet-state"><Bell size={19}/><div><strong>You're all caught up</strong><p>Budget warnings will appear here.</p></div></div>}
  </Card>
}

function SafeLimit({data, label}) {
  return <section className="hero-card"><div className="hero-circles" aria-hidden="true"/><div className="hero-content">
    <span className="hero-label"><ShieldCheck size={17}/> {label}</span>
    <strong className="hero-amount">{rupees(data?.todayLimit)}</strong>
    <p>{data ? `You have ${rupees(data.spendable)} available after bills and reserves.` : 'Create this month’s budget to calculate your safe spending limit.'}</p>
    {data ? <div className="hero-meta"><span><CalendarDays size={16}/> {data.remainingDays} days left</span>
      <span><Wallet size={16}/> {rupees(data.spentToday)} spent today</span></div> :
      <Link className="button light" to="/budget">Set up your budget</Link>}
  </div></section>
}

function Charts({month, enabled = true}) {
  const [weekly, setWeekly] = useState(false)
  const params = `?month=${month}&weekly=${weekly}`
  const trend = useLoad(enabled ? '/dashboard/monthly-trends' + params : null)
  const categories = useLoad(enabled ? '/dashboard/category-breakdown' + params : null)
  const range = <div className="segmented" aria-label="Analytics period">
    <button aria-pressed={!weekly} onClick={() => setWeekly(false)}>Month</button>
    <button aria-pressed={weekly} onClick={() => setWeekly(true)}>Week</button>
  </div>
  return <div className="analytics-grid">
    <Card title="Spending activity" subtitle="Variable expenses over time" actions={range}>
      {enabled ? <Load query={trend} missingBudget>{items => items.some(item => item.amount > 0) ?
        <div className="trend-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={items} margin={{top:10,right:12,left:0,bottom:0}}>
          <defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#4ca1ef" stopOpacity={0.37}/><stop offset="100%" stopColor="#4ca1ef" stopOpacity={0.03}/></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="#e8edf4" strokeDasharray="4 4"/>
          <XAxis dataKey="label" tickFormatter={day => displayDate(day, {day:'numeric', month:'short'})} tickLine={false} axisLine={false}
            tickMargin={9} minTickGap={18} tick={{fontSize:12, fill:'#62728a'}}/>
          <YAxis width={61} tickFormatter={rupees} tickLine={false} axisLine={false} tick={{fontSize:12,fill:'#62728a'}}/>
          <Tooltip formatter={value => [rupees(value),'Spending']} labelFormatter={day => displayDate(day)}/>
          <Area type="monotone" dataKey="amount" fill="url(#area)" stroke="#2479cb" strokeWidth={2.5}/>
        </AreaChart></ResponsiveContainer></div> : <Empty icon={ChartNoAxesCombined} title="No spending in this period" detail="Add an expense to see your trend."/>}</Load>
      : <Empty icon={ChartNoAxesCombined} title="No spending activity yet" detail="Your chart updates as you log expenses."/>}
    </Card>
    <Card title="Spending by category" subtitle="Where your money went">
      {enabled ? <Load query={categories} missingBudget>{items => items.length ?
        <div className="breakdown"><div className="pie-wrap"><ResponsiveContainer width="100%" height="100%">
          <PieChart><Pie data={items} dataKey="amount" nameKey="label" innerRadius="61%" outerRadius="88%" paddingAngle={3}
            stroke="none">{items.map((item, i) => <Cell key={item.label} fill={colors[i % colors.length]}/>)}</Pie>
            <Tooltip formatter={rupees}/></PieChart></ResponsiveContainer></div>
          <ul className="chart-legend">{items.map((item,i) => <li key={item.label}><i style={{background:colors[i % colors.length]}}/>
            <span>{item.label}</span><strong>{rupees(item.amount)}</strong></li>)}</ul></div> :
        <Empty icon={ReceiptText} title="No categories yet" detail="Your expense categories will appear here."/>}</Load>
        : <Empty icon={ReceiptText} title="No categories yet" detail="Your expense categories will appear here."/>}
    </Card>
  </div>
}

export function Dashboard() {
  const {today, profile, revision} = useOutletContext()
  const month = today.slice(0,7)
  const snapshot = useLoad('/dashboard/today', revision)
  const alerts = useLoad('/notifications', revision)
  const goals = useLoad('/savings-goals', revision)
  const first = profile.fullName.split(/\s+/)[0]
  const noBudget = snapshot.error?.response?.status === 404
  const renderDashboard = data => <>
    <div className="hero-grid">
      <SafeLimit data={data} label="Today’s safe spending limit"/>
      <Card className="quick-card" title="Quick actions">
        <Link className="quick-action" to="/expenses/new"><span className="stat-icon blue"><ReceiptText size={19}/></span><span><strong>Add an expense</strong><small>Record a purchase</small></span></Link>
        <Link className="quick-action" to="/assistant"><span className="stat-icon violet"><Sparkles size={19}/></span><span><strong>Log with AI</strong><small>Describe what you spent</small></span></Link>
        <Link className="quick-action" to="/simulator"><span className="stat-icon mint"><WalletCards size={19}/></span><span><strong>Simulate a purchase</strong><small>Check what you can afford</small></span></Link>
      </Card>
    </div>
    <div className="stats-grid">
      <Stat icon={Banknote} label="Monthly income" amount={data?.budget.income}/>
      <Stat icon={WalletCards} label="Fixed expenses" amount={data?.fixedTotal} color="violet"/>
      <Stat icon={ReceiptText} label="Total spent" amount={data?.spent} color="peach"/>
      <Stat icon={Wallet} label="Remaining balance" amount={data?.balance} color="mint"/>
      <Stat icon={ShieldCheck} label="Emergency buffer" amount={data?.budget.buffer} color="blue"/>
    </div>
    <Charts month={month} enabled={Boolean(data)}/>
    {data && <Card title="Budget utilization" subtitle="Share of income used for expenses and goal contributions">
      <div className="progress-row"><progress max={100} value={Math.min(data.utilization, 100)}/><strong>{data.utilization}%</strong></div>
      <div className="split-values"><span>Available after reserves <strong>{rupees(data.spendable)}</strong></span>
        <span>Tomorrow’s daily limit <strong>{data.remainingDays > 1 ? rupees(data.tomorrowLimit) : 'Next budget month'}</strong></span>
        <span>Unpaid bills <strong>{rupees(data.fixedUnpaid)}</strong></span></div>
    </Card>}
    <div className="analytics-grid">
      <Card title="Recent transactions" actions={<Link className="text-button" to="/expenses">View expenses</Link>}>
        <TransactionTable items={data?.recent || []}/>
      </Card>
      <Alerts items={alerts.data}/>
    </div>
    <Card title="Savings goals" actions={<Link className="text-button" to="/goals">Manage goals</Link>}>
      <Load query={goals}>{items => items.length ? items.slice(0,3).map(goal => <div className="goal-mini" key={goal.id}>
        <div><strong>{goal.name}</strong><span>{rupees(goal.saved)} of {rupees(goal.target)}</span></div>
        <progress max={100} value={goal.percent}/></div>) : <Empty icon={Target} title="No savings goals" detail="Create a goal to track what you set aside."/>}</Load>
    </Card>
  </>
  return <Page title={`Hi, ${first}!`} description="Here’s where your budget stands today."
    action={<span className="date-chip"><CalendarDays size={16}/>{periodName(month)}</span>}>
    {noBudget ? renderDashboard(null) : <Load query={snapshot}>{renderDashboard}</Load>}
  </Page>
}

export function Analytics() {
  const {today, revision} = useOutletContext()
  const [month, setMonth] = useState(today.slice(0,7))
  const snapshot = useLoad('/dashboard/summary?month=' + month, revision)
  return <Page title="Analytics" description="Explore the timing and categories of your spending."
    action={<MonthPicker value={month} onChange={value => value && setMonth(value)}/>}>
    <Load query={snapshot} missingBudget>{data => <>
      <div className="stats-grid three"><Stat icon={ReceiptText} label="Variable expenses" amount={data.spent} color="peach"/>
        <Stat icon={Wallet} label="Remaining balance" amount={data.balance} color="mint"/>
        <Stat icon={Target} label="Saved toward goals" amount={data.saved} color="violet"/></div>
      <Charts month={month}/></>}</Load>
  </Page>
}

export function Reports() {
  const {today, revision} = useOutletContext()
  const [month, setMonth] = useState(today.slice(0,7))
  const [insight, setInsight] = useState(null)
  const report = useLoad('/reports/monthly?month=' + month, revision)
  const comparison = useLoad('/reports/monthly/comparison?month=' + month, revision)
  const action = useAction(data => setInsight({month, data}))
  return <Page title="Monthly reports" description="Review spending, savings, and changes across months."
    action={<MonthPicker value={month} onChange={value => value && setMonth(value)}/>}>
    <Load query={report} missingBudget>{data => <>
      <Card title={periodName(month)} subtitle={month === today.slice(0,7) ? 'Month to date' : 'Budget period summary'}>
        <dl className="data-grid">{[['Income',data.income],['Fixed expenses',data.fixedTotal],['Fixed expenses paid',data.fixedPaid],
          ['Variable expenses',data.variableExpenses],['Saved toward goals',data.savings],['Remaining balance',data.remainingBalance],
          ['Average daily expenditure',data.averageDailyExpenditure]].map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{rupees(value)}</dd></div>)}
          <div><dt>Top variable spending category</dt><dd>{data.topCategory || '—'}</dd></div>
          <div><dt>Days without spending on wants</dt><dd>{data.daysWithoutWants}</dd></div>
        </dl>
      </Card>
      <Card title="Month-to-month comparison"><Load query={comparison}>{items =>
        <div className="table-scroll"><table><thead><tr>{['Month','Income','Fixed paid','Variable','Saved','Balance'].map(v => <th key={v}>{v}</th>)}</tr></thead>
          <tbody>{items.map(row => <tr key={row.period}><td>{periodName(row.period)}</td><td>{rupees(row.income)}</td>
            <td>{rupees(row.fixedPaid)}</td><td>{rupees(row.variableExpenses)}</td><td>{rupees(row.savings)}</td><td>{rupees(row.remainingBalance)}</td></tr>)}</tbody>
        </table></div>}</Load></Card>
      <Card title="Spending insights" subtitle="Based on recorded transactions"
        actions={<button className="button secondary" disabled={action.busy} onClick={() => action.run(() => api.post('/ai/financial-insights',{month}))}>
          <Sparkles size={16}/>{action.busy ? 'Reviewing…' : 'Explain trends'}</button>}>
        <Feedback action={action}/>
        {insight?.month === month && <div className="insights"><ul>{insight.data.facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
          {insight.data.explanation && <p>{insight.data.explanation}</p>}
          <small>{insight.data.provider === 'llm' ? 'AI explanation' : 'Recorded spending facts'}</small></div>}
      </Card>
    </>}</Load>
  </Page>
}
