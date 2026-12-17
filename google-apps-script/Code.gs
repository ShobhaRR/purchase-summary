/**
 * Mugberry Shop – Google Sheet backend.
 *
 * Paste this whole file into the sheet's Extensions → Apps Script editor,
 * then follow "Google Sheet setup" in the project README.
 */

// The app checks this to make sure the newest script is deployed (raise it when the data layout changes).
const SCRIPT_VERSION = 2

const SALES = 'Sales'
const PURCHASES = 'Expenses'
const OLD_PURCHASES = 'Purchases' // tab name used by the first version
const SUMMARY = 'Summary'

// 'bank' (Total in Bank) may be blank = not entered yet
const SALES_FIELDS = ['id', 'date', 'orders', 'total', 'upi', 'card', 'cash', 'remarks', 'bank']
const SALES_HEADERS = ['ID', 'Date', 'Orders', 'Total Sales', 'UPI', 'Card', 'Cash', 'Remarks', 'Total in Bank', 'Last Updated']
const SALES_NUMBERS = ['orders', 'total', 'upi', 'card', 'cash']

// Expenses (called "purchases" in the app's code)
const PURCHASE_FIELDS = ['id', 'date', 'category', 'item', 'amount', 'mode', 'remarks']
const PURCHASE_HEADERS = ['ID', 'Date', 'Category', 'Description', 'Amount', 'Payment Mode', 'Remarks', 'Last Updated']
const PURCHASE_NUMBERS = ['amount']
const CATEGORIES = ['Rent', 'Emp Salary', 'Mob Recharge', 'Management Fees', 'Purchase', 'Other']
const MODES = ['Cash', 'UPI', 'Card']
const SUMMARY_HEADERS = ['Date', 'Orders', 'Total Sales', 'Cash Received', 'UPI Received', 'Card Received', 'Total Expenses', 'Balance (Sales − Expenses)']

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
  addBankColumn_(sales)
  migrateExpenses_(ss)
  const isNew = !ss.getSheetByName(PURCHASES)
  const purchases = ensureSheet_(ss, PURCHASES, PURCHASE_HEADERS, 'E:E')
  if (isNew) addExpenseDropdowns_(purchases)
  const summary = ss.getSheetByName(SUMMARY)
  if (!summary) buildSummary_(ss.insertSheet(SUMMARY))
  else if (summary.getRange('G1').getValue() !== SUMMARY_HEADERS[6]) {
    summary.getRange(1, 1, 1, SUMMARY_HEADERS.length).setValues([SUMMARY_HEADERS])
  }
  return { sales, purchases }
}

/**
 * First version had a "Purchases" tab with Item / Supplier columns.
 * Rename it to "Expenses" (formulas follow automatically) and switch to Category / Description:
 * old rows become category "Purchase" with the supplier added to the description.
 */
function migrateExpenses_(ss) {
  let sh = ss.getSheetByName(PURCHASES)
  const old = ss.getSheetByName(OLD_PURCHASES)
  if (!sh && old) {
    old.setName(PURCHASES)
    sh = old
  }
  if (!sh || sh.getLastRow() === 0) return
  if (sh.getRange(1, 3).getValue() !== 'Item / Description') return
  const n = sh.getLastRow() - 1
  if (n > 0) {
    const range = sh.getRange(2, 3, n, 2)
    range.setValues(
      range.getValues().map(([item, supplier]) => {
        if (item === '' && supplier === '') return ['', '']
        return ['Purchase', supplier ? item + ' – ' + supplier : item]
      }),
    )
  }
  sh.getRange(1, 1, 1, PURCHASE_HEADERS.length).setValues([PURCHASE_HEADERS]).setFontWeight('bold')
  addExpenseDropdowns_(sh)
}

/** Older Sales tabs end with "Last Updated" in column I: insert "Total in Bank" before it. */
function addBankColumn_(sh) {
  if (sh.getRange('I1').getValue() === SALES_HEADERS[8]) return repairBankColumn_(sh)
  if (sh.getRange('I1').getValue() === 'Last Updated') sh.insertColumnBefore(9)
  sh.getRange('I1').setValue(SALES_HEADERS[8]).setFontWeight('bold')
  sh.getRange('J1').setValue(SALES_HEADERS[9]).setFontWeight('bold')
  sh.getRange('I:I').setNumberFormat('#,##0.00')
}

