import { useRef, useState } from 'react'
import {
  Download,
  LayoutDashboard,
  Receipt,
  ShoppingBag,
  Store,
  Upload,
} from 'lucide-react'
import SalesTab from './components/SalesTab.jsx'
import PurchasesTab from './components/PurchasesTab.jsx'
import SummaryTab from './components/SummaryTab.jsx'
import SheetPanel, { SheetBadge } from './components/SheetPanel.jsx'
import { useShopData } from './useShopData.js'
import { downloadFile, todayISO } from './utils.js'
import './App.css'

const TABS = [
  { id: 'summary', label: 'Summary', icon: LayoutDashboard },
  { id: 'sales', label: 'Sales', icon: Receipt },
  { id: 'purchases', label: 'Purchases', icon: ShoppingBag },
]

export default function App() {
  const [tab, setTab] = useState('summary')
  const { sales, purchases, dispatch, sheet } = useShopData()
  const [showSheet, setShowSheet] = useState(false)
  const fileRef = useRef(null)

  const backup = () => {
    const data = {
      app: 'mugberry-shop',
      version: 1,
      exportedAt: new Date().toISOString(),
      sales,
      purchases,
    }
    downloadFile(
      `shop-backup-${todayISO()}.json`,
      JSON.stringify(data, null, 2),
      'application/json',
    )
  }

  const restore = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const data = JSON.parse(await file.text())
      if (!Array.isArray(data.sales) || !Array.isArray(data.purchases)) {
        throw new Error('invalid')
      }
      const ok = confirm(
        `Restore ${data.sales.length} sales and ${data.purchases.length} purchases from this backup?\n\nThis replaces the data currently in this browser` +
          (sheet.config ? ' AND in the Google Sheet.' : '.'),
      )
      if (!ok) return
      dispatch({ action: 'replaceAll', sales: data.sales, purchases: data.purchases })
    } catch {
      alert('That file is not a valid shop backup.')
    }
  }

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Store size={26} />
          <div>
            <h1>Mugberry Shop</h1>
            <p>Daily sales &amp; purchases</p>
          </div>
        </div>
        <div className="topbar-actions no-print">
          <SheetBadge sheet={sheet} onClick={() => setShowSheet((v) => !v)} />
          <button className="btn ghost" onClick={backup} title="Download all data as a backup file">
            <Download size={16} /> Backup
          </button>
          <button className="btn ghost" onClick={() => fileRef.current?.click()} title="Restore data from a backup file">
            <Upload size={16} /> Restore
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={restore} />
        </div>
      </header>

      {showSheet && <SheetPanel sheet={sheet} onClose={() => setShowSheet(false)} />}

      <nav className="tabs no-print">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={tab === id ? 'tab active' : 'tab'}
            onClick={() => setTab(id)}
          >
            <Icon size={18} /> {label}
          </button>
        ))}
      </nav>

      <main>
        {tab === 'summary' && <SummaryTab sales={sales} purchases={purchases} />}
        {tab === 'sales' && <SalesTab sales={sales} dispatch={dispatch} />}
        {tab === 'purchases' && (
          <PurchasesTab purchases={purchases} dispatch={dispatch} />
        )}
      </main>

      <footer className="foot no-print">
        {sheet.config
          ? 'Data is saved to your Google Sheet and kept in this browser for offline use.'
          : 'Data is saved only in this browser. Connect a Google Sheet or use Backup regularly to keep a copy.'}
      </footer>
    </div>
  )
}
