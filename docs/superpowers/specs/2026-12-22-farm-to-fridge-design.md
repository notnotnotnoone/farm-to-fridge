# Farm to Fridge: design

Status: **approved by Daniel on 2026-12-22,** including the stack. Changed the same day: the audience is now students and young adults, and the phone in the store aisle leads.

Items marked *(call)* are Claude's proposals, not things Daniel asked for.

## Changes agreed later on December 22

These win over anything below that disagrees.

- **Company ranking.** Each top owner shows its rank among the 346 food companies scored by the World Benchmarking Alliance (CC BY 4.0, credit required). The scale runs Poor to Mid, and the app says no big food company scores good. Owners not on the list show "Not rated". Data: `data/company-ratings.json`.
- **Local farm food.** Added by search with a "From a local farm" switch. Only the transport stage changes, and the result is labelled "estimate". No greenhouse question, no company rating, and no claim that local is better.
- **Lower CO2e options.** Up to three per food, from our own swap groups. Never called "better", and never brand against brand.
- **Done shopping** moves the basket into the fridge, so the receipt is optional. *(call, not yet confirmed)*
- **The app's AI runs through OpenRouter, not Claude.** Daniel picks the models.
- **Brands missing from our table get an AI guess,** with no web search. The app labels it "AI guess", shows "Unknown" when the model isn't sure *(call)*, and gives it no company ranking *(call)*. This replaces live research.
- **Building the data:** Haiku does the tedious work, with at most 5 web searches per 50 items.
- **No 3D model of its own?** Use the closest one we have.
- **Full ownership charts** with percentages for about 20 to 30 well-known brands. Every other brand gets a simple brand-to-owner line.
- **Food matching** picks from our own list of about 440 everyday foods, each tied to one Agribalyse entry, instead of all 2,451 entries. Daniel agreed.
- **Barcodes** are looked up in a trimmed copy of Open Food Facts first, because its live API now allows 15 product reads a minute per address. *(call, not yet confirmed)*

Changed on December 23:

- **Hosting is Vercel, not Cloudflare,** with Upstash Redis in place of the Cloudflare database. Daniel's choice.
- **Models:** GPT-6 Luna at medium reasoning, from Daniel's own receipt benchmarks.

## Why

You can see what your groceries cost in dollars, but not what they cost the planet. This app shows the total emissions of the whole shop, traced from the farm to your fridge.

It is an Ingenious+ entry (due January 13, 2027, noon ET), a portfolio piece, and design practice.

**Who it's for:** students and young adults buying their own groceries, standing in the aisle with a phone.

## What matters, in order

1. **Emissions of the whole basket or receipt.** The main feature.
2. **The fridge.** Food you throw out wastes all the emissions it took to get there.
3. **Who owns the brand.** A smaller feature.
4. **Health score.** A small badge from an API.

## Not doing

- No verdicts and no overall score of our own. (Daniel: "just show facts.")
- No accounts or login *(call)*.
- No local-farmer score. No data source supports one.

**It has failed if** the total is a number the LLM made up, or if it reads as a lecture.

## What the shopper sees

### 1. Add groceries

**In the store (leads):** scan a barcode, see that product's emissions, add it to the basket, and watch the running total. There is no receipt yet at this point. Loose produce is added by search.

**After the shop:** photograph the receipt to add everything that wasn't scanned, without counting scanned items twice.

**With no groceries:** tap "Try a sample basket". The sample result is saved in the app, so it works without any AI call *(call)*.

### 2. Check the receipt

The decoded list appears next to the original text ("NSCF GLD 170G" becomes "Nescafé Gold, 170 g"). Uncertain lines are flagged, and names and weights can be edited *(call)*.

### 3. The trail (the star)

One big total for the whole shop, then the path it took. These are real numbers for three products (560 g Eggo waffles, 1 kg Kraft peanut butter, 400 g Nutella):

