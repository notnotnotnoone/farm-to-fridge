# Farm to Fridge

**A receipt tells you what your groceries cost in dollars. Farm to Fridge shows what they cost in greenhouse gas.**

Scan a barcode, search for a food or photograph a receipt. You get one total for the basket, split into the stages food goes through: farm, factory, packaging, transport, store and home. It is a phone web app for students and young adults in Canada who buy their own groceries.

### [Try the live demo](https://farm-to-fridge.vercel.app/#demo)

No groceries or account needed. The demo opens with a full basket, a stocked fridge, a made-up receipt and real barcodes to scan, saved apart from your own food.

<p align="center">
  <img src="docs/images/walkthrough.gif" width="320" alt="Walkthrough: the basket, one food's path from farm to fridge, brand owners and the fridge">
</p>

| Your basket | One food's path | Your fridge |
| :---: | :---: | :---: |
| <img src="docs/images/basket.jpg" width="260" alt="Basket total of about 22.5 kg CO2e, with a patch of land for each food"> | <img src="docs/images/item.jpg" width="260" alt="Peanut butter, 4.1 kg CO2e, split across six stages"> | <img src="docs/images/fridge.jpg" width="260" alt="Fridge saying to eat the chicken breast first"> |

Add food by barcode (117,248 products sold in Canada), by searching 443 foods, or from a receipt photo. The app also shows who owns each brand and lists lower-emission foods of the same kind.

## Where the numbers come from

Each figure is a weight multiplied by an emissions factor from [Agribalyse 3.1](https://agribalyse.ademe.fr/), a public French database. **AI never supplies an emissions number.** It matches products to foods, reads receipts, suggests meals and guesses brand owners.

```mermaid
flowchart LR
    in["Barcode, search or receipt"] --> food["One of 443 foods"]
    food --> calc["weight × stage factors"]
    calc --> total["Basket total, six stages"]
    off[("Open Food Facts<br/>Canadian products")] -.-> food
    ai["AI matching and reading"] -.-> food
    agri[("Agribalyse 3.1")] -.-> calc
```

Read the totals with these limits in mind:

- The factors are **averages for a kind of food in France**, not the footprint of one brand or product. Our milk, cheese and butter figures sit close to Canadian studies, and chicken does not ([comparison](docs/experiments.md)).
- Only 11 brands are checked against sources. The other owners are AI guesses, and the app labels them.
- AI accuracy on real receipts and products is not measured in this app. The model was picked from a [nine-model receipt benchmark](docs/experiments.md).
- It has not been tested on a real phone or with real shoppers yet ([test plan](docs/testing.md)).

## Privacy

There are no accounts. Your basket and fridge stay on your device. Barcodes, brand names, receipt photos and fridge food names are sent to the server to be looked up or read, and receipt photos go on to the AI provider. Store-printed barcodes are not looked up.

## Run it yourself

You need Node 22.18 or newer (tested on 22.19.0).

```sh
npm ci
npm run build
npm run dev:api    # app and API on http://127.0.0.1:8787
```

The barcode list is not in git. Without `npm run data:products`, barcode lookups can't use it (see [Data](#data)).

While working on the app, keep `npm run dev:api` running and start `npm run dev` in a second terminal for the Vite dev server.

### Settings

All are optional environment variables.

| Variable | Default | What it does |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | none | Turns AI on. Without it nothing is spent. |
| `DAILY_CAP_USD` | `2` | AI spending limit per UTC day. |
| `MATCH_MODEL`, `RECEIPT_MODEL`, `MEAL_MODEL` | `openai/gpt-6-luna` | Model for each AI job. |
| `REASONING_EFFORT` | `medium` | Reasoning effort sent with each AI call. |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | none | Upstash Redis for the cache and counters. The `UPSTASH_REDIS_REST_*` names work too. |

Each visitor may make 15 paid requests a minute, which also covers live Open Food Facts lookups. Without Redis, each server instance counts its own spending, so set a credit limit on the OpenRouter key as the firm cap.

### Commands

| Command | What it does |
| --- | --- |
| `npm test` | Run the tests |
| `npm run types` | Check the types |
| `node scripts/smoke.ts [address]` | Check a running server |
| `node scripts/smoke-ui.ts [address]` | Drive the built app in Chrome (uses a Chrome profile path set in the script) |
| `node scripts/build-screenshots.ts [address]` | Retake this README's images, from the live site by default. Needs Chrome and ffmpeg. |
| `node scripts/build-receipt.ts` | Redraw the demo's receipt after changing its lines |
| `npm run deploy` | Deploy to Vercel |

## How it is built

React, TypeScript, Vite, Tailwind and three.js in the browser. A small [Hono](https://hono.dev/) API, hosted on Vercel.

| Folder | What is in it |
| --- | --- |
| `app/` | The web app, including the 3D world in `app/src/scene/` |
| `server/` | The API |
| `shared/` | Code used by both, including the emissions maths |
| `api/` | The Vercel entry point |
| `data/` | Source data, with [its own notes](data/README.md) |
| `public/` | Files served as they are |
| `scripts/` | Data builds and checks |

<details>
<summary><strong>API routes</strong></summary>

Barcodes and brand names go in the request body so hosting logs don't record them.

| Route | Body |
| --- | --- |
| `GET /api/health` | |
| `POST /api/product` | `{ "code": "...", "format": "..." }`. `format` is optional: `ean_13`, `ean_8`, `upc_a` or `upc_e`. |
| `POST /api/match` | `{ "name": "..." }` |
| `POST /api/brand` | `{ "name": "..." }` |
| `POST /api/receipt` | A JPEG of at most 1,500,000 bytes |
| `POST /api/meals` | `{ "foods": ["food-id", ...] }`, 1 to 30 ids |

A visitor over the rate limit gets `no-match` with reason `slow-down` for a product in the local file, and 429 for one that needs Open Food Facts.

</details>

## Data

The files the app reads are in `public/data/`:

- `foods.json`: 443 foods with emissions for each stage.
- `products/`: barcode lookups, split into 1,000 files by the last three digits of the barcode, plus `about.json`. Not in git.
- `brands.json` and `company-ratings.json`: copied from `data/`.
- `brand-owners-unverified.json`: owners from AI memory, not fact-checked.

To rebuild them:

| Command | Builds | Notes |
| --- | --- | --- |
| `npm run data:foods` | `foods.json` | Needs internet. |
| `npm run data:products` | `products/` | Downloads all of Open Food Facts: over 1 GB, about 5 minutes, 3 GB of free disk. |
| `npm run data:thumbs` | `public/thumbs/` | Run after changing a food's look or model. |
| `npm run data:brands` | `brands.json`, `company-ratings.json` | Checks each brand's source pages. Needs internet. |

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
- **AI help:** Claude (Claude Code) wrote the code, directed by Daniel.
