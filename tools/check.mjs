import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** Hosts the site is allowed to point at. Anything else is a bug. */
export const ALLOWED_HOSTS = [
  'spbt.pp.ua', 'tano.pp.ua', 'ftl.if.ua', 'if7g.pp.ua', 'taiyo.is-a.dev',
  'github.com', 'discord.com', 't.me',
  'www.w3.org',   /* inline SVG xmlns */
  'schema.org',   /* JSON-LD @context namespace only; never fetched */
];

/** Not pages of the site. */
const SKIP = new Set(['.git', 'node_modules', 'docs', 'tools', 'scratch']);

export function files(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) files(root, full, out);
    else out.push(relative(root, full).split(sep).join('/'));
  }
  return out;
}

export const read = (root, file) => readFileSync(join(root, file), 'utf8');

/** Absolute http(s) URLs anywhere in a file, script included. */
export const urlsIn = (text) => [...text.matchAll(/https?:\/\/[^\s"'`()<>,;\]\\]+/gi)].map((m) => m[0]);

/** Every /assets/… path a page names, in an attribute, in CSS url() or in the script. */
export const assetRefs = (text) => [...text.replaceAll('https://spbt.pp.ua/', '"/').matchAll(/(?<![\w.])\/assets\/[\w./-]+\.\w+/g)].map((m) => m[0]);

/** The brand is written without a domain ending until that domain is bought. Spelled in
    two parts because this file is served too. */
export const UNBOUGHT = new RegExp(['bytaiyo', 'dev'].join('\\.'), 'i');

/** Every file Pages serves (tools/ and README.md too) that names the unbought domain. */
export function namingUnbought(root, dir = root, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === '.git' || name === 'node_modules') continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) namingUnbought(root, full, out);
    else if (!/\.(png|webp|woff2)$/.test(name) && UNBOUGHT.test(readFileSync(full, 'utf8'))) out.push(relative(root, full).split(sep).join('/'));
  }
  return out;
}

// node tools/check.mjs → fails if a published file names it
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const bad = namingUnbought(fileURLToPath(new URL('..', import.meta.url)));
  if (bad.length) { console.error(`the unbought domain is named in: ${bad.join(', ')}`); process.exit(1); }
  console.log('ok');
}
