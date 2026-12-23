// node tools/og.mjs [beat:part]  → assets/img/og.png, a 1200×630 shot of the released page
// beat:part is a scroll position of the film, e.g. hit:0.9 (the word and the first cracks) or read0:0.3 (the first project).
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { serve } from './serve.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PLAYWRIGHT = process.env.PLAYWRIGHT ?? '/home/dankob/.dev-browser/node_modules/playwright-core/index.mjs';

export async function shootOg(at = 'hit:0.9') {
  const { chromium } = await import(PLAYWRIGHT);
  const server = await serve(0);
  const browser = await chromium.launch({
    executablePath: process.env.CHROME ?? '/opt/google/chrome/chrome',
    args: ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    await page.goto(`http://127.0.0.1:${server.address().port}/?debug`, { waitUntil: 'networkidle' });
    await page.waitForSelector('canvas.ready', { timeout: 10000 });
    await page.addStyleTag({ content: 'header,#visit,#info{display:none!important}' });
    const [beat, part] = at.split(':');
    await page.evaluate(([beat, part]) => {
      const b = window.film.T.at[beat];
      if (!b) throw new Error(`no beat "${beat}": ${Object.keys(window.film.T.at).join(' ')}`);
      scrollTo(0, b[0] + b[1] * part);
    }, [beat, Number(part)]);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${ROOT}assets/img/og.png` });
  } finally {
    await browser.close();
    server.close();
  }
  stampOg();
}

/** Social sites cache a preview by its URL; the path stays, the query follows the content. */
export function stampOg() {
  const hash = createHash('sha256').update(readFileSync(`${ROOT}assets/img/og.png`)).digest('hex').slice(0, 10);
  const file = `${ROOT}index.html`;
  writeFileSync(file, readFileSync(file, 'utf8').replace(/(\/assets\/img\/og\.png)(\?v=\w+)?(?=")/g, `$1?v=${hash}`));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await shootOg(process.argv[2]);
  console.log('assets/img/og.png written');
}
