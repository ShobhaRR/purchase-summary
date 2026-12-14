import { useMemo, useState } from 'react'
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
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
  item: '',
  supplier: '',
  amount: '',
  mode: keep.mode || 'Cash',
  remarks: '',
})

export default function PurchasesTab({ purchases, setPurchases }) {
  const [form, setForm] = useState(() => emptyForm())
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [month, setMonth] = useState(todayISO().slice(0, 7))
  const [search, setSearch] = useState('')

  const suppliers = useMemo(
    () => [...new Set(purchases.map((p) => p.supplier).filter(Boolean))].sort(),
    [purchases],
  )
  const items = useMemo(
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
      item: form.item.trim(),
      supplier: form.supplier.trim(),
      amount: round2(num(form.amount)),
      mode: form.mode,
      remarks: form.remarks.trim(),
    }
    if (!rec.date) return setError('Pick a date.')
    if (!rec.item) return setError('Enter the item / description.')
    if (rec.amount <= 0) return setError('Enter the purchase amount.')

    if (editingId) {
      setPurchases((list) => list.map((p) => (p.id === editingId ? { ...rec, id: editingId } : p)))
      reset()
    } else {
      setPurchases((list) => [...list, { ...rec, id: uid() }])
      // keep date & payment mode so several purchases for one day are quick to enter
      reset({ date: rec.date, mode: rec.mode })
    }
    setMonth(rec.date.slice(0, 7))
  }

  const edit = (p) => {
    setEditingId(p.id)
    setError('')
    setForm({
      date: p.date,
      item: p.item,
      supplier: p.supplier || '',
      amount: String(p.amount),
      mode: p.mode,
      remarks: p.remarks || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const remove = (p) => {
    if (!confirm(`Delete purchase "${p.item}" on ${fmtDate(p.date)} (${money(p.amount)})?`)) return
    setPurchases((list) => list.filter((x) => x.id !== p.id))
    if (editingId === p.id) reset()
  }

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return purchases
      .filter((p) => !month || p.date.startsWith(month))
      .filter(
        (p) =>
          !q ||
          [p.item, p.supplier, p.remarks, p.mode].some((v) => (v || '').toLowerCase().includes(q)),
      )
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [purchases, month, search])

  const total = rows.reduce((t, p) => t + p.amount, 0)
  const byMode = PAYMENT_MODES.map((m) => [
    m,
    rows.filter((p) => p.mode === m).reduce((t, p) => t + p.amount, 0),
  ])

  const exportCSV = () => {
    const data = [
      ['Date', 'Item / Description', 'Shop / Supplier', 'Amount', 'Payment Mode', 'Remarks'],
      ...rows
        .slice()
        .reverse()
        .map((p) => [p.date, p.item, p.supplier, p.amount, p.mode, p.remarks]),
      ['TOTAL', '', '', round2(total), '', ''],
    ]
    downloadFile(`purchases-${month || 'all'}.csv`, toCSV(data), 'text/csv')
  }

  return (
    <div className="stack">
      <form className="card no-print" onSubmit={submit}>
        <div className="card-head">
          <h2>{editingId ? 'Edit purchase' : 'Add purchase'}</h2>
          {editingId && (
            <button type="button" className="btn ghost sm" onClick={() => reset()}>
              <X size={14} /> Cancel edit
            </button>
          )}
        </div>

        <div className="grid">
          <label>
            Date
            <input type="date" value={form.date} onChange={update('date')} required />
          </label>
          <label>
            Item / Description
            <input type="text" list="item-list" value={form.item} onChange={update('item')} placeholder="e.g. Milk 20L, Coffee beans" />
          </label>
          <label>
            Shop / Supplier name
            <input type="text" list="supplier-list" value={form.supplier} onChange={update('supplier')} placeholder="e.g. Sri Balaji Traders" />
          </label>
          <label>
            Purchase amount (₹)
            <input type="number" min="0" step="0.01" inputMode="decimal" value={form.amount} onChange={update('amount')} placeholder="0" className="strong" />
          </label>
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
        <datalist id="supplier-list">
          {suppliers.map((s) => <option key={s} value={s} />)}
        </datalist>
        <datalist id="item-list">
          {items.map((s) => <option key={s} value={s} />)}
        </datalist>

        {error && <p className="error">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn primary">
            {editingId ? <Pencil size={16} /> : <Plus size={16} />}
            {editingId ? 'Save changes' : 'Add purchase'}
          </button>
        </div>
      </form>

      <section className="card">
        <div className="card-head">
          <h2>Purchases {month ? `· ${fmtMonth(month)}` : '· all time'}</h2>
          <div className="row no-print">
            <input type="search" placeholder="Search item / supplier" value={search} onChange={(e) => setSearch(e.target.value)} />
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <button className="btn ghost sm" onClick={() => setMonth('')}>All</button>
            <button className="btn ghost sm" onClick={exportCSV} disabled={!rows.length}>
              <Download size={14} /> CSV
            </button>
          </div>
        </div>

        {rows.length > 0 && (
          <div className="chips">
            {byMode.map(([m, v]) => (
              <span key={m} className="chip">{m}: <b>{money(v)}</b></span>
            ))}
          </div>
        )}

        {rows.length === 0 ? (
          <p className="empty">No purchases recorded for this period yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Item / Description</th>
                  <th>Shop / Supplier</th>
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
                    <td>{p.item}</td>
                    <td>{p.supplier || '–'}</td>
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
                  <td colSpan={3}>Total ({rows.length} {rows.length === 1 ? 'purchase' : 'purchases'})</td>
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
