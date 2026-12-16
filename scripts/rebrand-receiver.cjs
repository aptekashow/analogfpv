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

// Keep the upstream decoder untouched; expose its existing receiver telemetry in AnalogFPV diagnostics.
const debugFile = path.join(app, 'src', 'Debug.svelte');
let debugSource = fs.readFileSync(debugFile, 'utf8');
const stateLine = "`state ${app.state}  open ${s.open}  usb3 ${s.usb3}  chip ${s.chip}  rx ${s.rx_state ?? ''} ${s.rx_error ?? ''}\\n` +";
const diagnosticLines = [
  stateLine,
  "      `USB link ${s.usb3 ? 'USB 3 / SuperSpeed' : 'USB 2 / High-Speed'}  unstable ${s.usb_unstable ? 'YES' : 'no'}  restarts ${s.restarts ?? 0}  reopens ${s.reopens ?? 0}\\n` +",
  "      `Antenna paths ${s.antennas ?? '-'}  SNR A/B ${s.ant_snr_db?.[0]?.toFixed?.(1) ?? '-'} / ${s.ant_snr_db?.[1]?.toFixed?.(1) ?? '-'} dB  active ${s.ant_active == null ? '-' : (s.ant_active === 0 ? 'A' : 'B')}\\n` +",
  "      `Video lock ${((s.video?.lock ?? 0) * 100).toFixed(0)}%  losses ${s.video?.losses ?? '-'}  reacquisitions ${s.video?.acquisitions ?? '-'}  rephases ${s.video?.rephases ?? '-'}  holding ${s.video?.holding ? 'YES' : 'no'}\\n` +"
].join('\\n');
if (!debugSource.includes(stateLine)) throw new Error('Could not locate upstream Debug.svelte status line; refusing an unsafe patch');
debugSource = debugSource.replace(stateLine, diagnosticLines);
fs.writeFileSync(debugFile, debugSource);

for (const file of ['index.html', 'public/manifest.webmanifest']) {
  const full = path.join(app, file);
  const before = fs.readFileSync(full, 'utf8');
  const after = before
    .replace(/Kepyur/g, 'AnalogFPV')
    .replace(/kepyur/g, 'AnalogFPV');
  if (after !== before) fs.writeFileSync(full, after);
}
console.log('Receiver UI rebranded to AnalogFPV.');
