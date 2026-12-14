import { useMemo, useState } from 'react'
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  EXPENSE_CATEGORIES,
  PAYMENT_MODES,
  downloadFile,
  fmtDate,
  fmtMonth,
  money,
  num,
  round2,
  toCSV,
  todayISO,
  uid,
} from '../utils.js'

const emptyForm = (keep = {}) => ({
  date: keep.date || todayISO(),
  category: '',
  item: '',
  amount: '',
  mode: keep.mode || 'Cash',
  remarks: '',
})

/**
 * Expenses (stored as "purchases" internally and in the sheet's Expenses tab).
 * Record: { id, date, category, item (description), amount, mode, remarks }
 */
export default function ExpenseTab({ purchases, dispatch }) {
  const [form, setForm] = useState(() => emptyForm())
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [month, setMonth] = useState(todayISO().slice(0, 7))
  const [category, setCategory] = useState('')
  const [search, setSearch] = useState('')

  const descriptions = useMemo(
    () => [...new Set(purchases.map((p) => p.item).filter(Boolean))].sort(),
    [purchases],
  )

  const update = (key) => (e) => {
    setError('')
    setForm((f) => ({ ...f, [key]: e.target.value }))
  }

  const reset = (keep) => {
    setForm(emptyForm(keep))
    setEditingId(null)
    setError('')
  }

  const submit = (e) => {
    e.preventDefault()
    const rec = {
      date: form.date,
      category: form.category,
      item: form.item.trim(),
      amount: round2(num(form.amount)),
      mode: form.mode,
      remarks: form.remarks.trim(),
    }
    if (!rec.date) return setError('Pick a date.')
    if (!rec.category) return setError('Choose a category.')
    if (!rec.item) return setError('Enter a description.')
    if (rec.amount <= 0) return setError('Enter the amount.')

    if (editingId) {
      dispatch({ action: 'savePurchase', record: { ...rec, id: editingId } })
      reset()
    } else {
      dispatch({ action: 'savePurchase', record: { ...rec, id: uid() } })
      // keep date & payment mode so several expenses for one day are quick to enter
      reset({ date: rec.date, mode: rec.mode })
    }
    setMonth(rec.date.slice(0, 7))
  }

  const edit = (p) => {
    setEditingId(p.id)
    setError('')
    setForm({
      date: p.date,
      category: EXPENSE_CATEGORIES.includes(p.category) ? p.category : 'Other',
      item: p.item,
      amount: String(p.amount),
      mode: p.mode,
      remarks: p.remarks || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const remove = (p) => {
    if (!confirm(`Delete expense "${p.item}" on ${fmtDate(p.date)} (${money(p.amount)})?`)) return
    dispatch({ action: 'deletePurchase', id: p.id })
    if (editingId === p.id) reset()
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return purchases
      .filter((p) => !month || p.date.startsWith(month))
      .filter((p) => !category || p.category === category)
      .filter(
        (p) =>
          !q ||
          [p.item, p.category, p.remarks, p.mode].some((v) => (v || '').toLowerCase().includes(q)),
      )
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [purchases, month, category, search])

  const total = rows.reduce((t, p) => t + p.amount, 0)
  const sumBy = (key, values) =>
    values
      .map((v) => [v, rows.filter((p) => p[key] === v).reduce((t, p) => t + p.amount, 0)])
      .filter(([, amt]) => amt > 0)
  const byCategory = sumBy('category', EXPENSE_CATEGORIES)
  const byMode = sumBy('mode', PAYMENT_MODES)

  const exportCSV = () => {
    const data = [
      ['Date', 'Category', 'Description', 'Amount', 'Payment Mode', 'Remarks'],
      ...rows
        .slice()
        .reverse()
        .map((p) => [p.date, p.category, p.item, p.amount, p.mode, p.remarks]),
      ['TOTAL', '', '', round2(total), '', ''],
    ]
    downloadFile(`expenses-${month || 'all'}.csv`, toCSV(data), 'text/csv')
  }

  return (
    <div className="stack">
      <form className="card no-print" onSubmit={submit}>
        <div className="card-head">
          <h2>{editingId ? 'Edit expense' : 'Add expense'}</h2>
          {editingId && (
            <button type="button" className="btn ghost sm" onClick={() => reset()}>
              <X size={14} /> Cancel edit
            </button>
          )}
        </div>

        <div className="grid">
          <div className="field-stack">
            <label>
              Date
              <input type="date" value={form.date} onChange={update('date')} required />
            </label>
            <label>
              Category
              <select value={form.category} onChange={update('category')} className={form.category ? '' : 'placeholder'}>
                <option value="" disabled>Choose category…</option>
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="field-stack">
            <label>
              Description
              <input type="text" list="description-list" value={form.item} onChange={update('item')} placeholder="e.g. Shop rent for December" />
            </label>
            <label>
              Amount (₹)
              <input type="number" min="0" step="0.01" inputMode="decimal" value={form.amount} onChange={update('amount')} placeholder="0" className="strong" />
            </label>
          </div>
          <div className="field-stack">
            <div className="field">
              <span>Payment mode</span>
              <div className="segmented" role="radiogroup" aria-label="Payment mode">
                {PAYMENT_MODES.map((m) => (
                  <button
                    type="button"
                    key={m}
                    role="radio"
                    aria-checked={form.mode === m}
                    className={form.mode === m ? 'seg active' : 'seg'}
                    onClick={() => setForm((f) => ({ ...f, mode: m }))}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <label>
              Remarks <span className="muted">(optional)</span>
              <input type="text" value={form.remarks} onChange={update('remarks')} placeholder="e.g. bill no. 1234" />
            </label>
          </div>
        </div>
        <datalist id="description-list">
          {descriptions.map((s) => <option key={s} value={s} />)}
        </datalist>

        {error && <p className="error">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn primary">
            {editingId ? <Pencil size={16} /> : <Plus size={16} />}
            {editingId ? 'Save changes' : 'Add expense'}
          </button>
        </div>
      </form>

      <section className="card">
        <div className="card-head">
          <h2>Expenses {month ? `· ${fmtMonth(month)}` : '· all time'}</h2>
          <div className="row no-print">
            <input type="search" placeholder="Search description" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <button className="btn ghost sm" onClick={() => setMonth('')}>All</button>
            <button className="btn ghost sm" onClick={exportCSV} disabled={!rows.length}>
              <Download size={14} /> CSV
            </button>
          </div>
        </div>

        {rows.length > 0 && (
          <>
            <div className="chips">
              {byCategory.map(([c, v]) => (
                <span key={c} className="chip">{c}: <b>{money(v)}</b></span>
              ))}
            </div>
            <div className="chips">
              {byMode.map(([m, v]) => (
                <span key={m} className={`chip mode ${m.toLowerCase()}`}>Paid by {m}: <b>{money(v)}</b></span>
              ))}
            </div>
          </>
        )}

        {rows.length === 0 ? (
          <p className="empty">No expenses recorded for this period yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th className="num">Amount</th>
                  <th>Mode</th>
                  <th>Remarks</th>
                  <th className="no-print"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className={p.id === editingId ? 'editing' : ''}>
                    <td className="nowrap">{fmtDate(p.date)}</td>
                    <td className="nowrap"><span className="cat">{p.category || 'Other'}</span></td>
                    <td>{p.item}</td>
                    <td className="num strong">{money(p.amount)}</td>
                    <td><span className={`badge ${p.mode.toLowerCase()}`}>{p.mode}</span></td>
                    <td className="remarks">{p.remarks}</td>
                    <td className="actions no-print">
                      <button className="icon-btn" onClick={() => edit(p)} title="Edit"><Pencil size={15} /></button>
                      <button className="icon-btn danger" onClick={() => remove(p)} title="Delete"><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={3}>Total ({rows.length} {rows.length === 1 ? 'expense' : 'expenses'})</td>
                  <td className="num">{money(total)}</td>
                  <td colSpan={3}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
