// Regenerates the parts of the shell that must be right before any JavaScript
// runs, from app/config.js. Run this after changing PRODUCT there:
//
//     node tools/make-manifest.mjs
//
// Everything else (header wordmark, share card, install prompt, About) reads
// the name at runtime, so it needs no build step.

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PRODUCT } from '../app/config.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const manifestPath = join(root, 'manifest.webmanifest');
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
manifest.name = PRODUCT.name;
manifest.short_name = PRODUCT.name;
manifest.description = PRODUCT.taglines.en;
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 4)}\n`);

const indexPath = join(root, 'index.html');
let html = readFileSync(indexPath, 'utf8');
html = html.replace(/<title>[^<]*<\/title>/, `<title>${PRODUCT.name}</title>`);
html = html.replace(/(<meta name="apple-mobile-web-app-title" content=")[^"]*(")/, `$1${PRODUCT.name}$2`);
html = html.replace(/(<meta name="description" content=")[^"]*(")/, `$1${PRODUCT.taglines.en}$2`);
writeFileSync(indexPath, html);

console.log(`Synced "${PRODUCT.name}" into manifest.webmanifest and index.html`);
