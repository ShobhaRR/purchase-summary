/**
 * Mugberry Shop – Google Sheet backend.
 *
 * Paste this whole file into the sheet's Extensions → Apps Script editor,
 * then follow "Google Sheet setup" in the project README.
 */

const SALES = 'Sales'
const PURCHASES = 'Expenses'
const OLD_PURCHASES = 'Purchases' // tab name used by the first version
const SUMMARY = 'Summary'

// 'bank' (Total in Bank) is kept as text so an empty cell stays empty (= not entered)
const SALES_FIELDS = ['id', 'date', 'orders', 'total', 'upi', 'card', 'cash', 'remarks', 'bank']
const SALES_HEADERS = ['ID', 'Date', 'Orders', 'Total Sales', 'UPI', 'Card', 'Cash', 'Remarks', 'Total in Bank', 'Last Updated']
const SALES_NUMBERS = ['orders', 'total', 'upi', 'card', 'cash']

// Expenses (called "purchases" in the app's code)
const PURCHASE_FIELDS = ['id', 'date', 'category', 'item', 'amount', 'mode', 'remarks']
const PURCHASE_HEADERS = ['ID', 'Date', 'Category', 'Description', 'Amount', 'Payment Mode', 'Remarks', 'Last Updated']
const PURCHASE_NUMBERS = ['amount']
const CATEGORIES = ['Rent', 'Emp Salary', 'Mob Recharge', 'Management Fees', 'Purchase', 'Other']
const MODES = ['Cash', 'UPI', 'Card']
const SUMMARY_HEADERS = [
  'Date', 'Orders', 'Total Sales', 'Cash Received', 'UPI Received', 'Card Received',
  'Total in Bank', 'Bank − (UPI + Card)', 'Total Expenses', 'Balance (Sales − Expenses)',
]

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
    // older layout without the bank columns: the tab is only formulas, so rebuild it
    summary.clear()
    summary.clearConditionalFormatRules()
    buildSummary_(summary)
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
  if (sh.getRange('I1').getValue() === SALES_HEADERS[8]) return
  if (sh.getRange('I1').getValue() === 'Last Updated') sh.insertColumnBefore(9)
  sh.getRange('I1').setValue(SALES_HEADERS[8]).setFontWeight('bold')
  sh.getRange('J1').setValue(SALES_HEADERS[9]).setFontWeight('bold')
  sh.getRange('I:I').setNumberFormat('#,##0.00')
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
  // sum of a Sales column over that day's entries that have "Total in Bank" filled in
  const bankSum = (col) => `SUMIFS(Sales!${col}:${col},Sales!B:B,A2:A,Sales!I:I,"<>")`
  sh.getRange('A2').setFormula(
    '=IFERROR(SORT(UNIQUE(FILTER(VSTACK(Sales!B2:B,Expenses!B2:B),VSTACK(Sales!B2:B,Expenses!B2:B)<>"")),1,FALSE),"")',
  )
  sh.getRange('B2').setFormula(sumOf('Sales', 'C'))
  sh.getRange('C2').setFormula(sumOf('Sales', 'D'))
  sh.getRange('D2').setFormula(sumOf('Sales', 'G'))
  sh.getRange('E2').setFormula(sumOf('Sales', 'E'))
  sh.getRange('F2').setFormula(sumOf('Sales', 'F'))
  // Total in Bank: empty when no bank amount was entered for that day
  sh.getRange('G2').setFormula(
    '=ARRAYFORMULA(IF(A2:A="",,IF(COUNTIFS(Sales!B:B,A2:A,Sales!I:I,"<>")=0,"",' + bankSum('I') + ')))',
  )
  // Bank − (UPI + Card), only over entries with a bank amount
  sh.getRange('H2').setFormula(
    '=ARRAYFORMULA(IF(A2:A="",,IF(G2:G="","",ROUND(' + bankSum('I') + '-' + bankSum('E') + '-' + bankSum('F') + ',2))))',
  )
  sh.getRange('I2').setFormula(sumOf('Expenses', 'E'))
  sh.getRange('J2').setFormula('=ARRAYFORMULA(IF(A2:A="",,C2:C-I2:I))')
  sh.getRange('A:A').setNumberFormat('yyyy-mm-dd')
  sh.getRange('C:J').setNumberFormat('#,##0.00')

  // highlight bank differences: green = matches, red = difference
  const diff = sh.getRange('H2:H')
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND(H2<>"",ABS(H2)>=0.005)')
      .setBackground('#fde2e1').setFontColor('#b42318').setRanges([diff]).build(),
    SpreadsheetApp.newConditionalFormatRule()
      .whenFormulaSatisfied('=AND(H2<>"",ABS(H2)<0.005)')
      .setBackground('#dcfae6').setFontColor('#067647').setRanges([diff]).build(),
  ])

  // overview of all days, to the right of the table
  const overview = [
    ['Overview (all days)', ''],
    ['Total Sales', '=SUM(C2:C)'],
    ['Total Expenses', '=SUM(I2:I)'],
    ['Balance (Sales − Expenses)', '=SUM(J2:J)'],
    ['Total in Bank', '=SUM(G2:G)'],
    ['UPI + Card (days with bank entered)', '=SUM(G2:G)-SUM(H2:H)'],
    ['Bank difference (Bank − (UPI + Card))', '=ROUND(SUM(H2:H),2)'],
    ['Days bank entered', '=COUNT(G2:G)'],
    ['Days with a difference', '=COUNTIF(H2:H,">=0.005")+COUNTIF(H2:H,"<=-0.005")'],
    ['  more in bank', '=COUNTIF(H2:H,">=0.005")'],
    ['  less in bank', '=COUNTIF(H2:H,"<=-0.005")'],
    ['Days with sales but bank not entered', '=COUNTIFS(C2:C,">0",G2:G,"")'],
  ]
  sh.getRange(1, 12, overview.length, 2).setValues(overview)
  sh.getRange('L1').setFontWeight('bold')
  sh.getRange('M2:M7').setNumberFormat('#,##0.00')
  sh.getRange('M8:M12').setNumberFormat('0')
  sh.getRange('L7:M7').setFontWeight('bold')
  sh.setColumnWidth(12, 260)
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
