import {useState} from 'react'
import {Link, useLocation, useNavigate, useOutletContext} from 'react-router-dom'
import {Calculator, Plus, Sparkles, WalletCards} from 'lucide-react'
import {api, displayDate, methods, rupees} from '../api'
import {Card, CurrencyInput, Empty, Feedback, Field, Load, MonthPicker, Page, TransactionTable, useAction, useLoad} from '../components/common'

const hours = {month:'long', year:'numeric'}
const values = form => Object.fromEntries(new FormData(form))

export function BudgetPage() {
  const {today, revision, changed} = useOutletContext()
  const [month, setMonth] = useState(today.slice(0,7))
  const budgets = useLoad('/budgets/history', revision)
  const budget = budgets.data?.find(b => b.period === month)
  const fixed = useLoad(budget ? '/fixed-expenses?month=' + month : null, revision)
  const summary = useLoad(budget ? '/dashboard/summary?month=' + month : null, revision)
  const [rows, setRows] = useState([])
  const [nextRow, setNextRow] = useState(1)
  const action = useAction(changed)
  function save(e) {
    e.preventDefault()
    const fields = values(e.currentTarget)
    const payload = {period:month, income:fields.income, buffer:fields.buffer, minimum:fields.minimum}
    if (!budget) payload.fixedExpenses = rows.map(id => ({name:fields['name' + id], amount:fields['amount' + id], dueDate:fields['due' + id]}))
    action.run(() => budget ? api.put('/budgets/' + budget.id,payload) : api.post('/budgets',payload), 'Budget saved.')
  }
  function addFixed(e) {
    e.preventDefault()
    const form = e.currentTarget
    const input = values(form)
    action.run(() => api.post('/fixed-expenses', {...input, budgetId:budget.id}), 'Fixed expense added.').then(result => {if (result) form.reset()})
  }
  return <Page title="My budget" description="Set your monthly income, reserve bills, and protect your emergency buffer."
    action={<MonthPicker value={month} onChange={value => {if (value) {setMonth(value); setRows([])}}}/>}>
    <Feedback action={action}/>
    <Load query={budgets}>{history => <><div className="two-col">
      <Card title={budget ? 'Budget setup' : 'Create a monthly budget'} subtitle={displayDate(month,hours)}>
        <form key={budget?.id || month} className="form" onSubmit={save}>
          <Field label="Monthly income (₹)"><CurrencyInput name="income" defaultValue={budget?.income} required/></Field>
          <div className="form-grid"><Field label="Emergency buffer (₹)"><CurrencyInput name="buffer" min="0" defaultValue={budget?.buffer ?? 0} required/></Field>
            <Field label="Minimum daily amount (₹)"><CurrencyInput name="minimum" min="0" defaultValue={budget?.minimum ?? 0} required/></Field></div>
          {!budget && <><div className="form-subheading"><strong>Fixed expenses</strong><button className="text-button" type="button" onClick={() => {
            setRows([...rows,nextRow]); setNextRow(nextRow + 1)
          }}><Plus size={15}/> Add bill</button></div>
          {rows.map(id => <div className="subform" key={id}><Field label="Bill name"><input name={'name'+id} maxLength={100} required/></Field>
            <div className="form-grid"><Field label="Amount (₹)"><CurrencyInput name={'amount'+id} required/></Field>
              <Field label="Due date"><input type="date" name={'due'+id} defaultValue={month+'-01'} required/></Field></div>
            <button className="text-button destructive" type="button" onClick={() => setRows(rows.filter(row => row !== id))}>Remove bill</button></div>)}</>}
          <button className="button primary" disabled={action.busy}>{budget ? 'Save changes' : 'Create budget'}</button>
        </form>
      </Card>
      <Card title={budget ? 'Balance after reserves' : 'Budget history'}>
        {budget ? <Load query={summary}>{data => <dl className="data-grid compact">
          {[['Cash balance',data.balance],['Unpaid bills',data.fixedUnpaid],['Emergency buffer',data.budget.buffer],['Available spending balance',data.spendable]]
            .map(([label,amount]) => <div key={label}><dt>{label}</dt><dd>{rupees(amount)}</dd></div>)}</dl>}</Load> :
          history.length ? history.map(b => <div className="list-line" key={b.id}><strong>{displayDate(b.period,hours)}</strong>
            <button className="text-button" onClick={() => setMonth(b.period)}>Open</button></div>) :
            <Empty icon={WalletCards} title="Your first budget" detail="Saved months will appear here."/>}
      </Card>
    </div>
    {budget && <Card title="Fixed expenses" subtitle="Unpaid commitments are reserved automatically.">
      <form className="inline-form" onSubmit={addFixed}><Field label="Bill name"><input name="name" maxLength={100} required/></Field>
        <Field label="Amount (₹)"><CurrencyInput name="amount" required/></Field>
        <Field label="Due date"><input type="date" name="dueDate" defaultValue={month+'-01'} key={month} required/></Field>
        <button className="button secondary" disabled={action.busy}><Plus size={16}/> Add bill</button></form>
      <Load query={fixed}>{items => items.length ? items.map(item => <div className="list-line" key={item.id}>
        <div><strong>{item.name}</strong><small>Due {displayDate(item.dueDate)}</small></div><strong>{rupees(item.amount)}</strong>
        {item.paidAt ? <span className="tag good">Paid</span> : <div className="inline-actions">
          {month === today.slice(0,7) && <button className="text-button" disabled={action.busy} onClick={() => action.run(() =>
            api.put('/fixed-expenses/' + item.id + '/pay'), 'Payment recorded.')}>Mark paid</button>}
          <button className="text-button destructive" disabled={action.busy} onClick={() => {
            if (window.confirm('Remove this unpaid bill from your budget?')) action.run(() => api.delete('/fixed-expenses/' + item.id), 'Bill removed.')
          }}>Remove</button></div>}</div>) : <Empty title="No fixed expenses" detail="Add a bill to reserve its amount."/>}</Load>
    </Card>}</>}</Load>
  </Page>
}

