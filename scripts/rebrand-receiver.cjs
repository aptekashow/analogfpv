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

// Keep decoder algorithms untouched; expose existing decoder statistics in AnalogFPV diagnostics.
const debugFile = path.join(app, 'src', 'Debug.svelte');
let debugSource = fs.readFileSync(debugFile, 'utf8');
const stateLine = "`state ${app.state}  open ${s.open}  usb3 ${s.usb3}  chip ${s.chip}  rx ${s.rx_state ?? ''} ${s.rx_error ?? ''}\\n` +";
const diagnosticLines = [
  stateLine,
  "      `USB link ${s.usb3 ? 'USB 3 / SuperSpeed' : 'USB 2 / High-Speed'}  unstable ${s.usb_unstable ? 'YES' : 'no'}  restarts ${s.restarts ?? 0}  reopens ${s.reopens ?? 0}\\n` +",
  "      `Antenna paths ${s.antennas ?? '-'}  SNR A/B ${s.ant_snr_db?.[0]?.toFixed?.(1) ?? '-'} / ${s.ant_snr_db?.[1]?.toFixed?.(1) ?? '-'} dB  active ${s.ant_active == null ? '-' : (s.ant_active === 0 ? 'A' : 'B')}\\n` +",
  "      `Video lock ${((s.video?.lock ?? 0) * 100).toFixed(0)}%  losses ${s.video?.losses ?? '-'}  reacquisitions ${s.video?.acquisitions ?? '-'}  rephases ${s.video?.rephases ?? '-'}  holding ${s.video?.holding ? 'YES' : 'no'}\\n` +",
  "      `Sync SNR ${s.video?.sync_snr?.toFixed?.(1) ?? '-'}  burst err ${s.video?.burst_err?.toFixed?.(3) ?? '-'} rad  level jumps ${s.video?.level_jumps ?? '-'}  coasted fields ${s.video?.fields_coasted ?? '-'}\\n` +",
  "      `Sync depth ${s.video?.depth_ref?.toFixed?.(3) ?? '-'} MHz  channel filter ${s.video?.filter_mhz?.toFixed?.(2) ?? '-'} MHz\\n` +"
].join('\n');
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
// Expose the analog decoder's existing sync/colour measurements in the receiver status JSON.
const radioFile = path.join(path.resolve(root), 'native', 'radio', 'watch_analog.cpp');
let radioSource = fs.readFileSync(radioFile, 'utf8');
const oldStatus = `    << ",\\"rephases\\":" << _vstats.rephases << ",\\"colour\\":" << (_vstats.colour ? "true" : "false") << "}";`;
const newStatus = `    << ",\\"rephases\\":" << _vstats.rephases << ",\\"colour\\":" << (_vstats.colour ? "true" : "false")
    << ",\\"sync_snr\\":" << _vstats.sync_snr << ",\\"burst_err\\":" << _vstats.burst_err
    << ",\\"level_jumps\\":" << _vstats.level_jumps << ",\\"fields_coasted\\":" << _vstats.fields_coasted
    << ",\\"depth_ref\\":" << _vstats.depth_ref << "}";`;
if (!radioSource.includes(oldStatus)) throw new Error('Could not locate analog status JSON fields; refusing an unsafe patch');
radioSource = radioSource.replace(oldStatus, newStatus);
fs.writeFileSync(radioFile, radioSource);


// Route diagnostic stream tests through the app's test lifecycle. This keeps the
// UI informed of progress, captures the final result, and restores the watched
// channel automatically when the test completes.
const appStateFile = path.join(app, 'src', 'lib', 'app.svelte.js');
let appStateSource = fs.readFileSync(appStateFile, 'utf8');
const oldTestFunction = `  function startUsbTest() {
    if (app.state !== AppState.RUNNING || testRunning) return;
    testPlan = [[1, 60], [2, 60]]; // 40 MS/s for 60 s, then 20 MS/s for 60 s
    testResults = [];
    nextTest();
  }`;
const newTestFunction = `  function startUsbTest(rateSel = null, seconds = 20) {
    if (app.state !== AppState.RUNNING || testRunning) return;
    // With no rate, retain the original full USB qualification sequence.
    testPlan = rateSel == null ? [[1, 60], [2, 60]] : [[rateSel, seconds]];
    testResults = [];
    nextTest();
  }`;
if (!appStateSource.includes(oldTestFunction)) throw new Error('Could not locate startUsbTest(); refusing an unsafe test lifecycle patch');
appStateSource = appStateSource.replace(oldTestFunction, newTestFunction);
fs.writeFileSync(appStateFile, appStateSource);

// The diagnostic buttons must use the managed test lifecycle rather than
// issuing raw commands that bypass testRunning/result capture/auto-resume.
const managedTest20 = `<button onclick={() => app.command('test 2 20')}>Test 20 MS/s 20 s</button>`;
const managedTest40 = `<button onclick={() => app.command('test 1 20')}>Test 40 MS/s 20 s</button>`;
if (!debugSource.includes(managedTest20) || !debugSource.includes(managedTest40)) {
  throw new Error('Could not locate diagnostic test buttons; refusing an unsafe UI patch');
}
debugSource = debugSource
  .replace(managedTest20, `<button onclick={() => app.startUsbTest(2, 20)}>Test 20 MS/s 20 s</button>`)
  .replace(managedTest40, `<button onclick={() => app.startUsbTest(1, 20)}>Test 40 MS/s 20 s</button>`);
fs.writeFileSync(debugFile, debugSource);

console.log('Receiver UI rebranded to AnalogFPV.');