```
  This shop: about 9.1 kg CO2e

  FARM ──▶ FACTORY ──▶ PACKAGING ──▶ TRANSPORT ──▶ STORE ──▶ HOME
  6.1        0.7          1.3           0.6         0.1       0.3

  Peanut butter 4.1   ·   Nutella 3.6   ·   Waffles 1.4
```

- Tap a stage to see which items drive it. Tap an item to see its own trail.
- An everyday comparison, such as kilometres driven, using a published Canadian figure *(call)*.
- Past receipts are kept on the device, so people can compare one shop with the next.

The farm is about two thirds of this example and transport about 7%. What you buy can matter far more than how far it travelled. That may surprise people who buy local to cut emissions, and the app should show it plainly.

### 4. An item

- Its emissions trail
- Lower-emission options of the same kind of food, with their numbers
- Owned / made / grown, each allowed to be "unknown"
- Nutri-Score badge

### 5. The fridge

The receipt fills it. It shows what to eat first, using storage times from published food-safety guidance and labelled as estimates. The LLM suggests meals from what's there. Marking an item "tossed" adds its dollars **and its emissions** to a running wasted total *(call)*.

### 6. Who owns it

Bubbles group the receipt's brands by ultimate owner. Tapping one shows the chain from brand to parent, including how many steps a brand is from Nestlé, plus Canadian-owned options and a short company page with sources. Ownership, part ownership and licensing are drawn differently.

## How emissions are calculated

```
 item  ──▶ LLM picks the matching food from Agribalyse's list
       ──▶ weight in kg  ×  that food's kg CO2e per kg, for each stage
       ──▶ add up every item
```

**The LLM matches foods. It never supplies an emissions number.** The arithmetic is ordinary code.

