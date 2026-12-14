import { useCallback, useEffect, useRef, useState } from 'react'
import { sheetLoad, sheetSend } from './sheetApi.js'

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
    case 'replaceAll':
      return { sales: op.sales, purchases: op.purchases }
    default:
      return data
  }
}

const REFRESH_EVERY_MS = 30_000

/**
 * Shop data kept in this browser and, when connected, in a Google Sheet.
 * Changes show immediately, are queued (survives reloads / offline) and sent to the sheet in order.
 */
export function useShopData() {
  const [data, setData] = useState(() => ({
    sales: readJSON('shop.sales', []),
    purchases: readJSON('shop.purchases', []),
  }))
  const [config, setConfigState] = useState(() => readJSON('shop.sheet', null))
  const [pendingCount, setPendingCount] = useState(() => readJSON('shop.pending', []).length)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [lastSync, setLastSync] = useState(null)

  const configRef = useRef(config)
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

  const setConfig = (cfg) => {
    configRef.current = cfg
    if (cfg) localStorage.setItem('shop.sheet', JSON.stringify(cfg))
    else localStorage.removeItem('shop.sheet')
    setConfigState(cfg)
  }

  /** Sends queued changes to the sheet, oldest first. Returns true when nothing is left. */
  const flush = useCallback(async () => {
    const cfg = configRef.current
    if (!cfg) return true
    if (flushingRef.current) return false
    flushingRef.current = true
    setBusy(true)
    try {
      while (pendingRef.current.length) {
        await sheetSend(cfg, pendingRef.current[0])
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
    const cfg = configRef.current
    if (!cfg || flushingRef.current) return
    if (pendingRef.current.length && !(await flush())) return
    lastLoadRef.current = Date.now()
    setBusy(true)
    try {
      const remote = await sheetLoad(cfg)
      // re-apply anything queued while we were loading, so it doesn't vanish from view
      setData(pendingRef.current.reduce(applyOp, remote))
      setError('')
      setLastSync(new Date())
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }, [flush])

  /** Make a change: shown right away, then saved to the sheet. */
  const dispatch = useCallback(
    (op) => {
      setData((d) => applyOp(d, op))
      if (configRef.current) {
        setPending([...pendingRef.current, op])
        flush()
      }
    },
    [flush],
  )

  /**
   * Connect to a sheet. Entries that exist only in this browser are uploaded,
   * and entries already in the sheet are brought into this browser.
   */
  const connect = async (url, key) => {
    const cfg = { url: url.trim(), key: key.trim() }
    const remote = await sheetLoad(cfg) // throws with a readable message if it fails
    const remoteSales = new Set(remote.sales.map((s) => s.id))
    const remotePurchases = new Set(remote.purchases.map((p) => p.id))
    const localSales = data.sales.filter((s) => !remoteSales.has(s.id))
    const localPurchases = data.purchases.filter((p) => !remotePurchases.has(p.id))

    setPending([])
    setConfig(cfg)
    setData({
      sales: [...remote.sales, ...localSales],
      purchases: [...remote.purchases, ...localPurchases],
    })
    if (localSales.length || localPurchases.length) {
      setPending([{ action: 'saveMany', sales: localSales, purchases: localPurchases }])
      await flush()
    } else {
      setLastSync(new Date())
      setError('')
    }
    lastLoadRef.current = Date.now()
    return { uploaded: localSales.length + localPurchases.length, downloaded: remote.sales.length + remote.purchases.length }
  }

  const disconnect = () => {
    setConfig(null)
    setPending([])
    setError('')
    setLastSync(null)
  }

  // Load from the sheet when the app opens, and again when it comes back into view
  // (so entries made on another phone / computer show up). Send queued changes when back online.
  useEffect(() => {
    if (!config) return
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
  }, [config, refresh, flush])

  return {
    sales: data.sales,
    purchases: data.purchases,
    dispatch,
    sheet: { config, busy, error, pendingCount, lastSync, connect, disconnect, refresh, flush },
  }
}
