const fs = require('node:fs');
const path = require('node:path');
module.exports = function addTuningControls(root) {
 const app = path.join(path.resolve(root), 'web', 'app');
 const edit = (rel, reps) => {
  const file = path.join(app, rel); let s = fs.readFileSync(file, 'utf8');
  for (const [a,b,label] of reps) { if (!s.includes(a)) throw new Error('Tuning controls: missing '+label+' in '+rel); s=s.replace(a,b); }
  fs.writeFileSync(file,s);
 };
 // Extend the upstream antenna selector with the hardware-supported A-only mode.
 edit('src/lib/kinds.js', [
  ["export const DIV_ONE = 0; // diversity (kp::Diversity's order)", "export const DIV_ONE = 0; // diversity (kp::Diversity's order)", "one antenna constant"]
 ]);
 edit('src/lib/app.svelte.js', [
  ["await cmd(`diversity ${prefs.diversity === 'best' ? DIV_BEST : DIV_COMBINE}`);", "await cmd(`diversity ${prefs.diversity === 'best' ? DIV_BEST : prefs.diversity === 'one' ? DIV_ONE : DIV_COMBINE}`);", "connect antenna mode"],
  ["else if (key === 'diversity') await cmd(`diversity ${v === 'best' ? DIV_BEST : DIV_COMBINE}`);", "else if (key === 'diversity') await cmd(`diversity ${v === 'best' ? DIV_BEST : v === 'one' ? DIV_ONE : DIV_COMBINE}`);", "live antenna mode"]
 ]);
 edit('src/SettingsScreen.svelte', [
  ["const modes = ['combine', 'best'];", "const modes = ['one', 'combine', 'best'];", "antenna modes"],
  ["<p>Combine adds both antennas (A and B) together: the steadiest picture through fades, more CPU. Best receives on the better one alone: less CPU.</p></div>\n        <div class=\"w200\"><Segmented options={['Combine', 'Best']} selected={Math.max(modes.indexOf(app.settings.diversity), 0)} label=\"Diversity\"", "<p>One uses antenna A only. Combine adds A and B. Best selects the stronger/cleaner path automatically.</p></div>\n        <div class=\"w300\"><Segmented options={['One · A only', 'Combine', 'Best']} selected={Math.max(modes.indexOf(app.settings.diversity), 0)} label=\"Antenna mode\"", "antenna mode selector"],
  ["  .w200 { width: 200px; flex: none; }", "  .w200 { width: 200px; flex: none; }\n  .w300 { width: 300px; flex: none; }", "antenna selector width"]
 ]);
 edit('src/lib/prefs.js', [
  ["    get comb() { return bool('comb', false); },", "    get comb() { return bool('comb', false); },\n    get gain() { const v = read('gain'); return typeof v === 'number' && (v === 999 || (v >= 0 && v <= 49)) ? v : 999; },\n    set gain(v) { write('gain', v); },\n    get strips() { return bool('strips', false); },\n    set strips(v) { write('strips', !!v); },", "gain prefs"]
 ]);
 edit('src/lib/app.svelte.js', [
  ["settings: { comb: prefs.comb, diversity: prefs.diversity, readout: prefs.readout, readoutPos: prefs.readoutPos },", "settings: { comb: prefs.comb, diversity: prefs.diversity, gain: prefs.gain, strips: prefs.strips, readout: prefs.readout, readoutPos: prefs.readoutPos },", "settings state"],
  ["      await cmd(\`comb \${prefs.comb ? 1 : 0}\`);", "      await cmd(\`comb \${prefs.comb ? 1 : 0}\`);\n      await cmd(\`gain \${prefs.gain}\`);\n      await cmd(\`strips \${prefs.strips ? 1 : 0}\`);", "connect settings"],
  ["    if (key === 'comb') await cmd(\`comb \${v ? 1 : 0}\`);\n    else if (key === 'diversity') await cmd(\`diversity \${v === 'best' ? DIV_BEST : v === 'one' ? 0 : DIV_COMBINE}\`);\n    else return;\n    // the decoder is rebuilt by a new watch (only a watch in the last status)\n    if (app.status?.watch && app.state === AppState.RUNNING) await watch(watchingHz, watchingKind);",
   "    if (key === 'comb') await cmd(\`comb \${v ? 1 : 0}\`);\n    else if (key === 'diversity') await cmd(\`diversity \${v === 'best' ? DIV_BEST : DIV_COMBINE}\`);\n    else if (key === 'gain') await cmd(\`gain \${v}\`);\n    else if (key === 'strips') { await cmd(\`strips \${v ? 1 : 0}\`); return; }\n    else return;\n    if (app.status?.watch && app.state === AppState.RUNNING) await watch(watchingHz, watchingKind);", "live settings"]
 ]);
 edit('src/SettingsScreen.svelte', [
  ["      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Colour filter</b>",
   "      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Receiver gain</b></div>\n          <p>Auto follows signal level. Disable Auto to set fixed RTL8812BU gain from 0 to 49 dB. Excessive gain can add noise or distort a strong signal.</p>\n          <div class=\"gainline\"><Toggle label=\"Automatic gain\" checked={app.settings.gain === 999} onchange={(v) => app.setPref('gain', v ? 999 : 15)} />\n            {#if app.settings.gain !== 999}<span class=\"mono\">{app.settings.gain} dB</span>{/if}</div>\n          {#if app.settings.gain !== 999}<input class=\"gain\" aria-label=\"Manual receiver gain\" type=\"range\" min=\"0\" max=\"49\" step=\"1\" value={app.settings.gain} onchange={(e) => app.setPref('gain', Number(e.currentTarget.value))} />{/if}\n        </div>\n      </div>\n      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Low-latency strips</b></div>\n          <p>Updates the picture in horizontal sections as it is decoded. Changes display delivery, not RF reception or interference.</p></div>\n        <Toggle label=\"Strips\" checked={app.settings.strips} onchange={(v) => app.setPref('strips', v)} />\n      </div>\n      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Colour filter</b>",
   "video settings UI"],
  ["  .w200 { width: 200px; flex: none; }", "  .gainline { display: flex; align-items: center; gap: 16px; margin-top: 10px; }\n  .gain { display: block; width: min(420px, 100%); margin-top: 10px; accent-color: var(--accent); }\n  .w200 { width: 200px; flex: none; }", "gain styles"]
 ]);
 const native = path.join(path.resolve(root), 'web', 'kepyur_web.cpp');
 let cpp = fs.readFileSync(native, 'utf8');
 const anchor = '    } else if (op == "comb") {';
 if (!cpp.includes(anchor)) throw new Error('Tuning controls: missing native command insertion point');
 cpp = cpp.replace(anchor, '    } else if (op == "gain") {\n      double db = kp::Radio::kGainAuto;\n      if (!args(db)) return;\n      if (db != kp::Radio::kGainAuto && (db < 0 || db > 49)) { reply(op, false, "gain must be auto (999) or 0..49 dB"); return; }\n      g_radio->set_gain(db);\n      reply(op, true, std::to_string(db));\n    } else if (op == "strips") {\n      int on = 0;\n      if (!args(on)) return;\n      g_radio->set_strips(on != 0);\n      reply(op, true, on ? "on" : "off");\n    } else if (op == "comb") {');
 fs.writeFileSync(native, cpp);
};
