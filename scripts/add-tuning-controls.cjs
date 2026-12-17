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
  ["    if (key === 'comb') await cmd(\`comb \${v ? 1 : 0}\`);\n    else if (key === 'diversity') await cmd(\`diversity \${v === 'best' ? DIV_BEST : DIV_COMBINE}\`);\n    else return;\n    // the decoder is rebuilt by a new watch (only a watch in the last status)\n    if (app.status?.watch && app.state === AppState.RUNNING) await watch(watchingHz, watchingKind);",
   "    if (key === 'comb') await cmd(\`comb \${v ? 1 : 0}\`);\n    else if (key === 'diversity') await cmd(\`diversity \${v === 'best' ? DIV_BEST : v === 'one' ? DIV_ONE : DIV_COMBINE}\`);\n    else if (key === 'gain') await cmd(\`gain \${v}\`);\n    else if (key === 'strips') { await cmd(\`strips \${v ? 1 : 0}\`); return; }\n    else return;\n    if (app.status?.watch && app.state === AppState.RUNNING) await watch(watchingHz, watchingKind);", "live settings"]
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
 // Port the documented Tinkerglass phase-impulse correction into Kepyur's FM discriminator stream.
 // The USB receiver delivers full complex IQ, so this runs after Kepyur's discriminator, in MHz.
 const dspHeader = path.join(path.resolve(root), 'native', 'dsp', 'video.h');
 let vh = fs.readFileSync(dspHeader, 'utf8');
 const vhAnchor = '  std::vector<float> _dbuf;';
 if (!vh.includes(vhAnchor)) throw new Error('Tinkerglass DSP: missing FrontEnd sample buffer');
 vh = vh.replace(vhAnchor, vhAnchor + '\n  // One-sample look-ahead state for phase-impulse suppression.\n  float _phase_impulse_pending = 0.f;\n  float _phase_impulse_e = 0.f;\n  bool _phase_impulse_have = false;');
 fs.writeFileSync(dspHeader, vh);

 const dspSource = path.join(path.resolve(root), 'native', 'dsp', 'video.cpp');
 let vs = fs.readFileSync(dspSource, 'utf8');
 const decodeAnchor = '  _dec->push_block(d.data(), d.size(), t_end);';
 const decodeReplacement = `  // Tinkerglass-style phase-impulse filter. A one-sample phase kick produces two
  // adjacent discriminator samples of opposite sign. Correct only those pairs; real
  // monotonic video edges are left alone. Threshold: 24/256 turn at this sample rate.
  std::vector<float> phase_filtered;
  const float *phase_data = d.data();
  size_t phase_count = d.size();
  if (phase_count) {
    phase_filtered.reserve(phase_count);
    const float threshold = (24.f / 256.f) * static_cast<float>(_fs_out / 1e6);
    const auto impulse = [threshold](float a, float b) -> float {
      return ((a < 0.f) != (b < 0.f) && (a <= -threshold || a >= threshold) &&
              (b <= -threshold || b >= threshold)) ? 0.5f * (b - a) : 0.f;
    };
    size_t i = 0;
    if (_phase_impulse_have) {
      const float e = impulse(_phase_impulse_pending, d[0]);
      phase_filtered.push_back(_phase_impulse_pending + e - _phase_impulse_e);
      _phase_impulse_e = e;
    }
    for (; i + 1 < phase_count; ++i) {
      const float e = impulse(d[i], d[i + 1]);
      phase_filtered.push_back(d[i] + e - _phase_impulse_e);
      _phase_impulse_e = e;
    }
    _phase_impulse_pending = d[phase_count - 1];
    _phase_impulse_have = true;
    phase_data = phase_filtered.data();
    phase_count = phase_filtered.size();
  }
  if (phase_count) _dec->push_block(phase_data, phase_count, t_end);`;
 if (!vs.includes(decodeAnchor)) throw new Error('Tinkerglass DSP: missing FrontEnd decode insertion point');
 vs = vs.replace(decodeAnchor, decodeReplacement);
 fs.writeFileSync(dspSource, vs);


 // Port Tinkerglass steady_black: porch clicks/noisy lines must not move the whole picture's black level.
 // Kepyur measures blanking per locked line; keep a slowly adapting reference and limit single-line jumps.
 const levelsHeader = path.join(path.resolve(root), 'native', 'dsp', 'sync_levels.h');
 let lh = fs.readFileSync(levelsHeader, 'utf8');
 const levelsAnchor = '  bool _follow;\n';
 if (!lh.includes(levelsAnchor)) throw new Error('Tinkerglass steady black: missing SyncLevels follow flag');
 lh = lh.replace(levelsAnchor, levelsAnchor + '  float _blank_ref = 0.f;\n  unsigned _blank_n = 0;\n');
 fs.writeFileSync(levelsHeader, lh);

 const levelsSource = path.join(path.resolve(root), 'native', 'dsp', 'sync_levels.cpp');
 let lc = fs.readFileSync(levelsSource, 'utf8');
 const measureAnchor = '  const float et = t - tip, eb = b - blank, e = 0.5f * (et + eb);\n';
 const measureReplacement = `  // steady_black: average the first 16 valid porch readings, then let the reference move
  // slowly and by no more than 15% of sync depth per line. A one-line click cannot
  // lift or crush the entire picture; gradual camera/AGC movement still follows.
  const float depth = blank - tip;
  if (_blank_n < 16) {
    ++_blank_n;
    _blank_ref += (b - _blank_ref) / static_cast<float>(_blank_n);
  } else {
    const float delta = b - _blank_ref;
    const float limit = 0.15f * depth;
    const float bounded = std::clamp(delta, -limit, limit);
    _blank_ref += 0.125f * bounded;
  }
  b = _blank_ref;
  const float et = t - tip, eb = b - blank, e = 0.5f * (et + eb);
`;
 if (!lc.includes(measureAnchor)) throw new Error('Tinkerglass steady black: missing SyncLevels::measure anchor');
 lc = lc.replace(measureAnchor, measureReplacement);
 fs.writeFileSync(levelsSource, lc);

};