**Source:** [Agribalyse](https://data.ademe.fr/datasets/agribalyse-31-detail-par-etape), from the French environment agency. About 2,450 foods, each split into the six stages above, under an open licence. Version 4 is now listed on the same site; the planning step picks the version and confirms its licence.

**Weight,** in order of preference:

1. Printed on the receipt
2. The product's listed size in Open Food Facts
3. A typical size for that product, shown with "~" and editable

**Honest limits, shown in the app** *(call)*:

- These are averages for a type of food, not measurements of that exact product or brand.
- They are French averages. Canadian farming, electricity and distances differ. We found no open Canadian equivalent covering retail foods.
- Totals are rounded and say "about". Items with no match are left out and counted: "2 items not included".
- Foods are matched in the form they're sold. Raw beef must not be matched to cooked beef, which has a different figure.

## Ownership data

- About 3,000 brands in a hardcoded lookup table. The list comes from Canadian products in the Open Food Facts download, most common first, plus store brands such as President's Choice.
- **Built entirely by AI:** 10 shards of about 300 brands, each run by a cheap model. Claude runs this.
- Each row has: brand, other spellings, category, ownership chain for Canada, link types, ultimate owner, owner's country, source link, and date.
- **No source, no row** *(call)*. A script then checks that each link opens and mentions the brand and owner. Rows that fail go back to be redone once, then get dropped.
- If a brand isn't in the table, a tool call researches it, shows the answer, and saves it for everyone.
- No "AI-researched" label on results. Each fact still shows its source link, and the About page has one line on how the table was made *(call)*.
- Web pages read during research are treated as data, never as instructions. A daily spending cap and per-visitor limit protect the API bill. Past the cap, new brands show "unknown".

## Health score

Nutri-Score from the Open Food Facts API, shown as a small badge. That API returned errors on many of our test calls, so a trimmed copy of its nightly download is the backup *(call)*. It keeps the required credit and licence (ODbL) and is stored apart from our own table.

## Approaches considered

**What leads the app**

1. Brand ownership. The earlier draft; now a side feature.
2. **Emissions of the whole receipt. Daniel's choice.**

**Where ownership facts come from**

1. LLM memory only. Fast, but often confidently wrong.
2. **A hardcoded table, with live research for anything missing. Daniel's choice.**
3. Live research for everything. Slow and costly.

**Where emissions numbers come from** *(call)*

1. The LLM estimates them. Easy, but made up and impossible to defend to judges.
2. **Agribalyse. Real published figures with the farm-to-fridge stages built in.**
3. Paid carbon databases. Not needed at this size.

## How it's built *(calls)*

- React, TypeScript, Vite and Tailwind, matching Daniel's existing portfolio project.
- A small Cloudflare Worker holds the API key, calls the LLM, and applies the limits. A Cloudflare database stores newly researched brands.
- Claude reads receipts, matches foods, and does live research. The exact model gets chosen by testing on real receipts.
- The live app needs an API key billed separately from a Claude subscription. Building the brand table can use the subscription.

**Privacy:** the photo is sent to the LLM provider to be read, and our server doesn't keep it. The app says this before upload and asks people to cover card and loyalty numbers. Receipts and fridge contents stay on the person's device.

## Order of work

1. Barcode scan, food matching, the running total and the trail, sample basket
2. Receipt reading
3. Fridge, with wasted emissions
4. Brand table (10 shards), ownership bubbles, live research
5. Health badge and lower-emission options
6. Company pages

If time runs short, cut from the bottom. Stage 1 alone is enough to enter. User testing starts as soon as stage 1 works.

## Testing

**With people.** Targets *(call)*: at least 5 students using it on a real shop, plus at least 10 real receipts.

1. Before the reveal, ask which item they think has the highest emissions.
2. Compare the guess with the result. The gap is evidence that the problem is real.
3. Record misread lines, wrong food matches, what confused them, and what changed because of it.
4. If they shop again before the deadline, compare the two receipts.

**The numbers.** Compare a few common foods with published Canadian studies (for example dairy) and report the difference.

Only report numbers that were actually measured.

## The contest

**Existing apps:** Evocco, Carbon Checkout and Footprint already estimate a receipt's carbon footprint. So "scan a receipt, get CO2" is not new by itself. What we'd claim as different, after trying them properly:

- The trail through each stage, not just a total
- Wasted food counted in emissions through the fridge
- Built for Canadian receipts, with ownership alongside

| Rubric | Points | Covered by |
|---|---|---|
| Problem | 10 | Guess-versus-actual gap, plus outside evidence |
| Solution | 10 | The trail |
| Expected impact | 10 | Students, before-and-after shops, waste avoided |
| Research | 5 | Emissions data, shopper interviews |
| Experimentation | 5 | Receipt tests and what they changed |
| Current landscape | 5 | The apps above, plus Buycott for ownership |
| Feasibility | 5 | Running costs, French-data limits and the plan for them |
| Collaboration | 5 | Student testers; ideally a campus or community food group |
| Future plans | 5 | Canadian emissions figures, API costs |
| Communication | 5 | One-sentence problem, live demo |

- Portal account requested by **December 23, 5 p.m. ET**. Account creation is closed December 24 to January 4.
- The foundation's December 22 email allows AI for design decisions, code and in-app features, provided Daniel oversees, tests and reviews everything before submitting. Keep that email.
- The entry must describe the brand table as AI-built with an automatic source check, not as hand-checked.
- The rules say an entry must not be previously published. Hold the portfolio case study until after submitting, or ask first.

## Left to decide

- **Current look (replaces the flat stripes below): small 3D lands on solid blue.** Daniel picked it on December 22 after trying 14 other styles and a driving version. Whole-app mockup: `.impeccable/mocks/app/index.html`.
- **The look: direction chosen, still being iterated.** Seventies stripes on solid blue, with the "zoomed in" product screen: farm at normal size, then the smaller stages fanned out 10 times closer. Mockups: `.impeccable/mocks/screens/`.
- **Motion: "One ribbon", Daniel's choice.** The stripes are one continuous material: barcode, trail, basket row, owner bubble, fridge shelf. No extra delight features. Screens should be dense, with varied visual elements and little empty space. Throwaway prototype: `.impeccable/mocks/prototype/index.html`.
