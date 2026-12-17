import { useMemo, useState } from 'react'
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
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

const emptyForm = () => ({
  date: todayISO(),
  orders: '',
  total: '',
  upi: '',
  card: '',
  cash: '',
  bank: '',
  remarks: '',
})

const SPLIT = ['upi', 'card', 'cash']

/** Bank amount minus (UPI + Card), or null when the bank amount was not entered. */
const bankDiff = (bank, upi, card) => (bank == null ? null : round2(bank - upi - card))

export function BankDiff({ diff }) {
  if (diff == null) return <span className="muted">–</span>
  if (Math.abs(diff) < 0.005) return <span className="pos">✓ Matches</span>
  return <span className="neg">{diff > 0 ? '+' : '−'}{money(Math.abs(diff))}</span>
}

export default function SalesTab({ sales, dispatch }) {
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [totalTouched, setTotalTouched] = useState(false)
  const [error, setError] = useState('')
  const [month, setMonth] = useState(todayISO().slice(0, 7))

  const splitSum = round2(num(form.upi) + num(form.card) + num(form.cash))
  const mismatch =
    form.total !== '' && splitSum > 0 && Math.abs(num(form.total) - splitSum) > 0.005

  const update = (key) => (e) => {
    const value = e.target.value
    setError('')
    if (key === 'total') setTotalTouched(value !== '')
    setForm((f) => {
      const next = { ...f, [key]: value }
      if (SPLIT.includes(key) && !totalTouched) {
        const s = round2(num(next.upi) + num(next.card) + num(next.cash))
        next.total = s ? String(s) : ''
      }
      return next
    })
  }

  const reset = () => {
    setForm(emptyForm())
    setEditingId(null)
    setTotalTouched(false)
    setError('')
  }

  const submit = (e) => {
    e.preventDefault()
    const rec = {
      date: form.date,
      orders: Math.max(0, Math.round(num(form.orders))),
      total: round2(num(form.total) || splitSum),
      upi: round2(num(form.upi)),
      card: round2(num(form.card)),
      cash: round2(num(form.cash)),
      bank: form.bank === '' ? null : round2(num(form.bank)),
      remarks: form.remarks.trim(),
    }
    if (!rec.date) return setError('Pick a date.')
    if (rec.total <= 0) return setError('Enter the total sales amount (or the UPI / Card / Cash amounts).')
    if ([rec.upi, rec.card, rec.cash, rec.total, rec.bank ?? 0].some((n) => n < 0))
      return setError('Amounts cannot be negative.')

    if (editingId) {
      dispatch({ action: 'saveSale', record: { ...rec, id: editingId } })
    } else {
      if (
        sales.some((s) => s.date === rec.date) &&
        !confirm(`A sales entry for ${fmtDate(rec.date)} already exists. Add another one for the same day?`)
      )
        return
      dispatch({ action: 'saveSale', record: { ...rec, id: uid() } })
    }
    setMonth(rec.date.slice(0, 7))
    reset()
  }

  const edit = (s) => {
    setEditingId(s.id)
    setTotalTouched(true)
    setError('')
    setForm({
      date: s.date,
      orders: s.orders ? String(s.orders) : '',
      total: String(s.total),
      upi: s.upi ? String(s.upi) : '',
      card: s.card ? String(s.card) : '',
      cash: s.cash ? String(s.cash) : '',
      bank: s.bank == null ? '' : String(s.bank),
      remarks: s.remarks || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const remove = (s) => {
    if (!confirm(`Delete the sales entry for ${fmtDate(s.date)} (${money(s.total)})?`)) return
    dispatch({ action: 'deleteSale', id: s.id })
    if (editingId === s.id) reset()
  }

  const rows = useMemo(
    () =>
      sales
        .filter((s) => !month || s.date.startsWith(month))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [sales, month],
  )

  const totals = rows.reduce(
    (t, s) => ({
      orders: t.orders + (s.orders || 0),
      total: t.total + s.total,
      upi: t.upi + s.upi,
      card: t.card + s.card,
      cash: t.cash + s.cash,
      bank: t.bank + (s.bank ?? 0),
      // difference only over days where the bank amount was entered
      bankDiff: t.bankDiff + (s.bank == null ? 0 : s.bank - s.upi - s.card),
      bankDays: t.bankDays + (s.bank == null ? 0 : 1),
    }),
    { orders: 0, total: 0, upi: 0, card: 0, cash: 0, bank: 0, bankDiff: 0, bankDays: 0 },
  )

  const exportCSV = () => {
    const data = [
      ['Date', 'Orders', 'Total Sales', 'UPI', 'Card', 'Cash', 'UPI + Card', 'Total in Bank', 'Bank − (UPI + Card)', 'Remarks'],
      ...rows
        .slice()
        .reverse()
        .map((s) => [s.date, s.orders, s.total, s.upi, s.card, s.cash, round2(s.upi + s.card), s.bank ?? '', bankDiff(s.bank, s.upi, s.card) ?? '', s.remarks]),
      [
        'TOTAL',
        totals.orders,
        round2(totals.total),
        round2(totals.upi),
        round2(totals.card),
        round2(totals.cash),
        round2(totals.upi + totals.card),
        totals.bankDays ? round2(totals.bank) : '',
        totals.bankDays ? round2(totals.bankDiff) : '',
        '',
      ],
    ]
    downloadFile(`sales-${month || 'all'}.csv`, toCSV(data), 'text/csv')
  }

  return (
    <div className="stack">
      <form className="card no-print" onSubmit={submit}>
        <div className="card-head">
          <h2>{editingId ? 'Edit sales entry' : 'Add daily sales'}</h2>
          {editingId && (
            <button type="button" className="btn ghost sm" onClick={reset}>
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
            Number of sales / orders
            <input type="number" min="0" step="1" inputMode="numeric" value={form.orders} onChange={update('orders')} placeholder="0" />
          </label>
          <label>
            UPI amount (₹)
            <input type="number" min="0" step="0.01" inputMode="decimal" value={form.upi} onChange={update('upi')} placeholder="0" />
          </label>
          <label>
            Card amount (₹)
            <input type="number" min="0" step="0.01" inputMode="decimal" value={form.card} onChange={update('card')} placeholder="0" />
          </label>
          <label>
            Cash amount (₹)
            <input type="number" min="0" step="0.01" inputMode="decimal" value={form.cash} onChange={update('cash')} placeholder="0" />
          </label>
          <label>
            Total sales amount (₹)
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.total}
              onChange={update('total')}
              placeholder="Auto = UPI + Card + Cash"
              className="strong"
            />
          </label>
          <label>
            Total in bank (₹) <span className="muted">(optional)</span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.bank}
              onChange={update('bank')}
              placeholder={`UPI + Card = ${money(round2(num(form.upi) + num(form.card)))}`}
            />
          </label>
          <label className="span-full">
            Remarks <span className="muted">(optional)</span>
            <input type="text" value={form.remarks} onChange={update('remarks')} placeholder="e.g. festival rush, shop closed early" />
          </label>
        </div>

        {mismatch && (
          <p className="warn">
            Total {money(num(form.total))} does not match UPI + Card + Cash ({money(splitSum)}). You can still save it.
          </p>
        )}
        {form.bank !== '' && (() => {
          const expected = round2(num(form.upi) + num(form.card))
          const diff = bankDiff(round2(num(form.bank)), num(form.upi), num(form.card))
          return Math.abs(diff) < 0.005 ? (
            <p className="success">Bank amount matches UPI + Card ({money(expected)}).</p>
          ) : (
            <p className="warn">
              Bank {money(num(form.bank))} is {diff > 0 ? 'more' : 'less'} than UPI + Card ({money(expected)}) by{' '}
              {money(Math.abs(diff))}. You can still save it.
            </p>
          )
        })()}
        {error && <p className="error">{error}</p>}

        <div className="form-actions">
          <button type="submit" className="btn primary">
            {editingId ? <Pencil size={16} /> : <Plus size={16} />}
            {editingId ? 'Save changes' : 'Add sales'}
          </button>
        </div>
      </form>

      <section className="card">
        <div className="card-head">
          <h2>Sales {month ? `· ${fmtMonth(month)}` : '· all time'}</h2>
          <div className="row no-print">
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
            <button className="btn ghost sm" onClick={() => setMonth('')}>All</button>
            <button className="btn ghost sm" onClick={exportCSV} disabled={!rows.length}>
              <Download size={14} /> CSV
            </button>
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="empty">No sales recorded for this period yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Orders</th>
                  <th className="num">Total</th>
                  <th className="num">UPI</th>
                  <th className="num">Card</th>
                  <th className="num">Cash</th>
                  <th className="num" title="UPI + Card = money that should reach the bank">UPI + Card</th>
                  <th className="num">In bank</th>
                  <th className="num" title="Total in bank − (UPI + Card)">Difference</th>
                  <th>Remarks</th>
                  <th className="no-print"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((s) => (
                  <tr key={s.id} className={s.id === editingId ? 'editing' : ''}>
                    <td className="nowrap">{fmtDate(s.date)}</td>
                    <td className="num">{s.orders || '–'}</td>
                    <td className="num strong">{money(s.total)}</td>
                    <td className="num">{money(s.upi)}</td>
                    <td className="num">{money(s.card)}</td>
                    <td className="num">{money(s.cash)}</td>
                    <td className="num">{money(s.upi + s.card)}</td>
                    <td className="num">{s.bank == null ? <span className="muted">–</span> : money(s.bank)}</td>
                    <td className="num nowrap"><BankDiff diff={bankDiff(s.bank, s.upi, s.card)} /></td>
                    <td className="remarks">{s.remarks}</td>
                    <td className="actions no-print">
                      <button className="icon-btn" onClick={() => edit(s)} title="Edit"><Pencil size={15} /></button>
                      <button className="icon-btn danger" onClick={() => remove(s)} title="Delete"><Trash2 size={15} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total ({rows.length} {rows.length === 1 ? 'day' : 'days'})</td>
                  <td className="num">{totals.orders}</td>
                  <td className="num">{money(totals.total)}</td>
                  <td className="num">{money(totals.upi)}</td>
                  <td className="num">{money(totals.card)}</td>
                  <td className="num">{money(totals.cash)}</td>
                  <td className="num">{money(totals.upi + totals.card)}</td>
                  <td className="num">{totals.bankDays ? money(totals.bank) : '–'}</td>
                  <td className="num nowrap">
                    <BankDiff diff={totals.bankDays ? round2(totals.bankDiff) : null} />
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