/**
 * If the sheet was updated before the web app was redeployed, the old script wrote its
 * "Last Updated" time into "Total in Bank". Move such times back to "Last Updated".
 */
function repairBankColumn_(sh) {
  const n = sh.getLastRow() - 1
  if (n < 1) return
  const range = sh.getRange(2, 9, n, 2)
  const values = range.getValues()
  let changed = false
  values.forEach((r) => {
    if (r[0] instanceof Date) {
      if (r[1] === '') r[1] = r[0]
      r[0] = ''
      changed = true
    }
  })
  if (changed) {
    range.setValues(values)
    sh.getRange(2, 9, n, 1).setNumberFormat('#,##0.00')
    sh.getRange(2, 10, n, 1).setNumberFormat('yyyy-mm-dd hh:mm')
  }
}

/** Dropdowns for typing directly into the Expenses tab. */
function addExpenseDropdowns_(sh) {
  const list = (values) =>
    SpreadsheetApp.newDataValidation().requireValueInList(values, true).setAllowInvalid(false).build()
  sh.getRange('C2:C').setDataValidation(list(CATEGORIES))
  sh.getRange('F2:F').setDataValidation(list(MODES))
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
  const headers = SUMMARY_HEADERS
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold')
  sh.setFrozenRows(1)
  const sumOf = (sheet, col) =>
    `=ARRAYFORMULA(IF(A2:A="",,SUMIFS(${sheet}!${col}:${col},${sheet}!B:B,A2:A)))`
  sh.getRange('A2').setFormula(
    '=IFERROR(SORT(UNIQUE(FILTER(VSTACK(Sales!B2:B,Expenses!B2:B),VSTACK(Sales!B2:B,Expenses!B2:B)<>"")),1,FALSE),"")',
  )
  sh.getRange('B2').setFormula(sumOf('Sales', 'C'))
  sh.getRange('C2').setFormula(sumOf('Sales', 'D'))
  sh.getRange('D2').setFormula(sumOf('Sales', 'G'))
  sh.getRange('E2').setFormula(sumOf('Sales', 'E'))
  sh.getRange('F2').setFormula(sumOf('Sales', 'F'))
  sh.getRange('G2').setFormula(sumOf('Expenses', 'E'))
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
      version: SCRIPT_VERSION,
      sales: readAll_(sales, SALES_FIELDS, SALES_NUMBERS, SALES_HEADERS),
      purchases: readAll_(purchases, PURCHASE_FIELDS, PURCHASE_NUMBERS, PURCHASE_HEADERS),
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
        upsertMany_(sales, SALES_FIELDS, SALES_HEADERS, [body.record])
        break
      case 'deleteSale':
        remove_(sales, body.id)
        break
      case 'savePurchase':
        upsertMany_(purchases, PURCHASE_FIELDS, PURCHASE_HEADERS, [body.record])
        break
      case 'deletePurchase':
        remove_(purchases, body.id)
        break
      case 'saveMany':
        upsertMany_(sales, SALES_FIELDS, SALES_HEADERS, body.sales || [])
        upsertMany_(purchases, PURCHASE_FIELDS, PURCHASE_HEADERS, body.purchases || [])
        break
      case 'replaceAll':
        replaceAll_(sales, SALES_FIELDS, SALES_HEADERS, body.sales || [])
        replaceAll_(purchases, PURCHASE_FIELDS, PURCHASE_HEADERS, body.purchases || [])
        break
      default:
        throw new Error('Unknown action: ' + body.action)
    }
    return json_({ ok: true, version: SCRIPT_VERSION })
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

