const fs = require('node:fs');
const path = require('node:path');

const root = process.argv[2];
if (!root) throw new Error('Usage: node rebrand-receiver.cjs <kepyur-checkout>');
const app = path.join(path.resolve(root), 'web', 'app');

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (/\.(svelte|html|webmanifest)$/.test(entry.name)) {
      const before = fs.readFileSync(file, 'utf8');
      const after = before
        .replace(/Kepyur/g, 'AnalogFPV')
        .replace(/kepyur/g, 'AnalogFPV');
      if (after !== before) fs.writeFileSync(file, after);
    }
  }
}

walk(path.join(app, 'src'));
for (const file of ['index.html', 'public/manifest.webmanifest']) {
  const full = path.join(app, file);
  const before = fs.readFileSync(full, 'utf8');
  const after = before
    .replace(/Kepyur/g, 'AnalogFPV')
    .replace(/kepyur/g, 'AnalogFPV');
  if (after !== before) fs.writeFileSync(full, after);
}
console.log('Receiver UI rebranded to AnalogFPV.');
