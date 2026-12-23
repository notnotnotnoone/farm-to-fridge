// Drives the built app in real Chrome. Usage: node scripts/smoke-ui.ts <address> [screenshot.png]
import { chromium } from 'playwright-core';

const base = process.argv[2] ?? 'http://127.0.0.1:8787';
const shot = process.argv[3];
const context = await chromium.launchPersistentContext('C:\\Users\\Linqi\\ChromeHeadless\\Daniel', {
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  viewport: { width: 390, height: 844 },
});
const errors: string[] = [];
try {
  const page = await context.newPage();
  page.on('console', (m) => void (m.type() === 'error' && errors.push(m.text())));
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

  if (shot) await page.screenshot({ path: shot, fullPage: true });
} finally {
  await context.close();
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log('ui ok');
