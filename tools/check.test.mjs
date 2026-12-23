/**
 * Guard rails for spbt.pp.ua, to run after tools/release.mjs:
 *   node --test tools/check.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { ALLOWED_HOSTS, files, read, urlsIn, assetRefs, namingUnbought } from './check.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ALL = files(ROOT);
const PAGES = ALL.filter((f) => f.endsWith('.html')).sort();
const STUBS = ['en/index.html', 'en/sites/index.html', 'sites/index.html'];
const ORIGIN = 'https://spbt.pp.ua';
const main = read(ROOT, 'index.html');
const meta = (name) => new RegExp(`(?:name|property)="${name}" content="([^"]*)"`).exec(main)?.[1];

test('the site has exactly its pages: the site, 404 and three old addresses', () => {
  assert.deepEqual(PAGES, ['404.html', 'index.html', ...STUBS].sort());
});

test('every page is English, with charset, viewport and a title', () => {
  for (const page of PAGES) {
    const html = read(ROOT, page);
    assert.match(html, /^<!doctype html>/i, `${page}: doctype`);
    assert.match(html, /<html lang="en"/, `${page}: lang`);
    assert.match(html, /<meta charset="utf-8">/, `${page}: charset`);
    assert.match(html, /name="viewport"/, `${page}: viewport`);
    assert.equal([...html.matchAll(/<title>[^<]+<\/title>/g)].length, 1, `${page}: one title`);
    assert.doesNotMatch(html, /\p{Script=Cyrillic}/u, `${page}: page text is English only`);
  }
});

test('the page is indexable and identifies itself as bytaiyo', () => {
  assert.doesNotMatch(main, /noindex/, 'the local build was released instead of --site');
  assert.ok(main.includes(`rel="canonical" href="${ORIGIN}/"`));
  assert.equal(meta('og:url'), `${ORIGIN}/`);
  assert.equal(meta('og:site_name'), 'bytaiyo');
  for (const name of ['description', 'og:title', 'og:description', 'twitter:card', 'twitter:title', 'twitter:image']) {
    assert.ok(meta(name), `no ${name}`);
  }
  assert.ok(meta('description').length >= 40, 'thin description');
  assert.equal([...main.matchAll(/<h1[\s>]/g)].length, 1, 'one h1');
  const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(main)[1]);
  assert.deepEqual([ld.name, ld.alternateName, ld.url], ['bytaiyo', 'SPBT', `${ORIGIN}/`]);
  assert.equal(ld['@id'], `${ORIGIN}/#org`, 'ftl.if.ua and the portfolio point at this id');
});

test('the preview image is 1200×630 and its address follows its content', () => {
  const png = readFileSync(join(ROOT, 'assets/img/og.png'));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.ok(png.length <= 900_000, `og.png is ${Math.round(png.length / 1024)}KB`);
  const hash = createHash('sha256').update(png).digest('hex').slice(0, 10);
  for (const name of ['og:image', 'twitter:image']) assert.equal(meta(name), `${ORIGIN}/assets/img/og.png?v=${hash}`);
});

test('every old address leads to / at once and says / is canonical', () => {
  for (const page of STUBS) {
    const html = read(ROOT, page);
    assert.match(html, /http-equiv="refresh" content="0; url=\/"/, `${page}: no refresh`);
    assert.match(html, /location\.replace\('\/' \+ location\.search \+ location\.hash\)/, `${page}: no redirect`);
    assert.ok(html.includes(`rel="canonical" href="${ORIGIN}/"`), `${page}: canonical`);
    assert.doesNotMatch(html, /noindex/, `${page}: noindex would fight the canonical`);
  }
});

test('every referenced asset exists, and no built asset is left over', () => {
  const used = new Set();
  for (const page of PAGES) {
    for (const ref of assetRefs(read(ROOT, page))) {
      assert.ok(existsSync(join(ROOT, ref)), `${page}: dead reference ${ref}`);
      used.add(ref.slice(1));
    }
  }
  for (const file of ALL.filter((f) => f.startsWith('assets/'))) assert.ok(used.has(file), `${file} is used by nothing`);
});

test('asset names carry the hash of their content', () => {
  for (const file of ALL.filter((f) => /^assets\/[^/]+$/.test(f))) {
    const hash = createHash('sha256').update(readFileSync(join(ROOT, file))).digest('hex').slice(0, 10);
    assert.ok(file.includes(`.${hash}.`), `${file}: content hash is ${hash}`);
  }
});

test('the page stays light: nothing embedded, fonts preloaded, images in budget', () => {
  assert.doesNotMatch(main, /base64,[A-Za-z0-9+/]{2000}/);
  assert.ok(Buffer.byteLength(main) <= 200_000, 'index.html over 200KB');
  const fonts = ALL.filter((f) => f.endsWith('.woff2'));
  assert.ok(fonts.length >= 2);
  for (const font of fonts) assert.ok(main.includes(`rel="preload" href="/${font}" as="font"`), `${font} is not preloaded`);
  let total = 0;
  for (const file of ALL.filter((f) => f.endsWith('.webp'))) {
    const { size } = statSync(join(ROOT, file));
    assert.ok(size <= 300_000, `${file} is over 300KB`);
    total += size;
  }
  assert.ok(total <= 1_500_000, `photos total ${Math.round(total / 1024)}KB`);
});

test('every external host is on the allow list', () => {
  for (const file of [...PAGES, 'llms.txt']) {
    for (const url of urlsIn(read(ROOT, file))) {
      assert.ok(ALLOWED_HOSTS.includes(new URL(url).host), `${file}: ${url}`);
    }
  }
});

test('every new tab is opened with rel="noopener"', () => {
  for (const page of PAGES) {
    for (const tag of read(ROOT, page).match(/<a\b[^>]*>/g) ?? []) {
      if (tag.includes('target="_blank"')) assert.match(tag, /rel="[^"]*noopener/, `${page}: ${tag}`);
    }
  }
});

/* #contact is linked from taiyo.is-a.dev. */
test('every in-page anchor exists, and so do the ones other sites use', () => {
  const ids = new Set([...main.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, hash] of main.matchAll(/<a\b[^>]*href="#([^"]+)"/g)) assert.ok(ids.has(hash), `#${hash}`);
  assert.ok(ids.has('contact'), '#contact');
});

