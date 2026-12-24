// Draws the demo's made-up receipt into public/demo/receipt.jpg. Run again after changing its lines in app/src/demo.ts.
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import type { ReceiptLine } from '../shared/receipt.ts';

const server = await createServer({ configFile: 'app/vite.config.ts', logLevel: 'error', server: { middlewareMode: true } });
const { SAVED_RECEIPT } = (await server.ssrLoadModule('/src/demo.ts')) as { SAVED_RECEIPT: ReceiptLine[] };
await server.close();

// Things a reader has to leave out.
const OTHER: [string, number][] = [['PAPER BAG', 0.25], ['TOOTHPASTE 100ML', 3.49]];
const row = (name: string, price: number) => `<p><span>${name}</span><span>${price.toFixed(2)}</span></p>`;
const sum = (prices: number[]) => prices.reduce((a, b) => a + b, 0);
const taxed = sum(OTHER.map(([, price]) => price));
const subtotal = sum(SAVED_RECEIPT.map((l) => l.price ?? 0)) + taxed;
const tax = Math.round(taxed * 13) / 100;

const html = `<!doctype html><meta charset="utf-8"><style>
*{margin:0;box-sizing:border-box}body{width:720px;height:1510px;background:#fdfcf8;color:#23232b;font:700 30px/1.5 "Courier New",monospace;padding:56px 48px}
h1{font-size:46px;line-height:1.1;text-align:center}.c{text-align:center;display:block}p{display:flex;justify-content:space-between}hr{border:0;border-top:4px dashed #23232b;margin:20px 0}.t{font-size:40px}
</style><h1>SAMPLE GROCER</h1><p class="c">NOT A REAL STORE</p><hr>
${SAVED_RECEIPT.map((l) => row(l.raw, l.price ?? 0)).join('')}${OTHER.map(([name, price]) => row(name, price)).join('')}<hr>
${row('SUBTOTAL', subtotal)}${row('HST 13%', tax)}<div class="t">${row('TOTAL', subtotal + tax)}</div><hr><p class="c">MADE UP FOR A DEMO</p>`;

mkdirSync('public/demo', { recursive: true });
const context = await chromium.launchPersistentContext('C:/Users/Linqi/ChromeHeadless/Daniel', {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, viewport: { width: 720, height: 1510 },
});
try {
  const page = await context.newPage();
  await page.setContent(html);
  await page.screenshot({ path: 'public/demo/receipt.jpg', type: 'jpeg', quality: 82 });
} finally {
  await context.close();
}
