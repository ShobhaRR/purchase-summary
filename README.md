# Mugberry Shop – Daily Sales & Purchases

A small web app to record daily shop sales and purchases and see a daily summary.

- **Sales** – date, number of orders, total, UPI / Card / Cash split, remarks
- **Purchases** – date, item, shop / supplier, amount, payment mode (Cash / UPI / Card), remarks
- **Summary** – total sales, total purchases, cash / UPI / card received, balance (sales − purchases), cash in hand, for today, yesterday, this week, this month or any date range
- CSV export for every list, print view, and **Backup / Restore** (JSON file)

- Optional **Google Sheet** storage, so the same data is available on every device (see *Google Sheet setup*)

Without a Google Sheet, data is stored only in the browser (localStorage) on that device, so use **Backup** regularly and **Restore** to move it to another device.

## Google Sheet setup (save data to a Google Sheet)

When connected, the Google Sheet is the main store: every add, edit and delete is saved there, and every phone or computer connected to the same sheet sees the same data. The app also keeps a copy in the browser, so it still works offline; changes made offline are sent when the internet is back.

The sheet gets three tabs: **Sales**, **Purchases** and **Summary** (day-by-day totals calculated with formulas).

**One-time setup (about 5 minutes):**

1. Create a new Google Sheet at <https://sheets.new> and give it a name, e.g. *Mugberry Shop Data*.
2. In the sheet, open **Extensions → Apps Script**.
3. Delete the code in the editor, paste the whole contents of [`google-apps-script/Code.gs`](google-apps-script/Code.gs), and click **Save** (💾).
4. Go back to the sheet tab and **reload** the page. A new menu **Shop App** appears (it can take a few seconds).
5. Click **Shop App → Set up sheet & show access key**. Google asks for permission the first time: choose your account → **Advanced → Go to (project name) (unsafe)** → **Allow**. (This warning appears for every personal script; it only gives your own script access to this sheet.) Run the menu item again if needed. The tabs are created and an **access key** is shown — copy it.
6. Back in the Apps Script editor, click **Deploy → New deployment**:
   - Select type (⚙️): **Web app**
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy** and copy the **Web app URL** (ends with `/exec`).
7. Open the shop app, click **Local only · Connect Google Sheet** at the top, paste the **Web app URL** and **access key**, and click **Connect**.
   Anything already saved in this browser is uploaded to the sheet.

Repeat step 7 on each phone or computer that should use the same data.

Notes:
- "Who has access: Anyone" is needed so the app can reach the script; the **access key** is what stops other people from reading or changing your data. Don't share the key or put it in GitHub.
- You can type rows directly into the Sales / Purchases tabs too (leave the ID column empty; the app fills it in). Keep dates in `YYYY-MM-DD` format and payment mode as `Cash`, `UPI` or `Card`.
- If you change `Code.gs` later: **Deploy → Manage deployments → ✏️ Edit → Version: New version → Deploy**. The URL stays the same.
- To see a new access key, use the **Shop App** menu again (it shows the same key unless you delete `API_KEY` under *Project Settings → Script properties*).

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
