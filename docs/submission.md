# Farm to Fridge: Ingenious+ draft

A draft written by AI. Daniel rewrites it in their own words, checks every claim and fills in the parts marked **TO DO**. Only measured numbers go in.

## Problem (10)

A receipt tells you what your groceries cost in dollars, not what they cost the planet. Food systems produced about a third of global human-caused greenhouse gas emissions in 2015 ([Crippa and others, Nature Food, 2021](https://doi.org/10.1038/s43016-021-00225-9)). Students buying their own food have no quick way to see which items in a basket matter.

**TO DO:** what testers guessed was their highest item, against what it was.

## Solution (10)

A phone web app. Scan a barcode, search for a food or photograph a receipt. You see one total for the basket, then the path it took: farm, factory, packaging, transport, store, home. It also keeps a fridge (what to eat first, and the emissions of food you toss), shows who owns each brand, and lists lower-emission options of the same kind of food.

The numbers come from Agribalyse 3.1, a public French database, multiplied by weight. AI matches products to foods and reads receipts. It never supplies an emissions number.

## Expected impact (10)

**TO DO:** what testers said they would change, and any before-and-after baskets. Do not estimate emissions saved without them.

## Research (5)

- Emissions data: Agribalyse 3.1 by ADEME, 443 everyday foods picked from it.
- Barcodes: a Canadian slice of Open Food Facts, 117,248 products.
- Storage times: Health Canada and university food safety guidance.
- Company ratings: World Benchmarking Alliance, 2026 Food and Agriculture Benchmark (CC BY 4.0).
- Our milk, cheese and butter figures sit close to Canadian studies ([table](experiments.md)).

**TO DO:** what was learned from talking to shoppers.

## Experimentation (5)

Daniel compared nine models on reading receipts and chose GPT-6 Luna at medium reasoning: 78% of lines right, 2% wrong, 20% left blank, 0.09¢ and 13 s per receipt ([table](experiments.md)).

**TO DO:** matching accuracy, 10 real receipts, and one change made because of testing, before and after.

## Current landscape (5)

From their public listings and press coverage. **TO DO:** Daniel tries them before any difference is claimed.

- [Evocco](https://earth.org/evocco-the-startup-that-works-out-the-carbon-footprint-of-your-grocery-receipt/): photograph a receipt, get the climate impact of the items and suggestions.
- [Carbon Checkout](https://apps.apple.com/np/app/carbon-checkout/id6745761946): photograph a receipt, get monthly reports and lower-impact alternatives.
- [Footprint](https://apps.apple.com/us/app/footprint-carbon-footprint/id6755973779): scan receipts, barcodes or items for an estimate.
- [Buycott](https://apps.apple.com/ca/app/id585933440): scan a barcode to find the parent company and campaign conflicts.

Getting a carbon total from a receipt is not new. What we would claim, if trying them bears it out: the stage-by-stage trail, wasted food counted in emissions, and ownership beside it.

## Feasibility (5)

Built as a web app for Vercel. So far only a preview is deployed, with AI off. Totals are worked out on the phone, so they still work on a weak signal. In Daniel's benchmark a receipt cost about 0.09¢ to read; this app's own cost is not measured yet. Each server instance has a daily spending cap ($2 by default) and limits a visitor to 15 paid requests a minute; a firm total needs a credit limit on the AI key or a shared database.

Limits: the figures are French averages for a kind of food, not one product or brand. Most brand owners are unchecked AI guesses.

**TO DO:** real spend from the `spend:<day>` keys once the deployed app has been used.

## Collaboration (5)

**TO DO:** who tested it, and any campus or community food group contacted.

## Future plans (5)

Canadian emissions figures where they exist, a checked brand table with sources, and company ratings for more owners.

## Communication (5)

One sentence: see what your groceries cost the planet, from the farm to your fridge.

**TO DO:** demo video and live link.

## How AI was used

- Claude (Claude Code) wrote the code, the tests and this draft, directed by Daniel.
- The brand ownership table is AI-built: about 590 chains from a model's memory, not fact-checked, labelled "AI guess" in the app. 11 brands were checked against sources.
- The list of Canadian-owned companies was written by AI from memory.
- Inside the app, GPT-6 Luna (through OpenRouter) matches foods, reads receipts and suggests meals.

**TO DO:** what Daniel tested and reviewed.
