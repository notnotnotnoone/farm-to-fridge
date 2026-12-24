// Drives the built app in real Chrome. Usage: node scripts/smoke-ui.ts <address> [screenshot.png]
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const shot = process.argv[3];
const context = await chromium.launchPersistentContext('C:\\Users\\Linqi\\ChromeHeadless\\Daniel', {
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  viewport: { width: 390, height: 844 },
  args: process.argv.includes('--no-webgl') ? ['--disable-webgl'] : [],
});
const errors: string[] = [];
try {
  const page = await context.newPage();
  // The faked 503 replies are expected.
  page.on('console', (m) => void (m.type() === 'error' && !m.text().includes('503') && errors.push(m.text())));
  page.on('pageerror', (e) => void errors.push(e.message));
  await page.goto(base);
  await page.evaluate('localStorage.clear()');
  await page.reload();
  const see = (text: string | RegExp) => page.getByText(text).first().waitFor({ timeout: 5000 });
  await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 5000 });

  await page.getByRole('button', { name: 'Try a sample basket' }).click();
  await see('9 foods, biggest first');
  await see('peanut butter');
  await page.reload();
  await see('9 foods, biggest first');
  const gl = !process.argv.includes('--no-webgl');
  const picture = page.getByRole('img', { name: /piece of land/ });
  if (gl) await picture.waitFor({ timeout: 20_000 });
  if (shot) await page.screenshot({ path: shot.replace('.png', '-basket.png') });
  await page.getByRole('button', { name: /Peanut butter|peanut butter/ }).first().click();
  await see('From farm to fridge');
  if (gl) await page.getByRole('img', { name: /from farm to fridge/ }).waitFor({ timeout: 20_000 });
  if (shot) await page.screenshot({ path: shot.replace('.png', '-item.png') });

  await page.goto(base + '/#add');
  await page.getByRole('button', { name: 'How the numbers work' }).click();
  await see('Real averages, added up');
  await page.getByRole('button', { name: 'Back' }).click();
  const [code, row] = Object.entries(JSON.parse(readFileSync('public/data/products/000.json', 'utf8')) as Record<string, [string]>)[0]!;
  await page.getByLabel('Search foods, or type a barcode').fill(code);
  await page.getByRole('button', { name: 'Look up' }).click();
  await page.getByRole('heading', { name: row[0] }).waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Scan a barcode' }).click();
  await see('No camera here. Type the number under the bars instead.');

  await page.goto(base + '/#receipt');
  const png = Buffer.from((await page.evaluate("(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 60; c.getContext('2d').fillRect(5, 5, 20, 2); return c.toDataURL('image/png') })()") as string).split(',')[1]!, 'base64');
  await page.route('**/api/receipt', (route) => route.fulfill({ status: 503, json: { error: 'ai-off' } }));
  await page.setInputFiles('input[type=file]', { name: 'r.png', mimeType: 'image/png', buffer: png });
  await see(/isn't available right now/);
  const line = { brand: null, closest: false, unsure: false, price: 3, gramsFrom: 'receipt', grams: 600 };
  await page.route('**/api/receipt', (route) => route.fulfill({ json: { lines: [
    { ...line, raw: 'GALA APPLES', name: 'Apples', foodId: 'apples' },
    { ...line, raw: 'ORG CRRTS', name: 'Organic carrots', foodId: null, unsure: true },
  ] } }));
  await page.setInputFiles('input[type=file]', { name: 'r.png', mimeType: 'image/png', buffer: png });
  await see('Which food is this?');
  await page.getByRole('button', { name: 'carrots', exact: true }).click();
  if (shot) await page.screenshot({ path: shot.replace('.png', '-receipt.png') });
  await page.getByRole('button', { name: /^Add \d/ }).click();
  await see(/foods, biggest first/);
  await page.unroute('**/api/receipt');

  // Moving to the fridge clears the basket, so it can be taken back.
  await page.getByRole('button', { name: 'Move to fridge' }).click();
  await page.getByRole('button', { name: 'Undo' }).click();
  await see(/foods, biggest first/);
  await page.getByRole('button', { name: 'Empty the basket' }).click();
  await see('Add your first food');
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Move to fridge' }).click();
  await see('Tossed so far');
  await page.getByRole('button', { name: /^Tossed the/ }).first().click();
  await see(/These emissions happened/);
  if (gl) await page.getByRole('img', { name: /fridge/ }).waitFor({ timeout: 20_000 });
  if (shot) await page.screenshot({ path: shot.replace('.png', '-fridge.png') });
  await page.route('**/api/meals', (route) => route.fulfill({ status: 503, json: { error: 'ai-off' } }));
  await page.getByRole('button', { name: 'Suggest a meal' }).click();
  await see('Meal ideas are switched off right now.');
  await page.route('**/api/meals', (route) => route.fulfill({ json: { meal: { title: 'Fruit toast', uses: ['bananas'], steps: ['Slice the banana.'] } } }));
  await page.getByRole('button', { name: 'Suggest a meal' }).click();
  await see('AI suggestion');
  await see('Slice the banana.');

  await page.goto(`${base}/#add`);
  await page.getByRole('button', { name: /sample/i }).click();
  await page.goto(`${base}/#owners`);
  await see(/four owners/);
  await see('Eggo, owned by Kellanova');
  if (gl) await page.getByRole('img', { name: /tower/ }).waitFor({ timeout: 20_000 });
  if (shot) await page.screenshot({ path: shot.replace('.png', '-owners.png'), fullPage: true });

  await page.locator('#panel').getByRole('button', { name: /^Nestlé/ }).click();
  await see('1 step from Nestlé');
  await see(/Ranked .*of 346/);
  await see('CC BY 4.0');
  await page.goto(`${base}/#farm/chocolate-hazelnut-spread`);
  await see('Three crops, one jar');
  await page.goto(`${base}/#compare/chocolate-hazelnut-spread`);
  await see('For one slice of toast');
  await page.goto(`${base}/#item/peanut-butter`);
  await see('Lower CO2e options');
  if (shot) await page.screenshot({ path: shot.replace('.png', '-item.png'), fullPage: true });

  // A brand nobody checked is labelled as a guess.
  await page.evaluate("localStorage.setItem('ftf.v1', localStorage.getItem('ftf.v1').replace('\"brand\":\"Kit Kat\"', '\"brand\":\"Natrel\"'))");
  await page.goto(`${base}/#owners`);
  await page.reload();
  await see('AI guess');

  // A screen reader is told about a new screen, targets are thumb sized, and the laptop panel fills the window.
  await page.goto(`${base}/#add`);
  await page.getByRole('button', { name: 'Basket', exact: true }).click();
  await page.waitForFunction("document.activeElement?.tagName === 'H1'", undefined, { timeout: 5000 });
  const height = async (role: 'button' | 'link', name: string) => Math.round((await page.getByRole(role, { name }).first().boundingBox())!.height);
  if ((await height('button', 'Owners')) < 44) errors.push('Owners toggle is under 44px');
  await page.goto(`${base}/#about`);
  if ((await height('link', 'US EPA')) < 44) errors.push('About links are under 44px');
  await see('A receipt photo is sent to an AI service to be read');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${base}/#basket`);
  await page.getByRole('heading', { level: 1 }).waitFor();
  const panel = (await page.locator('#panel').boundingBox())!;
  if (panel.y + panel.height < 899) errors.push('laptop panel stops short of the bottom');
  await page.setViewportSize({ width: 390, height: 844 });

  // A scanner that fails to download, or a screen that crashes, never leaves a white page.
  const weak = await context.newPage();
  await weak.route('**/assets/Scanner-*.js', (route) => route.abort());
  await weak.goto(`${base}/#add`);
  await weak.getByRole('button', { name: 'Scan a barcode' }).click();
  await weak.getByText('No camera here. Type the number').waitFor({ timeout: 5000 });
  await weak.getByLabel('Search foods, or type a barcode').waitFor({ timeout: 5000 });
  const broken = await context.newPage();
  await broken.addInitScript("Number.prototype.toFixed = () => { throw new Error('forced') }");
  await broken.goto(`${base}/#basket`);
  await broken.getByText('Something went wrong').waitFor({ timeout: 5000 });
  await broken.getByRole('button', { name: 'Start again' }).waitFor({ timeout: 5000 });

  if (shot) await page.screenshot({ path: shot, fullPage: true });
} finally {
  await context.close();
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('ui ok');
