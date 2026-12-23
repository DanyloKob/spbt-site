// node tools/release.mjs <dist> [--no-og]  → puts a `node build.mjs --site` build into the repo root
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { shootOg, stampOg } from './og.mjs';
import { UNBOUGHT } from './check.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const HASHED = /\.[0-9a-f]{10}\.\w+$/;
const args = process.argv.slice(2);
const dist = args.find((a) => !a.startsWith('--'));
const fail = (why) => { console.error(`release: ${why}`); process.exit(1); };

if (!dist) fail('usage: node tools/release.mjs <dist> [--no-og]');
if (!existsSync(join(dist, 'index.html')) || !existsSync(join(dist, 'assets'))) fail(`${resolve(dist)} is not a --site build`);
const html = readFileSync(join(dist, 'index.html'), 'utf8');
if (/name="robots" content="noindex"/.test(html) || !html.includes('rel="canonical" href="https://spbt.pp.ua/"')) fail('dist/index.html is the local build, not --site');
if (UNBOUGHT.test(html)) fail('dist/index.html names the domain that is not bought yet; fix src/ and build again');
const assets = readdirSync(join(dist, 'assets'));
for (const [, name] of html.matchAll(/\/assets\/([\w.-]+\.[0-9a-f]{10}\.\w+)/g)) if (!assets.includes(name)) fail(`dist lacks assets/${name}`);

for (const name of readdirSync(join(ROOT, 'assets'))) if (HASHED.test(name)) rmSync(join(ROOT, 'assets', name));
cpSync(join(dist, 'assets'), join(ROOT, 'assets'), { recursive: true });
writeFileSync(join(ROOT, 'index.html'), html);

const patch = (file, from, to) => writeFileSync(join(ROOT, file), readFileSync(join(ROOT, file), 'utf8').replace(from, to));
const font = assets.find((n) => n.startsWith('unbounded-'));
if (font) patch('404.html', /\/assets\/unbounded-[\w.-]+\.woff2/, `/assets/${font}`);
patch('sitemap.xml', /<lastmod>[^<]*<\/lastmod>/, `<lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>`);

if (args.includes('--no-og')) stampOg(); else await shootOg();
console.log(`released ${assets.length} assets and index.html into ${ROOT}`);
