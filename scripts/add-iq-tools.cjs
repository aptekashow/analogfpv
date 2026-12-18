const fs=require('node:fs'), path=require('node:path');
module.exports=function addIqTools(root){
 const base=path.resolve(root);
 const edit=(rel,a,b,label)=>{const f=path.join(base,rel);let s=fs.readFileSync(f,'utf8');if(!s.includes(a))throw new Error('IQ tools missing '+label);fs.writeFileSync(f,s.replace(a,b));};
 edit('native/radio/radio.h',
 '  std::vector<cf> _iq, _iq_b;           // the bank in hand; antenna B\\'s (two antennas)',
 '  std::vector<cf> _iq, _iq_b;           // the bank in hand; antenna B\\'s (two antennas)\n  std::atomic<float> _iq_mean_i{0},_iq_mean_q{0},_iq_rms{0},_iq_peak{0},_iq_clip_pct{0};',
 'IQ monitor state');
 edit('native/radio/watch_analog.cpp',
 '  unpack(b, _iq, _combiner ? &_iq_b : nullptr);\n  watch_gain_analog(b);',
 '  unpack(b, _iq, _combiner ? &_iq_b : nullptr);\n  if (!_iq.empty()) { double mi=0,mq=0,p=0; float peak=0; size_t clip=0; for(const cf &z:_iq){float i=z.real(),q=z.imag();mi+=i;mq+=q;p+=double(i)*i+double(q)*q;peak=std::max(peak,std::max(std::fabs(i),std::fabs(q)));if(std::fabs(i)>=2047.f||std::fabs(q)>=2047.f)++clip;} double n=double(_iq.size());_iq_mean_i.store(float(mi/n));_iq_mean_q.store(float(mq/n));_iq_rms.store(float(std::sqrt(p/(2*n))));_iq_peak.store(peak);_iq_clip_pct.store(float(100.0*clip/n)); }\n  watch_gain_analog(b);',
 'IQ monitor calculation');
 edit('native/radio/radio.cpp',
 '    << ",\\"dsp_load\\":" << _load << ",\\"antennas\\":" << _ants.load() << ",\\"gain_db\\":" << _gain_now',
 '    << ",\\"iq_monitor\\":{\\"mean_i\\":" << _iq_mean_i.load() << ",\\"mean_q\\":" << _iq_mean_q.load() << ",\\"rms\\":" << _iq_rms.load() << ",\\"peak\\":" << _iq_peak.load() << ",\\"clip_pct\\":" << _iq_clip_pct.load() << "}"\n    << ",\\"dsp_load\\":" << _load << ",\\"antennas\\":" << _ants.load() << ",\\"gain_db\\":" << _gain_now',
 'IQ monitor status');
 edit('web/kepyur_web.cpp',
 '    } else if (op == "test") {',
 '    } else if (op == "record") { double seconds=10; if(!args(seconds))return; if(seconds<2||seconds>20){reply(op,false,"record duration must be 2..20 seconds");return;} g_radio->record(seconds,"/analogfpv-iq"); reply(op,true,"recording raw IQ for "+std::to_string(seconds)+" seconds");\n    } else if (op == "test") {',
 'record command');
 edit('web/app/public/worker.js',
 '    mod._free(p);\n  } else if (m.t === \\'canvas\\') {',
 '    mod._free(p);\n    const rec=/^record\\\\s+(\\\\d+(?:\\\\.\\\\d+)?)$/.exec(m.text);\n    if(rec){const seconds=Number(rec[1]);setTimeout(()=>{try{for(const name of [\\'/analogfpv-iq.cs16\\',\\'/analogfpv-iq.json\\']){const data=mod.FS.readFile(name).slice();self.postMessage({t:\\'download\\',name:name.split(\\'/\\').pop(),data:data.buffer},[data.buffer]);}}catch(e){self.postMessage({t:\\'recorderror\\',message:String(e)});}},seconds*1000+1500);}\n  } else if (m.t === \\'canvas\\') {',
 'worker IQ export');
 edit('web/app/src/lib/radio.js',
 '    if (m.t === \\'painted\\') fire(\\'painted\\', m);',
 '    if (m.t === \\'download\\') { const blob=new Blob([m.data],{type:m.name.endsWith(\\'.json\\')?\\'application/json\\':\\'application/octet-stream\\'});const url=URL.createObjectURL(blob);const a=document.createElement(\\'a\\');a.href=url;a.download=m.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);fire(\\'download\\',m.name); }\n    else if(m.t===\\'recorderror\\')fire(\\'recorderror\\',m.message);\n    else if (m.t === \\'painted\\') fire(\\'painted\\', m);',
 'browser IQ download');
 edit('web/app/src/Debug.svelte',
 '      \`last fault \${s.last_fault || \\'-\\'}\\\\n\` +',
 '      \`IQ I/Q \${s.iq_monitor?.mean_i?.toFixed?.(1) ?? \\'-\\'} / \${s.iq_monitor?.mean_q?.toFixed?.(1) ?? \\'-\\'}  RMS \${s.iq_monitor?.rms?.toFixed?.(1) ?? \\'-\\'}  peak \${s.iq_monitor?.peak?.toFixed?.(0) ?? \\'-\\'}  clipped \${s.iq_monitor?.clip_pct?.toFixed?.(3) ?? \\'-\\'}%\\\\n\` +\n      \`last fault \${s.last_fault || \\'-\\'}\\\\n\` +',
 'debug IQ monitor');
 edit('web/app/src/Debug.svelte',
 '    <button onclick={() => app.command(\\'idle\\')}>Idle</button>',
 '    <button onclick={() => app.command(\\'record 10\\')}>Record raw IQ · 10 s</button>\n    <button onclick={() => app.command(\\'idle\\')}>Idle</button>',
 'record button');
};
