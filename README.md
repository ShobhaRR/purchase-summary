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

## Deploy to Netlify (upload project)

1. Build the site:
   ```bash
   npm run build
   ```
   This creates a `dist` folder.
2. Go to <https://app.netlify.com/drop> (or **Sites → Add new site → Deploy manually**).
3. Drag and drop the **`dist`** folder onto the page.
4. Netlify gives you a link like `https://something.netlify.app`. Open it on your phone and use *Add to Home Screen* for quick access.

To update later: run `npm run build` again, open the site in Netlify → **Deploys**, and drag the new `dist` folder onto the deploy area.
