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
 vh = vh.replace(vhAnchor, vhAnchor + '\n  // Tinkerglass single-sample despiker state.\n  float _spike_pending = 0.f;\n  float _spike_prev = 0.f;\n  bool _spike_have = false;');
 fs.writeFileSync(dspHeader, vh);

 const dspSource = path.join(path.resolve(root), 'native', 'dsp', 'video.cpp');
 let vs = fs.readFileSync(dspSource, 'utf8');
 const decodeAnchor = '  _dec->push_block(d.data(), d.size(), t_end);';
 const decodeReplacement = `  // Tinkerglass single-sample click filter: an isolated FM excursion outside both neighbours is replaced by their mean.\n  std::vector<float> filtered;\n  const float *data = d.data();\n  size_t count = d.size();\n  if (count) {\n    filtered.reserve(count);\n    const float threshold = 1.3f * static_cast<float>(_fs_out / 1e6) / 6.28318530718f;\n    const auto hit = [threshold](float l, float x, float r) { const float lo = std::min(l,r), hi = std::max(l,r); return x-hi > threshold || lo-x > threshold; };\n    if (_spike_have) filtered.push_back(hit(_spike_prev,_spike_pending,d[0]) ? 0.5f*(_spike_prev+d[0]) : _spike_pending);\n    for (size_t i=0; i+1<count; ++i) { const float l=i?d[i-1]:(_spike_have?_spike_pending:d[i]); const float x=d[i]; filtered.push_back((_spike_have||i) && hit(l,x,d[i+1]) ? 0.5f*(l+d[i+1]) : x); }\n    _spike_prev = count>1 ? d[count-2] : (_spike_have?_spike_pending:d[0]);\n    _spike_pending=d[count-1]; _spike_have=true; data=filtered.data(); count=filtered.size();\n  }\n  if (count) _dec->push_block(data,count,t_end);`;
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
 const levelRestartAnchor = '  _drift = _scatter = 0;\n';
 if (!lc.includes(levelRestartAnchor)) throw new Error('Tinkerglass steady black: missing SyncLevels restart reset');
 lc = lc.replace(levelRestartAnchor, levelRestartAnchor + '  _blank_ref = 0.f;\n  _blank_n = 0;\n');
 fs.writeFileSync(levelsSource, lc);


 // Tinkerglass picture.c: temporal motion-adaptive blending and recovery of completely lost lines.
 const videoSource = path.join(path.resolve(root), 'native', 'dsp', 'video.cpp');
 let vd = fs.readFileSync(videoSource, 'utf8');
 const fieldAnchor = '  std::vector<uint8_t> fieldA, fieldB, frame;';
 if (!vd.includes(fieldAnchor)) throw new Error('Tinkerglass picture: missing field buffers');
 vd = vd.replace(fieldAnchor, fieldAnchor + '\n  std::vector<uint8_t> historyA, historyB;\n  std::vector<uint8_t> row_noise, heldA, heldB;\n  std::vector<int16_t> temporal_diff;\n  bool historyA_valid = false, historyB_valid = false, picture_burst = false;\n  int torn_ema = 0;');
 const resizeAnchor = '    fieldB = fieldA;\n    frame.assign(static_cast<size_t>(o.width) * s.window.frame_lines() * 4, 0);';
 if (!vd.includes(resizeAnchor)) throw new Error('Tinkerglass picture: missing field allocation');
 vd = vd.replace(resizeAnchor, '    fieldB = fieldA;\n    historyA.assign(fieldA.size(), 0); historyB.assign(fieldB.size(), 0);\n    row_noise.assign(static_cast<size_t>(s.window.lines), 0);\n    heldA.assign(static_cast<size_t>(s.window.lines), 0); heldB.assign(static_cast<size_t>(s.window.lines), 0);\n    temporal_diff.assign(static_cast<size_t>(o.width), 0);\n    historyA_valid = historyB_valid = picture_burst = false; torn_ema = 0;\n    frame.assign(static_cast<size_t>(o.width) * s.window.frame_lines() * 4, 0);');
 const renderAnchor = '    const bool picture = in_picture(l.k);\n    if (picture && locked && !own && !hold.holding()) levels.measure(R, ls);';
 if (!vd.includes(renderAnchor)) throw new Error('Tinkerglass picture: missing render_line insertion point');
 vd = vd.replace(renderAnchor, '    const bool picture = in_picture(l.k);\n    if (picture) row_noise[static_cast<size_t>(l.k)] = static_cast<uint8_t>(line_noise(ls));\n    if (picture && locked && !own && !hold.holding()) levels.measure(R, ls);');
 const helperAnchor = '  // Row k of the field being built, as pixels.\n  uint32_t *field_row(int64_t k) {';
 if (!vd.includes(helperAnchor)) throw new Error('Tinkerglass picture: missing field_row helper');
 const helpers = [
'  // Longest run of 64-sample chunks containing at least three quarter-turn FM excursions.',
'  int line_noise(double ls) const {',
'    const double from = ls + std_->window.start_us * 1e-6 * fs;',
'    const int count = static_cast<int>(std_->window.width_us * 1e-6 * fs);',
'    const int64_t i0 = static_cast<int64_t>(std::llround(from));',
'    if (count < 64 || !R.has(i0, i0 + count - 1)) return 0;',
'    const float limit = static_cast<float>(fs / 4.0e6);',
'    int run = 0, longest = 0;',
'    for (int i = 0; i + 64 <= count; i += 64) {',
'      int hits = 0;',
'      for (int j = 0; j < 64; ++j) if (std::fabs(R.luma[static_cast<size_t>(i0 + i + j) & R.mask]) > limit) ++hits;',
'      run = hits >= 3 ? run + 1 : 0;',
'      longest = std::max(longest, run);',
'    }',
'    return longest;',
'  }',
'',
'  // Hold completely lost rows and blend still detail with the previous same-parity field.',
'  void calm_row(int64_t k) {',
'    const size_t row_bytes = static_cast<size_t>(o.width) * 4;',
'    uint8_t *current = reinterpret_cast<uint8_t *>(field_row(k));',
'    const bool upper = cur_field == 1;',
'    std::vector<uint8_t> &history = upper ? historyB : historyA;',
'    std::vector<uint8_t> &held = upper ? heldB : heldA;',
'    bool &valid = upper ? historyB_valid : historyA_valid;',
'    uint8_t *old = history.data() + static_cast<size_t>(k) * row_bytes;',
'    const int n = row_noise[static_cast<size_t>(k)];',
'    const bool torn = n >= (picture_burst ? 3 : 5);',
'    const bool after = picture_burst;',
'    picture_burst = torn;',
'    torn_ema += (torn ? 256 : 0) - (torn_ema >> 8);',
'    if (valid && (torn || after) && held[static_cast<size_t>(k)] < 2 && (torn_ema < 32 * 256 || n >= 15)) {',
'      ++held[static_cast<size_t>(k)]; std::memcpy(current, old, row_bytes); return;',
'    }',
'    if (!torn) held[static_cast<size_t>(k)] = 0;',
'    if (valid) for (int c = 0; c < 3; ++c) {',
'      for (int x = 0; x < o.width; ++x) temporal_diff[static_cast<size_t>(x)] = static_cast<int16_t>(old[4*x+c]) - current[4*x+c];',
'      for (int x = 0; x < o.width; ++x) {',
'        const int e0=temporal_diff[x], e1=temporal_diff[x>0?x-1:0], e2=temporal_diff[std::min(x+1,o.width-1)], e3=temporal_diff[x>1?x-2:0], e4=temporal_diff[std::min(x+2,o.width-1)];',
'        const int weight=std::min(160,std::max(0,(96-std::abs(2*e0+2*(e1+e2)+e3+e4))*4));',
'        current[4*x+c]=static_cast<uint8_t>(std::clamp(static_cast<int>(current[4*x+c])+((e0*weight+128)>>8),0,255));',
'      }',
'    }',
'    std::memcpy(old,current,row_bytes);',
'  }',
''].join('\n');
 vd = vd.replace(helperAnchor, helpers + '\n' + helperAnchor);
 const fieldEndAnchor = '    cur_field = s.kind;\n    field_line0 = s.line;';
