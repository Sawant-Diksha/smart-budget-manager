import {useEffect, useState} from 'react'
import {Link} from 'react-router-dom'
import {CircleAlert, LoaderCircle, Wallet, ArrowUpRight, ReceiptText} from 'lucide-react'
import {api, message, methods, rupees, displayDate} from '../api'

export function useLoad(path, revision = 0) {
  const [result, set] = useState(null)
  useEffect(() => {
    if (!path) return
    const controller = new AbortController()
    api.get(path, {signal: controller.signal}).then(data => {
      if (!controller.signal.aborted) set({path, revision, data, loading: false, error: null})
    }).catch(error => {
      if (!controller.signal.aborted) set({path, revision, data: null, loading: false, error})
    })
    return () => controller.abort()
  }, [path, revision])
  if (path && result?.path === path && result.revision === revision) return result
  return {data: null, loading: Boolean(path), error: null}
}

export function useAction(onSuccess) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  async function run(action, feedback = '') {
    setBusy(true)
    setError('')
    setSuccess('')
    try {
      const result = await action()
      setSuccess(feedback)
      onSuccess?.(result)
      return result ?? true
    } catch (error) {
      setError(message(error))
      return null
    } finally {
      setBusy(false)
    }
  }
  return {busy, error, success, run}
}

export function Feedback({action}) {
  return <>{action.error && <div className="notice danger" role="alert"><CircleAlert size={17}/>{action.error}</div>}
    {action.success && <div className="notice good" role="status">{action.success}</div>}</>
}

export function Loading() {
  return <div className="state" role="status"><LoaderCircle className="spin" size={20}/> Loading…</div>
}

export function Failed({error}) {
  return <div className="notice danger" role="alert"><CircleAlert size={17}/>{message(error)}</div>
}

export function Empty({icon: Icon = ReceiptText, title, detail, children}) {
  return <div className="state"><span className="state-icon"><Icon size={22}/></span><strong>{title}</strong>
    {detail && <p>{detail}</p>}{children}</div>
}

export function NoBudget({detail = 'Set your income, fixed expenses, and savings buffer to get your daily spending limit.'}) {
  return <Empty icon={Wallet} title="Set up your budget" detail={detail}>
    <Link className="button primary" to="/budget">Create a budget</Link>
  </Empty>
}

export function Load({query, children, missingBudget = false}) {
  if (query.loading) return <Loading/>
  if (query.error) {
    if (missingBudget && query.error.response?.status === 404) return <NoBudget/>
    return <Failed error={query.error}/>
  }
  return query.data == null ? null : children(query.data)
}

export function Page({title, description, children, action}) {
  return <><div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action}</div>{children}</>
}

export function Card({title, subtitle, actions, children, className = ''}) {
  return <section className={'card ' + className}>
    {title && <div className="card-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{actions}</div>}
    {children}
  </section>
}

export function Field({label, children}) {
  return <label className="field"><span>{label}</span>{children}</label>
}

export function CurrencyInput(props) {
  return <input type="number" step=".01" min=".01" max="999999999999.99" {...props}/>
}

export function MonthPicker({value, onChange}) {
  return <input className="month-picker" aria-label="Budget month" type="month" value={value} onChange={e => onChange(e.target.value)}/>
}

export function TransactionTable({items, edit, remove}) {
  if (!items.length) return <Empty title="No transactions to show" detail="Expenses appear here after you save them."/>
  return <div className="table-scroll"><table><thead><tr>
    <th>Transaction</th><th>Category</th><th>Date</th><th>Payment</th>{edit && <th>Source</th>}<th className="amount-cell">Amount</th>
    {edit && <th>Actions</th>}</tr></thead><tbody>
    {items.map(item => <tr key={item.id}><td><div className="transaction-name"><span className="transaction-icon"><ArrowUpRight size={16}/></span>
      <div><strong>{item.name}</strong>{item.notes && edit && <small>{item.notes}</small>}</div></div></td>
      <td><span className="category-tag">{item.category}</span></td><td>{displayDate(item.expenseDate)}</td>
      <td>{methods.find(([key]) => key === item.paymentMethod)?.[1]}</td>
      {edit && <td>{item.source === 'AI' ? 'AI draft' : item.source === 'SIMULATION' ? 'Simulator' : 'Manual'}</td>}
      <td className="amount-cell"><strong>{rupees(item.amount)}</strong></td>
      {edit && <td><div className="inline-actions"><button className="text-button" onClick={() => edit(item)}>Edit</button>
        <button className="text-button destructive" onClick={() => remove(item)}>Delete</button></div></td>}
    </tr>)}</tbody></table></div>
}
