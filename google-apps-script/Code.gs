/**
 * Mugberry Shop – Google Sheet backend.
 *
 * Paste this whole file into the sheet's Extensions → Apps Script editor,
 * then follow "Google Sheet setup" in the project README.
 */

const SALES = 'Sales'
const PURCHASES = 'Purchases'
const SUMMARY = 'Summary'

const SALES_FIELDS = ['id', 'date', 'orders', 'total', 'upi', 'card', 'cash', 'remarks']
const SALES_HEADERS = ['ID', 'Date', 'Orders', 'Total Sales', 'UPI', 'Card', 'Cash', 'Remarks', 'Last Updated']
const SALES_NUMBERS = ['orders', 'total', 'upi', 'card', 'cash']

const PURCHASE_FIELDS = ['id', 'date', 'item', 'supplier', 'amount', 'mode', 'remarks']
const PURCHASE_HEADERS = ['ID', 'Date', 'Item / Description', 'Shop / Supplier', 'Amount', 'Payment Mode', 'Remarks', 'Last Updated']
const PURCHASE_NUMBERS = ['amount']

/* ---------------- menu & setup ---------------- */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Shop App')
    .addItem('Set up sheet & show access key', 'setup')
    .addToUi()
}

/** Creates the tabs and shows the access key to paste into the app. */
function setup() {
  ensureSheets_()
  const key = getKey_()
  try {
    const ui = SpreadsheetApp.getUi()
    ui.alert('Shop App access key', 'Paste this key into the app (Google Sheet settings):\n\n' + key, ui.ButtonSet.OK)
  } catch (e) {
    Logger.log('Access key: ' + key)
  }
}

function getKey_() {
  const props = PropertiesService.getScriptProperties()
  let key = props.getProperty('API_KEY')
  if (!key) {
    key = Utilities.getUuid().replace(/-/g, '')
    props.setProperty('API_KEY', key)
  }
  return key
}

function checkKey_(key) {
  if (!key || key !== getKey_()) throw new Error('Wrong access key')
}

function ensureSheets_() {
  const ss = SpreadsheetApp.getActive()
  const sales = ensureSheet_(ss, SALES, SALES_HEADERS, 'D:G')
  const purchases = ensureSheet_(ss, PURCHASES, PURCHASE_HEADERS, 'E:E')
  if (!ss.getSheetByName(SUMMARY)) buildSummary_(ss.insertSheet(SUMMARY))
  return { sales, purchases }
}

function ensureSheet_(ss, name, headers, moneyCols) {
  let sh = ss.getSheetByName(name)
  if (!sh) sh = ss.insertSheet(name)
  if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold')
    sh.setFrozenRows(1)
    sh.getRange('B:B').setNumberFormat('yyyy-mm-dd')
    sh.getRange(moneyCols).setNumberFormat('#,##0.00')
    sh.getRange(1, headers.length, sh.getMaxRows(), 1).setNumberFormat('yyyy-mm-dd hh:mm')
  }
  return sh
}

function buildSummary_(sh) {
  const headers = ['Date', 'Orders', 'Total Sales', 'Cash Received', 'UPI Received', 'Card Received', 'Total Purchases', 'Balance (Sales − Purchases)']
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold')
  sh.setFrozenRows(1)
  const sumOf = (sheet, col) =>
    `=ARRAYFORMULA(IF(A2:A="",,SUMIFS(${sheet}!${col}:${col},${sheet}!B:B,A2:A)))`
  sh.getRange('A2').setFormula(
    '=IFERROR(SORT(UNIQUE(FILTER(VSTACK(Sales!B2:B,Purchases!B2:B),VSTACK(Sales!B2:B,Purchases!B2:B)<>"")),1,FALSE),"")',
  )
  sh.getRange('B2').setFormula(sumOf('Sales', 'C'))
  sh.getRange('C2').setFormula(sumOf('Sales', 'D'))
  sh.getRange('D2').setFormula(sumOf('Sales', 'G'))
  sh.getRange('E2').setFormula(sumOf('Sales', 'E'))
  sh.getRange('F2').setFormula(sumOf('Sales', 'F'))
  sh.getRange('G2').setFormula(sumOf('Purchases', 'E'))
  sh.getRange('H2').setFormula('=ARRAYFORMULA(IF(A2:A="",,C2:C-G2:G))')
  sh.getRange('A:A').setNumberFormat('yyyy-mm-dd')
  sh.getRange('C:H').setNumberFormat('#,##0.00')
}

