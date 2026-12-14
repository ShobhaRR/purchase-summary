import { ExternalLink } from 'lucide-react'
import { SHEET_LINK } from '../useShopData.js'

/** Header badge: shows whether everything is saved to the Google Sheet. Click to sync now. */
export function SyncBadge({ sheet }) {
  const { busy, error, pendingCount, lastSync, refresh } = sheet
  let cls = 'sync-badge'
  let text
  if (busy) {
    cls += ' busy'
    text = 'Syncing…'
  } else if (error || pendingCount) {
    cls += ' err'
    text = pendingCount
      ? `${pendingCount} change${pendingCount === 1 ? '' : 's'} not saved yet · Retry`
      : 'Sheet not reachable · Retry'
  } else {
    cls += ' ok'
    text = 'Saved to Google Sheet'
  }
  const title = lastSync
    ? `Last synced ${lastSync.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}. Click to sync now.`
    : 'Click to sync now'
  return (
    <button className={cls} onClick={() => refresh()} disabled={busy} title={title}>
      <span className="dot" /> {text}
    </button>
  )
}

export function SheetLink() {
  if (!SHEET_LINK) return null
  return (
    <a className="btn ghost" href={SHEET_LINK} target="_blank" rel="noreferrer" title="Open the Google Sheet">
      <ExternalLink size={16} /> Sheet
    </a>
  )
}

/** Banner shown when saving to the sheet fails. */
export function SyncError({ sheet }) {
  if (!sheet.error) return null
  return (
    <p className="error banner no-print">
      {sheet.error}
      {sheet.pendingCount
        ? ` ${sheet.pendingCount} change(s) are kept on this device and will be saved when the sheet is reachable.`
        : ''}
    </p>
  )
}