if (!vd.includes(fieldEndAnchor)) throw new Error('Tinkerglass picture: missing field transition');
vd = vd.replace(fieldEndAnchor, '    if (cur_field == 0) historyA_valid = true;\n    else if (cur_field == 1) historyB_valid = true;\n    cur_field = s.kind;\n    field_line0 = s.line;');
 const rowAnchor = '  void row_drawn(int64_t k) {\n    // the newest sample it was drawn from is the newest taken: that far before the end of the block in hand';
 if (!vd.includes(rowAnchor)) throw new Error('Tinkerglass picture: missing row_drawn insertion point');
 vd = vd.replace(rowAnchor, '  void row_drawn(int64_t k) {\n    calm_row(k);\n    // the newest sample it was drawn from is the newest taken: that far before the end of the block in hand');
 const bandAnchor = '  void field_done() { put_part(std_->window.frame_lines()); }';
 if (!vd.includes(bandAnchor)) throw new Error('Horizontal band filter: missing field_done insertion point');
 const bandCode = `  // Detect and remove a row-wide luminance offset that is inconsistent with nearby scanlines.
  // A real horizontal RF/video interference stripe shifts most pixels in one row together;
  // ordinary scene detail does not. The correction is gated by both magnitude and pixel consensus.
  void suppress_horizontal_bands() {
    const int W = o.width, H = std_->window.lines;
    if (W < 64 || H < 9) return;
    std::vector<uint8_t> &field = cur_field == 0 ? fieldA : fieldB;
    std::vector<int16_t> delta(static_cast<size_t>(W));
    std::vector<int16_t> sorted(static_cast<size_t>(W));
    auto lum = [&](int y, int x) {
      const uint8_t *p = field.data() + (static_cast<size_t>(y) * W + x) * 4;
      return (77 * p[0] + 150 * p[1] + 29 * p[2]) >> 8;
    };
    for (int y = 4; y < H - 4; ++y) {
      int positive = 0, negative = 0;
      for (int x = 0; x < W; ++x) {
        int n[4] = {lum(y-2,x), lum(y-1,x), lum(y+1,x), lum(y+2,x)};
        std::sort(n, n+4);
        const int ref = (n[1] + n[2]) / 2;
        delta[static_cast<size_t>(x)] = static_cast<int16_t>(lum(y,x) - ref);
        sorted[static_cast<size_t>(x)] = delta[static_cast<size_t>(x)];
      }
      auto mid = sorted.begin() + W/2;
      std::nth_element(sorted.begin(), mid, sorted.end());
      const int bias = *mid;
      if (bias >= 0) positive = 0; else negative = 0;
      if (std::abs(bias) < 14) continue;
      int coherent = 0;
      for (int x = 0; x < W; ++x)
        if (std::abs(static_cast<int>(delta[static_cast<size_t>(x)]) - bias) <= 7) ++coherent;
      if (coherent < W * 72 / 100) continue;
      // Correct only 80%: leave a little of any genuine horizontal scene edge.
      const int correction = bias * 4 / 5;
      uint8_t *row = field.data() + static_cast<size_t>(y) * W * 4;
      for (int x = 0; x < W; ++x) for (int c = 0; c < 3; ++c)
        row[4*x+c] = static_cast<uint8_t>(std::clamp(static_cast<int>(row[4*x+c]) - correction, 0, 255));
    }
  }
`;
 vd = vd.replace(bandAnchor, bandCode + '\n  void field_done() { suppress_horizontal_bands(); put_part(std_->window.frame_lines()); }');
 const restartAnchor = '    noise.restart();\n    snr_now = 0;';
 if (!vd.includes(restartAnchor)) throw new Error('Tinkerglass picture: missing restart reset point');
 vd = vd.replace(restartAnchor, '    noise.restart();\n    picture_burst = false; torn_ema = 0;\n    std::fill(heldA.begin(), heldA.end(), 0); std::fill(heldB.begin(), heldB.end(), 0);\n    snr_now = 0;');
 fs.writeFileSync(videoSource, vd);

 // Expose Kepyur's upstream Blind Spot Repair: undo the RTL8812BU receiver's DC-blocking filter in IQ.
 // This targets adapter-generated DC stripes before FM demodulation, not horizontal artifacts in rendered RGB.
 edit('src/lib/prefs.js', [
  ["    set comb(v) { write('comb', !!v); },", "    set comb(v) { write('comb', !!v); },\n    get repair() { return bool('repair', true); },\n    set repair(v) { write('repair', !!v); },", "blind spot repair preference"]
 ]);
 edit('src/lib/app.svelte.js', [
  ["settings: { comb: prefs.comb, diversity: prefs.diversity, gain: prefs.gain, strips: prefs.strips, readout: prefs.readout, readoutPos: prefs.readoutPos },",
   "settings: { comb: prefs.comb, repair: prefs.repair, diversity: prefs.diversity, gain: prefs.gain, strips: prefs.strips, readout: prefs.readout, readoutPos: prefs.readoutPos },", "repair settings state"],
  ["      await cmd(\`comb \${prefs.comb ? 1 : 0}\`);",
   "      await cmd(\`comb \${prefs.comb ? 1 : 0}\`);\n      await cmd(\`repair \${prefs.repair ? 1 : 0}\`);", "repair on connect"],
  ["    if (key === 'comb') await cmd(\`comb \${v ? 1 : 0}\`);",
   "    if (key === 'comb') await cmd(\`comb \${v ? 1 : 0}\`);\n    else if (key === 'repair') { await cmd(\`repair \${v ? 1 : 0}\`); return; }", "repair live preference"]
 ]);
 edit('src/SettingsScreen.svelte', [
  ["      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Diversity</b>",
   "      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>DC stripe correction</b></div>\n          <p>Compensates the receiver's internal DC filter before video decoding. Turn it off temporarily to compare if horizontal interference remains.</p></div>\n        <Toggle label=\"Blind Spot Repair\" checked={app.settings.repair} onchange={(v) => app.setPref('repair', v)} />\n      </div>\n      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Diversity</b>", "repair toggle UI"]
 ]);
 const commandAnchor = '    } else if (op == "comb") {';
 if (!cpp.includes(commandAnchor)) throw new Error('Blind Spot Repair: missing native command insertion point');
 cpp = cpp.replace(commandAnchor, '    } else if (op == "repair") {\n      int on = 1;\n      if (!args(on)) return;\n      g_radio->set_blind_spot_repair(on != 0);\n      reply(op, true, on ? "on" : "off");\n    } else if (op == "comb") {');
 fs.writeFileSync(native, cpp);

 // RF centre-frequency trim. Keep the selected channel as the zero point and let the pilot
 // sweep a small offset around it; every change retunes the radio, not the rendered picture.
 edit('src/lib/app.svelte.js', [
  ["let watchingHz = 0, watchingKind = ANALOG;", "let watchingHz = 0, watchBaseHz = 0, watchingKind = ANALOG;", "RF trim state"],
  ["connect, retry, pick,", "connect, retry, pick, tuneOffset,", "RF trim action"],
  ["    watch(t.hz, t.kind);\n    watchingHz = t.hz; watchingKind = t.kind;", "    watch(t.hz, t.kind);\n    watchBaseHz = watchingHz = t.hz; watchingKind = t.kind;", "RF trim channel base"],
  ["  // no preference: from the start panel nothing is watched; on Rescan the radio keeps what is watched", "  function tuneOffset(deltaHz) {\n    if (app.state !== AppState.RUNNING || !watchBaseHz) return;\n    watchingHz = deltaHz === 0 ? watchBaseHz : Math.max(watchBaseHz - 2000000, Math.min(watchBaseHz + 2000000, watchingHz + deltaHz));\n    watch(watchingHz, watchingKind);\n    remember({ hz: watchingHz, kind: watchingKind });\n  }\n\n  // no preference: from the start panel nothing is watched; on Rescan the radio keeps what is watched", "RF trim function"]
 ]);
 edit('src/SettingsScreen.svelte', [
  ["      <p class=\"sub foot\">If the readout shows dropped frames, turn these off first.</p>", "      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>RF fine tune</b></div>\n          <p>Moves the receiver's tuning frequency around the selected channel by up to ±2 MHz. This changes RF tuning, not the picture. Use Center to return to the channel frequency.</p></div>\n        <div class=\"btns\">\n          <Button label=\"−1 MHz\" small onclick={() => app.tuneOffset(-1000000)} />\n          <Button label=\"−250 kHz\" small onclick={() => app.tuneOffset(-250000)} />\n          <Button label=\"Center\" small onclick={() => app.tuneOffset(0)} />\n          <Button label=\"+250 kHz\" small onclick={() => app.tuneOffset(250000)} />\n          <Button label=\"+1 MHz\" small onclick={() => app.tuneOffset(1000000)} />\n        </div>\n      </div>\n      <p class=\"sub foot\">If the readout shows dropped frames, turn these off first.</p>", "RF trim controls"]
 ]);

 // Expose the actual IQ-domain DC-filter compensation time constant.
 // This changes complex I/Q samples before FM demodulation; it does not touch RGB/video.
 const iqHeader = path.join(path.resolve(root), 'native', 'radio', 'blind_spot_repair.h');
 let iqh = fs.readFileSync(iqHeader, 'utf8');
 const iqhAnchor = '  void set_allowed(bool on) { _allowed.store(on, std::memory_order_relaxed); }';
 if (!iqh.includes(iqhAnchor)) throw new Error('IQ tuning: missing BlindSpotRepair settings anchor');
 iqh = iqh.replace(iqhAnchor, iqhAnchor + '\n  void set_tau_us(double us) { for (auto &d : _path) d.set_tau(us * 1e-6); }\n  void set_measure(bool on) { for (auto &d : _path) d.measure(on); }');
 fs.writeFileSync(iqHeader, iqh);

 const radioHeader = path.join(path.resolve(root), 'native', 'radio', 'radio.h');
 let rh = fs.readFileSync(radioHeader, 'utf8');
 const rhAnchor = '  void set_blind_spot_repair(bool on) { _repair.set_wanted(on); }';
 if (!rh.includes(rhAnchor)) throw new Error('IQ tuning: missing Radio repair API anchor');
 rh = rh.replace(rhAnchor, rhAnchor + '\n  void set_iq_tau_us(double us) { _repair.set_tau_us(us); }\n  void set_iq_auto(bool on) { _repair.set_measure(on); }');
 fs.writeFileSync(radioHeader, rh);

 // Native command interface.
 cpp = fs.readFileSync(native, 'utf8');
 const iqCommandAnchor = '    } else if (op == "repair") {';
 if (!cpp.includes(iqCommandAnchor)) throw new Error('IQ tuning: missing repair command anchor');
 cpp = cpp.replace(iqCommandAnchor, '    } else if (op == "iqtau") {\n      double us = 5.6;\n      if (!args(us)) return;\n      if (us < 2.5 || us > 12.0) { reply(op, false, "IQ time constant must be 2.5..12 us"); return; }\n      g_radio->set_iq_tau_us(us);\n      reply(op, true, std::to_string(us));\n    } else if (op == "iqauto") {\n      int on = 1;\n      if (!args(on)) return;\n      g_radio->set_iq_auto(on != 0);\n      reply(op, true, on ? "auto" : "manual");\n    } else if (op == "repair") {');
 fs.writeFileSync(native, cpp);

 edit('src/lib/prefs.js', [
  ["    get repair() { return bool('repair', true); },", "    get repair() { return bool('repair', true); },\n    get iqTau() { const v = read('iqTau'); return typeof v === 'number' && v >= 2.5 && v <= 12 ? v : 5.6; },\n    set iqTau(v) { write('iqTau', v); },\n    get iqAuto() { return bool('iqAuto', true); },\n    set iqAuto(v) { write('iqAuto', !!v); },", "IQ preferences"]
 ]);
 edit('src/lib/app.svelte.js', [
  ["settings: { comb: prefs.comb, repair: prefs.repair,", "settings: { comb: prefs.comb, iqTau: prefs.iqTau, iqAuto: prefs.iqAuto, repair: prefs.repair,", "IQ settings state"],
  ["      await cmd(`repair ${prefs.repair ? 1 : 0}`);", "      await cmd(`repair ${prefs.repair ? 1 : 0}`);\n      await cmd(`iqtau ${prefs.iqTau}`);\n      await cmd(`iqauto ${prefs.iqAuto ? 1 : 0}`);", "IQ settings on connect"],
  ["    else if (key === 'repair') { await cmd(`repair ${v ? 1 : 0}`); return; }", "    else if (key === 'repair') { await cmd(`repair ${v ? 1 : 0}`); return; }\n    else if (key === 'iqTau') { await cmd(`iqtau ${v}`); return; }\n    else if (key === 'iqAuto') { await cmd(`iqauto ${v ? 1 : 0}`); return; }", "IQ live settings"]
 ]);
 edit('src/SettingsScreen.svelte', [
  ["      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Diversity</b>", "      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>IQ DC compensation</b></div>\n          <p>Adjusts compensation of the receiver's DC-blocking filter directly in complex I/Q, before FM demodulation. Auto measures the adapter; switch it off to set the time constant manually.</p>\n          <div class=\"gainline\"><Toggle label=\"Automatic IQ calibration\" checked={app.settings.iqAuto} onchange={(v) => app.setPref('iqAuto', v)} />\n            <span class=\"mono\">{Number(app.settings.iqTau).toFixed(1)} µs</span></div>\n          <input class=\"gain\" aria-label=\"IQ DC filter time constant\" type=\"range\" min=\"2.5\" max=\"12\" step=\"0.1\" value={app.settings.iqTau} onchange={(e) => app.setPref('iqTau', Number(e.currentTarget.value))} />\n        </div>\n      </div>\n      <div class=\"row\">\n        <div class=\"col\"><div class=\"head\"><b>Diversity</b>", "IQ compensation controls"]
 ]);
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


};