/** Column number (1-based) of each field, found by its header name so column order never matters. */
function columnsOf_(sh, fields, headers) {
  const lastCol = Math.max(sh.getLastColumn(), 1)
  const row = sh.getRange(1, 1, 1, lastCol).getValues()[0].map((h) => String(h).trim())
  const cols = {}
  fields.forEach((f, i) => {
    const at = row.indexOf(headers[i])
    cols[f] = at < 0 ? i + 1 : at + 1 // header renamed by hand: fall back to the standard position
  })
  const upd = row.indexOf('Last Updated')
  cols._updated = upd < 0 ? fields.length + 1 : upd + 1
  cols._width = Math.max(lastCol, cols._updated, ...fields.map((f) => cols[f]))
  return cols
}

/** A money cell that may be blank. Anything that is not a number (e.g. a date) counts as blank. */
function optionalNumber_(v) {
  if (v === '' || v === null || v instanceof Date) return ''
  const n = Number(String(v).replace(/[,\s₹]/g, ''))
  return isFinite(n) ? n : ''
}

/** Reads all rows. Rows typed directly into the sheet without an ID get one. */
function readAll_(sh, fields, numberFields, headers) {
  const n = sh.getLastRow() - 1
  if (n < 1) return []
  const tz = tz_()
  const cols = columnsOf_(sh, fields, headers)
  const values = sh.getRange(2, 1, n, cols._width).getValues()
  const out = []
  let idsChanged = false
  values.forEach((r) => {
    if (fields.every((f) => r[cols[f] - 1] === '')) return
    if (r[cols.id - 1] === '') {
      r[cols.id - 1] = Utilities.getUuid()
      idsChanged = true
    }
    const o = {}
    fields.forEach((f) => {
      let v = r[cols[f] - 1]
      if (f === 'date') v = v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v)
      else if (numberFields.indexOf(f) >= 0) v = Number(v) || 0
      else if (f === 'bank') v = optionalNumber_(v)
      else v = String(v)
      o[f] = v
    })
    out.push(o)
  })
  if (idsChanged) sh.getRange(2, cols.id, n, 1).setValues(values.map((r) => [r[cols.id - 1]]))
  return out
}

/** Puts a record's values into a full-width row (existing = the row already in the sheet, if any). */
function toRow_(rec, fields, cols, now, tz, existing) {
  const row = existing ? existing.slice() : new Array(cols._width).fill('')
  fields.forEach((f) => {
    let v = rec[f]
    if (f === 'date') v = Utilities.parseDate(String(v), tz, 'yyyy-MM-dd')
    else if (f === 'bank') v = v === null || v === undefined || v === '' ? '' : Number(v)
    else if (v === null || v === undefined) v = ''
    else if (typeof v === 'string' && /^[=+\-@]/.test(v)) v = "'" + v // never treat text as a formula
    row[cols[f] - 1] = v
  })
  if (cols._updated) row[cols._updated - 1] = now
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

function upsertMany_(sh, fields, headers, records) {
  if (!records.length) return
  const tz = tz_()
  const now = new Date()
  const cols = columnsOf_(sh, fields, headers)
  const rows = idRows_(sh)
  const toAppend = []
  records.forEach((rec) => {
    if (!rec || !rec.id) throw new Error('Record without id')
    const at = rows[String(rec.id)]
    if (at) {
      const range = sh.getRange(at, 1, 1, cols._width)
      range.setValues([toRow_(rec, fields, cols, now, tz, range.getValues()[0])])
    } else toAppend.push(toRow_(rec, fields, cols, now, tz))
  })
  if (toAppend.length) {
    sh.getRange(sh.getLastRow() + 1, 1, toAppend.length, cols._width).setValues(toAppend)
  }
}

function remove_(sh, id) {
  const at = idRows_(sh)[String(id)]
  if (at) sh.deleteRow(at)
}

function replaceAll_(sh, fields, headers, records) {
  const n = sh.getLastRow() - 1
  if (n > 0) sh.getRange(2, 1, n, sh.getLastColumn()).clearContent()
  if (!records.length) return
  const tz = tz_()
  const now = new Date()
  const cols = columnsOf_(sh, fields, headers)
  const rows = records.map((rec) => toRow_(rec, fields, cols, now, tz))
  sh.getRange(2, 1, rows.length, cols._width).setValues(rows)
}
