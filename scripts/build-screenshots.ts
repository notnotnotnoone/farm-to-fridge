// Takes the README's screenshots from the demo. Usage: node scripts/build-screenshots.ts [address]
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { chromium, type Page } from 'playwright-core';

const base = process.argv[2] ?? 'https://farm-to-fridge.vercel.app';
const out = 'docs/images';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ channel: 'chrome' });
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

async function shot(page: Page, name: string, hash: string, ready: () => Promise<unknown>) {
  await page.goto(`${base}/#${hash}`);
  await ready();
  // The 3D world and the food pictures finish after the text does.
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 });
  console.log(name);
}

try {
  const page = await context.newPage();
  const see = (text: string | RegExp) => () => page.getByText(text).first().waitFor({ timeout: 30_000 });

  await shot(page, 'basket', 'demo', see('13 foods, biggest first'));
  await shot(page, 'item', 'item/peanut-butter', see('From farm to fridge'));
  await shot(page, 'fridge', 'fridge', see('Eat the chicken breast first'));

  // The walkthrough GIF. Needs ffmpeg on the path.
  const size = { width: 390, height: 844 };
  const filmed = await browser.newContext({ viewport: size, recordVideo: { dir: tmpdir(), size } });
  const film = await filmed.newPage();
  const started = Date.now();
  await film.goto(`${base}/#demo`);
  await film.getByText('13 foods, biggest first').waitFor({ timeout: 30_000 });
  await film.getByRole('img', { name: /piece of land/ }).waitFor({ timeout: 30_000 });
  await film.waitForTimeout(3000);
  await film.getByRole('button', { name: /peanut butter/i }).first().click();
  // Start the GIF three seconds before the first tap, however long loading took.
  const skip = (Date.now() - started) / 1000 - 3;
  await film.getByText('From farm to fridge').first().waitFor({ timeout: 30_000 });
  await film.waitForTimeout(4500);
  await film.getByRole('button', { name: 'Back' }).click();
  await film.waitForTimeout(1000);
  await film.getByRole('button', { name: 'Brand owners' }).click();
  await film.waitForTimeout(3500);
  await film.getByRole('button', { name: /^Fridge/ }).click();
  await film.waitForTimeout(3500);
  await filmed.close();
  const video = await film.video()!.path();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(skip), '-i', video, '-vf',
    'fps=10,scale=320:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', `${out}/walkthrough.gif`]);
  rmSync(video);
  console.log('walkthrough');
} finally {
  await browser.close();
}
