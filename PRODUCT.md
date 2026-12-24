# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React, TypeScript, Vite and Tailwind, with a small Cloudflare Worker and database. Approved by Daniel on 2026-12-22.

## Users

**Primary:** students and young adults in Canada buying their own groceries, often for the first time. They are standing in a store aisle with a phone in one hand and a product in the other.

**Job:** see what this product, and the whole basket so far, costs in emissions, quickly enough to matter before it goes in the basket.

**Also evaluating it:** Ingenious+ judges and portfolio visitors, usually on a laptop with no groceries nearby. They need a demo that shows every feature with sample food, without a guided tour.

## Product Purpose

Farm to Fridge shows the total emissions of a grocery shop, traced from the farm to the fridge. You can see what groceries cost in dollars, but not what they cost the planet.

Success by January 13, 2027 (noon ET): a working app tested by real people on real groceries, entered in Ingenious+, and usable as a portfolio piece.

## Positioning

The total comes split into the stages food actually goes through: farm, factory, packaging, transport, store, home. Food later thrown out of the fridge counts as wasted emissions, not just wasted money.

Scanning a receipt for a carbon total is not new. Evocco, Carbon Checkout and Footprint already do it, so that is never the claim.

## Operating Context

- **In the aisle (leads):** scan a barcode, see the product's emissions, add it to the basket, watch the running total.
- **After the shop:** photograph the receipt to add anything that wasn't scanned.
- **At home:** the fridge fills from the basket and shows what to eat first.
- Store conditions: one hand free, patchy signal, bright overhead light, people waiting behind you.
- Items without barcodes, such as loose produce, are added by search or from the receipt.

## Capabilities and Constraints

- Emissions figures come from Agribalyse: about 2,450 foods, French averages, kg CO2e per kg, split by stage.
- The LLM matches items to foods. It never supplies an emissions number.
- Totals are estimates, are rounded, and say "about". Items that can't be matched are counted and shown as not included.
- Show facts, not verdicts. No overall score of our own.
- Side features: who owns the brand (3,000-brand AI-built table, live research for missing brands) and a small Nutri-Score badge from Open Food Facts.
- Every ownership fact shows its source link.
- No accounts. Baskets, receipts and fridge contents stay on the device.
- Receipt photos go to the LLM provider to be read and are not kept by our server.

**Undecided:** whether the name is final, and which everyday comparison to use for the total.

## Brand Commitments

Working name: Farm to Fridge. No logo, colours or existing assets.

## Evidence on Hand

- Real Agribalyse figures for three products: 560 g Eggo waffles 1.4 kg CO2e, 1 kg Kraft peanut butter 4.1 kg, 400 g Nutella 3.6 kg. Total about 9.1 kg: farm 6.1, factory 0.7, packaging 1.3, transport 0.6, store 0.1, home 0.3.
- Full design: `docs/superpowers/specs/2026-12-22-farm-to-fridge-design.md`
- **Not available, do not invent:** user testimonials, test results, user counts, emissions saved, accuracy rates.

## Product Principles

1. The basket total is the main thing. Ownership and health support it.
2. Every number can be traced to a source.
3. Say what isn't known.
4. Show, don't scold.
5. An answer in the aisle has to arrive before the shopper gives up on it.
