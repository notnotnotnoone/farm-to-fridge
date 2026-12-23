# Farm to Fridge

Farm to Fridge shows the greenhouse gas emissions of a grocery basket. This repo has the backend: the emissions maths, the food and product data, a phone web app and a small API for Vercel. The receipt, fridge and owner screens are not built yet.

The emissions are averages for a kind of food in France. They are not the footprint of one exact brand or product.

## What works

- Barcode lookup from a local file of 117,248 products (Open Food Facts). The file holds only products sold in Canada; the build keeps only those.
- Store-printed codes are recognised and not looked up. These are the codes shops print on weighed and deli items: 12-digit UPC-A starting with 2, 13-digit codes starting with 02 or 20 to 29, and 8-digit codes starting with 2.
- Exact food names match a food in the emissions table, for example "Peanut Butter".
- Brand lookup: 5 checked brands, then about 590 AI guesses with the ownership chain to the top. Replies say `verified: true` or `false`.
- Storage times, swap groups and company ratings are in data files. The app does not show them yet.

## What doesn't work yet

- AI matching. A scanned product whose name is not an exact food name, or whose category disagrees with that food, answers `no-match` with reason `ai-off`. A product with no category and an exact food name shows that food as a closest guess.
- Receipts.
- Meal ideas.
- Live owner guesses for brands in neither file.
- The receipt, fridge and owner screens.
- The full brand table. It has 5 brands. The 3,000-brand table is its own plan.
- A production deploy. It needs the Upstash Redis add-on; without it the API refuses to start in production.
- Products that are not in the local file are looked up live on Open Food Facts. The unit tests cover this with a stand-in for Open Food Facts. The smoke test does not use it.

## Setup

You need Node 22.18 or newer (tested on 22.19.0).

1. Install the packages:

   ```
   npm ci
   ```

2. Start the API. It listens on http://127.0.0.1:8787. Without Redis variables it keeps the cache and counters in memory.

   ```
   npm run dev:api
   ```

3. In a second terminal, check the running server:

   ```
   node scripts/smoke.ts
   ```

   It prints one line per check and exits with code 1 if any check fails. Pass a different address as the first argument to check another server.

## Commands

| Command | What it does |
| --- | --- |
| `npm run build` then `npm run dev:api` | Serve the app and API on port 8787 |
| `npm run dev` | Vite dev server for the app (needs the API running) |
| `node scripts/smoke-ui.ts` | Drive the built app in Chrome |
| `node scripts/smoke.ts` | Check a running server |
| `npm test` | Run the tests |
| `npm run types` | Check the types |

## Daily spending cap

`DAILY_CAP_USD` is the cap for AI calls in US dollars per UTC day. It is `2` unless the environment variable sets it. When the cap is reached, AI calls stop until the next UTC day.

AI is off, so nothing spends yet.

Each visitor may make 15 paid-call requests a minute. The limit also covers live Open Food Facts lookups.

## Routes

- `GET /api/health`
- `POST /api/product` with JSON `{ "code": "...", "format": "..." }`. `format` is optional: `ean_13`, `ean_8`, `upc_a` or `upc_e`. The barcode is in the body so hosting logs do not record it. A visitor over the limit gets `no-match` with reason `slow-down` for a product in the local file, and 429 for one that needs Open Food Facts.
- `POST /api/match` with JSON `{ "name": "..." }`
- `GET /api/brand?name=...`

## Data

The files the app reads are in `public/data/`:

- `foods.json`: 443 foods with emissions for each stage, from Agribalyse. Built from `data/`.
- `products/`: barcode lookups, split into 1,000 shard files by the last three digits of the barcode, plus `about.json`. This folder is not in git. Build it with the steps below.
- `brands.json` and `company-ratings.json`: copied from `data/`.
- `brand-owners-unverified.json`: owners from AI memory, not fact-checked. Also kept in `data/`.

`storage.json` and `swap-groups.json` are only in `data/` for now. The API does not serve them.

The source files are in `data/`. Its own `README.md` lists the sources and the foods left out.

To rebuild each file, run the `npm` script named in `package.json`:

- `data:foods` (`foods.json`): reads Agribalyse from the ADEME open data API. Needs internet. Not run for this README.
- `data:products` (`products/`): downloads the full Open Food Facts product file. It takes about 5 minutes and over 1 GB. It needs at least 3 GB of free disk space. Not run for this README; the copy here was already built.
- `data:brands` (`brands.json`, `company-ratings.json`): checks each brand's source pages and copies the brand files to `public/data/`. Needs internet. Not run for this README.

## Credits

- **Emissions:** [Agribalyse](https://agribalyse.ademe.fr/) 3.1 by ADEME, Licence Ouverte (Etalab 2.0). Dataset `agribalyse-31-detail-par-etape`.
- **Products:** [Open Food Facts](https://world.openfoodfacts.org/), ODbL 1.0. These stay in their own files.
- **Company ratings:** World Benchmarking Alliance, 2026 Food and Agriculture Benchmark, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Storage times:**
  - Health Canada, ["Safe food storage"](https://www.canada.ca/en/health-canada/services/general-food-safety-tips/safe-food-storage/)
  - Clemson Home and Garden Information Center, ["Food storage, refrigerator and freezer"](https://hgic.clemson.edu/factsheet/food-storage-refrigerator-freezer/)
  - Clemson HGIC, ["Food storage"](https://hgic.clemson.edu/factsheet/food-storage/)
  - New Mexico State University Extension, [Guide E-118](https://pubs.nmsu.edu/_e/E118/)
  - Oregon State University Extension, ["Does tofu expire"](https://extension.oregonstate.edu/ask-extension/featured/does-tofu-expire)
- **Brands:** each brand row links the page it came from.
