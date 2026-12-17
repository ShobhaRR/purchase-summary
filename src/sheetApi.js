import { EXPENSE_CATEGORIES, num } from './utils.js'

const REACH_ERROR =
  'Could not reach the Google Sheet. Check the Web app URL, that the deployment has access "Anyone", and your internet connection.'

async function readJSON(res) {
  let data
  try {
    data = await res.json()
  } catch {
    throw new Error(REACH_ERROR)
  }
  if (!data.ok) throw new Error(data.error || 'The Google Sheet returned an error.')
  return data
}

const normSale = (s) => ({
  id: String(s.id),
  date: String(s.date),
  orders: Math.round(num(s.orders)),
  total: num(s.total),
  upi: num(s.upi),
  card: num(s.card),
  cash: num(s.cash),
  // blank = not entered yet (older entries), so it is not shown as a mismatch
  bank: s.bank === '' || s.bank == null ? null : num(s.bank),
  remarks: s.remarks ? String(s.remarks) : '',
})

const normPurchase = (p) => ({
  id: String(p.id),
  date: String(p.date),
  category: EXPENSE_CATEGORIES.includes(p.category) ? p.category : 'Other',
  item: p.item ? String(p.item) : '',
  amount: num(p.amount),
  mode: ['Cash', 'UPI', 'Card'].includes(p.mode) ? p.mode : 'Cash',
  remarks: p.remarks ? String(p.remarks) : '',
})

/** Loads all sales and purchases from the sheet. */
export async function sheetLoad(cfg) {
  let res
  try {
    res = await fetch(`${cfg.url}?key=${encodeURIComponent(cfg.key)}`)
  } catch {
    throw new Error(REACH_ERROR)
  }
  const data = await readJSON(res)
  return {
    sales: (data.sales || []).filter((s) => s.date).map(normSale),
    purchases: (data.purchases || []).filter((p) => p.date).map(normPurchase),
  }
}

/** Sends one change ({action, ...}) to the sheet. */
export async function sheetSend(cfg, op) {
  let res
  try {
    res = await fetch(cfg.url, {
      method: 'POST',
      // text/plain keeps this a "simple" request, which Apps Script accepts cross-origin
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...op, key: cfg.key }),
    })
  } catch {
    throw new Error(REACH_ERROR)
  }
  return readJSON(res)
}
