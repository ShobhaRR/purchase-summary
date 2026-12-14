import { useState } from 'react'
import { CloudOff, Link2, RefreshCw, Unlink, X } from 'lucide-react'

/** Small status button for the header. */
export function SheetBadge({ sheet, onClick }) {
  const { config, busy, error, pendingCount } = sheet
  let cls = 'sync-badge'
  let text
  if (!config) {
    cls += ' off'
    text = 'Local only · Connect Google Sheet'
  } else if (busy) {
    cls += ' busy'
    text = 'Syncing…'
  } else if (error || pendingCount) {
    cls += ' err'
    text = pendingCount ? `${pendingCount} change${pendingCount === 1 ? '' : 's'} not saved to sheet` : 'Sheet error'
  } else {
    cls += ' ok'
    text = 'Saved to Google Sheet'
  }
  return (
    <button className={cls} onClick={onClick} title="Google Sheet settings">
      <span className="dot" /> {text}
    </button>
  )
}

export default function SheetPanel({ sheet, onClose }) {
  const { config, busy, error, pendingCount, lastSync } = sheet
  const [url, setUrl] = useState(config?.url || '')
  const [key, setKey] = useState(config?.key || '')
  const [connecting, setConnecting] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')

  const connect = async (e) => {
    e.preventDefault()
    setFormError('')
    setMessage('')
    if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url.trim())) {
      return setFormError('The Web app URL should start with https://script.google.com/ and end with /exec.')
    }
    if (!key.trim()) return setFormError('Paste the access key shown by "Shop App → Set up sheet & show access key".')
    setConnecting(true)
    try {
      const r = await sheet.connect(url, key)
      setMessage(
        `Connected. ${r.downloaded} entr${r.downloaded === 1 ? 'y' : 'ies'} loaded from the sheet` +
          (r.uploaded ? `, ${r.uploaded} uploaded from this browser.` : '.'),
      )
    } catch (err) {
      setFormError(err.message)
    } finally {
      setConnecting(false)
    }
  }

  const disconnect = () => {
    const warn = pendingCount
      ? `\n\n${pendingCount} change(s) have not reached the sheet yet and will stay only in this browser.`
      : ''
    if (!confirm(`Disconnect from the Google Sheet? The data stays in this browser and in the sheet.${warn}`)) return
    sheet.disconnect()
    setMessage('')
  }

  return (
    <section className="card sheet-panel no-print">
      <div className="card-head">
        <h2>Google Sheet</h2>
        <button className="icon-btn" onClick={onClose} title="Close"><X size={18} /></button>
      </div>

      {config ? (
        <>
          <p>
            Connected. Every sale and purchase is saved to your Google Sheet, so the same data shows on every
            device connected to it.
          </p>
          <p className="muted small">
            {lastSync ? `Last synced ${lastSync.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}. ` : ''}
            {pendingCount ? `${pendingCount} change(s) waiting to be saved.` : ''}
          </p>
          {error && <p className="error">{error}</p>}
          {message && <p className="success">{message}</p>}
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn primary" onClick={() => sheet.refresh()} disabled={busy}>
              <RefreshCw size={16} className={busy ? 'spin' : ''} /> {pendingCount ? 'Retry & sync' : 'Sync now'}
            </button>
            <button className="btn ghost" onClick={disconnect}>
              <Unlink size={16} /> Disconnect
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={connect}>
          <p className="muted small" style={{ marginBottom: 12 }}>
            <CloudOff size={14} style={{ verticalAlign: '-2px' }} /> Right now data is saved only in this browser.
            Connect a Google Sheet to keep it safe and use it on several devices. Setup steps are in the README
            (“Google Sheet setup”).
          </p>
          <div className="grid">
            <label className="span-full">
              Web app URL
              <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/…/exec" />
            </label>
            <label className="span-full">
              Access key
              <input type="text" value={key} onChange={(e) => setKey(e.target.value)} placeholder="from Shop App → Set up sheet & show access key" autoComplete="off" />
            </label>
          </div>
          {formError && <p className="error">{formError}</p>}
          <div className="form-actions">
            <button type="submit" className="btn primary" disabled={connecting}>
              <Link2 size={16} /> {connecting ? 'Connecting…' : 'Connect'}
            </button>
          </div>
        </form>
      )}
    </section>
  )
}