function ExpenseForm({categories, today, initial = {}, onSaved, onCancel, label = 'Save expense'}) {
  const [requestId] = useState(() => globalThis.crypto?.randomUUID?.() || null)
  const [bufferWarning, setBufferWarning] = useState(false)
  const action = useAction(result => {if (result?.id) onSaved?.(result)})
  function submit(e) {
    e.preventDefault()
    if (action.busy) return
    const fields = values(e.currentTarget)
    const input = {...fields, source:initial.source || 'MANUAL', requestId}
    action.run(async () => {
      if (!initial.id && !bufferWarning && fields.expenseDate === today) {
        const preview = await api.post('/simulation', {amount:fields.amount})
        if (preview.emergencyBufferAtRisk) {
          setBufferWarning(true)
          return null
        }
      }
      return initial.id ? api.put('/expenses/' + initial.id, input) : api.post('/expenses', input)
    })
  }
  return <form className="form" onSubmit={submit} onChange={() => setBufferWarning(false)}>
    <div className="form-grid"><Field label="Expense name"><input name="name" required maxLength={100} defaultValue={initial.name}/></Field>
      <Field label="Amount (₹)"><CurrencyInput name="amount" required defaultValue={initial.amount}/></Field></div>
    <div className="form-grid"><Field label="Category"><select name="categoryId" required defaultValue={initial.categoryId || ''}>
      <option value="" disabled>Select a category</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
      <Field label="Date"><input type="date" name="expenseDate" max={today} defaultValue={initial.expenseDate || today} required/></Field></div>
    <Field label="Payment method"><select name="paymentMethod" defaultValue={initial.paymentMethod || 'UPI'}>{methods.map(([key,text]) =>
      <option key={key} value={key}>{text}</option>)}</select></Field>
    <Field label="Description or notes (optional)"><textarea name="notes" maxLength={500} rows={2} defaultValue={initial.notes}/></Field>
    <Feedback action={action}/>
    {bufferWarning && <p className="notice warning" role="alert">This expense could draw on your emergency buffer. Review the amount before saving.</p>}
    <div className="inline-actions"><button className="button primary" disabled={action.busy}>{action.busy ? 'Working…' : bufferWarning ? 'Save expense anyway' : label}</button>
      {onCancel && <button className="button secondary" type="button" onClick={onCancel}>Cancel</button>}</div>
  </form>
}

