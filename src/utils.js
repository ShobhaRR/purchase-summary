import { useEffect, useState } from 'react'

/** Today's date as YYYY-MM-DD in local time. */
export function todayISO(offsetDays = 0) {
  const d = new Date()
  d.setDate(d.getDate() + offsetDays)
  return toISO(d)
}

export function toISO(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Monday of the current week. */
export function startOfWeekISO() {
  const d = new Date()
  const diff = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - diff)
  return toISO(d)
}

export function startOfMonthISO() {
  return todayISO().slice(0, 8) + '01'
}

export function num(v) {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

export function round2(n) {
  return Math.round(n * 100) / 100
}

const moneyFmt = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
})

export function money(n) {
  return moneyFmt.format(n || 0)
}

export function fmtDate(iso) {
  if (!iso) return ''
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export function fmtMonth(ym) {
  return new Date(ym + '-01T00:00:00').toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })
}

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2)
}

export function downloadFile(name, content, type) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** rows: array of arrays. Returns CSV text (with BOM so Excel reads ₹ etc). */
export function toCSV(rows) {
  const esc = (v) => {
    const s = v == null ? '' : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')
}

/** A list kept in localStorage. */
export function useStoredList(key) {
  const [list, setList] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key))
      return Array.isArray(v) ? v : []
    } catch {
      return []
    }
  })
  useEffect(() => {
    localStorage.setItem(key, JSON.stringify(list))
  }, [key, list])
  return [list, setList]
}

export const PAYMENT_MODES = ['Cash', 'UPI', 'Card']
