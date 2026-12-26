/**
 * SamgukAudio — Korean Traditional Web Audio Engine (국악풍 BGM & 효과음)
 * Zero external audio files required: synthesizes Gayageum (가야금), Daegeum (대금),
 * Royal Buk/Janggu (북/장구), Jing (징), and War Horn (나각) with warm hall reverb.
 */
(function () {
  'use strict';

  const PEACE_SCALE = [146.83, 164.81, 196.00, 220.00, 246.94, 293.66, 329.63, 392.00, 440.00, 493.88, 587.33]; // D 평조 (D E G A B)
  const WAR_SCALE   = [146.83, 174.61, 196.00, 220.00, 261.63, 293.66, 349.23, 392.00, 440.00, 523.25, 587.33]; // D 계면조 (D F G A C)

  // Stately composed phrase patterns (indices into scale, -1 = rest)
  const PEACE_MELODIES = [
    [5, -1, 7, 8, 7, -1, 5, 6, 5, -1, 3, -1, 5, 7, 8, -1],
    [8, -1, 10, 8, 7, -1, 5, -1, 6, 7, 5, 3, 5, -1, -1, -1],
    [7, 8, 7, 5, 6, -1, 5, 3, 2, -1, 3, 5, 7, -1, 5, -1]
  ];
  const WAR_MELODIES = [
    [5, 5, 7, -1, 8, 7, 6, -1, 5, 3, 5, 7, 8, -1, 7, -1],
    [8, -1, 8, 7, 6, 5, 3, -1, 5, 6, 7, 8, 10, -1, 8, -1]
  ];

  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let reverbNode = null;
  let bgmTimer = null;
  let stepIdx = 0;
  let phraseIdx = 0;
  let isPlayingBgm = false;

  const state = {
    bgmOn: true,
    sfxOn: true,
    volume: 0.65,
    mood: 'peace', // 'peace' | 'war'
    unlocked: false
  };

  function createReverbImpulse(audioCtx, duration = 2.1, decay = 2.6) {
    const rate = audioCtx.sampleRate;
    const len = Math.floor(rate * duration);
    const buf = audioCtx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      masterGain = ctx.createGain();
      masterGain.gain.value = state.volume;
      masterGain.connect(ctx.destination);

      reverbNode = ctx.createConvolver();
      reverbNode.buffer = createReverbImpulse(ctx, 2.2, 2.8);
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.28;
      reverbNode.connect(wetGain);
      wetGain.connect(masterGain);

      bgmGain = ctx.createGain();
      bgmGain.gain.value = state.bgmOn ? 0.52 : 0;
      bgmGain.connect(masterGain);
      bgmGain.connect(reverbNode);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = state.sfxOn ? 0.78 : 0;
      sfxGain.connect(masterGain);
      sfxGain.connect(reverbNode);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    state.unlocked = true;
    return ctx;
  }

  // --- INSTRUMENT 1: 가야금 (Gayageum Plucked String with subtle Nonghyeon vibrato) ---
  function playGayageum(freq, time, dur = 1.4, vol = 0.22, dest = bgmGain, vibrato = true) {
    if (!ctx || !dest) return;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.002, time);

    if (vibrato) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(4.8, time);
      lfoGain.gain.setValueAtTime(freq * 0.006, time);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfo.start(time + 0.14);
      lfo.stop(time + dur);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(Math.min(3400, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.4), time + dur * 0.85);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    const osc2Mix = ctx.createGain();
    osc2Mix.gain.value = 0.24;

    osc1.connect(filter);
    osc2.connect(osc2Mix);
    osc2Mix.connect(filter);
    filter.connect(g);
    g.connect(dest);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  // --- INSTRUMENT 2: 대금 (Daegeum Soft Bamboo Flute) ---
  function playDaegeum(freq, time, dur = 1.8, vol = 0.11, dest = bgmGain) {
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, time);
    osc.frequency.linearRampToValueAtTime(freq, time + 0.18);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(5.2, time);
    lfoGain.gain.setValueAtTime(freq * 0.011, time);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.28);
    g.gain.setValueAtTime(vol * 0.85, time + dur * 0.65);
    g.gain.exponentialRampToValueAtTime(0.0008, time + dur);

    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    lfo.start(time + 0.2);
    osc.stop(time + dur + 0.05);
    lfo.stop(time + dur + 0.05);
  }

  // --- INSTRUMENT 3: 대북/좌고 (Deep Royal Drum) ---
  function playBuk(time, vol = 0.32, pitch = 92, dest = bgmGain) {
    if (!ctx || !dest) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, time);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.44, time + 0.22);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.42);

    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + 0.45);
  }

  // --- INSTRUMENT 4: 징 (Ceremonial Korean Gong) ---
  function playJing(time, vol = 0.28, dest = sfxGain) {
    if (!ctx || !dest) return;
    const freqs = [156, 234, 318, 468, 622];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, time);
      const g = ctx.createGain();
      const v = vol / (idx * 0.7 + 1);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(v, time + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0008, time + (2.3 - idx * 0.25));
      osc.connect(g);
      g.connect(dest);
      osc.start(time);
      osc.stop(time + 2.4);
    });
  }

  // --- BGM SEQUENCER ---
  function tickBgm() {
    if (!state.bgmOn || !ctx || ctx.state !== 'running') return;
    const now = ctx.currentTime + 0.03;
    const isWar = state.mood === 'war';
    const scale = isWar ? WAR_SCALE : PEACE_SCALE;
    const patterns = isWar ? WAR_MELODIES : PEACE_MELODIES;
    const pattern = patterns[phraseIdx % patterns.length];
    const step = stepIdx % 16;

    // 1. Gayageum lead
    const noteIdx = pattern[step];
    if (noteIdx >= 0 && noteIdx < scale.length) {
      playGayageum(scale[noteIdx], now, isWar ? 1.15 : 1.7, isWar ? 0.2 : 0.19, bgmGain, true);
    }

    // 2. Low Gayageum bass drone / fifth on bar beats
    if (step === 0) {
      playGayageum(scale[0], now, 2.8, 0.18, bgmGain, false);
      playGayageum(scale[3], now + 0.06, 2.4, 0.11, bgmGain, false);
    } else if (step === 8) {
      playGayageum(scale[isWar ? 2 : 3], now, 2.2, 0.15, bgmGain, false);
    }

    // 3. Daegeum lyrical counter-melody
    if ((step === 4 || step === 12) && noteIdx >= 0) {
      playDaegeum(scale[Math.min(scale.length - 1, noteIdx)], now + 0.05, 1.9, isWar ? 0.09 : 0.11, bgmGain);
    }

    // 4. Royal Buk drum pulse
    if (isWar) {
      if (step % 4 === 0) playBuk(now, 0.34, 96, bgmGain);
      if (step % 4 === 2) playBuk(now, 0.16, 128, bgmGain);
    } else {
      if (step === 0 || step === 10) playBuk(now, 0.22, 84, bgmGain);
    }

    stepIdx++;
    if (stepIdx % 16 === 0) phraseIdx++;
  }

  function startBgm() {
    ensureContext();
    if (isPlayingBgm) return;
    isPlayingBgm = true;
    const schedule = () => {
      if (!isPlayingBgm) return;
      tickBgm();
      const tempoMs = state.mood === 'war' ? 430 : 580;
      bgmTimer = setTimeout(schedule, tempoMs);
    };
    schedule();
  }

  function stopBgm() {
    isPlayingBgm = false;
    if (bgmTimer) { clearTimeout(bgmTimer); bgmTimer = null; }
  }

  // --- 11 SOUND EFFECTS ---
  function playSfx(name) {
    if (!state.sfxOn) return;
    const c = ensureContext();
    if (!c) return;
    const t = c.currentTime + 0.01;

    switch (name) {
      case 'click': {
        // Crisp wooden clapper (박/목탁)
        const osc = c.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, t);
        osc.frequency.exponentialRampToValueAtTime(190, t + 0.055);
        const g = c.createGain();
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        osc.connect(g); g.connect(sfxGain);
        osc.start(t); osc.stop(t + 0.065);
        break;
      }
      case 'turn': {
        // Ceremonial Buk + Jing gong
        playBuk(t, 0.45, 88, sfxGain);
        playJing(t + 0.06, 0.24, sfxGain);
        break;
      }
      case 'dispatch': {
        // Galloping horse hooves + urgent drum
        [0, 0.11, 0.22, 0.38].forEach((dt, i) => {
          playBuk(t + dt, 0.25, 130 + (i % 2) * 35, sfxGain);
        });
        playGayageum(440, t + 0.4, 0.9, 0.22, sfxGain, true);
        playGayageum(587.33, t + 0.52, 1.1, 0.22, sfxGain, true);
        break;
      }
      case 'battle': {
        // War drum triple strike + horn
        playBuk(t, 0.5, 92, sfxGain);
        playBuk(t + 0.16, 0.45, 96, sfxGain);
        playBuk(t + 0.32, 0.55, 84, sfxGain);
        playSfx('war_horn');
        break;
      }
      case 'war_horn': {
        // Deep brassy conch / war horn (나각)
        const osc = c.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(146.83, t);
        osc.frequency.linearRampToValueAtTime(196.0, t + 0.28);
        osc.frequency.setValueAtTime(196.0, t + 0.9);
        osc.frequency.linearRampToValueAtTime(185.0, t + 1.35);
        const filt = c.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(680, t);
        const g = c.createGain();
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.24, t + 0.22);
        g.gain.exponentialRampToValueAtTime(0.001, t + 1.4);
        osc.connect(filt); filt.connect(g); g.connect(sfxGain);
        osc.start(t); osc.stop(t + 1.45);
        break;
      }
      case 'victory': {
        playJing(t, 0.28, sfxGain);
        [293.66, 392.0, 440.0, 587.33].forEach((f, i) => {
          playGayageum(f, t + i * 0.11, 1.3, 0.24, sfxGain, true);
        });
        break;
      }
      case 'defeat': {
        playBuk(t, 0.5, 72, sfxGain);
        [293.66, 261.63, 220.0, 174.61].forEach((f, i) => {
          playGayageum(f, t + i * 0.16, 1.2, 0.2, sfxGain, false);
        });
        break;
      }
      case 'coin': {
        // Metallic bronze coin chime
        [1174.66, 1567.98].forEach((f, i) => {
          const osc = c.createOscillator();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t + i * 0.06);
          const g = c.createGain();
          g.gain.setValueAtTime(0.16, t + i * 0.06);
          g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.35);
          osc.connect(g); g.connect(sfxGain);
          osc.start(t + i * 0.06); osc.stop(t + i * 0.06 + 0.38);
        });
        break;
      }
      case 'build': {
        // Blacksmith hammer / fortification thud
        playBuk(t, 0.35, 115, sfxGain);
        const osc = c.createOscillator();
        osc.type = 'square';
        osc.frequency.setValueAtTime(840, t + 0.09);
        osc.frequency.exponentialRampToValueAtTime(420, t + 0.24);
        const filt = c.createBiquadFilter();
        filt.type = 'bandpass'; filt.frequency.value = 900;
        const g = c.createGain();
        g.gain.setValueAtTime(0.16, t + 0.09);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(filt); filt.connect(g); g.connect(sfxGain);
        osc.start(t + 0.09); osc.stop(t + 0.3);
        break;
      }
      case 'diplomacy': {
        // Jade chime (편경)
        [392.0, 493.88, 587.33].forEach((f, i) => {
          playGayageum(f, t + i * 0.09, 1.4, 0.2, sfxGain, false);
        });
        break;
      }
      case 'spy': {
        // Stealthy low pluck
        playGayageum(146.83, t, 0.7, 0.24, sfxGain, true);
        playGayageum(174.61, t + 0.14, 0.8, 0.2, sfxGain, true);
        break;
      }
    }
  }

  window.SamgukAudio = {
    unlockAndStart() {
      ensureContext();
      if (state.bgmOn && !isPlayingBgm) startBgm();
    },
    toggleBgm() {
      ensureContext();
      state.bgmOn = !state.bgmOn;
      if (bgmGain) bgmGain.gain.setTargetAtTime(state.bgmOn ? 0.52 : 0, ctx.currentTime, 0.08);
      if (state.bgmOn) startBgm(); else stopBgm();
      return state.bgmOn;
    },
    toggleSfx() {
      ensureContext();
      state.sfxOn = !state.sfxOn;
      if (sfxGain) sfxGain.gain.setTargetAtTime(state.sfxOn ? 0.78 : 0, ctx.currentTime, 0.05);
      if (state.sfxOn) playSfx('click');
      return state.sfxOn;
    },
    setVolume(v) {
      state.volume = Math.max(0, Math.min(1, Number(v)));
      if (masterGain && ctx) masterGain.gain.setTargetAtTime(state.volume, ctx.currentTime, 0.05);
    },
    setMood(mood) {
      if (state.mood !== mood) state.mood = mood;
    },
    sfx: playSfx,
    getState: () => ({ ...state, playing: isPlayingBgm })
  };
})();
