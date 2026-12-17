// CrazyGames upload: one self-contained index.html (JS, CSS, fonts and mesh data inlined), zipped alone.
// Run after `vite build`:  npm run build:cg   →  crazygames/oopsie-assassin.zip
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const out = join(root, 'dist-cg');
const zipPath = join(root, 'crazygames', 'oopsie-assassin.zip');

let html = readFileSync(join(dist, 'index.html'), 'utf8');
const assets = readdirSync(join(dist, 'assets'));
const jsName = assets.find(f => /^main-.*\.js$/.test(f));
const cssName = assets.find(f => /^main-.*\.css$/.test(f));
if (!jsName || !cssName) throw new Error('run vite build first');

// CSS with the two fonts as data URIs
let css = readFileSync(join(dist, 'assets', cssName), 'utf8');
css = css.replace(/url\((['"]?)\.\.\/fonts\/([\w.-]+\.woff2)\1\)/g, (_, q, f) =>
  `url(data:font/woff2;base64,${readFileSync(join(root, 'public', 'fonts', f)).toString('base64')})`);
if (/url\((?!data:)/.test(css)) throw new Error('CSS still references an external file');

// JS: must not close its own <script> element
let js = readFileSync(join(dist, 'assets', jsName), 'utf8');
if (/<\/script/i.test(js)) js = js.replace(/<\/script/gi, '<\\/script');
if (/<!--/.test(js)) js = js.replace(/<!--/g, '<\\!--');

// meshes: gzip + base64 inside a non-executed script element; the loader inflates them with DecompressionStream
const bin = readFileSync(join(dist, 'assets', 'sculpts.bin'));
const manifest = JSON.parse(readFileSync(join(dist, 'assets', 'sculpts.json'), 'utf8'));
manifest.binBytes = bin.length;
const binB64 = gzipSync(bin, { level: 9 }).toString('base64');

const fontLicense = readFileSync(join(root, 'public', 'fonts', 'LICENSE-FONTS.txt'), 'utf8').replace(/--+>?/g, '-');

// function replacers: the minified JS is full of `$` patterns that string replacements would expand
html = html
  .replace(/\s*<script type="module" crossorigin src="\.\/assets\/main-[^"]+\.js"><\/script>/, '')
  .replace(/\s*<link rel="stylesheet" crossorigin href="\.\/assets\/main-[^"]+\.css">/, '')
  .replace('</head>', () => `  <style>${css}</style>\n</head>`)
  .replace('</body>', () => `  <script type="application/json" id="sculpt-manifest">${JSON.stringify(manifest).replace(/</g, "\\u003c")}</script>\n` +
    `  <script type="text/plain" id="sculpt-bin">${binB64}</script>\n` +
    `  <script type="module">${js}</script>\n</body>`)
  .replace('<!DOCTYPE html>\n', () => `<!DOCTYPE html>\n<!--\nOopsie Assassin. Fonts embedded below: Lilita One and Nunito.\n\n${fontLicense}\n-->\n`);

if (/(src|href)="\.?\/?assets\//.test(html)) throw new Error('index.html still points at ./assets');
if (!html.includes('sdk.crazygames.com/crazygames-sdk-v3.js')) throw new Error('CrazyGames SDK tag missing');

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
mkdirSync(dirname(zipPath), { recursive: true });
if (existsSync(zipPath)) rmSync(zipPath);
execFileSync('zip', ['-9', '-X', '-j', zipPath, join(out, 'index.html')], { stdio: 'inherit' });
const mb = (n) => (n / 1048576).toFixed(2) + ' MB';
console.log(`index.html ${mb(Buffer.byteLength(html))}, zip ${mb(readFileSync(zipPath).length)} → ${zipPath}`);
