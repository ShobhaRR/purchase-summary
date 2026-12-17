import { useMemo, useState } from 'react'
import {
  Banknote,
  CreditCard,
  Download,
  Landmark,
  Printer,
  ShoppingBag,
  Smartphone,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import {
  downloadFile,
  fmtDate,
  money,
  round2,
  startOfMonthISO,
  startOfWeekISO,
  toCSV,
  todayISO,
} from '../utils.js'
import { BankDiff } from './SalesTab.jsx'

const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'custom', label: 'Custom' },
]

function presetRange(id) {
  switch (id) {
    case 'yesterday':
      return [todayISO(-1), todayISO(-1)]
    case 'week':
      return [startOfWeekISO(), todayISO()]
    case 'month':
      return [startOfMonthISO(), todayISO()]
    default:
      return [todayISO(), todayISO()]
  }
}

const blankDay = (date) => ({
  date,
  orders: 0,
  sales: 0,
  cash: 0,
  upi: 0,
  card: 0,
  bank: 0,
  bankDiff: 0,
  bankDays: 0,
  purchases: 0,
  pCash: 0,
  pUpi: 0,
  pCard: 0,
  pCount: 0,
})

export default function SummaryTab({ sales, purchases }) {
  const [preset, setPreset] = useState('today')
  const [[from, to], setRange] = useState(() => presetRange('today'))

  const choosePreset = (id) => {
    setPreset(id)
    if (id !== 'custom') setRange(presetRange(id))
  }

  const lo = from <= to ? from : to
  const hi = from <= to ? to : from
  const days = useMemo(() => {
    const inRange = (d) => d >= lo && d <= hi
    const map = new Map()
    const get = (d) => {
      if (!map.has(d)) map.set(d, blankDay(d))
      return map.get(d)
    }
    for (const s of sales) {
      if (!inRange(s.date)) continue
      const d = get(s.date)
      d.orders += s.orders || 0
      d.sales += s.total
      d.cash += s.cash
      d.upi += s.upi
      d.card += s.card
      if (s.bank != null) {
        d.bank += s.bank
        d.bankDiff += s.bank - s.upi - s.card
        d.bankDays += 1
      }
    }
    for (const p of purchases) {
      if (!inRange(p.date)) continue
      const d = get(p.date)
      d.purchases += p.amount
      d.pCount += 1
      if (p.mode === 'Cash') d.pCash += p.amount
      if (p.mode === 'UPI') d.pUpi += p.amount
      if (p.mode === 'Card') d.pCard += p.amount
    }
    return [...map.values()].sort((a, b) => b.date.localeCompare(a.date))
  }, [sales, purchases, lo, hi])

  const t = days.reduce((acc, d) => {
    for (const k of Object.keys(acc)) if (k !== 'date') acc[k] += d[k]
    return acc
  }, blankDay(''))

  const balance = t.sales - t.purchases
  const cashInHand = t.cash - t.pCash
  const totalBankDiff = t.bankDays ? round2(t.bankDiff) : null
  const bankSub =
    totalBankDiff == null
      ? 'Not entered'
      : Math.abs(totalBankDiff) < 0.005
        ? '✓ Matches UPI + Card'
        : `${totalBankDiff > 0 ? '+' : '−'}${money(Math.abs(totalBankDiff))} vs UPI + Card`
  const bankDays = days.filter((d) => d.bankDays)
  const diffDays = bankDays.filter((d) => Math.abs(d.bankDiff) >= 0.005)
  const moreDays = diffDays.filter((d) => d.bankDiff > 0).length
  const missingBank = days.filter((d) => d.sales > 0 && !d.bankDays).length
  const rangeLabel = lo === hi ? fmtDate(lo) : `${fmtDate(lo)} – ${fmtDate(hi)}`

  const exportCSV = () => {
    const data = [
      ['Date', 'Orders', 'Total Sales', 'Cash Received', 'UPI Received', 'Card Received', 'UPI + Card', 'Total in Bank', 'Bank − (UPI + Card)', 'Total Expenses', 'Balance (Sales - Expenses)'],
      ...days
        .slice()
        .reverse()
        .map((d) => [d.date, d.orders, round2(d.sales), round2(d.cash), round2(d.upi), round2(d.card), round2(d.upi + d.card), d.bankDays ? round2(d.bank) : '', d.bankDays ? round2(d.bankDiff) : '', round2(d.purchases), round2(d.sales - d.purchases)]),
      ['TOTAL', t.orders, round2(t.sales), round2(t.cash), round2(t.upi), round2(t.card), round2(t.upi + t.card), t.bankDays ? round2(t.bank) : '', t.bankDays ? round2(t.bankDiff) : '', round2(t.purchases), round2(balance)],
    ]
    downloadFile(`summary-${lo}_to_${hi}.csv`, toCSV(data), 'text/csv')
  }

  return (
    <div className="stack">
      <section className="card">
        <div className="card-head">
          <h2>Summary · {rangeLabel}</h2>
          <div className="row no-print">
            <button className="btn ghost sm" onClick={exportCSV} disabled={!days.length}>
              <Download size={14} /> CSV
            </button>
            <button className="btn ghost sm" onClick={() => window.print()}>
              <Printer size={14} /> Print
            </button>
          </div>
        </div>

        <div className="row wrap no-print">
          <div className="segmented">
            {PRESETS.map((p) => (
              <button key={p.id} className={preset === p.id ? 'seg active' : 'seg'} onClick={() => choosePreset(p.id)}>
                {p.label}
              </button>
            ))}
          </div>
          <label className="inline">
            From
            <input type="date" value={from} onChange={(e) => { setPreset('custom'); setRange([e.target.value, to]) }} />
          </label>
          <label className="inline">
            To
            <input type="date" value={to} onChange={(e) => { setPreset('custom'); setRange([from, e.target.value]) }} />
          </label>
        </div>

        <div className="kpis">
          <Kpi icon={TrendingUp} label="Total sales" value={money(t.sales)} sub={`${t.orders} orders`} tone="green" />
          <Kpi icon={ShoppingBag} label="Total expenses" value={money(t.purchases)} sub={`${t.pCount} expense${t.pCount === 1 ? '' : 's'}`} tone="orange" />
          <Kpi icon={Banknote} label="Cash received" value={money(t.cash)} />
          <Kpi icon={Smartphone} label="UPI received" value={money(t.upi)} />
          <Kpi icon={CreditCard} label="Card received" value={money(t.card)} />
          <Kpi
            icon={Landmark}
            label="Total in bank"
            value={t.bankDays ? money(t.bank) : '–'}
            sub={bankSub}
            tone={totalBankDiff != null && Math.abs(totalBankDiff) >= 0.005 ? 'red' : ''}
          />
          <Kpi
            icon={balance >= 0 ? TrendingUp : TrendingDown}
            label="Balance (Sales − Expenses)"
            value={money(balance)}
            tone={balance >= 0 ? 'green' : 'red'}
            big
          />
        </div>

        <div className="cash-note">
          <Wallet size={16} />
          <span>
            Cash in hand (cash sales − cash expenses): <b className={cashInHand < 0 ? 'neg' : ''}>{money(cashInHand)}</b>
          </span>
          <span className="muted">· Expenses paid by UPI {money(t.pUpi)} · Card {money(t.pCard)}</span>
        </div>

        {days.some((d) => d.sales > 0) && (
          <div className="cash-note">
            <Landmark size={16} />
            {totalBankDiff == null ? (
              <span>Total in bank not entered for this period.</span>
            ) : (
              <span>
                Bank − (UPI + Card): <BankDiff diff={totalBankDiff} />
                {' · '}
                {diffDays.length === 0 ? (
                  <>all {bankDays.length} {bankDays.length === 1 ? 'day' : 'days'} match</>
                ) : (
                  <b className="neg">
                    {diffDays.length} of {bankDays.length} {bankDays.length === 1 ? 'day' : 'days'} differ
                  </b>
                )}
              </span>
            )}
            {diffDays.length > 0 && (
              <span className="muted">
                · {moreDays} more in bank · {diffDays.length - moreDays} less in bank
              </span>
            )}
            {missingBank > 0 && totalBankDiff != null && (
              <span className="muted">· bank not entered on {missingBank} {missingBank === 1 ? 'day' : 'days'}</span>
            )}
          </div>
        )}
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Day by day</h2>
        </div>
        {days.length === 0 ? (
          <p className="empty">No sales or expenses in this period.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="num">Orders</th>
                  <th className="num">Sales</th>
                  <th className="num">Cash</th>
                  <th className="num">UPI</th>
                  <th className="num">Card</th>
                  <th className="num" title="UPI + Card = money that should reach the bank">UPI + Card</th>
                  <th className="num">In bank</th>
                  <th className="num" title="Total in bank − (UPI + Card)">Difference</th>
                  <th className="num">Expenses</th>
                  <th className="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => {
                  const b = d.sales - d.purchases
                  return (
                    <tr key={d.date}>
                      <td className="nowrap">{fmtDate(d.date)}</td>
                      <td className="num">{d.orders || '–'}</td>
                      <td className="num">{money(d.sales)}</td>
                      <td className="num">{money(d.cash)}</td>
                      <td className="num">{money(d.upi)}</td>
                      <td className="num">{money(d.card)}</td>
                      <td className="num">{money(d.upi + d.card)}</td>
                      <td className="num">{d.bankDays ? money(d.bank) : <span className="muted">–</span>}</td>
                      <td className="num nowrap"><BankDiff diff={d.bankDays ? round2(d.bankDiff) : null} /></td>
                      <td className="num">{money(d.purchases)}</td>
                      <td className={`num strong ${b < 0 ? 'neg' : 'pos'}`}>{money(b)}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num">{t.orders}</td>
                  <td className="num">{money(t.sales)}</td>
                  <td className="num">{money(t.cash)}</td>
                  <td className="num">{money(t.upi)}</td>
                  <td className="num">{money(t.card)}</td>
                  <td className="num">{money(t.upi + t.card)}</td>
                  <td className="num">{t.bankDays ? money(t.bank) : '–'}</td>
                  <td className="num nowrap"><BankDiff diff={totalBankDiff} /></td>
                  <td className="num">{money(t.purchases)}</td>
                  <td className={`num ${balance < 0 ? 'neg' : 'pos'}`}>{money(balance)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

function Kpi({ icon: Icon, label, value, sub, tone, big }) {
  return (
    <div className={`kpi ${tone || ''} ${big ? 'big' : ''}`}>
      <div className="kpi-label">
        <Icon size={16} /> {label}
      </div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  )
}
