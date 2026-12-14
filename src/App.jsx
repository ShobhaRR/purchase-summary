import { useState } from 'react'
import {
  Download,
  LayoutDashboard,
  Receipt,
  ShoppingBag,
  Store,
} from 'lucide-react'
import SalesTab from './components/SalesTab.jsx'
import PurchasesTab from './components/PurchasesTab.jsx'
import SummaryTab from './components/SummaryTab.jsx'
import { SheetLink, SyncBadge, SyncError } from './components/SyncStatus.jsx'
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
          <SyncBadge sheet={sheet} />
          <SheetLink />
          <button className="btn ghost" onClick={backup} title="Download all data as a backup file">
            <Download size={16} /> Backup
          </button>
        </div>
      </header>

      <SyncError sheet={sheet} />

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
        All entries are saved to the shared Google Sheet, so everyone using this app sees the same data.
      </footer>
    </div>
  )
}
