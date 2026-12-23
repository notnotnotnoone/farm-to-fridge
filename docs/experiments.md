# Experiments

## Reading receipts (run by Daniel, December 23, 2026)

| Model | Right | Wrong | Blank | Cost per receipt | Time |
| --- | --- | --- | --- | --- | --- |
| DeepSeek 4.1 Flash (low) | 79% | 2% | 18% | 0.22¢ | 17 s |
| GPT-6 Luna (low) | 79% | 6% | 15% | 0.06¢ | 9 s |
| Gemini Helium (high) | 78% | 1% | 21% | 3.35¢ | 31 s |
| Gemini Helium (medium) | 78% | 1% | 21% | 2.14¢ | 19 s |
| **GPT-6 Luna (medium), chosen** | **78%** | **2%** | **20%** | **0.09¢** | **13 s** |
| Hy4 Flash | 78% | 1% | 19% | 0.11¢ | 60 s |
| Haiku 5.5 (medium) | 73% | 10% | 20% | 0.13¢ | 8 s |
| Muse Ember 1.1 (medium) | 72% | 2% | 27% | 0.10¢ | 7 s |
| Qwen 35B A3B (low) | 63% | 1% | 34% | 0.14¢ | 18 s |

## Matching a scanned product to a food

Not measured yet. It needs the OpenRouter key.

## Our figures beside Canadian studies (December 23, 2026)

The boundaries are not identical, so this is a sense check and not a validation. Our figures are French averages (Agribalyse 3.1), in kg CO2e per kg.

| Food | Canadian figure | What it covers | Ours, nearest stages | Ours, farm to fridge |
| --- | --- | --- | --- | --- |
| Milk | 0.97 (per kg fat and protein corrected milk, 2021 data) | Farm to processor's door | 2% milk, farm: 0.93. Whole milk, farm: 1.11 | 2%: 1.27. Whole: 1.45 |
| Cheese | 5.3 (all cheese, 2006 data) | Farm to dairy plant exit | Cheddar, farm and factory: 5.66 | 6.59 |
| Butter | 7.3 (2006 data) | Farm to dairy plant exit | Farm and factory: 7.37 | 7.95 |
| Chicken | 2.2 (per kg whole eviscerated bird) | Not stated on the infographic | Breast without skin, farm: 3.75 | 5.57 |

- Milk: [Dairy Farmers of Canada, 2026 LCA summary](https://dairyfarmersofcanada.ca/sites/default/files/2026-03/2026_DFC_LCA_Executive_Summary_FINAL_WEB_2.pdf)
- Cheese and butter: [Vergé and others, 2013](https://publications.polymtl.ca/3424/1/2013_Verge_Carbon_footprint_Canadian_dairy_products_ensemble.pdf). Its abstract says 730 for butter; its own results give 7.3.
- Chicken: [Chicken Farmers of Canada, 2025](https://www.chickenfarmers.ca/wp-content/uploads/2025/11/CFC-LCA-and-Sustainability-Infographic-2025-English-1.pdf). Not comparable as it stands: a whole bird against breast meat.
