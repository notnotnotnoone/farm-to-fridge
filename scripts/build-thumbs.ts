// Draws a small picture of every food into public/thumbs. Run again after changing a food's look or model.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { sep } from 'node:path';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import type { Food } from '../shared/types.ts';

const OUT = 'public/thumbs';
const { foods } = JSON.parse(readFileSync('public/data/foods.json', 'utf8')) as { foods: Food[] };
const server = await createServer({ configFile: 'app/vite.config.ts', server: { port: 5199 }, logLevel: 'error' });
await server.listen();
const context = await chromium.launchPersistentContext('C:/Users/Linqi/ChromeHeadless/Daniel', {
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
try {
  const page = await context.newPage();
  await page.route('**/draw', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }));
  await page.goto('http://localhost:5199/draw');
  const script = `/@fs/${process.cwd().split(sep).join('/')}/scripts/draw-thumb.ts`;
  const pictures = await page.evaluate(async ([from, list]) => {
    const { drawThumb } = (await import(from)) as { drawThumb: (food: Food) => string };
    return list.map((food) => [food.id, drawThumb(food).split(',')[1]!] as const);
  }, [script, foods] as const);
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  let bytes = 0;
  for (const [id, data] of pictures) {
    const file = Buffer.from(data, 'base64');
    bytes += file.length;
    writeFileSync(`${OUT}/${id}.webp`, file);
  }
  console.log(`${pictures.length} pictures, ${Math.round(bytes / 1024)} kB`);
} finally {
  await context.close();
  await server.close();
}