/* ---------------- web app ---------------- */

function doGet(e) {
  try {
    checkKey_(e.parameter.key)
    const { sales, purchases } = ensureSheets_()
    return json_({
      ok: true,
      sales: readAll_(sales, SALES_FIELDS, SALES_NUMBERS),
      purchases: readAll_(purchases, PURCHASE_FIELDS, PURCHASE_NUMBERS),
    })
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) })
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock()
  lock.waitLock(30000)
  try {
    const body = JSON.parse(e.postData.contents)
    checkKey_(body.key)
    const { sales, purchases } = ensureSheets_()
    switch (body.action) {
      case 'saveSale':
        upsertMany_(sales, SALES_FIELDS, [body.record])
        break
      case 'deleteSale':
        remove_(sales, body.id)
        break
      case 'savePurchase':
        upsertMany_(purchases, PURCHASE_FIELDS, [body.record])
        break
      case 'deletePurchase':
        remove_(purchases, body.id)
        break
      case 'saveMany':
        upsertMany_(sales, SALES_FIELDS, body.sales || [])
        upsertMany_(purchases, PURCHASE_FIELDS, body.purchases || [])
        break
      case 'replaceAll':
        replaceAll_(sales, SALES_FIELDS, body.sales || [])
        replaceAll_(purchases, PURCHASE_FIELDS, body.purchases || [])
        break
      default:
        throw new Error('Unknown action: ' + body.action)
    }
    return json_({ ok: true })
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) })
  } finally {
    lock.releaseLock()
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)
}

/* ---------------- row helpers ---------------- */

function tz_() {
  return SpreadsheetApp.getActive().getSpreadsheetTimeZone()
}

/** Reads all rows. Rows typed directly into the sheet without an ID get one. */
function readAll_(sh, fields, numberFields) {
  const n = sh.getLastRow() - 1
  if (n < 1) return []
  const tz = tz_()
  const values = sh.getRange(2, 1, n, fields.length).getValues()
  const out = []
  let idsChanged = false
  values.forEach((r) => {
    if (r.every((v) => v === '')) return
    if (r[0] === '') {
      r[0] = Utilities.getUuid()
      idsChanged = true
    }
    const o = {}
    fields.forEach((f, i) => {
      let v = r[i]
      if (f === 'date') v = v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v)
      else if (numberFields.indexOf(f) >= 0) v = Number(v) || 0
      else v = String(v)
      o[f] = v
    })
    out.push(o)
  })
  if (idsChanged) sh.getRange(2, 1, n, 1).setValues(values.map((r) => [r[0]]))
  return out
}

function toRow_(rec, fields, now, tz) {
  const row = fields.map((f) => {
    const v = rec[f]
    if (f === 'date') return Utilities.parseDate(String(v), tz, 'yyyy-MM-dd')
    if (v === null || v === undefined) return ''
    if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v // never treat text as a formula
    return v
  })
  row.push(now)
  return row
}

function idRows_(sh) {
  const map = {}
  const n = sh.getLastRow() - 1
  if (n < 1) return map
  sh.getRange(2, 1, n, 1)
    .getValues()
    .forEach((r, i) => {
      if (r[0] !== '') map[String(r[0])] = i + 2
    })
  return map
}

function upsertMany_(sh, fields, records) {
  if (!records.length) return
  const tz = tz_()
  const now = new Date()
  const rows = idRows_(sh)
  const toAppend = []
  records.forEach((rec) => {
    if (!rec || !rec.id) throw new Error('Record without id')
    const row = toRow_(rec, fields, now, tz)
    const at = rows[String(rec.id)]
    if (at) sh.getRange(at, 1, 1, row.length).setValues([row])
    else toAppend.push(row)
  })
  if (toAppend.length) {
    sh.getRange(sh.getLastRow() + 1, 1, toAppend.length, toAppend[0].length).setValues(toAppend)
  }
}

function remove_(sh, id) {
  const at = idRows_(sh)[String(id)]
  if (at) sh.deleteRow(at)
}

function replaceAll_(sh, fields, records) {
  const n = sh.getLastRow() - 1
  if (n > 0) sh.getRange(2, 1, n, sh.getLastColumn()).clearContent()
  if (!records.length) return
  const tz = tz_()
  const now = new Date()
  const rows = records.map((rec) => toRow_(rec, fields, now, tz))
  sh.getRange(2, 1, rows.length, rows[0].length).setValues(rows)
}