export function ExpensePage({formOnly}) {
  const {today, revision, changed} = useOutletContext()
  const navigate = useNavigate()
  const location = useLocation()
  const categories = useLoad('/categories', revision)
  const [filters, setFilters] = useState('')
  const [page, setPage] = useState(0)
  const [edit, setEdit] = useState(null)
  const [categoryForm, setCategoryForm] = useState(false)
  const [saved, setSaved] = useState('')
  const items = useLoad(formOnly ? null : `/expenses?page=${page}&size=10&${filters}`, revision)
  const action = useAction(changed)
  function apply(e) {
    e.preventDefault()
    setFilters(new URLSearchParams(Object.entries(values(e.currentTarget)).filter(([,value]) => value)).toString())
    setPage(0)
  }
  function remove(item) {
    if (!window.confirm('Delete ' + item.name + ' and restore the amount to your budget?')) return
    if (edit?.id === item.id) setEdit(null)
    action.run(() => api.delete('/expenses/' + item.id), 'Expense deleted.').then(result => {
      if (result && items.data?.items.length === 1 && page > 0) setPage(page - 1)
    })
  }
  return <Page title={formOnly ? 'Add expense' : 'Expenses'} description={formOnly ? 'Record a purchase against the budget for its date.' : 'Review purchases, filter transactions, and manage categories.'}
    action={<Link to={formOnly ? '/expenses' : '/expenses/new'} className={'button ' + (formOnly ? 'secondary' : 'primary')}>
      {!formOnly && <Plus size={17}/>} {formOnly ? 'Expense history' : 'Add expense'}</Link>}>
    {(saved || location.state?.expenseSaved) && <div className="notice good" role="status">{saved || 'Expense saved.'}</div>}
    <Feedback action={action}/>
    <Load query={categories}>{list => formOnly ? <Card className="form-card" title="Purchase details"
      actions={<Link className="text-button" to="/assistant"><Sparkles size={16}/> Use the assistant</Link>}>
      <ExpenseForm categories={list} today={today} onSaved={() => {changed(); navigate('/expenses', {state:{expenseSaved:true}})}}/>
    </Card> : <>
      <Card title="Transaction history" actions={<button className="button secondary" aria-expanded={categoryForm} onClick={() => setCategoryForm(!categoryForm)}>
        <Plus size={16}/> New category</button>}>
        {categoryForm && <form className="inline-form subform" onSubmit={e => {
          e.preventDefault(); const form = e.currentTarget
          action.run(() => api.post('/categories',{name:values(form).name, want:values(form).want === 'on'}), 'Category created.').then(result => {if (result) setCategoryForm(false)})
        }}><Field label="Category name"><input name="name" required maxLength={80}/></Field>
          <label className="check"><input type="checkbox" name="want"/> Discretionary spending</label>
          <button className="button primary" disabled={action.busy}>Save category</button></form>}
        <form className="filter-form" onSubmit={apply}>
          <Field label="From"><input type="date" name="from"/></Field><Field label="To"><input type="date" name="to"/></Field>
          <Field label="Category"><select name="category"><option value="">All categories</option>{list.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Payment"><select name="method"><option value="">All methods</option>{methods.map(([key,text]) => <option key={key} value={key}>{text}</option>)}</select></Field>
          <Field label="Minimum (₹)"><CurrencyInput name="min" min="0"/></Field><Field label="Maximum (₹)"><CurrencyInput name="max" min="0"/></Field>
          <Field label="Sort"><select name="sort"><option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            <option value="highest">Highest amount</option><option value="lowest">Lowest amount</option></select></Field>
          <button className="button secondary">Apply filters</button>
        </form>
        <Load query={items}>{data => <><TransactionTable items={data.items} edit={item => {setEdit(item); setSaved('')}} remove={remove}/>
          {data.total > 0 && <div className="pagination"><span>{page * data.size + 1}–{Math.min((page+1)*data.size,data.total)} of {data.total}</span>
            <button className="button secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="button secondary" disabled={(page+1)*data.size >= data.total} onClick={() => setPage(page + 1)}>Next</button></div>}</>}</Load>
      </Card>
      {edit && <Card title={'Edit ' + edit.name} className="form-card"><ExpenseForm key={edit.id} categories={list} today={today} initial={edit}
        onCancel={() => setEdit(null)} onSaved={() => {setSaved('Expense updated.'); setEdit(null); changed()}} label="Save changes"/></Card>}
    </>}</Load>
  </Page>
}

export function Assistant() {
  const {today, changed} = useOutletContext()
  const categories = useLoad('/categories')
  const [text, setText] = useState('')
  const [draft, setDraft] = useState(null)
  const [saved, setSaved] = useState(false)
  const action = useAction()
  function parse(e) {
    e.preventDefault()
    setSaved(false); setDraft(null)
    action.run(() => api.post('/ai/parse-expense',{text})).then(result => {if (result) setDraft(result)})
  }
  return <Page title="AI expense assistant" description="Describe a purchase in your own words, then review the details.">
    <Card className="form-card" title="Describe an expense" subtitle="Include how much you paid. For a past date, use YYYY-MM-DD.">
      <form className="form" onSubmit={parse}><Field label="What did you buy?"><textarea value={text} required maxLength={500} rows={3}
        placeholder="Bought chips for 10 rupees" onChange={e => {setText(e.target.value); setDraft(null); setSaved(false)}}/></Field>
        <div className="example-buttons">{['Chips 10','Auto 40','Bought vegetables for 120'].map(example =>
          <button key={example} type="button" className="category-tag" onClick={() => {setText(example); setDraft(null); setSaved(false)}}>{example}</button>)}</div>
        <button className="button primary" disabled={action.busy}><Sparkles size={17}/>{action.busy ? 'Preparing draft…' : 'Prepare draft'}</button></form>
      <Feedback action={action}/>
      {draft?.needsClarification && <p className="notice warning" role="alert">{draft.message}</p>}
      {saved && <p className="notice good" role="status">Expense saved. <Link to="/expenses">View expenses</Link></p>}
    </Card>
    {draft && !draft.needsClarification && <Card className="form-card" title="Review expense draft" subtitle={draft.message}
      actions={<span className="category-tag">{draft.provider === 'llm' ? 'AI-assisted' : 'Rules-based'}</span>}>
      <Load query={categories}>{list => <ExpenseForm categories={list} today={today} initial={{name:draft.expenseName, amount:draft.amount,
        categoryId:draft.categoryId, expenseDate:draft.date, notes:draft.description, source:draft.provider === 'llm' ? 'AI' : 'MANUAL'}}
        onSaved={() => {setSaved(true); setDraft(null); setText(''); changed()}} onCancel={() => setDraft(null)} label="Confirm and save"/>}</Load>
    </Card>}
  </Page>
}

export function Simulator() {
  const {today, changed, revision} = useOutletContext()
  const current = useLoad('/dashboard/today', revision)
  const categories = useLoad('/categories')
  const [amount, setAmount] = useState('')
  const [preview, setPreview] = useState(null)
  const [confirm, setConfirm] = useState(false)
  const [saved, setSaved] = useState(false)
  const action = useAction()
  function simulate(e) {
    e.preventDefault()
    setConfirm(false); setPreview(null); setSaved(false)
    action.run(() => api.post('/simulation',{amount})).then(result => {if (result) setPreview({...result, amount})})
  }
  return <Page title="What if I spend?" description="See how an unexpected purchase would affect your monthly budget.">
    <Load query={current} missingBudget>{data => <>
      <div className="two-col"><Card title="Spending simulator" subtitle={'Your daily minimum is ' + rupees(data.budget.minimum) + '.'}>
        <form className="form" onSubmit={simulate}><Field label="Purchase amount (₹)"><CurrencyInput value={amount} required
          onChange={e => {setAmount(e.target.value); setPreview(null); setConfirm(false); setSaved(false)}}/></Field>
          <button className="button primary" disabled={action.busy}><Calculator size={17}/>{action.busy ? 'Calculating…' : 'Simulate purchase'}</button>
        </form><Feedback action={action}/>
        {saved && <div className="notice good" role="status">Expense saved. <Link to="/expenses">View expenses</Link></div>}
      </Card>
      <Card title="Estimated impact">{preview ? <>
        <div className={'notice ' + (preview.outcome === 'Safe' ? 'good' : 'warning')}><strong>{preview.outcome}</strong> {preview.message}</div>
        <div className="table-scroll"><table><thead><tr><th>Budget</th><th>Before</th><th>After</th></tr></thead><tbody>
          <tr><td>Cash balance</td><td>{rupees(preview.currentBalance)}</td><td>{rupees(preview.newBalance)}</td></tr>
          <tr><td>Daily average remaining</td><td>{rupees(preview.currentDailyLimit)}</td><td>{rupees(preview.newDailyLimit)}</td></tr>
          <tr><td>Available today</td><td>{rupees(data.todayLimit)}</td><td>{rupees(preview.newTodayLimit)}</td></tr>
        </tbody></table></div>
        {!confirm && <button className="button secondary section-action" onClick={() => setConfirm(true)}>Review expense to save</button>}
      </> : <Empty icon={Calculator} title="Enter a purchase amount" detail="Compare your balance before and after a simulated expense."/>}</Card></div>
      {confirm && preview && <Card title="Confirm purchase details" className="form-card"><Load query={categories}>{list =>
        <ExpenseForm today={today} categories={list} initial={{amount:preview.amount, source:'SIMULATION'}}
          onSaved={() => {setSaved(true); setConfirm(false); setPreview(null); changed()}} onCancel={() => setConfirm(false)} label="Confirm and save"/>}</Load></Card>}
    </>}</Load>
  </Page>
}
