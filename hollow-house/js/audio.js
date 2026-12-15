'use strict';
// ── Sound: everything is synthesised. Silence is the default; sounds are sparse and soft.

const Audio = (() => {
  let ac = null, master = null, amb = null, crackleGain = null, noiseBuf = null, enabled = true;
  const S = {};

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = enabled ? 0.8 : 0; master.connect(ac.destination);
    // white noise buffer
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // ambient bed: a very low, slowly breathing drone, almost below hearing
    amb = ac.createGain(); amb.gain.value = 0; amb.connect(master);
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter();
    o1.type = 'sine'; o1.frequency.value = 43.65; o2.type = 'triangle'; o2.frequency.value = 65.2;
    f.type = 'lowpass'; f.frequency.value = 180;
    const g2 = ac.createGain(); g2.gain.value = 0.25;
    o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(amb);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 0.02; lfo.connect(lg); lg.connect(amb.gain);
    o1.start(); o2.start(); lfo.start();
    const air = ac.createBufferSource(); air.buffer = noiseBuf; air.loop = true;
    const af = ac.createBiquadFilter(); af.type = 'bandpass'; af.frequency.value = 420; af.Q.value = 0.6;
    const ag = ac.createGain(); ag.gain.value = 0.012; air.connect(af); af.connect(ag); ag.connect(amb); air.start();
    // continuous torch crackle bed, its level follows how many flames are near
    crackleGain = ac.createGain(); crackleGain.gain.value = 0; crackleGain.connect(master);
  }
  function setEnabled(on) { enabled = on; if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.1); }
  function setAmbience(level) { if (amb) amb.gain.setTargetAtTime(level * 0.09, ac.currentTime, 1.5); }

  function noise(dur, { type = 'lowpass', freq = 1000, q = 1, gain = 0.2, attack = 0.002, decay = null, freqEnd = null, pan = 0, when = 0 } = {}) {
    if (!ac || !enabled) return;
    const t = ac.currentTime + when;
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (decay || dur));
    const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    src.connect(f); f.connect(g);
    if (p) { p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(master); } else g.connect(master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
  }
  function tone(freq, dur, { type = 'sine', gain = 0.15, freqEnd = null, attack = 0.005, pan = 0, when = 0, filter = null } = {}) {
    if (!ac || !enabled) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (filter) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filter; o.connect(f); node = f; }
    const p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    node.connect(g);
    if (p) { p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(master); } else g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // ── The sound vocabulary
  S.step = (pan = 0, soft = 1) => noise(0.07, { freq: 260 + Math.random() * 80, q: 1.2, gain: 0.05 * soft, pan });
  S.creak = (pan = 0, g = 0.05) => {
    const f0 = 180 + Math.random() * 160;
    tone(f0, 0.5 + Math.random() * 0.5, { type: 'sawtooth', gain: g, freqEnd: f0 * (0.7 + Math.random() * 0.5), filter: 700, attack: 0.08, pan });
  };
  S.distant = () => { // something heavy, far off, behind the walls
    const pan = Math.random() * 2 - 1, k = Math.random();
    if (k < 0.35) { noise(0.6, { freq: 120, gain: 0.07, pan, decay: 0.6 }); noise(0.5, { freq: 90, gain: 0.05, pan, when: 0.45 }); }
    else if (k < 0.6) S.creak(pan, 0.035);
    else if (k < 0.8) { for (let i = 0; i < 3; i++) noise(0.15, { freq: 300, gain: 0.025, pan, when: i * 0.32 + Math.random() * 0.05 }); }
    else tone(520 + Math.random() * 200, 2.2, { type: 'sine', gain: 0.012, freqEnd: 480, attack: 0.9, pan }); // a faint, impossible hum
  };
  S.whoosh = (g = 0.08) => noise(0.22, { type: 'bandpass', freq: 600, freqEnd: 2400, q: 0.8, gain: g, attack: 0.04 });
  S.throwT = () => { noise(0.35, { type: 'bandpass', freq: 500, freqEnd: 260, q: 1, gain: 0.07, attack: 0.03 }); };
  S.land = () => { noise(0.12, { freq: 400, gain: 0.09 }); noise(0.4, { type: 'highpass', freq: 2500, gain: 0.02, attack: 0.05 }); };
  S.ignite = () => { noise(0.8, { type: 'bandpass', freq: 900, freqEnd: 300, q: 0.7, gain: 0.08, attack: 0.08 }); tone(90, 0.6, { gain: 0.05, freqEnd: 60 }); };
  S.snuff = () => { noise(0.5, { type: 'highpass', freq: 1800, freqEnd: 600, gain: 0.07, attack: 0.02 }); };
  S.swing = () => noise(0.16, { type: 'bandpass', freq: 900, freqEnd: 3000, q: 1.2, gain: 0.06, attack: 0.02 });
  S.hit = (heavy = 0) => { noise(0.12, { freq: 1600, gain: 0.14 }); tone(110 - heavy * 30, 0.18 + heavy * 0.1, { type: 'triangle', gain: 0.18, freqEnd: 55 }); };
  S.hurt = () => { tone(220, 0.25, { type: 'square', gain: 0.06, freqEnd: 110, filter: 900 }); noise(0.2, { freq: 700, gain: 0.12 }); };
  S.sling = () => { tone(380, 0.12, { type: 'triangle', gain: 0.07, freqEnd: 900 }); noise(0.08, { type: 'highpass', freq: 3000, gain: 0.04 }); };
  S.stoneHit = () => { tone(900 + Math.random() * 400, 0.06, { type: 'square', gain: 0.04, filter: 2500 }); noise(0.05, { freq: 2500, gain: 0.06 }); };
  S.pull = () => tone(140, 0.35, { type: 'sawtooth', gain: 0.025, freqEnd: 240, filter: 600, attack: 0.1 });
  S.pickup = () => { tone(660, 0.12, { type: 'triangle', gain: 0.06 }); tone(990, 0.2, { type: 'triangle', gain: 0.05, when: 0.08 }); };
  S.discover = () => { tone(392, 1.6, { gain: 0.05, attack: 0.3 }); tone(587, 1.8, { gain: 0.035, attack: 0.5, when: 0.15 }); tone(880, 2, { gain: 0.02, attack: 0.6, when: 0.3 }); };
  S.door = () => { S.creak(0, 0.07); noise(0.5, { freq: 160, gain: 0.08, when: 0.35 }); };
  S.locked = () => { noise(0.08, { freq: 1400, gain: 0.08 }); noise(0.08, { freq: 1100, gain: 0.08, when: 0.1 }); };
  S.breath = (pan = 0, g = 0.04) => noise(1.1, { type: 'bandpass', freq: 500, q: 2, gain: g, attack: 0.5, pan });
  S.growl = (pan = 0) => tone(70, 0.9, { type: 'sawtooth', gain: 0.05, freqEnd: 50, filter: 300, attack: 0.15, pan });
  S.screech = (pan = 0) => { tone(1400, 0.35, { type: 'sawtooth', gain: 0.025, freqEnd: 700, filter: 2500, pan }); };
  S.die = () => { noise(0.6, { freq: 400, freqEnd: 120, gain: 0.12 }); tone(160, 0.7, { type: 'triangle', gain: 0.1, freqEnd: 40 }); };
  S.dust = () => noise(0.9, { type: 'bandpass', freq: 700, freqEnd: 250, q: 0.5, gain: 0.06, attack: 0.1 });
  S.bell = (g = 0.06) => { [1, 2.76, 5.4].forEach((m, i) => tone(523 * m, 2.6 - i * 0.6, { gain: g / (i + 1), attack: 0.003 })); };
  S.chain = () => { for (let i = 0; i < 8; i++) noise(0.05, { type: 'highpass', freq: 3500, gain: 0.03, when: i * 0.09 + Math.random() * 0.03 }); };
  S.puzzle = () => { tone(293, 0.8, { gain: 0.06 }); tone(440, 1.0, { gain: 0.05, when: 0.2 }); tone(587, 1.6, { gain: 0.05, when: 0.4 }); };
  S.wrong = () => { tone(140, 0.5, { type: 'sawtooth', gain: 0.04, filter: 500 }); };
  S.boom = () => { noise(1.2, { freq: 300, freqEnd: 60, gain: 0.25, attack: 0.005 }); tone(60, 0.8, { gain: 0.2, freqEnd: 30 }); };
  S.ui = () => tone(740, 0.06, { type: 'triangle', gain: 0.04 });
  S.page = () => noise(0.25, { type: 'highpass', freq: 2200, freqEnd: 4000, gain: 0.03, attack: 0.04 });
  S.heart = () => { tone(55, 0.18, { gain: 0.2 }); tone(52, 0.2, { gain: 0.15, when: 0.22 }); };

  // crackle bed: a few random pops per second scaled by nearby flame level
  let crackleLevel = 0, popT = 0;
  function update(dt, flameLevel) {
    if (!ac) return;
    crackleLevel = lerp(crackleLevel, flameLevel, dt * 2);
    popT -= dt;
    if (popT <= 0 && crackleLevel > 0.02 && enabled) {
      popT = 0.05 + Math.random() * 0.25 / (0.3 + crackleLevel);
      noise(0.03 + Math.random() * 0.04, { type: 'bandpass', freq: 1500 + Math.random() * 2500, q: 2, gain: 0.012 * Math.min(2, crackleLevel) * (0.4 + Math.random()) });
      if (Math.random() < 0.08) noise(0.4, { type: 'lowpass', freq: 500, gain: 0.012 * crackleLevel, attack: 0.1 });
    }
  }
  return Object.assign(S, { init, setEnabled, setAmbience, update, get enabled() { return enabled; } });
})();
