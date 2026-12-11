const { createHash } = require('node:crypto');
const { readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const assets = ['style.css', 'plan.js', 'page.js'];
const hash = createHash('sha256');
for (const asset of assets) {
  // Make the release version consistent in Windows and Linux checkouts.
  const source = readFileSync(join(__dirname, asset), 'utf8').replace(/\r\n/g, '\n');
  hash.update(asset).update('\0').update(source).update('\0');
}
const version = hash.digest('hex').slice(0, 12);
const indexPath = join(__dirname, 'index.html');
const original = readFileSync(indexPath, 'utf8');
let updated = original;
for (const asset of assets) {
  const filename = asset.replace('.', '\\.');
  const link = new RegExp(`((?:href|src)="${filename})(?:\\?v=[a-f0-9]+)?"`);
  if (!link.test(updated)) throw new Error(`Missing asset reference for ${asset}`);
  updated = updated.replace(link, (_, path) => `${path}?v=${version}"`);
}

if (updated !== original) {
  if (process.argv.includes('--check')) {
    console.error('Asset versions are stale. Run node version-assets.js.');
    process.exitCode = 1;
  } else {
    writeFileSync(indexPath, updated);
  }
}
