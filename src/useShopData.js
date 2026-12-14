import { useCallback, useEffect, useRef, useState } from 'react'
import { sheetLoad, sheetSend } from './sheetApi.js'

/**
 * The shared Google Sheet everyone's app saves to.
 * Set these in Netlify (Site configuration → Environment variables) or in `.env.local` for development.
 */
export const SHEET = {
  url: import.meta.env.VITE_SHEET_URL || '',
  key: import.meta.env.VITE_SHEET_KEY || '',
}
export const SHEET_LINK = import.meta.env.VITE_SHEET_LINK || ''
export const SHEET_CONFIGURED = Boolean(SHEET.url && SHEET.key)

function readJSON(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key))
    return v ?? fallback
  } catch {
    return fallback
  }
}

const upsert = (list, rec) =>
  list.some((x) => x.id === rec.id) ? list.map((x) => (x.id === rec.id ? rec : x)) : [...list, rec]

/** Applies a change to {sales, purchases}. The same change objects are sent to the sheet. */
function applyOp(data, op) {
  switch (op.action) {
    case 'saveSale':
      return { ...data, sales: upsert(data.sales, op.record) }
    case 'deleteSale':
      return { ...data, sales: data.sales.filter((s) => s.id !== op.id) }
    case 'savePurchase':
      return { ...data, purchases: upsert(data.purchases, op.record) }
    case 'deletePurchase':
      return { ...data, purchases: data.purchases.filter((p) => p.id !== op.id) }
    case 'saveMany':
      return {
        sales: op.sales.reduce(upsert, data.sales),
        purchases: op.purchases.reduce(upsert, data.purchases),
      }
    default:
      return data
  }
}

const REFRESH_EVERY_MS = 30_000

/**
 * Shop data stored in the shared Google Sheet.
 * Changes show immediately and are sent to the sheet in order. If the internet drops, they wait
 * (also across reloads) and are sent when it is back. A copy of the sheet is cached so the app opens fast.
 */
export function useShopData() {
  const [data, setData] = useState(() => ({
    sales: readJSON('shop.sales', []),
    purchases: readJSON('shop.purchases', []),
  }))
  const [pendingCount, setPendingCount] = useState(() => readJSON('shop.pending', []).length)
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState(SHEET_CONFIGURED ? '' : 'The Google Sheet is not set up for this site.')
  const [lastSync, setLastSync] = useState(null)

  const pendingRef = useRef(readJSON('shop.pending', []))
  const flushingRef = useRef(false)
  const lastLoadRef = useRef(0)

  useEffect(() => {
    localStorage.setItem('shop.sales', JSON.stringify(data.sales))
    localStorage.setItem('shop.purchases', JSON.stringify(data.purchases))
  }, [data])

  const setPending = (list) => {
    pendingRef.current = list
    localStorage.setItem('shop.pending', JSON.stringify(list))
    setPendingCount(list.length)
  }

  /** Sends queued changes to the sheet, oldest first. Returns true when nothing is left. */
  const flush = useCallback(async () => {
    if (!SHEET_CONFIGURED) return false
    if (flushingRef.current) return false
    flushingRef.current = true
    setBusy(true)
    try {
      while (pendingRef.current.length) {
        await sheetSend(SHEET, pendingRef.current[0])
        setPending(pendingRef.current.slice(1))
      }
      setError('')
      setLastSync(new Date())
      return true
    } catch (e) {
      setError(e.message)
      return false
    } finally {
      flushingRef.current = false
      setBusy(false)
    }
  }, [])

  /** Reloads everything from the sheet (after sending anything still queued). */
  const refresh = useCallback(async () => {
    if (!SHEET_CONFIGURED || flushingRef.current) return
    if (pendingRef.current.length && !(await flush())) return
    lastLoadRef.current = Date.now()
    setBusy(true)
    try {
      const remote = await sheetLoad(SHEET)

      // One time per device: upload entries made before the app used the shared sheet.
      if (!localStorage.getItem('shop.migrated')) {
        const cached = { sales: readJSON('shop.sales', []), purchases: readJSON('shop.purchases', []) }
        const rs = new Set(remote.sales.map((s) => s.id))
        const rp = new Set(remote.purchases.map((p) => p.id))
        const sales = cached.sales.filter((s) => s.id && !rs.has(s.id))
        const purchases = cached.purchases.filter((p) => p.id && !rp.has(p.id))
        if (sales.length || purchases.length) {
          setPending([...pendingRef.current, { action: 'saveMany', sales, purchases }])
        }
        localStorage.setItem('shop.migrated', '1')
        localStorage.removeItem('shop.sheet') // old per-device connection setting
      }

      // re-apply anything not yet in the sheet, so it doesn't vanish from view
      setData(pendingRef.current.reduce(applyOp, remote))
      setLoaded(true)
      setError('')
      setLastSync(new Date())
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
    if (pendingRef.current.length) flush()
  }, [flush])

  /** Make a change: shown right away, then saved to the sheet. */
  const dispatch = useCallback(
    (op) => {
      setData((d) => applyOp(d, op))
      setPending([...pendingRef.current, op])
      flush()
    },
    [flush],
  )

  // Load when the app opens and when it comes back into view (to pick up other people's entries);
  // send waiting changes when the internet is back.
  useEffect(() => {
    if (!SHEET_CONFIGURED) return
    refresh()
    const onFocus = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastLoadRef.current > REFRESH_EVERY_MS) refresh()
    }
    const onOnline = () => flush()
    document.addEventListener('visibilitychange', onFocus)
    window.addEventListener('focus', onFocus)
    window.addEventListener('online', onOnline)
    return () => {
      document.removeEventListener('visibilitychange', onFocus)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('online', onOnline)
    }
  }, [refresh, flush])

  return {
    sales: data.sales,
    purchases: data.purchases,
    dispatch,
    sheet: { busy, loaded, error, pendingCount, lastSync, refresh },
  }
}
