# Farm to Fridge

Farm to Fridge shows the greenhouse gas emissions of a grocery basket, from the farm to your fridge. It is a phone web app with a small API, hosted on Vercel.

The emissions are averages for a kind of food in France. They are not the footprint of one exact brand or product.

## What works

- Add food by barcode (camera or typed), by search, or from a receipt photo.
- A demo for people with no groceries nearby: "Try the demo" on the first screen, or the link `/#demo`. It opens with a basket, two past shops, a full fridge, a made-up receipt and real products to scan. It is saved apart from your own food. It uses the live AI, and shows an example labelled as saved if the AI doesn't answer.
- One total for the basket, split into six stages, with a 3D view where the device has WebGL.
- A fridge: what to eat first, meal ideas, and the emissions of food you toss. Past shops are kept.
- Who owns each brand: a few checked brands, then AI guesses that are labelled as such.
- Lower-emission options, Nutri-Score where the product has one, and company ratings for checked brands.
- Your basket and fridge are saved on your device. Barcodes, brand names, receipt photos and fridge food names are sent to the server to be looked up or read.
- Barcode lookup from 117,248 products sold in Canada (Open Food Facts). Store-printed codes are not looked up.

## What doesn't work yet

- AI needs an OpenRouter key: matching unfamiliar products, reading receipts and meal ideas are off without one. On December 23, 2026 the deployed site read the demo's clean, made-up receipt twice and got all 19 foods right both times. On earlier versions of it, it missed one printed size (2 L of milk) twice and took coffee beans for ground coffee once. A reading took 7 to 15 seconds. It also matched three products and suggested a meal. Accuracy on real receipts and products is not measured.
- A firm spending cap. Without the Upstash Redis add-on each server instance counts its own, so set a credit limit on the OpenRouter key.
- Testing on a real phone and with real receipts.
- The full brand table. 11 brands are checked against sources.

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
| `node scripts/build-receipt.ts` | Redraw the demo's receipt after changing its lines |
| `npm test` | Run the tests |
| `npm run types` | Check the types |

## Daily spending cap

`DAILY_CAP_USD` is the cap for AI calls in US dollars per UTC day. It is `2` unless the environment variable sets it. When the cap is reached, AI calls stop until the next UTC day.

Without a key, AI is off and nothing is spent.

Each visitor may make 15 paid-call requests a minute. The limit also covers live Open Food Facts lookups.

## Routes

- `GET /api/health`
- `POST /api/product` with JSON `{ "code": "...", "format": "..." }`. `format` is optional: `ean_13`, `ean_8`, `upc_a` or `upc_e`. The barcode is in the body so hosting logs do not record it. A visitor over the limit gets `no-match` with reason `slow-down` for a product in the local file, and 429 for one that needs Open Food Facts.
- `POST /api/match` with JSON `{ "name": "..." }`
- `POST /api/brand` with JSON `{ "name": "..." }`, in the body so hosting logs do not record it
- `POST /api/receipt` with a JPEG of at most 1,500,000 bytes
- `POST /api/meals` with JSON `{ "foods": ["food-id", ...] }`, 1 to 30 ids

## Data

The files the app reads are in `public/data/`:

- `foods.json`: 443 foods with emissions for each stage, from Agribalyse. Built from `data/`.
- `products/`: barcode lookups, split into 1,000 shard files by the last three digits of the barcode, plus `about.json`. This folder is not in git. Build it with the steps below.
- `brands.json` and `company-ratings.json`: copied from `data/`.
- `brand-owners-unverified.json`: owners from AI memory, not fact-checked. Also kept in `data/`.

`storage.json`, `swap-groups.json` and `canadian-owners.json` are only in `data/`. The API does not serve them.

The source files are in `data/`. Its own `README.md` lists the sources and the foods left out.

To rebuild each file, run the `npm` script named in `package.json`:

- `data:foods` (`foods.json`): reads Agribalyse from the ADEME open data API. Needs internet. Not run for this README.
- `data:products` (`products/`): downloads the full Open Food Facts product file. It takes about 5 minutes and over 1 GB. It needs at least 3 GB of free disk space. Not run for this README; the copy here was already built.
- `data:thumbs` (`public/thumbs/`): draws the small picture of each food in Chrome. Run it again after changing a food's look or model.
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
