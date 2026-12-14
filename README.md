# Mugberry Shop – Daily Sales & Expenses

A small web app to record daily shop sales and expenses and see a daily summary.

- **Sales** – date, number of orders, total, UPI / Card / Cash split, remarks
- **Expense** – date, category (Rent, Emp Salary, Mob Recharge, Management Fees, Purchase, Other), description, amount, payment mode (Cash / UPI / Card), remarks
- **Summary** – total sales, total expenses, cash / UPI / card received, balance (sales − expenses), cash in hand, for today, yesterday, this week, this month or any date range
- CSV export for every list, print view, and **Backup** (JSON file)

- Everything is saved to a shared **Google Sheet**, so all devices and people see the same data (see *Google Sheet setup*)

## Google Sheet setup (shared data)

All entries are saved to one shared Google Sheet. Everyone who opens the app sees and adds to the same data; there is nothing to set up on each phone or computer. The app keeps a small copy on each device so it opens fast, and if the internet drops, new entries wait on that device and are sent to the sheet when it is back.

The sheet gets three tabs: **Sales**, **Expenses** and **Summary** (day-by-day totals calculated with formulas).

**One-time setup:**

1. Open the Google Sheet and go to **Extensions → Apps Script**.
2. Delete the code in the editor, paste the whole contents of [`google-apps-script/Code.gs`](google-apps-script/Code.gs), and click **Save** (💾).
3. Reload the sheet. Click **Shop App → Set up sheet & show access key** (allow the permissions Google asks for: choose your account → **Advanced → Go to … (unsafe)** → **Allow**). Copy the **access key** it shows.
4. In Apps Script, click **Deploy → New deployment** → type **Web app**, Execute as **Me**, Who has access **Anyone** → **Deploy**, and copy the **Web app URL** (ends with `/exec`).
5. In Netlify, open the site → **Site configuration → Environment variables** and add:
   | Key | Value |
   |---|---|
   | `VITE_SHEET_URL` | the Web app URL from step 4 |
   | `VITE_SHEET_KEY` | the access key from step 3 |
   | `VITE_SHEET_LINK` | the normal link to the Google Sheet (adds a **Sheet** button to the app) |
6. **Deploys → Trigger deploy → Deploy site** so the new settings are built in.

For local development, copy `.env.example` to `.env.local` and fill in the same values (`.env.local` is not committed to Git).

Notes:
- Anyone who has the app's link can add, edit and delete entries. Only share the Netlify link with people who should do that. The Google Sheet itself stays private unless you share it.
- Google Sheets keeps its own history (**File → Version history**) if something needs undoing.
- You can type rows directly into the Sales / Expenses tabs (leave the ID column empty; the app fills it in). Keep dates as `YYYY-MM-DD`; Category and Payment Mode have dropdowns.
- If you change `Code.gs` later: **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. The URL stays the same.

## Run locally

```bash
npm install
npm run dev
```

## Deploy to Netlify from GitHub (recommended)

The code is at <https://github.com/ShobhaRR/purchase-summary>. Build settings are in `netlify.toml`, so Netlify picks them up automatically.

1. Log in at <https://app.netlify.com>.
2. Click **Add new site → Import an existing project → GitHub**, and allow Netlify to access your GitHub account if asked.
3. Pick the **`purchase-summary`** repository.
4. Check the settings (they come from `netlify.toml`):
   - Branch: `main`
   - Build command: `npm run build`
   - Publish directory: `dist`
5. Click **Deploy**. After a minute you get a link like `https://something.netlify.app`.

To update the site, push your changes to GitHub; Netlify rebuilds and redeploys automatically:

```bash
git add -A
git commit -m "Describe your change"
git push
```

Optional: in Netlify, **Site configuration → Change site name** gives you a nicer link.

## Deploy to Netlify by upload (drag & drop)

1. Build the site:
   ```bash
   npm run build
   ```
   This creates a `dist` folder.
2. Go to <https://app.netlify.com/drop> (or **Sites → Add new site → Deploy manually**).
3. Drag and drop the **`dist`** folder onto the page.
4. Netlify gives you a link like `https://something.netlify.app`. Open it on your phone and use *Add to Home Screen* for quick access.

To update later: run `npm run build` again, open the site in Netlify → **Deploys**, and drag the new `dist` folder onto the deploy area.
