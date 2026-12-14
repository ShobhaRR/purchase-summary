# Mugberry Shop – Daily Sales & Purchases

A small web app to record daily shop sales and purchases and see a daily summary.

- **Sales** – date, number of orders, total, UPI / Card / Cash split, remarks
- **Purchases** – date, item, shop / supplier, amount, payment mode (Cash / UPI / Card), remarks
- **Summary** – total sales, total purchases, cash / UPI / card received, balance (sales − purchases), cash in hand, for today, yesterday, this week, this month or any date range
- CSV export for every list, print view, and **Backup / Restore** (JSON file)

Data is stored in the browser (localStorage). It stays on that device and browser only, so use **Backup** regularly and **Restore** to move it to another device.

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
