/* Звук ролика: музыка и эффекты синтезируются на месте, без файлов. Контракт: app/CONTRACT.md */
(function () {
  'use strict';

  const SR = 48000;
  const PEAK = 0.9;

  const moods = [
    { id: 'lofi', name: 'Мягкий лоу-фай' },
    { id: 'house', name: 'Энергичный поп-хаус' },
    { id: 'ambient', name: 'Элегантный эмбиент' },
    { id: 'plucks', name: 'Игривые щипки' },
    { id: 'none', name: 'Без музыки' }
  ];

  // Аккорды: [бас, ...голоса] в полутонах от тоники. Последовательность зациклена
  // и выровнена по концу, поэтому последний аккорд перед финалом ведёт в тонику.
  const MUSIC = {
    lofi: {
      bpm: 80, perBar: 2, root: 50, keys: [-2, 0, 2, 3], rms: 0.15,
      loops: [
        [[5, 9, 12, 16, 19], [4, 7, 11, 14, 19], [2, 9, 12, 17, 19], [-5, 5, 11, 12, 16]],
        [[0, 7, 11, 14, 16], [-3, 7, 12, 14, 16], [2, 9, 12, 16, 17], [-5, 5, 9, 11, 16]]
      ],
      tonic: [0, 7, 11, 14, 16]
    },
    house: {
      bpm: 122, perBar: 1, root: 53, keys: [-3, -1, 0, 2], rms: 0.2,
      loops: [
        [[-3, 7, 12, 16], [5, 9, 12, 17], [0, 7, 12, 16], [-5, 7, 11, 14]],
        [[5, 9, 12, 16], [-5, 7, 11, 14], [-3, 7, 12, 16], [-5, 7, 11, 17]]
      ],
      tonic: [0, 7, 12, 16]
    },
    ambient: {
      bpm: 66, perBar: 2, root: 48, keys: [-3, 0, 2, 4], rms: 0.13,
      loops: [
        [[-3, 7, 12, 16, 23], [5, 9, 12, 16, 19], [0, 7, 11, 16, 19], [-5, 7, 12, 14, 19]],
        [[0, 7, 11, 14, 19], [4, 7, 11, 14, 19], [5, 9, 12, 16, 19], [-5, 5, 9, 14, 19]]
      ],
      tonic: [0, 7, 12, 14, 19]
    },
    plucks: {
      bpm: 104, perBar: 2, root: 55, keys: [-2, 0, 2, 3], rms: 0.15,
      loops: [
        [[0, 4, 7, 12], [-3, 4, 9, 12], [5, 5, 9, 12], [-5, 2, 7, 11]],
        [[0, 4, 7, 12], [5, 5, 9, 14], [2, 5, 9, 12], [-5, 5, 7, 11]]
      ],
      tonic: [0, 4, 7, 12]
    }
  };

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seedOf(v) {
    const s = String(v == null ? 1 : v);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }

  const hz = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

  function makeKit(ctx, rand) {
    const noiseBuf = ctx.createBuffer(1, SR * 2, SR);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = rand() * 2 - 1;

    function env(t, attack, peak, decay) {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + attack);
      g.gain.exponentialRampToValueAtTime(peak * 0.001, t + attack + decay);
      g.gain.linearRampToValueAtTime(0, t + attack + decay + 0.01);
      return g;
    }
    function filt(type, f, q) {
      const n = ctx.createBiquadFilter();
      n.type = type; n.frequency.value = f; n.Q.value = q == null ? 0.7 : q;
      return n;
    }
    function pan(v) {
      if (!ctx.createStereoPanner) return ctx.createGain();
      const p = ctx.createStereoPanner();
      p.pan.value = v;
      return p;
    }
    function chain() {
      for (let i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]);
    }
    function osc(type, f, t, end, detune) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = f; o.detune.value = detune || 0;
      o.start(t); o.stop(end);
      return o;
    }
    function noise(t, len) {
      const s = ctx.createBufferSource();
      s.buffer = noiseBuf; s.loop = true;
      s.start(t, rand() * 1.9); s.stop(t + len);
      return s;
    }
    function impulse(seconds, bright) {
      const n = Math.floor(SR * seconds);
      const b = ctx.createBuffer(2, n, SR);
      for (let c = 0; c < 2; c++) {
        const d = b.getChannelData(c);
        let lp = 0;
        for (let i = 0; i < n; i++) {
          const x = i / n;
          const k = bright * (1 - x * 0.7);
          lp += (rand() * 2 - 1 - lp) * k;
          d[i] = lp * Math.pow(1 - x, 3) * Math.min(1, i / 200);
        }
      }
      const cv = ctx.createConvolver();
      cv.buffer = b;
      return cv;
    }

    return {
      env, filt, pan, chain, osc, noise, impulse,
      gain: () => ctx.createGain(),
      kick(out, t, v, f0, f1, len) {
        const o = osc('sine', f1, t, t + len + 0.05);
        o.frequency.setValueAtTime(f0, t);
        o.frequency.exponentialRampToValueAtTime(f1, t + 0.07);
        chain(o, env(t, 0.002, v, len), out);
        chain(noise(t, 0.03), filt('lowpass', 3000), env(t, 0.001, v * 0.2, 0.012), out);
      },
      hiss(out, t, v, type, f, len, p) {
        chain(noise(t, len + 0.05), filt(type, f), env(t, 0.001, v, len), pan(p || 0), out);
      },
      clap(out, t, v) {
        const f = filt('bandpass', 1700, 1.1);
        f.connect(out);
        [0, 0.011, 0.023].forEach((d, i) => chain(noise(t + d, 0.3), env(t + d, 0.001, v * (i === 2 ? 1 : 0.6), i === 2 ? 0.17 : 0.02), f));
      },
      snare(out, t, v) {
        chain(noise(t, 0.25), filt('bandpass', 2100, 0.6), env(t, 0.002, v, 0.15), out);
        chain(osc('triangle', 185, t, t + 0.15), env(t, 0.002, v * 0.6, 0.09), out);
      },
      // Бас негромкий, с обертонами: динамик телефона самый низ не играет.
      bass(out, t, midi, len, vol, type, cut) {
        const v = vol * 0.45;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v, t + 0.008);
        g.gain.setValueAtTime(v, t + len * 0.7);
        g.gain.linearRampToValueAtTime(0, t + len);
        const f = filt('lowpass', cut, 1);
        osc(type, hz(midi), t, t + len + 0.02).connect(f);
        chain(f, g, out);
        osc('sine', hz(midi), t, t + len + 0.02).connect(g);
      },
      // Электропиано: синус с затухающей модуляцией частоты.
      epiano(out, t, midi, len, v, p) {
        const f = hz(midi);
        const car = osc('sine', f, t, t + len + 0.1);
        const mod = osc('sine', f * 2, t, t + len + 0.1);
        const mg = env(t, 0.002, f * 1.1, len * 0.45);
        chain(mod, mg);
        mg.connect(car.frequency);
        chain(car, env(t, 0.006, v, len), pan(p), out);
      },
      pluck(out, t, midi, len, v, p, bright) {
        const f = hz(midi);
        const lp = filt('lowpass', f * 2, 1.5);
        lp.frequency.setValueAtTime(Math.min(12000, f * bright), t);
        lp.frequency.exponentialRampToValueAtTime(f * 1.3, t + len * 0.6);
        osc('triangle', f, t, t + len + 0.05).connect(lp);
        const h = ctx.createGain(); h.gain.value = 0.35;
        chain(osc('square', f, t, t + len + 0.05, 5), h, lp);
        chain(lp, env(t, 0.003, v, len), pan(p), out);
      },
      bell(out, t, midi, len, v, p) {
        const f = hz(midi);
        chain(osc('sine', f, t, t + len + 0.1), env(t, 0.004, v, len), pan(p), out);
        chain(osc('sine', f * 2.76, t, t + len + 0.1), env(t, 0.002, v * 0.22, len * 0.3), pan(-p), out);
      },
      stab(out, t, midi, len, v, cut) {
        [-9, 9].forEach((det, i) => {
          const f = filt('lowpass', cut, 1.2);
          f.frequency.setValueAtTime(cut, t);
          f.frequency.exponentialRampToValueAtTime(cut * 0.25, t + len);
          chain(osc('sawtooth', hz(midi), t, t + len + 0.05, det), f, env(t, 0.004, v, len), pan(i ? 0.5 : -0.5), out);
        });
      },
      pad(out, t, midi, len, v, attack, release, cut) {
        [-6, 7].forEach((det, i) => {
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(v, t + attack);
          g.gain.setValueAtTime(v, t + Math.max(attack, len - release * 0.3));
          g.gain.linearRampToValueAtTime(0, t + Math.max(attack, len - release * 0.3) + release);
          const f = filt('lowpass', cut);
          chain(osc(i ? 'triangle' : 'sawtooth', hz(midi), t, t + len + release + 0.1, det), f, g, pan(i ? 0.6 : -0.6), out);
        });
      }
    };
  }

  function compose(kit, id, dur, rand, dry, wet) {
    const M = MUSIC[id];
    const bars = Math.max(1, Math.round(dur * M.bpm / 240));
    const beat = dur / (bars * 4);
    const beats = bars * 4;
    // Точка: последний аккорд, после которого музыка только затухает (около 1,5 с до конца).
    const end = Math.max(1, Math.round((dur - 1.5) / beat));
    const root = M.root + M.keys[Math.floor(rand() * M.keys.length)];
    const loop = M.loops[Math.floor(rand() * M.loops.length)];
    const slot = 4 / M.perBar;
    const slots = Math.ceil(end / slot);
    const chordAt = (s) => loop[(((s - slots) % loop.length) + loop.length) % loop.length];
    const at = (b) => b * beat;
    const intro = bars >= 3 ? 4 : 0;   // вступление без полного ритма
    const fill = end - 1;              // последняя доля перед точкой
    const pat = Math.floor(rand() * 4);
    const both = (fn) => { fn(dry, 1); fn(wet, 0.35); };
    const eachChord = (fn) => {
      for (let s = 0; s < slots; s++) fn(chordAt(s), s * slot, Math.min(slot, end - s * slot), s);
    };
    const notes = (ch) => ch.slice(1).map((n) => root + n);
    const jit = () => (rand() - 0.5) * 0.012;

    if (id === 'lofi') {
      const swing = beat * 0.09;
      eachChord((ch, b, len) => {
        notes(ch).forEach((n, i) => both((o, k) => kit.epiano(o, at(b) + i * 0.014, n, at(len) * 1.25, 0.17 * k, (i - 1.5) * 0.25)));
        if (len >= 2) notes(ch).slice(1, 3).forEach((n) => kit.epiano(wet, at(b + 1.5) + swing, n, beat, 0.07, 0.2));
        kit.bass(dry, at(b), root + ch[0] - 12, at(Math.min(1.4, len)), 0.3, 'triangle', 500);
        if (len >= 2) kit.bass(dry, at(b + 1.5) + swing, root + ch[0] - 12, beat * 0.45, 0.2, 'triangle', 500);
      });
      const tune = [[0, 2], [1, 3], [3, 1], [2, 0]][pat];
      const scale = [12, 14, 16, 19, 21, 24];
      for (let b = intro; b < end - 1; b += 2) {
        [0.5, 1, 1.5].forEach((o, i) => {
          if (rand() < 0.75) both((x, k) => kit.bell(x, at(b + o) + (i % 2 ? 0 : swing) + 0.01, root + scale[(tune[i % 2] + i + b / 2) % 6], beat * 1.5, 0.1 * k, 0.35));
        });
      }
      for (let b = 0; b < end; b++) {
        if (b % 4 === 0 || (b % 4 === 2 && b >= intro)) kit.kick(dry, at(b), 0.6, 110, 48, 0.22);
        if (b % 4 === 2 && b >= intro && b + 0.5 < end) kit.kick(dry, at(b + 0.5) + swing, 0.4, 110, 48, 0.18);
        if (b % 2 === 1 && (b >= intro || b === fill)) kit.snare(dry, at(b) + 0.008, 0.28);
        kit.hiss(dry, at(b) + 0.004, 0.09, 'highpass', 7000, 0.05, 0.25);
        kit.hiss(dry, at(b + 0.5) + swing + jit() * 0.5, 0.06, 'highpass', 7000, 0.04, 0.25);
      }
      // лёгкий шорох пластинки
      kit.chain(kit.noise(0, dur), kit.filt('bandpass', 2500, 0.4), kit.env(0, 0.3, 0.006, 60), dry);
      notes(M.tonic).forEach((n, i) => both((o, k) => kit.epiano(o, at(end) + i * 0.03, n, 2.2, 0.18 * k, (i - 1.5) * 0.25)));
      both((o, k) => kit.bell(o, at(end) + 0.14, root + 24, 1.8, 0.07 * k, 0.3));
      kit.bass(dry, at(end), root - 12, 1.3, 0.3, 'triangle', 400);
      kit.kick(dry, at(end), 0.6, 110, 48, 0.25);
    }

    if (id === 'house') {
      const rhythm = [[0, 0.75, 1.5, 2.5, 3.25], [0, 0.75, 1.5, 2.25, 3], [0.5, 1.5, 2.5, 3.25, 3.75], [0, 1.5, 2, 2.75, 3.5]][pat];
      const lead = [[0, 1, 2, 1, 3, 2], [3, 2, 1, 2, 0, 1], [2, 3, 2, 1, 2, 0], [0, 2, 3, 2, 1, 3]][Math.floor(rand() * 4)];
      eachChord((ch, b, len) => {
        const open = b < intro ? 1300 : 3800;
        rhythm.filter((r) => r < len).forEach((r) => notes(ch).forEach((n) => both((o, k) => kit.stab(o, at(b + r), n + 12, 0.26, 0.075 * k, open))));
        for (let i = 0; i < len; i++) {
          kit.bass(dry, at(b + i + 0.5), root + ch[0] - 12, beat * 0.42, 0.3, 'sawtooth', 420);
          if (b >= intro) kit.bass(dry, at(b + i + 0.75), root + ch[0] - (i % 2 ? 0 : 12), beat * 0.22, 0.2, 'sawtooth', 600);
        }
        if (b >= intro) {
          const v = notes(ch); v.push(v[0] + 12);
          [0, 0.75, 1.5, 2, 2.75, 3.5].filter((r) => r < len).forEach((r, i) => both((o, k) => kit.pluck(o, at(b + r), v[lead[i] % v.length] + 24, 0.32, 0.13 * k, i % 2 ? 0.35 : -0.35, 5)));
        }
      });
      for (let b = 0; b < end; b++) {
        kit.kick(dry, at(b), 0.75, 170, 50, 0.2);
        if (b % 2 === 1 && b >= Math.min(intro, 2)) both((o, k) => kit.clap(o, at(b), 0.36 * k));
        kit.hiss(dry, at(b + 0.5), b < intro ? 0.08 : 0.15, 'highpass', 8000, 0.09, 0.15);
        if (b >= intro) [0.25, 0.75].forEach((o) => kit.hiss(dry, at(b + o), 0.05, 'highpass', 9500, 0.03, -0.3));
      }
      [0, 0.25, 0.5, 0.75].forEach((o) => kit.snare(dry, at(fill + o), 0.1 + o * 0.2));
      if (intro && intro < end) kit.hiss(wet, at(intro), 0.2, 'highpass', 5000, 1.1, 0);
      notes(M.tonic).forEach((n) => both((o, k) => kit.stab(o, at(end), n + 12, 2.6, 0.08 * k, 4200)));
      both((o, k) => kit.pluck(o, at(end), root + 36, 2.2, 0.09 * k, 0, 5));
      kit.bass(dry, at(end), root - 12, 1.3, 0.28, 'sawtooth', 380);
      kit.kick(dry, at(end), 0.8, 170, 46, 0.35);
      kit.hiss(wet, at(end), 0.24, 'highpass', 5000, 1.1, 0);
    }

    if (id === 'ambient') {
      eachChord((ch, b, len, s) => {
        const t = at(b);
        notes(ch).forEach((n) => both((o, k) => kit.pad(o, t, n, at(len), 0.05 * k, s ? 0.45 : 0.25, 0.9, 1100 + s * 130)));
        kit.pad(dry, t, root + ch[0] - 12, at(len), 0.055, 0.2, 0.5, 260);
        const v = notes(ch);
        const order = [[0, 2, 3, 1], [3, 1, 2, 0], [0, 1, 2, 3], [2, 3, 1, 3]][pat];
        for (let i = 0; i < len * 2; i++) {
          both((o, k) => kit.bell(o, at(b + i / 2) + jit() + 0.007, v[order[i % 4]] + 12, 1.5, (i ? 0.08 : 0.11) * (k === 1 ? 0.7 : 1.4), (i % 2 ? 1 : -1) * 0.45));
        }
      });
      for (let b = 0; b < end; b++) {
        if (b % 2 === 0) kit.kick(dry, at(b), 0.3, 75, 42, 0.4);
        if (b >= intro && b % 2 === 1) kit.hiss(wet, at(b), 0.1, 'bandpass', 5200, 0.12, 0.3);
        if (b >= intro) kit.hiss(dry, at(b + 0.5), 0.022, 'highpass', 9000, 0.07, -0.3);
      }
      notes(M.tonic).forEach((n, i) => {
        both((o, k) => kit.pad(o, at(end), n, 1.1, 0.045 * k, 0.06, 0.9, 1700));
        both((o, k) => kit.bell(o, at(end) + i * 0.07, n + 12, 2, 0.08 * k, (i - 1.5) * 0.3));
      });
      kit.pad(dry, at(end), root - 12, 1.1, 0.07, 0.04, 0.8, 260);
      kit.kick(dry, at(end), 0.36, 75, 40, 0.6);
    }

    if (id === 'plucks') {
      const arp = [[0, 2, 1, 3, 2, 1, 3, 2], [0, 1, 2, 3, 2, 3, 1, 2], [3, 2, 1, 2, 0, 1, 2, 3], [0, 3, 1, 3, 2, 3, 1, 3]][pat];
      eachChord((ch, b, len) => {
        const v = notes(ch).slice(0, 3); v.push(root + ch[1] + 12);
        for (let i = 0; i < len * 4; i++) {
          if (i % 4 === 1 && b < intro) continue;
          both((o, k) => kit.pluck(o, at(b + i / 4), v[arp[i % 8]] + 12, 0.24, (i % 4 === 0 ? 0.2 : 0.13) * k, (i % 2 ? 1 : -1) * 0.4, 5));
        }
        kit.bass(dry, at(b), root + ch[0] - 12, beat * 0.55, 0.3, 'triangle', 700);
        if (len >= 2) kit.bass(dry, at(b + 1.5), root + ch[0], beat * 0.3, 0.22, 'triangle', 700);
      });
      // свистящая мелодия по пентатонике
      const pent = [12, 14, 16, 19, 21, 24];
      let pos = 2 + Math.floor(rand() * 3);
      for (let b = intro; b < end; b++) {
        [0, 0.5].forEach((o) => {
          if (o && rand() < 0.45) return;
          pos = Math.max(0, Math.min(5, pos + Math.floor(rand() * 5) - 2));
          both((x, k) => kit.bell(x, at(b + o), root + pent[pos] + 12, 0.42, 0.11 * k, 0.15));
        });
      }
      for (let b = 0; b < end; b++) {
        if (b % 2 === 0) kit.kick(dry, at(b), 0.55, 140, 55, 0.16);
        if (b % 4 === 2 && b >= intro && b + 0.75 < end) kit.kick(dry, at(b + 0.75), 0.35, 140, 55, 0.14);
        if (b % 2 === 1) both((o, k) => kit.hiss(o, at(b), 0.32 * k, 'bandpass', 2600, 0.05, 0));   // щелчок пальцами
        [0.25, 0.5, 0.75].forEach((o) => kit.hiss(dry, at(b + o), o === 0.5 ? 0.08 : 0.04, 'highpass', 8500, 0.035, 0.35));
      }
      [0, 0.25, 0.5, 0.75].forEach((o, i) => kit.kick(dry, at(fill + o), 0.2, 420 + i * 90, 260 + i * 60, 0.07));
      notes(M.tonic).forEach((n, i) => both((o, k) => kit.pluck(o, at(end) + i * 0.035, n + 12, 2, 0.14 * k, (i - 1.5) * 0.3, 6)));
      both((o, k) => kit.bell(o, at(end) + 0.14, root + 36, 2.2, 0.08 * k, 0));
      kit.bass(dry, at(end), root - 12, 0.7, 0.32, 'triangle', 600);
      kit.kick(dry, at(end), 0.6, 140, 52, 0.25);
    }
    return { beat, end };
  }

  function playHit(kit, h, next, dur, out, wet) {
    const t = h.t;
    if (h.type === 'impact') {
      kit.kick(out, t, 0.85, 130, 36, 0.55);
      kit.hiss(out, t, 0.32, 'lowpass', 1400, 0.16, 0);
      kit.hiss(wet, t, 0.4, 'bandpass', 900, 0.25, 0);
    } else if (h.type === 'pop') {
      const o = kit.osc('sine', 420, t, t + 0.2);
      o.frequency.setValueAtTime(420, t);
      o.frequency.exponentialRampToValueAtTime(1050, t + 0.06);
      const g = kit.env(t, 0.003, 0.45, 0.13);
      kit.chain(o, g, out);
      kit.hiss(wet, t, 0.12, 'highpass', 4000, 0.03, 0);
    } else if (h.type === 'whoosh') {
      const len = 0.5;
      const f = kit.filt('bandpass', 500, 0.9);
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(4200, t + 0.2);
      f.frequency.exponentialRampToValueAtTime(700, t + len);
      const g = kit.env(t, 0.18, 1.1, len - 0.18);
      const p = kit.pan(-0.6);
      if (p.pan) { p.pan.setValueAtTime(-0.6, t); p.pan.linearRampToValueAtTime(0.6, t + len); }
      kit.chain(kit.noise(t, len + 0.05), f, g, p, out);
      g.connect(wet);
    } else if (h.type === 'riser') {
      // Нарастание заканчивается ровно на следующем ударе, если он рядом.
      const len = Math.min(dur - t, next && next - t <= 3 ? next - t : 1);
      if (len < 0.05) return;
      const ramp = (peak) => {
        const g = kit.gain();
        g.gain.setValueAtTime(0, 0);
        g.gain.setValueAtTime(peak * 0.05, t);
        g.gain.exponentialRampToValueAtTime(peak, t + len * 0.96);
        g.gain.linearRampToValueAtTime(0, t + len);
        return g;
      };
      const f = kit.filt('bandpass', 400, 1.4);
      f.frequency.setValueAtTime(400, t);
      f.frequency.exponentialRampToValueAtTime(7000, t + len);
      const g = ramp(0.38);
      kit.chain(kit.noise(t, len), f, g, out);
      g.connect(wet);
      const o = kit.osc('sawtooth', 180, t, t + len);
      o.frequency.setValueAtTime(180, t);
      o.frequency.exponentialRampToValueAtTime(720, t + len);
      kit.chain(o, kit.filt('lowpass', 1600), ramp(0.05), out);
    }
  }

  // Общая кривая громкости музыки: провалы под ударами и «дыхание» под бочку в хаусе.
  function duckCurve(hits, dur, grid) {
    const n = Math.ceil(dur * 250) + 1;
    const c = new Float32Array(n).fill(1);
    const depth = { impact: 0.5, whoosh: 0.22, riser: 0, pop: 0.12 };
    const dip = (t, d, hold, rel) => {
      const from = Math.max(0, Math.floor((t - 0.02) * 250));
      const to = Math.min(n - 1, Math.ceil((t + hold + rel) * 250));
      for (let i = from; i <= to; i++) {
        const x = i * dur / (n - 1) - t;
        const k = x < 0 ? 1 + x / 0.02 : x < hold ? 1 : 1 - (x - hold) / rel;
        c[i] = Math.min(c[i], 1 - d * Math.max(0, Math.min(1, k)));
      }
    };
    hits.forEach((h) => { if (depth[h.type]) dip(h.t, depth[h.type], h.type === 'impact' ? 0.12 : 0.2, 0.3); });
    if (grid) for (let b = 0; b <= grid.end; b++) dip(b * grid.beat, 0.4, 0.04, grid.beat * 0.45);
    return c;
  }

  function finish(buf, targetRms) {
    const L = buf.getChannelData(0), R = buf.getChannelData(1), n = L.length;
    let sum = 0, peak = 0;
    for (let i = 0; i < n; i++) {
      sum += L[i] * L[i] + R[i] * R[i];
      peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    }
    const rms = Math.sqrt(sum / (2 * n));
    const gain = targetRms && rms > 1e-6 ? targetRms / rms : peak > PEAK ? PEAK / peak : 1;
    // Выше колена уровень плавно прижимается и никогда не превышает PEAK.
    const knee = 0.62, room = PEAK - knee;
    const soft = (x) => {
      const a = Math.abs(x);
      return a <= knee ? x : Math.sign(x) * (knee + room * Math.tanh((a - knee) / room));
    };
    const fin = Math.min(n, Math.round(SR * 0.004)), fout = Math.min(n, Math.round(SR * 0.7));
    for (let i = 0; i < n; i++) {
      let g = 1;
      if (i < fin) g = i / fin;
      const left = n - 1 - i;
      if (left < fout) g *= 0.5 - 0.5 * Math.cos(Math.PI * left / fout);
      L[i] = soft(L[i] * gain) * g;
      R[i] = soft(R[i] * gain) * g;
    }
    return buf;
  }

  async function render(opts) {
    const o = opts || {};
    const dur = Number(o.dur);
    if (!(dur > 0)) throw new Error('Sound.render: нужна длительность dur');
    const id = o.mood || 'none';
    if (id !== 'none' && !MUSIC[id]) throw new Error('Sound.render: неизвестное настроение ' + id);
    const hits = (o.hits || [])
      .filter((h) => h && h.t >= 0 && h.t < dur)
      .sort((a, b) => a.t - b.t);

    const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!Ctx) throw new Error('Браузер не умеет синтезировать звук');
    const ctx = new Ctx(2, Math.round(dur * SR), SR);
    const rand = rng(seedOf(o.seed) ^ seedOf(id));
    const kit = makeKit(ctx, rand);

    if (id !== 'none') {
      const bus = ctx.createGain(), wet = ctx.createGain();
      const verb = kit.impulse(id === 'ambient' ? 2.8 : id === 'house' ? 1.2 : 1.6, id === 'lofi' ? 0.25 : 0.5);
      const cut = kit.filt('lowpass', id === 'lofi' ? 5200 : 17000);
      const low = kit.filt('highpass', 32);
      kit.chain(wet, verb, bus);
      kit.chain(bus, cut, low, ctx.destination);
      const grid = compose(kit, id, dur, rand, bus, wet);
      bus.gain.value = 1;
      bus.gain.setValueCurveAtTime(duckCurve(hits, dur, id === 'house' ? grid : null), 0, dur);
    }
    if (hits.length) {
      const fx = ctx.createGain(), fxWet = ctx.createGain();
      // Эффекты держатся чуть выше музыки, громкость которой у настроений разная.
      fx.gain.value = id === 'none' ? 0.8 : { lofi: 0.62, house: 0.8, ambient: 0.5, plucks: 0.6 }[id];
      fxWet.gain.value = 0.5;
      kit.chain(fxWet, kit.impulse(1.3, 0.4), fx);
      fx.connect(ctx.destination);
      hits.forEach((h, i) => {
        const next = hits.slice(i + 1).find((x) => x.type !== 'riser' && x.t > h.t);
        playHit(kit, h, next && next.t, dur, fx, fxWet);
      });
    }
    return finish(await ctx.startRendering(), id === 'none' ? 0 : MUSIC[id].rms);
  }

  window.Sound = { moods, render };
})();
