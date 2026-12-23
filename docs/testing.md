# Testing with people

Targets: at least 5 students on a real shop, and at least 10 real receipts. Only report what was measured.

## Script

1. Say: "This shows the greenhouse gas of your groceries. I'm testing the app, not you. You can stop at any time. I write down what you do and say, with a number instead of your name. Is that OK?"
2. Before they see a total, ask: "Which thing in your basket do you think has the highest emissions?" Write the guess.
3. They scan or search their items. Don't help unless they're stuck for a minute. Write where.
4. Show the basket. Write the actual highest item and what they say.
5. Ask: "Anything confusing? Would you change anything you buy?"
6. If they shop again before the deadline, compare the two baskets.

## Testers

| Tester | Date | Guessed highest | Actual highest | Items scanned / found | Confusions | Change made |
| --- | --- | --- | --- | --- | --- | --- |

## Scan log (first 10 real items, on the phone)

| Product | Read by camera? | Food it matched | Right? |
| --- | --- | --- | --- |

## Screen checks (run by Claude, December 23, 2026)

Real Chrome, headless, at 320, 390 and 1440 px wide, on every screen. No phone and no real screen reader yet.

| Check | Found | After the fix |
| --- | --- | --- |
| Sideways scrolling | None | None |
| Controls without a name, images without alt text | None | None |
| Screen changes move focus to the new heading | No | Yes |
| Foods/Owners switch height | 40 px | 44 px |
| Standalone link height | 28 px | 44 px or more |
| Laptop layout | Fixed at 800 px tall | Fills the window |
| About page on privacy | Said camera pictures are never uploaded (wrong for receipts) | Says receipt photos go to an AI service |

Load on a throttled "Slow 4G" profile (1.4 Mbit/s down, 563 ms delay, empty cache, local server with no compression): first screen 3.8 s, first number after one tap 3.9 s. Not measured on the deployed site.