test('llms.txt says what the page says', () => {
  const text = read(ROOT, 'llms.txt');
  const projects = [...text.matchAll(/^- \[([^\]]+)\]\([^)]+\): (.+)$/gm)];
  assert.ok(projects.length >= 5);
  for (const [, name, line] of projects) {
    assert.ok(main.includes(`>${name}</a>: ${line}</li>`), `${name}: "${line}" is not the page's line`);
  }
  for (const price of text.match(/\$\d+-\d+/g)) assert.ok(main.replace(/<[^>]+>/g, '').includes(price), `${price} is not on the page`);
});

test('crawler files, domain and the IndexNow key are in place', () => {
  assert.deepEqual(readFileSync(join(ROOT, 'CNAME')), Buffer.from('spbt.pp.ua\n'), 'CNAME, no BOM');
  assert.ok(existsSync(join(ROOT, '.nojekyll')));
  const key = 'a0676e6caf9a34d78402fb635728f714';
  assert.equal(read(ROOT, `${key}.txt`).trim(), key);
  assert.ok(read(ROOT, 'robots.txt').includes(`Sitemap: ${ORIGIN}/sitemap.xml`));
  assert.deepEqual([...read(ROOT, 'sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]), [`${ORIGIN}/`]);
  assert.match(read(ROOT, '404.html'), /name="robots" content="noindex"/);
});

test('no published file names the domain that is not bought yet', () => {
  assert.deepEqual(namingUnbought(ROOT), []);
});
