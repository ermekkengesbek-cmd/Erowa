/* window.Templates: четыре анимированных шаблона 1080×1920.
   render(ctx, t, d) зависит только от аргументов. Кэш хранит лишь заготовки (спрайты, разбивку
   текста) и на картинку не влияет. ctx.filter не используется: его нет в Safari. */
(function () {
  'use strict';

  const W = 1080, H = 1920, TOP = 220, BOT = 1560, MX = 80, CW = W - 2 * MX, TAU = Math.PI * 2;

  /* ───────── движение ───────── */
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, k) => a + (b - a) * k;
  const E = {
    in: x => x * x * x,
    out: x => 1 - Math.pow(1 - x, 3),
    outQ: x => 1 - Math.pow(1 - x, 5),
    expo: x => (x >= 1 ? 1 : (1 - Math.pow(2, -10 * x)) / (1 - 1 / 1024)),
    io: x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
    ioQ: x => (x < .5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2),
    back: x => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2),
    sine: x => .5 - Math.cos(Math.PI * x) / 2
  };
  const P = (t, a, len, ease = E.expo) => ease(clamp((t - a) / len));
  // затухающая пружина: 0 → 1 с перелётом, x в секундах
  const spring = (x, f = 1.7, z = 6.5) => (x <= 0 ? 0 : 1 - Math.exp(-z * x) * Math.cos(TAU * f * x));
  // счёт «тик-так»: ступенчатый ход с мягкой посадкой
  const tick = (t, period, share = .55) => {
    const b = Math.floor(t / period), f = t / period - b;
    return b + E.back(clamp(f / share));
  };
  const hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const wave = (t, period, ph = 0) => Math.sin(TAU * (t / period + ph));

  /* ───────── цвет ───────── */
  const rgb = c => {
    const m = /^#?([0-9a-f]{6})/i.exec(c || '');
    const n = m ? parseInt(m[1], 16) : 0x888888;
    return [n >> 16, (n >> 8) & 255, n & 255];
  };
  const hex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => lerp(v, q[i], k))); };
  const rgba = (c, a) => { const p = rgb(c); return `rgba(${p[0]},${p[1]},${p[2]},${a})`; };
  const lum = c => {
    const p = rgb(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * p[0] + .7152 * p[1] + .0722 * p[2];
  };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  // цвет текста на фоне bg; pref берём, только если он читается
  const ink = (bg, pref, min = 4) => {
    if (pref && contrast(pref, bg) >= min) return pref;
    const dark = mix('#0c0c0e', bg, .08), light = mix('#ffffff', bg, .04);
    return contrast(dark, bg) >= contrast(light, bg) ? dark : light;
  };
  // развести цвет c с фоном, если они почти совпали
  const sep = (c, bg, min = 1.35) => {
    const to = lum(bg) > .3 ? '#000000' : '#ffffff';
    let r = c;
    for (let k = .08; contrast(r, bg) < min && k <= 1; k += .08) r = mix(c, to, k);
    return r;
  };

  /* ───────── кэш и холсты ───────── */
  const store = new WeakMap(), common = new Map();
  function memo(obj, key, make) {
    let m = common;
    if (obj) {
      m = store.get(obj);
      if (!m) store.set(obj, m = new Map());
      key += '|' + obj.width + 'x' + obj.height;
    }
    if (m.has(key)) return m.get(key);
    if (m.size > 260) m.clear();
    const v = make();
    m.set(key, v);
    return v;
  }
  const canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  };
  // размытие тремя проходами по предумноженному RGBA
  function blur(c, r) {
    const g = c.getContext('2d'), w = c.width, h = c.height, im = g.getImageData(0, 0, w, h), n = w * h;
    let a = new Float32Array(n * 4), b = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i += 4) {
      const k = im.data[i + 3] / 255;
      a[i] = im.data[i] * k; a[i + 1] = im.data[i + 1] * k; a[i + 2] = im.data[i + 2] * k; a[i + 3] = im.data[i + 3];
    }
    const pass = (s, o, len, cnt, st, stLine) => {
      for (let l = 0; l < cnt; l++) for (let ch = 0; ch < 4; ch++) {
        const base = l * stLine + ch;
        let sum = 0;
        for (let i = 0; i <= r && i < len; i++) sum += s[base + i * st];
        for (let i = 0; i < len; i++) {
          o[base + i * st] = sum / (2 * r + 1);
          if (i + r + 1 < len) sum += s[base + (i + r + 1) * st];
          if (i - r >= 0) sum -= s[base + (i - r) * st];
        }
      }
    };
    for (let k = 0; k < 3; k++) { pass(a, b, w, h, 4, w * 4); pass(b, a, h, w, w * 4, 4); }
    for (let i = 0; i < n * 4; i += 4) {
      const k = a[i + 3] / 255;
      im.data[i] = k > .002 ? a[i] / k : 0; im.data[i + 1] = k > .002 ? a[i + 1] / k : 0;
      im.data[i + 2] = k > .002 ? a[i + 2] / k : 0; im.data[i + 3] = a[i + 3];
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  function rr(ctx, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  const fillAll = (ctx, c) => { ctx.fillStyle = c; ctx.fillRect(-60, -60, W + 120, H + 120); };
  const inside = (ctx, fn) => { ctx.save(); fn(); ctx.restore(); };
  const clipRect = (ctx, x, y, w, h) => { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); };

  /* ───────── текст ───────── */
  const FONT = {
    U9: [900, 'Unbounded'], U7: [700, 'Unbounded'], R7: [700, 'Rubik'], R5: [500, 'Rubik'], R4: [400, 'Rubik']
  };
  const font = (f, s) => `${FONT[f][0]} ${s}px ${FONT[f][1]}, sans-serif`;
  const clean = s => String(s == null ? '' : s).replace(/\s+/g, m => (/^\u00a0+$/.test(m) ? '\u00a0' : ' ')).trim();
  const up = s => clean(s).toLocaleUpperCase('ru');
  // ширина зависит от того, загрузился ли шрифт, поэтому проба входит в ключ кэша
  function probe(ctx, f) { ctx.font = font(f, 100); return Math.round(ctx.measureText('Жщю0W').width * 10); }

  /* Подбор кегля: o = {f, w, size, min, lines, h, lh}. null для пустой строки. */
  function fit(ctx, text, o) {
    // число, его разряды и валюта не разрываются между строками
    text = clean(text).replace(/(\d) (?=\d|[₽$€₸₴£¥%]|руб|тг|сом|р\.)/gi, '$1\u00a0');
    if (!text) return null;
    if (o.one) { const q = fit(ctx, text, Object.assign({}, o, { one: 0, lines: 1, min: o.one })); if (q.w <= o.w && !q.lines[0].endsWith('…')) return q; }
    const f = o.f, lh = o.lh || 1.1, min = o.min || 34, maxL = o.lines || 2, maxH = o.h || 1e9;
    return memo(null, ['fit', text, f, o.w, o.size, min, maxL, maxH, lh, probe(ctx, f)].join('|'), () => {
      ctx.font = font(f, 100);
      const mw = s => ctx.measureText(s).width / 100, sp = mw(' ');
      let words = text.split(' ').map(s => [s, mw(s)]);
      const wrap = lim => {
        const out = []; let cur = '', cw = 0;
        for (const [s, sw] of words) {
          if (cur && cw + sp + sw > lim) { out.push([cur, cw]); cur = s; cw = sw; }
          else { cw += (cur ? sp : 0) + sw; cur += (cur ? ' ' : '') + s; }
        }
        out.push([cur, cw]);
        return out;
      };
      let size = o.size, L;
      for (;;) {
        L = wrap(o.w / size);
        const ok = L.length <= maxL && L.length * size * lh <= maxH && L.every(l => l[1] * size <= o.w + .5);
        if (ok || size <= min) break;
        size = Math.max(min, Math.floor(size * .95));
      }
      const lim = (o.w + .6) / size;
      if (L.some(l => l[1] > lim)) { // слово не влезло даже мелким: режем по буквам
        const cut = [];
        for (const [s, sw] of words) {
          if (sw <= lim) { cut.push([s, sw]); continue; }
          let part = '';
          for (const ch of Array.from(s)) {
            if (part && mw(part + ch) > lim) { cut.push([part, mw(part)]); part = ch; } else part += ch;
          }
          cut.push([part, mw(part)]);
        }
        words = cut; L = wrap(lim);
      }
      const cap = Math.max(1, Math.min(maxL, Math.floor(maxH / (size * lh))));
      if (L.length > cap) {
        L = L.slice(0, cap);
        let s = L[cap - 1][0];
        while (s && mw(s + '…') > lim) s = s.slice(0, -1);
        L[cap - 1] = [s.trimEnd() + '…', mw(s.trimEnd() + '…')];
      } else if (L.length > 1) { // выравниваем длину строк
        let a = lim * .4, b = lim;
        for (let i = 0; i < 9; i++) { const m = (a + b) / 2, q = wrap(m); if (q.length <= L.length && q.every(l => l[1] <= m)) b = m; else a = m; }
        L = wrap(b);
      }
      return { f, size, lh, lines: L.map(l => l[0]), ws: L.map(l => l[1] * size), w: Math.max(...L.map(l => l[1])) * size, h: L.length * size * lh };
    });
  }
  const baseOf = (b, i) => (i + .5) * b.size * b.lh + b.size * .355;
  /* Блок текста, строки выезжают из-под маски. o: {align, t, at, gap, len, from, ease} */
  function say(ctx, b, x, y, color, o = {}) {
    if (!b) return;
    const al = o.align || 'left', step = b.size * b.lh;
    ctx.save();
    ctx.font = font(b.f, b.size); ctx.fillStyle = color; ctx.textAlign = al; ctx.textBaseline = 'alphabetic';
    b.lines.forEach((s, i) => {
      const p = o.t == null ? 1 : P(o.t, (o.at || 0) + i * (o.gap == null ? .08 : o.gap), o.len || .6, o.ease || E.expo);
      if (p <= 0) return;
      const by = y + baseOf(b, i);
      if (p > .9995) { ctx.fillText(s, x, by); return; }
      ctx.save();
      clipRect(ctx, -200, y + i * step - b.size * .14, W + 400, step + b.size * .26);
      ctx.translate(x, by + (o.from || 1) * (1 - p) * step * 1.25);
      ctx.rotate((1 - p) * .05 * (o.from || 1));
      ctx.fillText(s, 0, 0);
      ctx.restore();
    });
    ctx.restore();
  }

  /* ───────── товар и логотип ───────── */
  const okImg = c => !!(c && c.width > 1 && c.height > 1);
  function pixels(src, max) {
    const k = Math.min(1, max / Math.max(src.width, src.height)), c = canvas(src.width * k, src.height * k);
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0, c.width, c.height);
    try { return { w: c.width, h: c.height, a: g.getImageData(0, 0, c.width, c.height).data }; } catch (e) { return null; }
  }
  function bounds(src) {
    const p = pixels(src, 256), full = { x: 0, y: 0, w: src.width, h: src.height };
    if (!p) return full;
    let x0 = p.w, y0 = p.h, x1 = -1, y1 = -1;
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.a[(y * p.w + x) * 4 + 3] > 20) {
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return full;
    const kx = src.width / p.w, ky = src.height / p.h;
    x0 = Math.max(0, x0 - .5); y0 = Math.max(0, y0 - .5);
    return { x: x0 * kx, y: y0 * ky, w: Math.min(src.width - x0 * kx, (x1 + 1.5 - x0) * kx), h: Math.min(src.height - y0 * ky, (y1 + 1.5 - y0) * ky) };
  }
  // нет фото: коробка с логотипом или первой буквой названия
  function standIn(ctx, d) {
    const ch = (Array.from(clean(d.name))[0] || '').toLocaleUpperCase('ru');
    return memo(okImg(d.logo) ? d.logo : null, ['stand', ch, d.c1, d.c3, probe(ctx, 'U9')].join('|'), () => {
      const c = canvas(660, 820), g = c.getContext('2d'), col = sep(rgb(d.c3) && d.c3, d.c1, 1.6), side = mix(col, '#000000', .28);
      g.fillStyle = side; g.beginPath(); g.moveTo(540, 90); g.lineTo(660, 20); g.lineTo(660, 740); g.lineTo(540, 820); g.fill();
      g.fillStyle = mix(col, '#ffffff', .3); g.beginPath(); g.moveTo(0, 90); g.lineTo(130, 20); g.lineTo(660, 20); g.lineTo(540, 90); g.fill();
      const gr = g.createLinearGradient(0, 90, 540, 820);
      gr.addColorStop(0, mix(col, '#ffffff', .1)); gr.addColorStop(1, mix(col, '#000000', .08));
      g.fillStyle = gr; g.fillRect(0, 90, 541, 730);
      if (okImg(d.logo)) drawLogo(g, d, 270, 440, 380, 300, col);
      else {
        g.fillStyle = ink(col); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        if (ch) { g.font = font('U9', 330); g.fillText(ch, 270, 450 + 118); }
        else { g.beginPath(); g.arc(270, 455, 120, 0, TAU); g.fill(); }
      }
      return c;
    });
  }
  function getHero(ctx, d) {
    const real = okImg(d.product), src = real ? d.product : standIn(ctx, d), cut = real ? !!d.cutout : true;
    return memo(src, 'hero' + cut, () => {
      let b = cut ? bounds(src) : { x: 0, y: 0, w: src.width, h: src.height };
      if (!cut) { // слишком вытянутое фото подрезаем
        const a = b.w / b.h;
        if (a > 1.35) { const w = b.h * 1.35; b = { x: (b.w - w) / 2, y: 0, w, h: b.h }; }
        else if (a < .62) { const h = b.w / .62; b = { x: 0, y: (b.h - h) / 2, w: b.w, h }; }
      }
      const k = Math.min(1, 1500 / Math.max(b.w, b.h));
      let c = canvas(b.w * k, b.h * k), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      if (!cut) { rr(g, 0, 0, c.width, c.height, Math.min(c.width, c.height) * .07); g.clip(); }
      g.drawImage(src, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
      const levels = [c];
      while (Math.max(c.width, c.height) > 180) {
        const n = canvas(c.width / 2, c.height / 2), q = n.getContext('2d');
        q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, n.width, n.height);
        levels.push(c = n);
      }
      return { levels, w: levels[0].width, h: levels[0].height, cut, tints: new Map(), shadow: null };
    });
  }
  // {w,h} товара, вписанного в рамку
  const box = (h, bw, bh) => { const k = Math.min(bw / h.w, bh / h.h); return { w: h.w * k, h: h.h * k }; };
  function level(ctx, list, w) {
    const m = ctx.getTransform(), need = w * Math.hypot(m.a, m.b);
    let i = 0;
    while (i + 1 < list.length && list[i + 1].width >= need * .8) i++;
    return list[i];
  }
  // рисует товар с левым верхним углом x, y
  const put = (ctx, h, x, y, w, ht) => ctx.drawImage(level(ctx, h.levels, w), x, y, w, ht);
  function tint(h, color, amount) {
    const key = color + amount;
    if (!h.tints.has(key)) {
      if (h.tints.size > 24) h.tints.clear();
      const s = h.levels.find(l => Math.max(l.width, l.height) <= 800) || h.levels[h.levels.length - 1];
      const c = canvas(s.width, s.height), g = c.getContext('2d');
      g.drawImage(s, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = amount; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
      h.tints.set(key, c);
    }
    return h.tints.get(key);
  }
  // мягкая тень-силуэт: заготовка с полями 30%
  function softShadow(ctx, h, x, y, w, ht, alpha) {
    if (alpha <= 0) return;
    if (!h.shadow) {
      const s = h.levels[h.levels.length - 1], pw = Math.round(s.width * .3), ph = Math.round(s.height * .3);
      const c = canvas(s.width + pw * 2, s.height + ph * 2), g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(s, pw, ph); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      try { blur(c, Math.max(2, Math.round(Math.min(s.width, s.height) * .045))); } catch (e) { /* чужой холст: останется резкой */ }
      h.shadow = { c, kx: pw / s.width, ky: ph / s.height };
    }
    const s = h.shadow;
    ctx.save(); ctx.globalAlpha *= alpha;
    ctx.drawImage(s.c, x - w * s.kx, y - ht * s.ky, w * (1 + 2 * s.kx), ht * (1 + 2 * s.ky));
    ctx.restore();
  }
  /* Товар по центру cx, cy с поворотом. o: {rot, sx, sy, hard:[цвет,dx,dy], soft:[alpha,dx,dy]} */
  function hero(ctx, h, cx, cy, s, o = {}) {
    ctx.save();
    if (o.soft) { ctx.save(); ctx.translate(cx + o.soft[1], cy + o.soft[2]); ctx.rotate(o.rot || 0); ctx.scale(o.sx || 1, o.sy || o.sx || 1); softShadow(ctx, h, -s.w / 2, -s.h / 2, s.w, s.h, o.soft[0]); ctx.restore(); }
    if (o.hard) { ctx.save(); ctx.translate(cx + o.hard[1], cy + o.hard[2]); ctx.rotate(o.rot || 0); ctx.scale(o.sx || 1, o.sy || o.sx || 1); ctx.drawImage(tint(h, o.hard[0], 1), -s.w / 2, -s.h / 2, s.w, s.h); ctx.restore(); }
    ctx.translate(cx, cy); ctx.rotate(o.rot || 0); ctx.scale(o.sx || 1, o.sy || o.sx || 1);
    put(ctx, h, -s.w / 2, -s.h / 2, s.w, s.h);
    ctx.restore();
  }
  // блик: светлая полоса только по силуэту товара
  function glint(ctx, h, x, y, w, ht, p) {
    if (p <= 0 || p >= 1) return;
    const img = tint(h, '#ffffff', 1), c = lerp(-w * .5, w * 1.5, p), sk = ht * .22;
    for (const k of [1, .66, .36, .14]) {
      ctx.save(); ctx.beginPath();
      const b = w * .2 * k;
      ctx.moveTo(x + c - b + sk, y); ctx.lineTo(x + c + b + sk, y); ctx.lineTo(x + c + b - sk, y + ht); ctx.lineTo(x + c - b - sk, y + ht);
      ctx.clip(); ctx.globalAlpha = .1; ctx.drawImage(img, x, y, w, ht); ctx.restore();
    }
  }

  function logoInfo(logo) {
    return memo(logo, 'logo', () => {
      const b = bounds(logo), p = pixels(logo, 96);
      let solid = 0, n = 0, L = 0;
      if (p) for (let i = 0; i < p.a.length; i += 4) if (p.a[i + 3] > 128) { n++; L += lum(hex([p.a[i], p.a[i + 1], p.a[i + 2]])); }
      solid = p ? n / (p.w * p.h) : 1;
      const k = Math.min(1, 640 / Math.max(b.w, b.h)), c = canvas(b.w * k, b.h * k), g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      if (solid > .97) { rr(g, 0, 0, c.width, c.height, Math.min(c.width, c.height) * .16); g.clip(); }
      g.drawImage(logo, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
      return { c, solid: solid > .97, lum: n ? L / n : .5 };
    });
  }
  // логотип по центру x, y; если сливается с фоном bg, кладём на плашку
  function drawLogo(ctx, d, x, y, bw, bh, bg, p = 1) {
    if (!okImg(d.logo) || p <= 0) return;
    const g = logoInfo(d.logo), k = Math.min(bw / g.c.width, bh / g.c.height), w = g.c.width * k, h = g.c.height * k;
    const lb = lum(bg), cr = (Math.max(lb, g.lum) + .05) / (Math.min(lb, g.lum) + .05);
    ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
    if (!g.solid && cr < 2.2) {
      ctx.fillStyle = g.lum > .35 ? '#121214' : '#ffffff';
      rr(ctx, -w / 2 - 26, -h / 2 - 18, w + 52, h + 36, 26); ctx.fill();
    }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(g.c, -w / 2, -h / 2, w, h);
    ctx.restore();
  }

  // Unbounded очень широкий: цену в одну строку вытягиваем по высоте, чтобы она держала кадр
  const TALL = b => (b.lines.length > 1 ? 1 : clamp(330 / b.size, 1, 1.75));

  /* ───────── монтаж ───────── */
  // финал стартует не позже 3/4 ролика и успевает собраться за 1.2 с до конца
  const finalAt = dur => Math.min(dur * .75, dur - 2.35);
  function cutsOf(dur, w) {
    const F = finalAt(dur), sum = w.reduce((a, b) => a + b, 0), c = [0];
    let acc = 0;
    for (const x of w) { acc += x; c.push(Math.round(F * acc / sum * 1000) / 1000); }
    return c;
  }
  const pick = (map, dur) => map[dur <= 7 ? 6 : dur <= 12 ? 10 : 15];
  /* Склейка: старый план доигрывает под входящим, пока идёт переход */
  function play(ctx, t, d, cuts, shots, trans, tl) {
    let i = 0;
    while (i + 1 < cuts.length && t >= cuts[i + 1]) i++;
    const run = j => { ctx.save(); shots[j](ctx, t - cuts[j], (j + 1 < cuts.length ? cuts[j + 1] : d.dur) - cuts[j], d); ctx.restore(); };
    ctx.save();
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    clipRect(ctx, 0, 0, W, H);
    const u = t - cuts[i];
    if (i && u < tl) trans(ctx, clamp(u / tl), i, () => run(i - 1), () => run(i)); else run(i);
    ctx.restore();
  }
  const norm = d => Object.assign({}, d, {
    c1: hex(rgb(d.c1)), c2: hex(rgb(d.c2)), c3: hex(rgb(d.c3)), dur: d.dur || 10,
    name: clean(d.name), tagline: clean(d.tagline), price: clean(d.price), oldPrice: clean(d.oldPrice), cta: clean(d.cta)
  });

  const strike = (ctx, x, y, w, th, color, p) => {
    if (p <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.06); ctx.fillStyle = color; ctx.fillRect(-14, -th / 2, (w + 28) * p, th); ctx.restore();
  };
  const vigImg = a => memo(null, 'vig' + a, () => { const c = canvas(270, 480), g = c.getContext('2d'); g.scale(.25, .25); vigIn(g, a); return c; });
  const vignette = (ctx, a) => ctx.drawImage(vigImg(a), 0, 0, W, H);
  function vigIn(ctx, a) {
    const g = ctx.createRadialGradient(W / 2, H * .45, 520, W / 2, H * .5, 1250);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  // мягкие фоны рисуем в малом размере и растягиваем: в разы дешевле, разницы не видно
  let small = null;
  function soft(ctx, x, y, w, h, fn) {
    if (!small) small = canvas(300, 480);
    const g = small.getContext('2d');
    g.setTransform(300 / w, 0, 0, 480 / h, -x * 300 / w, -y * 480 / h);
    g.globalAlpha = 1; fn(g);
    ctx.drawImage(small, 1, 1, 298, 478, x, y, w, h);
  }

  /* ════════════════ 1. СТУДИЯ ════════════════ */
  function podiumTheme(d) {
    const lit = lum(d.c1) > .3;
    return { wall: d.c1, pod: sep(d.c2, d.c1, 1.3), acc: sep(d.c3, d.c1, 1.3), lit, shade: lit ? .3 : .5 };
  }
  // свет из окна: размытые створки
  const gobo = () => memo(null, 'gobo', () => {
    const c = canvas(300, 420), g = c.getContext('2d', { willReadFrequently: true });
    g.fillStyle = '#fff'; g.transform(1, -.22, 0, 1, 0, 40);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) g.fillRect(56 + i * 98, 38 + j * 100, 86, 88);
    return blur(c, 5);
  });
  const wall = (ctx, base, light, power, S) => soft(ctx, -120, -120, W + 240, H + 240, g => wallIn(g, base, light, power, S));
  function wallIn(ctx, base, light, power, S) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, mix(base, '#000000', S.lit ? .1 : .3)); g.addColorStop(.55, base); g.addColorStop(1, mix(base, '#000000', .14));
    ctx.fillStyle = g; ctx.fillRect(-200, -200, W + 400, H + 400);
    const x = lerp(120, 960, light), r = ctx.createRadialGradient(x, 700, 0, x, 700, 900);
    r.addColorStop(0, rgba(mix(base, '#ffffff', .75), (S.lit ? .62 : .3) * power)); r.addColorStop(1, rgba(mix(base, '#ffffff', .75), 0));
    ctx.fillStyle = r; ctx.fillRect(-200, -200, W + 400, H + 400);
    ctx.save(); ctx.globalAlpha = (S.lit ? .5 : .13) * power;
    ctx.translate(lerp(-330, 330, light), 0); ctx.drawImage(gobo(), -60, 40, 1130, 1500); ctx.restore();
  }
  function disc(ctx, cx, cy, rx, ry, hgt, col, light) {
    const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0), k = clamp(light, .12, .88);
    g.addColorStop(0, mix(col, '#000000', .3)); g.addColorStop(k, mix(col, '#ffffff', .12)); g.addColorStop(1, mix(col, '#000000', .34));
    ctx.fillStyle = g; ctx.beginPath();
    ctx.ellipse(cx, cy + hgt, rx, ry, 0, 0, Math.PI); ctx.lineTo(cx - rx, cy); ctx.ellipse(cx, cy, rx, ry, 0, Math.PI, 0, true); ctx.closePath(); ctx.fill();
    const q = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    q.addColorStop(0, mix(col, '#ffffff', light < .5 ? .42 : .16)); q.addColorStop(1, mix(col, '#ffffff', light < .5 ? .14 : .42));
    ctx.fillStyle = q; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
  }
  function blob(ctx, cx, cy, rx, ry, a) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(.5, `rgba(0,0,0,${a * .55})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  }
  // товар стоит нижним краем в (cx, by); тень на полу поворачивается вслед за светом
  function stand(ctx, h, cx, by, s, light, alpha, lift = 0, sq = 1) {
    const w = s.w * (2 - sq), ht = s.h * sq, near = 1 - clamp(lift / 260);
    ctx.save(); ctx.translate(cx, by); ctx.transform(1, 0, (light - .5) * 2.6, .3, 0, 0);
    softShadow(ctx, h, -w / 2, -ht * .92, w, ht, alpha * .5 * near); ctx.restore();
    blob(ctx, cx, by - 4, w * .62, Math.max(18, w * .085), alpha * 1.5 * near);
    put(ctx, h, cx - w / 2, by - ht - lift, w, ht);
  }

  function podWide(ctx, u, L, d) {
    const S = podiumTheme(d), h = getHero(ctx, d), light = lerp(.08, .8, P(u, -.3, L + 1, E.sine));
    const z = lerp(1, 1.13, P(u, 0, L + .8, E.sine)), name = fit(ctx, d.name, { f: 'U7', w: CW, size: 104, min: 36, lines: 4, h: 330, lh: 1.12 });
    const nh = name ? name.h : 0, y0 = 1330, bh = Math.min(860, y0 - 250 - nh - 90);
    ctx.save(); ctx.translate(W / 2, 900); ctx.scale(z, z); ctx.translate(-W / 2, -900);
    wall(ctx, S.wall, light, P(u, -.25, 1, E.out), S);
    const sun = spring(u + .35, .8, 4);
    ctx.fillStyle = mix(S.wall, S.pod, .55); ctx.beginPath(); ctx.arc(W / 2, 1010 + (1 - sun) * 300, 390, 0, TAU); ctx.fill();
    const fl = ctx.createLinearGradient(0, 1400, 0, H); fl.addColorStop(0, mix(S.wall, '#000000', S.lit ? .13 : .38)); fl.addColorStop(1, mix(S.wall, S.lit ? '#ffffff' : '#000000', .1));
    ctx.fillStyle = fl; ctx.fillRect(-200, 1400, W + 400, 800);
    const rise = (1 - spring(u + .3, 1.1, 5)) * 420, s = box(h, 640, bh);
    blob(ctx, W / 2 + (light - .5) * 420, 1620, 640, 90, S.shade * 1.2);
    disc(ctx, W / 2, 1450 + rise * .6, 430, 84, 130, mix(S.pod, '#000000', .1), light);
    blob(ctx, W / 2 + (light - .5) * 90, 1452 + rise * .6, 380, 62, S.shade * .8);
    disc(ctx, W / 2, y0 + rise, 330, 62, 110, S.pod, light);
    const drop = spring(u + .06, 1.25, 5.2), lift = Math.max(0, 1 - drop) * 520;
    stand(ctx, h, W / 2, y0 + 12 + rise, s, light, S.shade, lift, 1 - clamp(drop - 1, 0, .1) * .7);
    glint(ctx, h, W / 2 - s.w / 2, y0 + 12 + rise - s.h - lift, s.w, s.h, P(u, .7, 1, E.io));
    ctx.restore();
    vignette(ctx, S.lit ? .16 : .4);
    say(ctx, name, W / 2, 250, ink(S.wall), { align: 'center', t: u, at: .3, len: .8, gap: .1 });
    if (!name) drawLogo(ctx, d, W / 2, 320, 420, 150, S.wall, spring(u - .3));
  }
  // крупный план: камера едет вдоль товара, снизу плашка с фразой
  const podClose = v => (ctx, u, L, d) => {
    const S = podiumTheme(d), h = getHero(ctx, d), base = v ? S.acc : mix(S.wall, S.pod, .75), SS = { lit: lum(base) > .3 };
    const light = lerp(v ? .9 : .15, v ? .2 : .85, P(u, -.2, L + .8, E.sine));
    wall(ctx, base, light, 1, SS);
    const k = P(u, -.1, L + .7, E.sine), s = box(h, h.cut ? 1500 : 1240, h.cut ? 2700 : 1900), z = lerp(1.1, 1, P(u, 0, 1, E.expo)) * lerp(1, 1.06, k);
    const cy = v ? lerp(H * .72 - s.h * .12, H * .56 - s.h * .2, k) : lerp(H * .28 + s.h * .08, H * .45 + s.h * .16, k);
    const cx = W / 2 + lerp(v ? -90 : 90, v ? 50 : -50, k), rot = lerp(v ? .16 : -.13, v ? .09 : -.07, k);
    hero(ctx, h, cx, cy, s, { rot, sx: z, soft: [S.shade * .8, (.5 - light) * 260, 90] });
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(z, z); glint(ctx, h, -s.w / 2, -s.h / 2, s.w, s.h, P(u, .15, 1.5, E.io)); ctx.restore();
    const b = fit(ctx, v ? (d.name || d.tagline) : (d.tagline || d.name), { f: v ? 'U7' : 'R5', w: CW - 90, size: v ? 74 : 72, min: 36, lines: 4, h: 330, lh: 1.16 });
    if (b) {
      const ph = b.h + 110, p = spring(u - .22, .9, 6.5), y = BOT - ph + (1 - p) * (ph + 460);
      ctx.fillStyle = S.pod; rr(ctx, MX - 20, y, CW + 40, ph, 44); ctx.fill();
      ctx.fillStyle = ink(S.pod, d.c3, 2); ctx.fillRect(MX + 30, y + 46, 10 , (ph - 92) * P(u, .5, .7));
      say(ctx, b, MX + 72, y + 55, ink(S.pod), { t: u, at: .42, len: .75 });
    }
  };
  // три вертикальные створки с разной крупностью
  const podTrip = (ctx, u, L, d) => {
    const S = podiumTheme(d), h = getHero(ctx, d);
    fillAll(ctx, S.wall);
    const cols = [S.pod, S.acc, mix(S.wall, S.pod, .35)], zs = [1.5, 2.3, 1.75], fy = [.2, .5, .78], g = 14, w = (W - 2 * g) / 3;
    const open = P(u, L * .52, .75, E.ioQ); // средняя створка раскрывается
    const ws = [w * (1 - open * .55), w * (1 + open * 1.1), w * (1 - open * .55)];
    let x = 0;
    for (let i = 0; i < 3; i++) {
      const p = P(u, i * .1 - .35, .8, E.outQ), dir = i % 2 ? -1 : 1, y = (1 - p) * H * dir;
      ctx.save(); clipRect(ctx, x, y, ws[i], H); ctx.translate(x + ws[i] / 2, y);
      const gr = ctx.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, mix(cols[i], '#ffffff', .22)); gr.addColorStop(1, mix(cols[i], '#000000', .14));
      ctx.fillStyle = gr; ctx.fillRect(-W, 0, 2 * W, H);
      const k = P(u, -.2, L + .8, E.sine), mid = i === 1 ? open : 0, s0 = box(h, 760, 1050), z = lerp(zs[i], 1.02, mid) * lerp(1.1, 1, p) * (1 + k * .05);
      const s = { w: s0.w * z, h: s0.h * z }, cy = lerp(H / 2 + (.5 - fy[i]) * s.h * .72 + dir * lerp(90, -90, k), 930, mid);
      hero(ctx, h, 0, cy, s, { rot: lerp([.12, -.06, .18][i], 0, mid), soft: [S.shade * .75, lerp(-90, 90, k), 70] });
      ctx.restore();
      x += ws[i] + g;
    }
  };
  // название стеной, товар перед ним, тень от окна проходит по стене
  const podType = v => (ctx, u, L, d) => {
    const S = podiumTheme(d), h = getHero(ctx, d), base = v ? S.pod : S.acc, SS = { lit: lum(base) > .3 };
    const light = lerp(.9, .15, P(u, -.2, L + .7, E.io)), k = P(u, 0, L + .7, E.sine);
    wall(ctx, base, light, .9, SS);
    const txt = v ? (d.tagline || d.name) : (d.name || d.tagline), b = fit(ctx, txt, { f: 'U9', w: CW, size: 210, min: 56, lines: 4, h: 620, lh: 1.02 });
    const th = b ? b.h : 0;
    ctx.save(); ctx.translate(W / 2, 520); ctx.scale(1 + k * .04, 1 + k * .04); ctx.translate(-W / 2, -520);
    say(ctx, b, MX, 250, ink(base), { t: u, at: .08, len: .9, gap: .11 });
    ctx.restore();
    const s = box(h, 980, H - (250 + th) + 120), z = lerp(.9, 1.05, spring(u - .1, .8, 5)) + k * .05;
    const top = 250 + th + (b ? 50 : 0), cy = top + s.h * z / 2 + (1 - P(u, .05, 1, E.expo)) * 900;
    hero(ctx, h, W / 2 + lerp(70, 20, k), cy, s, { rot: lerp(.12, .04, P(u, .05, 1.3, E.expo)) - k * .03, sx: z, soft: [S.shade, lerp(-200, 170, k), 70] });
  };
  function podFinal(ctx, u, L, d) {
    const S = podiumTheme(d), h = getHero(ctx, d), light = lerp(.85, .3, P(u, -.2, L + .4, E.sine)), T = ink(S.pod), A = ink(S.pod, d.c3, 3);
    const name = fit(ctx, d.name, { f: 'U7', w: CW, size: 92, min: 34, one: 62, lines: 4, h: 280, lh: 1.12 });
    const tag = fit(ctx, d.tagline, { f: 'R4', w: 840, size: 46, min: 32, lines: 2, h: 120, lh: 1.25 });
    const old = fit(ctx, d.price && d.oldPrice, { f: 'R5', w: 340, size: 54, min: 30, lines: 1 });
    const price = fit(ctx, d.price, { f: 'U7', w: old ? CW - old.w - 50 : CW, size: 96, min: 40, lines: 1 });
    const cta = fit(ctx, d.cta, { f: 'R7', w: 720, size: 50, min: 32, lines: 2, lh: 1.15 });
    const items = []; let th = 0;
    const add = (hh, gap, fn) => { if (items.length) th += gap; items.push([th, fn]); th += hh; };
    if (name) add(name.h, 0, y => say(ctx, name, W / 2, y, T, { align: 'center', t: u, at: .25, len: .7 }));
    if (tag) add(tag.h, 18, y => say(ctx, tag, W / 2, y, mix(T, S.pod, .2), { align: 'center', t: u, at: .36, len: .65, gap: .05 }));
    if (price) add(price.h, 30, y => {
      const tw = price.w + (old ? old.w + 50 : 0), x = W / 2 - tw / 2;
      say(ctx, price, x, y, A, { t: u, at: .45, len: .65 });
      if (old) {
        const oy = y + price.h / 2 - old.h / 2 + 6;
        say(ctx, old, x + price.w + 50, oy, mix(T, S.pod, .25), { t: u, at: .52, len: .55 });
        strike(ctx, x + price.w + 50, oy + old.h / 2 + 6, old.w, 6, A, P(u, .75, .35, E.io));
      }
    });
    if (cta) add(cta.h + 62, 34, y => {
      const p = spring(u - .45, 1.4, 7.5), bw = cta.w + 130, bg = sep(d.c3, S.pod, 1.8), hh = cta.h + 62;
      if (p <= 0) return;
      ctx.save(); ctx.translate(W / 2, y + hh / 2); ctx.scale(p, p); ctx.fillStyle = bg; rr(ctx, -bw / 2, -hh / 2, bw, hh, hh / 2); ctx.fill();
      say(ctx, cta, 0, -cta.h / 2, ink(bg), { align: 'center' }); ctx.restore();
    });
    const y0 = items.length ? Math.min(1300, BOT - th - 100) : 1380, rise = (1 - spring(u + .1, 1, 6)) * 300;
    const z = lerp(1.05, 1.0, P(u, 0, 1.2, E.expo)) + .035 * P(u, .2, L, E.sine);
    ctx.save(); ctx.translate(W / 2, y0); ctx.scale(z, z); ctx.translate(-W / 2, -y0);
    wall(ctx, S.wall, light, 1, S);
    ctx.fillStyle = mix(S.wall, S.pod, .5); ctx.beginPath(); ctx.arc(W / 2, y0 - 330 + rise, 400, 0, TAU); ctx.fill();
    disc(ctx, W / 2, y0 + rise, 720, 74, 1300, S.pod, .5);
    const lg = okImg(d.logo), s = box(h, 760, y0 - TOP - (lg ? 120 : 10)), dr = spring(u, 1.3, 6), lift = Math.max(0, 1 - dr) * 420;
    stand(ctx, h, W / 2, y0 + 14 + rise, s, light, S.shade, lift, 1 - clamp(dr - 1, 0, .1) * .6);
    glint(ctx, h, W / 2 - s.w / 2, y0 + 14 + rise - s.h - lift, s.w, s.h, P(u, .9, 1.1, E.io));
    ctx.restore();
    drawLogo(ctx, d, W / 2, TOP + 55, 340, 90, S.wall, spring(u - .3, 1.3, 7));
    for (const [y, fn] of items) fn(BOT - th + y);
  }
  const POD = {
    6: { w: [1.25, 1.15, 1.2], s: [podWide, podClose(0), podTrip, podFinal] },
    10: { w: [1.9, 1.8, 1.9, 1.9], s: [podWide, podClose(0), podType(0), podTrip, podFinal] },
    15: { w: [2.2, 1.8, 1.9, 1.9, 1.7, 1.9], s: [podWide, podClose(0), podType(0), podTrip, podClose(1), podType(1), podFinal] }
  };
  // мягкий сдвиг: новый план наезжает, старый отстаёт
  function podTrans(ctx, p, i, a, b) {
    const e = E.outQ(p), up1 = i % 2 === 1;
    ctx.save();
    if (up1) ctx.translate(0, -e * H * .3); else ctx.translate(-e * W * .3, 0);
    a(); ctx.restore();
    ctx.fillStyle = `rgba(0,0,0,${.35 * e})`; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (up1) { ctx.translate(0, (1 - e) * H); } else ctx.translate((1 - e) * W, 0);
    clipRect(ctx, 0, 0, W, H); b(); ctx.restore();
  }

  /* ════════════════ 2. ПЛАКАТ ════════════════ */
  function posterTheme(d) {
    const a = d.c1, b = sep(d.c2, a, 1.5); let c = sep(d.c3, a, 1.5);
    if (contrast(c, b) < 1.25 && Math.hypot(...rgb(c).map((v, i) => v - rgb(b)[i])) < 90) c = sep(c, b, 1.5);
    return [a, b, c];
  }
  // слова бьют по одному, на каждый удар меняются поле, ракурс и поза товара
  const posWords = v => (ctx, u, L, d) => {
    const C = posterTheme(d), h = getHero(ctx, d);
    let ws = up(v ? (d.tagline || d.name) : (d.name || d.tagline)).split(' ').filter(Boolean);
    if (ws.length > 3) { // длинное название: три смысловых куска
      const n = Math.ceil(ws.length / 3), q = []; for (let i = 0; i < ws.length; i += n) q.push(ws.slice(i, i + n).join(' ')); ws = q;
    }
    if (ws.length === 1) ws = [ws[0], ws[0]];
    if (!ws.length) ws = ['', '', ''];
    const n = ws.length, bl = L / n, i = clamp(Math.floor(u / bl), 0, n - 1), q = u - i * bl + (i || v ? 0 : .12), k = (i + v) % 3;
    const bg = C[[2, 0, 1][k]], prev = C[[1, 2, 0][k]], T = ink(bg);
    fillAll(ctx, i || v ? prev : bg);
    const p = P(q, 0, .3, E.outQ);
    ctx.save(); ctx.fillStyle = bg;
    if (k === 1) ctx.fillRect(0, H * (1 - p), W, H); else if (k === 2) ctx.fillRect(0, 0, W * p, H); else ctx.fillRect(W * (1 - p), 0, W, H);
    ctx.restore();
    const word = ws[i], a = fit(ctx, word, { f: 'U9', w: 960, size: 400, min: 40, lines: 4, h: 560, lh: .98 });
    const tall = a && a.size < 165 && word.indexOf(' ') < 0 ? fit(ctx, word, { f: 'U9', w: 1300, size: 330, min: 60, lines: 1 }) : null;
    const pop = spring(q - .05, 2.1, 8), rot = [-.13, .11, -.06][k] + (1 - pop) * .35;
    if (tall) {
      const s = box(h, Math.min(760, W - tall.size - 260), 1300);
      ctx.save(); ctx.translate(70 + tall.size * .5, 890 + (1 - P(q, .02, .42)) * 1500); ctx.rotate(-Math.PI / 2);
      say(ctx, tall, 0, -tall.h / 2, T, { align: 'center' }); ctx.restore();
      hero(ctx, h, 80 + tall.size + (W - 80 - tall.size) / 2 + 30, 960, s, { rot, sx: pop, hard: [k === 0 ? C[0] : C[2], 22, 22] });
    } else {
      const th = a ? a.h : 0, y = 235, s = box(h, 860, H - y - th - 230);
      const kick = 1 + (1 - P(q, 0, .4)) * .35;
      ctx.save(); ctx.translate(W / 2, y + th / 2); ctx.scale(kick, kick); ctx.translate(-W / 2, -y - th / 2);
      say(ctx, a, W / 2, y, T, { align: 'center', t: q, at: 0, len: .38, gap: .06, from: k === 1 ? -1 : 1 }); ctx.restore();
      hero(ctx, h, W / 2 + [40, -40, 20][k], Math.max(y + th + 60 + s.h / 2, (y + th + 1600) / 2), s, { rot, sx: pop * (1 + .05 * P(q, .2, bl, E.sine)), hard: [k === 0 ? C[0] : C[2], 22, 22] });
    }
  };
  // ряды гигантского названия ходят навстречу друг другу
  const posRows = v => (ctx, u, L, d) => {
    const C = posterTheme(d), h = getHero(ctx, d), bg = v ? C[0] : C[1], row = v ? C[1] : C[2], txt = up(v ? (d.price || d.name) : (d.name || d.cta || d.tagline));
    fillAll(ctx, bg);
    const size = 250, rh = 262;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(v ? .14 : -.1); ctx.scale(1.12, 1.12);
    if (txt) {
      ctx.font = font('U9', size); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
      const unit = txt + '  ', w = Math.max(60, ctx.measureText(unit).width);
      for (let r = -4; r <= 4; r++) {
        const o = r & 1, e = P(u, Math.abs(r) * .03, .6, E.outQ), mv = tick(u + .1 + Math.abs(r) * .02, .5, .8) * 150 + (1 - e) * 1200;
        let x = (o ? 1 : -1) * mv - 700 - hash(r + 9) * w;
        x = ((x % w) - w) % w - 800; while (x < -760 - w) x += w;
        ctx.fillStyle = o ? row : mix(bg, lum(bg) > .3 ? '#000000' : '#ffffff', .13);
        for (; x < 760; x += w) if (x + w > -760) ctx.fillText(unit, x, r * rh + size * .36);
      }
    } else for (let r = -4; r <= 4; r++) { ctx.fillStyle = r & 1 ? row : bg; ctx.fillRect(-900, r * rh - rh / 2, 1800 * P(u, Math.abs(r) * .04, .5), rh); }
    ctx.restore();
    const beat = tick(u, .5, .6), s = box(h, 860, 1180), pop = spring(u - .1, 1.8, 6.5);
    hero(ctx, h, W / 2, 900, s, { rot: (v ? .1 : -.1) + ((beat % 2) > 1 ? 2 - beat % 2 : beat % 2) * (v ? -.17 : .17) + (1 - pop) * .5, sx: pop * (1 + .06 * P(u, .3, L, E.sine)), hard: [ink(bg), 26, 26] });
  };
  // фраза строками во всю ширину, каждая на своей полосе
  const posBars = (ctx, u, L, d) => {
    const C = posterTheme(d), h = getHero(ctx, d), txt = up(d.tagline || d.name || d.cta);
    fillAll(ctx, C[0]);
    let y = 0; const rows = [];
    if (txt) {
      const all = fit(ctx, txt, { f: 'U9', w: 960, size: 190, min: 58, lines: 4, h: 700, lh: 1 });
      all.lines.forEach(s => rows.push(fit(ctx, s, { f: 'U9', w: 960, size: 230, min: 40, lines: 1, lh: 1 })));
    }
    let tot = rows.reduce((a, b) => a + b.size * 1.22, 0); const kk = Math.min(1, 860 / Math.max(1, tot));
    y = 225;
    const zone = y + tot * kk, s = box(h, 900, H - zone + 40), pk = P(u, -.1, .6);
    ctx.fillStyle = C[1]; ctx.fillRect(0, H - (H - zone + 10) * pk, W, H);
    // верх над строками тоже полоса
    ctx.fillStyle = C[2]; ctx.fillRect(0, 0, W * P(u, -.2, .4, E.outQ), 226);
    rows.forEach((b, i) => {
      const hh = b.size * 1.22 * kk, p = P(u, i * .1 - .16, .5, E.outQ), dir = i % 2 ? 1 : -1, bg = C[[0, 2, 1, 2][i % 4]], x = (1 - p) * W * dir;
      ctx.fillStyle = bg; ctx.fillRect(x, y, W, hh + 1);
      ctx.save(); ctx.translate(W / 2 + x * 1.6, y + hh / 2); ctx.scale(kk, kk); ctx.transform(1, 0, (1 - p) * -dir * .6, 1, 0, 0);
      say(ctx, b, 0, -b.h / 2, ink(bg), { align: 'center' }); ctx.restore();
      y += hh;
    });
    const pop = spring(u - .28, 1.7, 6.5), k = P(u, .3, L, E.sine);
    hero(ctx, h, W / 2 + lerp(60, 10, k), zone + 30 + s.h / 2 + (1 - pop) * 900, s, { rot: .1 - k * .06 + (1 - pop) * .4, hard: [C[2], 24, 20] });
  };
  // сетка 2×2: поля и крупности щёлкают по ударам
  const posGrid = v => (ctx, u, L, d) => {
    const C = posterTheme(d), h = getHero(ctx, d), P0 = .42;
    fillAll(ctx, C[0]);
    const b = Math.floor((u + .05) / P0), q = (u + .05) - b * P0, s0 = box(h, 520, 760);
    const mx = W * lerp(.5, [.36, .64, .5][(b + v) % 3], P(q, 0, .3, E.outQ)) , my = H * lerp(.5, [.6, .4, .5][(b + v) % 3], P(q, 0, .3, E.outQ));
    const cells = [[0, 0, mx, my], [mx, 0, W - mx, my], [0, my, mx, H - my], [mx, my, W - mx, H - my]];
    cells.forEach((c, i) => {
      const p = u < .5 ? P(u, i * .06, .35, E.outQ) : 1, z = [1.1, 2.1, 1.7, 2.9][(i + b + v) % 4] * (1 + (1 - P(q, 0, .35)) * .14), bg = [C[1], C[2], ink(C[0]), C[0]][(i + (b >> 1)) % 4];
      ctx.save(); clipRect(ctx, c[0], c[1], c[2] * p, c[3]); ctx.fillStyle = bg; ctx.fillRect(c[0], c[1], c[2], c[3]);
      const s = { w: s0.w * z, h: s0.h * z }, f = [.0, .22, -.2, .12][(i + b) % 4];
      hero(ctx, h, c[0] + c[2] / 2, c[1] + c[3] / 2 + s.h * f, s, { rot: [-.1, .14, .08, -.2][(i + b) % 4] });
      ctx.restore();
    });
  };
  const posPrice = (ctx, u, L, d) => {
    if (!d.price) return posGrid(1)(ctx, u, L, d);
    const C = posterTheme(d), h = getHero(ctx, d), bg = C[2], T = ink(bg);
    fillAll(ctx, bg);
    ctx.fillStyle = C[0]; ctx.save(); ctx.translate(W / 2, 1500); ctx.rotate(-.12); ctx.fillRect(-900, 900 * (1 - P(u, 0, .5, E.outQ)), 1800, 1400); ctx.restore();
    const b = fit(ctx, up(d.price), { f: 'U9', w: 960, size: 420, min: 90, lines: 2, lh: .96 }), hit = P(u, .02, .28, E.in), sh = u > .3 ? Math.exp(-(u - .3) * 9) : 0;
    const z = lerp(2.6, 1, hit) * (1 + .05 * P(u, .3, L, E.sine)), pop = spring(u - .32, 1.8, 6.5), s = box(h, 860, 960);
    hero(ctx, h, W / 2 + 30, 1260 + (1 - pop) * 700, s, { rot: -.09 + (1 - pop) * .4, hard: [ink(C[0]), 24, 22] });
    ctx.save(); ctx.globalAlpha = clamp(hit * 3); ctx.translate(W / 2 + wave(u, .07) * 22 * sh, 520 + wave(u, .09, .3) * 26 * sh); ctx.rotate(-.1); ctx.scale(z, z * TALL(b));
    say(ctx, b, 14, -b.h / 2 + 14, contrast(C[1], T) > 1.6 ? C[1] : bg, { align: 'center' }); say(ctx, b, 0, -b.h / 2, T, { align: 'center' });
    ctx.restore();
  };
  function posFinal(ctx, u, L, d) {
    const C = posterTheme(d), h = getHero(ctx, d), T = ink(C[0]);
    const name = fit(ctx, up(d.name), { f: 'U9', w: CW, size: 150, min: 34, lines: 5, h: 330, lh: 1.02 });
    const tag = fit(ctx, d.tagline, { f: 'R5', w: CW, size: 48, min: 34, lines: 2, h: 124, lh: 1.2 });
    const price = fit(ctx, d.price, { f: 'U9', w: 700, size: 130, min: 56, lines: 1 });
    const old = fit(ctx, d.price && d.oldPrice, { f: 'R7', w: 420, size: 58, min: 32, lines: 1 });
    const cta = fit(ctx, up(d.cta), { f: 'U7', w: CW - 60, size: 54, min: 30, lines: 2, lh: 1.15 });
    const ctaH = cta ? cta.h + 70 : 0, th = (name ? name.h : 0) + (tag ? tag.h + 22 : 0) + (cta ? ctaH + 40 : 0) + (price ? 70 : 0);
    const y0 = BOT - th - (th ? 70 : -200), e = P(u, 0, .55, E.outQ);
    fillAll(ctx, C[0]);
    ctx.fillStyle = C[1]; ctx.fillRect(0, 0, W, y0 * e);
    ctx.save(); clipRect(ctx, 0, 0, W, y0 * e); ctx.fillStyle = C[2]; ctx.beginPath(); // резкий клин
    const w = P(u, .1, .7, E.outQ), sl = P(u, .3, L, E.sine) * 60; ctx.moveTo(W, -10); ctx.lineTo(W - 760 * w - sl, -10); ctx.lineTo(W - 180 * w - sl, y0 + 10); ctx.lineTo(W, y0 + 10); ctx.fill(); ctx.restore();
    const lg = okImg(d.logo), hh = y0 - 215 + (price ? 0 : 20); let s = box(h, 780, hh);
    if (lg && s.w > 460) s = box(h, 780, hh - 130); // широкому товару логотип мешает
    const pop = spring(u - .08, 1.6, 6.5), k = P(u, .4, L, E.sine);
    hero(ctx, h, W / 2 + (price ? clamp((780 - s.w) * .5, 50, 230) : 0), y0 - s.h / 2 + (price ? 10 : 30) + (1 - pop) * 700, s, { rot: .06 + (1 - pop) * .5 - k * .03, sx: 1 + k * .025, hard: [ink(C[1]), 22, 18] });
    if (lg) drawLogo(ctx, d, MX + 120, TOP + 60, 240, 110, C[1], spring(u - .3, 1.4, 7));
    if (price) { // ценник внахлёст
      const p = spring(u - .3, 1.5, 7), bg = C[2], pw = Math.max(price.w, old ? old.w : 0) + 90, ph = price.h * .95 + (old ? old.h * .95 : 0) + 44;
      ctx.save(); ctx.translate(MX - 10 + pw / 2, y0 - ph / 2 + 60); ctx.rotate(-.06 - (1 - p) * .5); ctx.scale(p, p);
      ctx.fillStyle = ink(bg); ctx.fillRect(-pw / 2 + 14, -ph / 2 + 14, pw, ph); ctx.fillStyle = bg; ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      let py = -ph / 2 + 20;
      if (old) { say(ctx, old, -pw / 2 + 45, py, ink(bg), {}); strike(ctx, -pw / 2 + 45, py + old.h / 2 + 4, old.w, 8, ink(bg), P(u, .65, .3, E.io)); py += old.h * .95; }
      say(ctx, price, -pw / 2 + 45, py, ink(bg), {}); ctx.restore();
    }
    let y = y0 + 70 + (price ? 60 : 0) - (th ? 10 : 0);
    if (name) { say(ctx, name, MX, y, T, { t: u, at: .22, len: .5, gap: .07 }); y += name.h; }
    if (tag) { say(ctx, tag, MX, y + 18, T, { t: u, at: .38, len: .5 }); y += tag.h + 22; }
    if (cta) {
      const p = P(u, .42, .5, E.outQ), bg = T; y = BOT - ctaH;
      ctx.fillStyle = bg; ctx.fillRect(MX, y, CW * p, ctaH);
      ctx.save(); clipRect(ctx, MX, y, CW * p, ctaH); say(ctx, cta, MX + 34 - (1 - p) * 300, y + 35, ink(bg), {});
      const ax = W - MX - 70 + 10 * Math.max(0, wave(u, 1.1)); // стрелка подталкивает
      if (cta.w < CW - 190) { ctx.strokeStyle = ink(bg); ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(ax - 50, y + ctaH / 2); ctx.lineTo(ax, y + ctaH / 2); ctx.moveTo(ax - 24, y + ctaH / 2 - 24); ctx.lineTo(ax, y + ctaH / 2); ctx.lineTo(ax - 24, y + ctaH / 2 + 24); ctx.stroke(); }
      ctx.restore();
    }
  }
  const POS = {
    6: { w: [1.35, 1.15, 1.2], s: [posWords(0), posRows(0), posBars, posFinal] },
    10: { w: [1.7, 1.4, 1.5, 1.3, 1.5], s: [posWords(0), posRows(0), posBars, posGrid(0), posPrice, posFinal] },
    15: { w: [1.8, 1.5, 1.7, 1.4, 1.6, 1.5, 1.7], s: [posWords(0), posRows(0), posBars, posGrid(0), posPrice, posRows(1), posWords(1), posFinal] }
  };
  function posTrans(ctx, p, i, a, b) {
    const e = E.ioQ(.5 + p / 2) * 2 - 1, e2 = E.outQ(clamp(p * 1.25)), dir = i % 4;
    a();
    // первой идёт цветная полоса, за ней кадр
    const col = POS._c[(i + 1) % 3], mv = q => { if (dir === 0) ctx.translate(0, -H * (1 - q)); else if (dir === 1) ctx.translate(W * (1 - q), 0); else if (dir === 2) ctx.translate(0, H * (1 - q)); else ctx.translate(-W * (1 - q), 0); };
    ctx.save(); mv(e2); ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore();
    ctx.save(); mv(clamp(e)); clipRect(ctx, 0, 0, W, H); b(); ctx.restore();
  }

  /* ════════════════ 3. ВИТРИНА ════════════════ */
  function orbTheme(d) {
    const bg = d.c1, a = sep(d.c2, bg, 1.35), b = sep(d.c3, bg, 1.5);
    return { bg, a, b, l: mix(bg, lum(bg) > .3 ? '#ffffff' : a, .5), lit: lum(bg) > .3 };
  }
  // объёмные фигуры; soft рисуется размытой для переднего плана
  function shape(type, col, soft) {
    return memo(null, ['sh', type, col, soft].join('|'), () => {
      const N = soft ? 130 : 420, c = canvas(N, N), g = c.getContext('2d', { willReadFrequently: !!soft });
      g.scale(N / 420, N / 420); g.translate(210, 210);
      const lt = mix(col, '#ffffff', .38), dk = mix(col, '#000000', .3), gr = g.createLinearGradient(-130, -150, 120, 160);
      gr.addColorStop(0, lt); gr.addColorStop(.45, col); gr.addColorStop(1, dk);
      g.fillStyle = gr; g.strokeStyle = gr; g.lineCap = 'round'; g.lineJoin = 'round';
      if (type === 'ball') {
        const q = g.createRadialGradient(-55, -65, 10, 0, 0, 165); q.addColorStop(0, mix(col, '#ffffff', .55)); q.addColorStop(.45, col); q.addColorStop(1, dk);
        g.fillStyle = q; g.beginPath(); g.arc(0, 0, 150, 0, TAU); g.fill();
      } else if (type === 'ring') {
        g.lineWidth = 62; g.beginPath(); g.arc(0, 0, 112, 0, TAU); g.stroke();
        g.lineWidth = 12; g.strokeStyle = rgba('#ffffff', .35); g.beginPath(); g.arc(-4, -6, 118, Math.PI * .95, Math.PI * 1.6); g.stroke();
      } else if (type === 'half') { // долька
        g.beginPath(); g.arc(0, -60, 160, 0, Math.PI); g.closePath(); g.fill();
        g.fillStyle = mix(col, '#ffffff', .62); g.beginPath(); g.arc(0, -60, 132, 0, Math.PI); g.closePath(); g.fill();
        g.fillStyle = col;
        for (let i = 0; i < 4; i++) { const a = Math.PI * (i + .08) / 4, b = Math.PI * (i + .92) / 4; g.beginPath(); g.moveTo(Math.cos((a + b) / 2) * 16, -50 + Math.sin((a + b) / 2) * 16); g.arc(0, -52, 112, a, b); g.closePath(); g.fill(); }
      } else if (type === 'pill') {
        g.lineWidth = 104; g.beginPath(); g.moveTo(-88, 0); g.lineTo(88, 0); g.stroke();
        g.lineWidth = 12; g.strokeStyle = rgba('#ffffff', .4); g.beginPath(); g.moveTo(-88, -28); g.lineTo(40, -28); g.stroke();
      } else if (type === 'leaf') {
        g.beginPath(); g.moveTo(-160, 60); g.bezierCurveTo(-110, -120, 60, -150, 165, -70); g.bezierCurveTo(120, 90, -50, 140, -160, 60); g.fill();
        g.lineWidth = 9; g.strokeStyle = rgba('#ffffff', .4); g.beginPath(); g.moveTo(-150, 56); g.quadraticCurveTo(0, 20, 130, -58); g.stroke();
      } else { // цветок
        for (let i = 0; i < 6; i++) { g.save(); g.rotate(i * TAU / 6); g.beginPath(); g.arc(0, -86, 62, 0, TAU); g.fill(); g.restore(); }
        g.fillStyle = mix(col, '#ffffff', .7); g.beginPath(); g.arc(0, 0, 52, 0, TAU); g.fill();
      }
      return soft ? blur(c, 4) : c;
    });
  }
  // x, y в долях экрана от центра товара; z < 1 ближе камеры, > 1 дальше
  const FIELD = [
    ['ball', -.44, -.30, 1.5, 0, 230], ['half', .42, -.36, 1.25, 1, 270], ['ring', .47, .10, 1.45, 0, 230], ['leaf', -.45, .06, 1.2, 1, 260],
    ['flower', -.30, .31, 1.35, 0, 200], ['pill', .30, .33, 1.3, 1, 210], ['ball', .20, -.42, 1.9, 1, 130], ['ball', -.17, -.44, 1.7, 1, 90],
    ['leaf', .33, -.11, 1.8, 0, 160], ['ring', -.26, -.15, 2.1, 1, 130]
  ];
  const FRONT = [['ball', -.56, .40, .62, 1, 300], ['leaf', .58, -.46, .58, 0, 330], ['half', .60, .42, .66, 0, 260], ['pill', -.60, -.50, .6, 1, 260]];
  function cloud(ctx, S, list, t, o) {
    const { cx, cy, camx = 0, camy = 0, sx = 1, sy = 1, enter = null, fly = 0, soft = false, k = 1 } = o;
    list.map((f, i) => [f, i]).sort((a, b) => b[0][3] - a[0][3]).forEach(([f, i]) => {
      const [type, x, y, z, ci, size] = f, e = enter ? enter(i) : 1;
      if (e <= .001) return;
      const m = 1 + fly * 2.2 / z, px = cx + x * W * sx * m * lerp(.15, 1, e) - camx / z + wave(t, 5 + hash(i) * 3, hash(i + 5)) * 16 / z;
      const py = cy + y * H * .8 * sy * m * lerp(.15, 1, e) - camy / z + wave(t, 4.2 + hash(i + 2) * 3, hash(i + 8)) * 22 / z;
      const s = size * k * 1.45 / z * e * m, rot = (hash(i + 3) - .5) * 1.6 + wave(t, 7, hash(i)) * .18 + (1 - e) * 2 * (i % 2 ? 1 : -1);
      if (px < -s || px > W + s || py < -s || py > H + s) return;
      ctx.save(); ctx.translate(px, py); ctx.rotate(rot); ctx.drawImage(shape(type, ci ? S.b : S.a, soft), -s / 2, -s / 2, s, s); ctx.restore();
    });
  }
  const orbBg = (ctx, c, x, y) => soft(ctx, 0, 0, W, H, g => orbBgIn(g, c, x, y));
  function orbBgIn(ctx, c, x, y) {
    const g = ctx.createRadialGradient(x, y, 40, x, y, 1200);
    g.addColorStop(0, mix(c, '#ffffff', lum(c) > .3 ? .4 : .14)); g.addColorStop(.6, c); g.addColorStop(1, mix(c, '#000000', .16));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // влёт: фигуры проносятся мимо камеры, товар прилетает из глубины
  function orbBurst(ctx, u, L, d) {
    const S = orbTheme(d), h = getHero(ctx, d), v = u + .18, k = P(u, 0, L + .8, E.sine), cam = lerp(-70, 70, k);
    const b = fit(ctx, d.name, { f: 'U9', w: CW, size: 128, min: 36, lines: 4, h: 330, lh: 1.06 }), cy = b ? 1500 - b.h - 60 - 440 : 900;
    orbBg(ctx, S.bg, W / 2, cy, S);
    const r = spring(v, 1, 5); ctx.fillStyle = S.l; ctx.beginPath(); ctx.arc(W / 2 - cam * .3, cy, Math.max(0, 440 * r), 0, TAU); ctx.fill();
    const fly = 1.6 * (1 - P(v, 0, .9, E.outQ)); // начинаем рядом с камерой и отъезжаем
    cloud(ctx, S, FIELD, u, { cx: W / 2, cy, camx: cam, camy: cam * .5, fly, sy: .74 });
    const p = spring(v - .08, 1.25, 5), s = box(h, 720, 860);
    hero(ctx, h, W / 2 - cam * .9, cy + wave(u, 3.4) * 12, s, { rot: (1 - p) * 1.3 - .05 + k * .1, sx: Math.max(.01, p) * (1 + k * .06), soft: [.3, 40 + cam * .4, 70] });
    say(ctx, b, W / 2, 1500 - (b ? b.h : 0), ink(S.bg), { align: 'center', t: u, at: .3, len: .7 });
    cloud(ctx, S, b ? FRONT.slice(1, 2).concat(FRONT.slice(3)) : FRONT, u, { cx: W / 2, cy: 900, camx: cam * 1.2, camy: 0, fly: fly * 1.4, soft: true });
  }
  // карусель копий: поворот ступенями, дальние тонут в цвете фона
  const orbRing = v => (ctx, u, L, d) => {
    const S = orbTheme(d), h = getHero(ctx, d), bg = v ? S.b : S.a, SS = { a: sep(S.bg, bg), b: sep(v ? S.a : S.b, bg) };
    const b = fit(ctx, v ? (d.name || d.tagline) : (d.tagline || d.name), { f: 'U7', w: CW, size: 92, min: 40, lines: 4, h: 360, lh: 1.12 }), th = b ? b.h : 0;
    const cy = b ? lerp(1000, 1080, th / 400) : 900, k = P(u, 0, L + .8, E.sine);
    orbBg(ctx, bg, W / 2, cy, S);
    ctx.save(); ctx.strokeStyle = rgba(ink(bg), .16); ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(W / 2, cy + 240, 430 * P(u, 0, .8), 120 * P(u, 0, .8), 0, 0, TAU); ctx.stroke(); ctx.restore();
    const N = 6, turn = (E.io(clamp(u / L * 1.15 - .1)) * 2 + (1 - P(u, 0, 1, E.outQ)) * -1.5) * TAU / N * (v ? -1 : 1), s0 = box(h, 430, 800);
    const it = [];
    for (let i = 0; i < N; i++) { const a = i * TAU / N + turn, z = (Math.cos(a) + 1) / 2; it.push([z, a, i]); }
    it.sort((p, q) => p[0] - q[0]).forEach(([z, a, i]) => {
      const e = spring(u + .1 - i * .05, 1.3, 6), sc = lerp(.38, 1, z * z * .7 + z * .3) * e, x = W / 2 + Math.sin(a) * 430, y = cy + (z - .5) * 170 - 60;
      if (sc <= .01) return;
      const w = s0.w * sc, ht = s0.h * sc, fog = Math.round((1 - z) * 5) / 5 * .72;
      blob(ctx, x, y + ht / 2, w * .6, 26 * sc + 6, .3 * z);
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(a) * .1);
      if (fog < .05) put(ctx, h, -w / 2, -ht / 2, w, ht); else ctx.drawImage(tint(h, bg, fog), -w / 2, -ht / 2, w, ht);
      ctx.restore();
    });
    cloud(ctx, SS, FRONT.slice(0, 1).concat(FRONT.slice(2, 3)), u, { cx: W / 2, cy: 1010, camx: lerp(-90, 90, k), enter: i => P(u, .1 + i * .1, .8, E.outQ), soft: true });
    say(ctx, b, W / 2, 250, ink(bg), { align: 'center', t: u, at: .18, len: .7 });
  };
  // россыпь: диагональные колонны едут навстречу
  const orbTiles = (ctx, u, L, d) => {
    const S = orbTheme(d), h = getHero(ctx, d), bg = S.b, k = E.io(clamp((u + .2) / (L + .9)));
    fillAll(ctx, bg);
    const s = box(h, 270, 380), stepY = s.h + 90, cw = 330, alt = sep(S.a, bg);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(-.3); const z = lerp(1.25, 1.02, P(u, 0, 1.1, E.outQ)); ctx.scale(z, z);
    for (let c = -2; c <= 2; c++) {
      const dir = c & 1 ? 1 : -1, off = dir * (k * 520 + (1 - P(u, Math.abs(c) * .05, .9, E.outQ)) * 700);
      ctx.fillStyle = c & 1 ? mix(bg, '#000000', .16) : mix(bg, '#ffffff', .1); ctx.fillRect(c * cw - cw / 2 + 8, -1500, cw - 16, 3000);
      const n0 = Math.floor((-1250 - off) / stepY), n1 = Math.ceil((1250 - off) / stepY);
      for (let n = n0; n <= n1; n++) {
        const y = n * stepY + off, x = c * cw, q = (n + c) % 3 === 0;
        if (q) { const g = 250; ctx.save(); ctx.translate(x, y); ctx.rotate(.3 + k * dir * 1.4); ctx.drawImage(shape(['half', 'flower', 'ring'][((n + c) / 3 % 3 + 3) % 3], c & 1 ? sep(S.bg, bg) : alt, 0), -g / 2, -g / 2, g, g); ctx.restore(); }
        else { ctx.save(); ctx.translate(x, y); ctx.rotate(.3 + wave(u, 2.6, n * .13) * .07); softShadow(ctx, h, -s.w / 2 + 12, -s.h / 2 + 20, s.w, s.h, .25); put(ctx, h, -s.w / 2, -s.h / 2, s.w, s.h); ctx.restore(); }
      }
    }
    ctx.restore();
    const b = fit(ctx, d.name || d.tagline, { f: 'U9', w: CW - 60, size: 110, min: 36, lines: 4, h: 330, lh: 1.05 });
    if (b) { // лента с названием
      const hh = b.h + 90, p = P(u, .25, .7, E.outQ);
      ctx.save(); ctx.translate(W / 2 + (1 - p) * W * 1.4, 890); ctx.rotate(-.05); ctx.fillStyle = S.bg; ctx.fillRect(-W, -hh / 2, 2 * W, hh); ctx.rotate(0);
      say(ctx, b, 0, -b.h / 2, ink(S.bg), { align: 'center', t: u, at: .42, len: .6 }); ctx.restore();
    }
  };
  // макро с глубиной резкости
  const orbMacro = (ctx, u, L, d) => {
    const S = orbTheme(d), h = getHero(ctx, d), k = E.io(clamp((u + .3) / (L + 1))), cam = lerp(-190, 190, k), e = P(u, 0, 1, E.outQ);
    orbBg(ctx, mix(S.bg, S.a, .35), W / 2, 850, S);
    cloud(ctx, S, FIELD, u, { cx: W / 2, cy: 930, camx: cam * 1.1, sy: 1.05, k: 1.25, enter: i => lerp(.6, 1, P(u, i * .03, .8)) });
    const s = box(h, 1250, 1900), z = lerp(1.35, 1, e) + .06 * k;
    hero(ctx, h, W / 2 - cam * .75, 980 - k * 60, s, { rot: lerp(-.3, .16, k), sx: z, soft: [.35, 60, 90] });
    cloud(ctx, S, FRONT, u, { cx: W / 2, cy: 930, camx: cam * 1.3, k: 1.12, enter: i => P(u, i * .05, .8, E.outQ), soft: true });
  };
  function orbFinal(ctx, u, L, d) {
    const S = orbTheme(d), h = getHero(ctx, d), T = ink(S.bg), k = P(u, 0, L, E.sine), cam = lerp(-45, 25, k);
    const name = fit(ctx, d.name, { f: 'U9', w: CW, size: 108, min: 34, one: 70, lines: 4, h: 300, lh: 1.06 });
    const tag = fit(ctx, d.tagline, { f: 'R5', w: 840, size: 46, min: 32, lines: 2, h: 120, lh: 1.22 });
    const price = fit(ctx, d.price, { f: 'U7', w: 460, size: 78, min: 38, lines: 1 }), old = fit(ctx, d.price && d.oldPrice, { f: 'R5', w: 300, size: 46, min: 28, lines: 1 });
    const cta = fit(ctx, d.cta, { f: 'R7', w: price ? 640 : 720, size: 50, min: 32, lines: 2, lh: 1.15 });
    const pBg = sep(S.a, S.bg, 1.3), cBg = sep(S.b, S.bg, 1.8), priceH = price ? 132 : 0, ctaH = cta ? cta.h + 62 : 0;
    const row = price && cta && price.w + 80 + cta.w + 100 + (old ? old.w + 30 : 0) + 24 <= CW, rowH = row ? Math.max(priceH, ctaH) : priceH + ctaH + (price && cta ? 22 : 0);
    const th = (name ? name.h : 0) + (tag ? tag.h + 16 : 0) + (rowH ? rowH + 36 : 0), y0 = BOT - th, lt = TOP + (okImg(d.logo) ? 105 : 0), area = y0 - lt - 40, cy = lt + area / 2;
    orbBg(ctx, S.bg, W / 2, cy, S);
    const r = Math.min(430, area * .46), rp = spring(u + .1, 1.1, 6);
    ctx.fillStyle = S.l; ctx.beginPath(); ctx.arc(W / 2 - cam * .3, cy, Math.max(0, r * rp), 0, TAU); ctx.fill();
    cloud(ctx, S, FIELD, u, { cx: W / 2, cy, camx: cam, sy: area / H / .92, k: clamp(area / 900, .55, 1), enter: i => Math.max(0, spring(u + .05 - i * .035, 1.2, 6)) });
    const p = spring(u - .05, 1.4, 6.5), s = box(h, 720, area * .98);
    hero(ctx, h, W / 2 - cam * .7, cy + wave(u, 3.2) * 10, s, { rot: (1 - p) * -.9 + .04 - k * .05, sx: Math.max(.01, p), soft: [.3, 30, 60] });
    cloud(ctx, S, [['ball', -.55, -.44, .62, 1, 210], ['leaf', .57, -.40, .6, 0, 240]], u, { cx: W / 2, cy, camx: cam * 1.2, sy: .8, enter: i => P(u, i * .1, .8, E.outQ), soft: true });
    drawLogo(ctx, d, W / 2, TOP + 45, 320, 90, S.bg, spring(u - .35, 1.4, 7));
    let y = y0;
    if (name) { say(ctx, name, W / 2, y, T, { align: 'center', t: u, at: .22, len: .65 }); y += name.h; }
    if (tag) { say(ctx, tag, W / 2, y + 16, mix(T, S.bg, .15), { align: 'center', t: u, at: .34, len: .6, gap: .05 }); y += tag.h + 16; }
    const pill = (cx, yy, w, hh, bg, at, fn) => {
      const q = spring(u - at, 1.5, 7.5); if (q <= 0) return;
      ctx.save(); ctx.translate(cx, yy + hh / 2); ctx.scale(q, q); ctx.fillStyle = bg; rr(ctx, -w / 2, -hh / 2, w, hh, hh / 2); ctx.fill(); fn(ink(bg)); ctx.restore();
    };
    const pw = price ? price.w + 80 + (old ? old.w + 30 : 0) : 0, cw = cta ? cta.w + 100 : 0; y += 36;
    const drawPrice = (cx, yy, hh) => pill(cx, yy, pw, hh, pBg, .4, I => {
      say(ctx, price, -pw / 2 + 40, -price.h / 2, I, {});
      if (old) { const ox = -pw / 2 + 40 + price.w + 30; say(ctx, old, ox, -old.h / 2 + 4, mix(I, pBg, .2), {}); strike(ctx, ox, 8, old.w, 6, I, P(u, .75, .3, E.io)); }
    });
    const drawCta = (cx, yy, hh) => pill(cx, yy, cw, hh, cBg, .5, I => say(ctx, cta, 0, -cta.h / 2, I, { align: 'center' }));
    if (row) { const x = W / 2 - (pw + cw + 24) / 2; drawPrice(x + pw / 2, y, rowH); drawCta(x + pw + 24 + cw / 2, y, rowH); }
    else { if (price) { drawPrice(W / 2, y, priceH); y += priceH + 22; } if (cta) drawCta(W / 2, y, ctaH); }
  }
  const ORB = {
    6: { w: [1.3, 1.2, 1.15], s: [orbBurst, orbRing(0), orbTiles, orbFinal] },
    10: { w: [1.9, 2, 1.7, 1.9], s: [orbBurst, orbRing(0), orbMacro, orbTiles, orbFinal] },
    15: { w: [2.3, 2.3, 2.1, 2.2, 2.3], s: [orbBurst, orbRing(0), orbMacro, orbTiles, orbRing(1), orbFinal] }
  };
  function orbTrans(ctx, p, i, a, b) { // два цветных круга, за ними кадр
    const R = 1130, cx = [W / 2, 160, 920][i % 3], cy = [900, 1400, 500][i % 3], S = ORB._c;
    a();
    const RR = R + Math.hypot(cx - W / 2, cy - H / 2);
    [[0, S.b], [.09, S.a], [.2, null]].forEach(([dl, col]) => {
      const r = RR * E.io(clamp((p - dl) / (1 - .2))); if (r <= 0) return;
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
      if (col) { ctx.fillStyle = col; ctx.fill(); } else { ctx.clip(); b(); }
      ctx.restore();
    });
  }

  /* ════════════════ 4. АКЦИЯ ════════════════ */
  function num(s) {
    const m = /\d[\d\s\u00a0\u202f.,']*/.exec(s || ''); if (!m) return NaN;
    let x = m[0].replace(/[\s\u00a0\u202f']/g, '').replace(/[.,]$/, '');
    x = x.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.');
    return parseFloat(x);
  }
  const off = d => { const a = num(d.price), b = num(d.oldPrice), p = Math.floor((1 - a / b) * 100 + 1e-6); return p >= 1 && p <= 99 ? `−${p}%` : ''; };
  function prTheme(d) { const bg = d.c1, a = sep(d.c2, bg, 1.35), b = sep(d.c3, bg, 1.6); return { bg, a, b, ray: mix(bg, a, .45) }; }
  function rays(ctx, cx, cy, t, c1, c2, grow = 1) {
    fillAll(ctx, c1); ctx.fillStyle = c2; ctx.beginPath();
    const n = 14, rot = tick(t, .5, .6) * TAU / n / 4;
    for (let i = 0; i < n; i++) { const a = rot + i * TAU / n, w = TAU / n / 4 * grow; ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - w) * 2000, cy + Math.sin(a - w) * 2000); ctx.lineTo(cx + Math.cos(a + w) * 2000, cy + Math.sin(a + w) * 2000); ctx.closePath(); }
    ctx.fill();
  }
  // кольцо из делений гаснет, как таймер
  function timer(ctx, cx, cy, r, t, left, on, dim) {
    const n = 40, live = Math.ceil(left * n);
    for (let s = 0; s < 2; s++) {
      ctx.strokeStyle = s ? on : dim; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath();
      for (let i = 0; i < n; i++) if ((i < live) === !!s) { const a = -Math.PI / 2 - i * TAU / n, l = s && i === live - 1 ? 64 : 40; ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a) * (r + l), cy + Math.sin(a) * (r + l)); }
      ctx.stroke();
    }
  }
  function star(ctx, r, col, n = 18, dent = .86) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n, q = i & 1 ? r * dent : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
    ctx.closePath(); ctx.fill();
  }
  function sticker(ctx, x, y, r, txt, col, edge, t, p) {
    if (p <= 0 || !txt) return;
    const b = fit(ctx, txt, { f: 'U9', w: r * 1.42, size: r * .62, min: 24, lines: 2, h: r * 1.05, lh: 1 });
    ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
    ctx.save(); ctx.translate(8, 14); ctx.rotate(tick(t, .5) * .09); star(ctx, r * 1.04, 'rgba(0,0,0,.24)'); ctx.restore();
    ctx.save(); ctx.rotate(tick(t, .5) * .09); star(ctx, r * 1.06, edge); star(ctx, r * .98, col); ctx.restore();
    ctx.rotate(-.16 + (1 - p) * 1.4); say(ctx, b, 0, -b.h / 2, ink(col), { align: 'center' }); ctx.restore();
  }
  // цифры прокручиваются барабаном и встают слева направо
  function slot(ctx, b, cx, y, color, t, at, gap = .07, len = .75) {
    ctx.save(); ctx.font = font(b.f, b.size); ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const step = b.size * 1.08; let n = 0;
    b.lines.forEach((s, li) => {
      const x0 = cx - b.ws[li] / 2, by = y + baseOf(b, li);
      ctx.save(); clipRect(ctx, -W, by - b.size * .9, 2 * W, b.size * 1.1);
      Array.from(s).forEach((ch, i, arr) => {
        const x = x0 + ctx.measureText(arr.slice(0, i).join('')).width;
        if (ch === ' ' || ch === '\u00a0') return;
        const p = P(t, at + n * gap, len, E.back); n++;
        if (/\d/.test(ch)) {
          const turn = (1 - p) * (7 + n), f = Math.floor(turn), fr = turn - f, v = +ch;
          for (let q = 0; q < 2; q++) ctx.fillText(String((((v - f - q) % 10) + 10) % 10), x, by + (fr - q) * step);
          if (p > 1) ctx.fillText(ch, x, by + turn * step);
        } else ctx.fillText(ch, x, by + (1 - p) * step * 1.2);
      });
      ctx.restore();
    });
    ctx.restore();
  }
  // старая цена: удар чертой, разрез, половины падают
  function prOld(ctx, u, L, d) {
    if (!d.price || !d.oldPrice) return prTimer(ctx, u, L, d, 0);
    const S = prTheme(d), T = ink(S.bg), h = getHero(ctx, d), hitT = L * .36, cutT = hitT + .3, b = fit(ctx, d.oldPrice, { f: 'U9', w: CW + 40, size: 330, min: 80, lines: 2, lh: 1 }), ty = TALL(b);
    fillAll(ctx, S.bg);
    const pul = tick(u, .5, .5), fall = P(u, cutT, L - cutT + .5, E.in), sh = u > hitT ? Math.exp(-(u - hitT) * 8) : 0, cy = 640;
    // шкала времени сверху вниз: полосы гаснут по тикам
    ctx.lineWidth = 14; ctx.lineCap = 'round';
    for (let i = 0; i < 32; i++) {
      const on = i / 32 > (u - .1) / L, y = 34 + i * (H - 68) / 31, w = (i % 4 ? 44 : 84) * P(u, i * .01 - .2, .4);
      ctx.strokeStyle = on ? S.b : S.ray; ctx.beginPath(); ctx.moveTo(-20, y); ctx.lineTo(w, y); ctx.moveTo(W + 20, y); ctx.lineTo(W - w, y); ctx.stroke();
    }
    const s = box(h, 700, 720), hp = spring(u + .1, 1.4, 6);
    hero(ctx, h, W / 2, 1200 + (1 - hp) * 700, s, { rot: -.05 + (pul % 2 > 1 ? 2 - pul % 2 : pul % 2) * .08, soft: [.32, 20, 50] });
    const z = lerp(1.35, 1, P(u, -.12, .5, E.outQ)) * (1 + .03 * wave(u, .5) * (u < hitT ? 1 : 0));
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(W / 2 + wave(u, .08) * 24 * sh, cy + wave(u, .06, .2) * 20 * sh);
      ctx.translate(side * fall * 260, fall * (side < 0 ? 900 : 1500)); ctx.rotate(side * fall * .7);
      ctx.globalAlpha = 1 - clamp(fall * 1.4 - .3); ctx.scale(z, z); ctx.rotate(-.12);
      if (u >= cutT) clipRect(ctx, -1200, side < 0 ? -900 : 0, 2400, 900);
      ctx.rotate(.12); ctx.save(); ctx.scale(1, ty); say(ctx, b, 0, -b.h / 2, T, { align: 'center' }); ctx.restore(); ctx.rotate(-.12);
      if (side < 0 || u >= cutT) { const p = P(u, hitT - .14, .16, E.in); ctx.fillStyle = S.b; ctx.fillRect(-b.w / 2 - 50, -b.size * .1, (b.w + 100) * p, b.size * .2); }
      ctx.restore();
      if (u < cutT) break;
    }
  }
  function prPrice(ctx, u, L, d) {
    const S = prTheme(d), h = getHero(ctx, d), bg = S.b, T = ink(bg), txt = d.price || d.cta || d.name || d.tagline;
    const cy = 600, land = .95, bump = u > .75 ? Math.exp(-(u - .75) * 6) * Math.sin((u - .75) * 20) : 0;
    rays(ctx, W / 2, cy, u, bg, mix(bg, '#ffffff', lum(bg) > .3 ? .22 : .1), P(u, 0, .8, E.outQ));
    const b = fit(ctx, txt, { f: 'U9', w: CW + 40, size: 380, min: 70, lines: d.price ? 2 : 3, h: 640, lh: 1 }), k = P(u, .2, L, E.sine), ty = b && d.price ? TALL(b) : 1;
    const s = box(h, 800, 860), hp = spring(u - .15, 1.5, 6);
    hero(ctx, h, W / 2, 1310 + (1 - hp) * 800, s, { rot: .07 - k * .05 + (1 - hp) * .3, sx: 1 + k * .05, soft: [.32, 26, 60] });
    if (b) {
      ctx.save(); ctx.translate(W / 2, cy - 40); const z = (1 + bump * .1) * (1 + k * .04); ctx.scale(z, z); ctx.rotate(-.035);
      ctx.save(); ctx.scale(1, ty); slot(ctx, b, 0, -b.h / 2, T, u + .12, 0, Math.min(.07, .5 / Array.from(txt).length)); ctx.restore();
      const p = P(u, land - .2, .5, E.outQ); ctx.fillStyle = T; ctx.fillRect(-b.w / 2, b.h * ty / 2 + 8, b.w * p, 18); ctx.restore();
    }
  }
  // товар в кольце-таймере, прилетает стикер
  function prTimer(ctx, u, L, d, v = 1) {
    const S = prTheme(d), h = getHero(ctx, d), k = P(u, 0, L + .4, E.sine), bg = v ? S.bg : S.a, cy = 900;
    rays(ctx, W / 2, cy, u, bg, mix(bg, v ? S.a : S.bg, .3), 1);
    const r = 440 * spring(u + .15, 1.2, 6), e = lerp(1, .12, clamp(Math.floor((u + .1) / .12) * .12 / L));
    ctx.fillStyle = mix(bg, lum(bg) > .3 ? '#ffffff' : '#000000', .35); ctx.beginPath(); ctx.arc(W / 2, cy, Math.max(0, r - 30), 0, TAU); ctx.fill();
    if (r > 60) timer(ctx, W / 2, cy, r, u, e, sep(S.b, bg, 1.6), rgba(ink(bg), .16));
    const s = box(h, 620, 760), p = spring(u + (v ? -.02 : .22), 1.5, 6), nudge = tick(u, .5, .4) % 2;
    hero(ctx, h, W / 2, cy + (1 - p) * 600, s, { rot: (nudge > 1 ? 2 - nudge : nudge) * .1 - .05 + (1 - p) * .5, sx: Math.max(.01, p) * (1 + .06 * k), soft: [.3, 20, 50] });
    const txt = v ? (off(d) || d.price) : '';
    sticker(ctx, 790, 1240, 215, txt, sep(S.b, bg, 1.6), ink(sep(S.b, bg, 1.6)), u, spring(u - .4, 1.5, 6));
    const b = fit(ctx, d.name || d.tagline, { f: 'U9', w: CW, size: 84, min: 34, lines: 4, h: 190, lh: 1.05 });
    say(ctx, b, W / 2, 225, ink(bg), { align: 'center', t: u, at: .15, len: .6 });
  }
  // ленты накрест: одна позади товара, другая перед ним
  function prTape(ctx, u, L, d) {
    const S = prTheme(d), h = getHero(ctx, d), k = P(u, 0, L + .4, E.sine);
    rays(ctx, W / 2, 900, u, S.a, mix(S.a, S.bg, .35));
    const tape = (y, rot, bg, txt, dir, at) => {
      const p = P(u, at, .55, E.outQ), T = ink(bg), hh = 170; if (p <= 0) return;
      ctx.save(); ctx.translate(W / 2, y); ctx.rotate(rot); clipRect(ctx, dir > 0 ? -900 : 900 - 1800 * p, -hh / 2, 1800 * p, hh);
      ctx.fillStyle = bg; ctx.fillRect(-900, -hh / 2, 1800, hh); ctx.fillStyle = rgba(T, .18); ctx.fillRect(-900, -hh / 2 + 10, 1800, 6); ctx.fillRect(-900, hh / 2 - 16, 1800, 6);
      if (txt) {
        ctx.font = font('U9', 92); ctx.fillStyle = T; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        const unit = up(txt) + '   ', w = Math.max(80, ctx.measureText(unit).width); let x = (dir * tick(u, .5, .85) * 130) % w; if (x > 0) x -= w;
        for (x -= Math.ceil((900 + x) / w) * w; x < 900; x += w) if (x + w > -900) ctx.fillText(unit, x, 33);
      }
      ctx.restore();
    };
    tape(520, -.2, S.bg, d.name || d.cta || d.tagline, -1, 0); tape(760, .13, mix(S.b, S.bg, .0), d.price || d.cta || d.name, 1, .08);
    const s = box(h, 860, 1120), p = spring(u - .15, 1.5, 5.8);
    hero(ctx, h, W / 2 + lerp(-30, 30, k), 930 + (1 - p) * 1100, s, { rot: -.1 + k * .12 + (1 - p) * .4, sx: 1 + .07 * k, soft: [.35, 26, 60] });
    tape(1330, -.12, S.b, d.price || d.cta || d.name, -1, .24); tape(1500, .07, ink(S.a), d.cta || d.tagline || d.name, 1, .32);
  }
  // наезды рывками по тикам, цена поверх
  function prPunch(ctx, u, L, d) {
    const S = prTheme(d), h = getHero(ctx, d), pd = .5, b = Math.floor(u / pd), q = u - b * pd, i = b % 3;
    const bg = [S.b, S.bg, S.a][i], e = P(q, 0, .4, E.outQ), z0 = [1.25, 1.8, 1.45][i], z1 = [1.4, 1.95, 1.6][i];
    rays(ctx, W / 2, 900, u, bg, mix(bg, [S.bg, S.a, S.bg][i], .25));
    const s = box(h, 860, 1100);
    hero(ctx, h, W / 2 + [0, 60, -60][i], 930 + s.h * [0, .28, -.2][i], s, { rot: [-.08, .12, -.14][i] * lerp(1.7, 1, e), sx: lerp(z0 * .85, z1, e), soft: [.35, 24, 60] });
    const txt = off(d) || d.price || d.cta, col = sep(S.b, bg, 1.6);
    sticker(ctx, [300, 780, 300][i], [1250, 470, 520][i], 225, txt, col, ink(col), u, spring(q - .04, 2, 9));
  }
  function prFinal(ctx, u, L, d) {
    const S = prTheme(d), h = getHero(ctx, d), T = ink(S.bg), k = P(u, .3, L, E.sine), pct = off(d);
    const name = fit(ctx, d.name, { f: 'U7', w: CW, size: d.price ? 68 : 110, min: 32, one: 48, lines: 4, h: d.price ? 165 : 330, lh: 1.1 });
    const tag = fit(ctx, d.tagline, { f: 'R5', w: 860, size: 44, min: 32, lines: 2, h: 112, lh: 1.2 });
    const old = fit(ctx, d.price && d.oldPrice, { f: 'R7', w: 600, size: 76, min: 40, lines: 1, lh: 1.1 });
    const price = fit(ctx, d.price, { f: 'U9', w: CW - 90, size: 210, min: 36, lines: 1, lh: 1.02 });
    const cta = fit(ctx, up(d.cta), { f: 'U7', w: CW - 120, size: 50, min: 28, lines: 2, lh: 1.15 });
    const pH = price ? price.h + (old ? old.h : 0) + 60 : 0, cH = cta ? cta.h + 70 : 0;
    const th = (name ? name.h : 0) + (tag ? tag.h + 12 : 0) + (pH ? pH + 28 : 0) + (cH ? cH + 26 : 0), y0 = BOT - th, lt = TOP + (okImg(d.logo) ? 122 : 0), area = y0 - lt - 40, cy = lt + area / 2;
    rays(ctx, W / 2, cy, u, S.bg, S.ray, P(u, 0, .7, E.outQ));
    const s = box(h, 780, area), p = spring(u - .02, 1.5, 6.5), R = Math.min(400, (area / 2 - 64) / .93);
    ctx.fillStyle = S.a; ctx.beginPath(); ctx.arc(W / 2, cy, Math.max(0, R * .86 * spring(u + .1, 1.2, 6)), 0, TAU); ctx.fill();
    // таймер догорает к концу ролика
    if (u > .1) timer(ctx, W / 2, cy, R * .93 * spring(u - .05, 1.2, 7), u, 1 - .9 * clamp(Math.floor(u / .12) * .12 / L), sep(S.b, S.bg, 1.6), rgba(T, .14));
    hero(ctx, h, W / 2, cy + (1 - p) * 700, s, { rot: (1 - p) * .5 - .03 + k * .04, sx: 1 + .02 * k, soft: [.3, 20, 46] });
    const col = sep(S.b, S.bg, 1.6);
    if (pct) { const sr = clamp(area * .24, 105, 160); sticker(ctx, W - MX - sr, y0 - sr - 10, sr, pct, col, ink(col), u, spring(u - .45, 1.5, 7.5)); }
    drawLogo(ctx, d, W / 2, TOP + 40, 300, 84, S.bg, spring(u - .35, 1.4, 7));
    let y = y0;
    if (name) { say(ctx, name, W / 2, y, T, { align: 'center', t: u, at: .18, len: .55 }); y += name.h; }
    if (tag) { say(ctx, tag, W / 2, y + 12, mix(T, S.bg, .12), { align: 'center', t: u, at: .28, len: .55 }); y += tag.h + 12; }
    if (price) {
      y += 28;
      const q = P(u, .24, .55, E.outQ), I = ink(col), beat = u > 1.15 ? .012 * Math.exp(-((u - 1.15) % .5) * 8) : 0;
      ctx.save(); ctx.translate(W / 2, y + pH / 2); ctx.scale(1 + beat, 1 + beat); ctx.fillStyle = col;
      ctx.save(); clipRect(ctx, -CW / 2 - 20, -pH / 2 - 20, (CW + 40) * q, pH + 40); rr(ctx, -CW / 2, -pH / 2, CW, pH, 36); ctx.fill(); ctx.restore();
      let py = -pH / 2 + 28;
      if (old) { say(ctx, old, 0, py, I, { align: 'center', t: u, at: .36, len: .5 }); strike(ctx, -old.w / 2, py + old.h / 2 + 6, old.w, 9, I, P(u, .7, .28, E.io)); py += old.h; }
      if (u > .3) slot(ctx, price, 0, py, I, u, .3, Math.min(.03, .25 / Array.from(d.price).length), .55);
      ctx.restore(); y += pH;
    }
    if (cta) {
      const q = spring(u - .42, 1.5, 7.5), bg = T, bw = CW; y += 26;
      if (q > 0) { ctx.save(); ctx.translate(W / 2, y + cH / 2); ctx.scale(q, q); ctx.fillStyle = bg; rr(ctx, -bw / 2, -cH / 2, bw, cH, 36); ctx.fill(); say(ctx, cta, 0, -cta.h / 2, ink(bg), { align: 'center' }); ctx.restore(); }
    }
  }
  const PRC = {
    6: { w: [1.3, 1.35, 1.05], s: [prOld, prPrice, prTimer, prFinal] },
    10: { w: [1.8, 2, 1.8, 1.9], s: [prOld, prPrice, prTape, prTimer, prFinal] },
    15: { w: [2.1, 2.3, 2, 2, 2.4], s: [prOld, prPrice, prTape, prPunch, prTimer, prFinal] }
  };
  function prTrans(ctx, p, i, a, b) { // диагональная шторка с цветной кромкой
    const x = q => lerp(-1300, W + 200, q), e1 = E.outQ(clamp(p * 1.2)), e2 = E.out(p), S = PRC._c;
    a();
    ctx.save(); if (i % 2 === 0) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    const path = q => { ctx.beginPath(); ctx.moveTo(-1400, 0); ctx.lineTo(x(q) + 1000, 0); ctx.lineTo(x(q), H); ctx.lineTo(-1400, H); ctx.closePath(); };
    path(e1); ctx.fillStyle = S.b; ctx.fill(); path(e2 * .985); ctx.fillStyle = ink(S.b); ctx.fill(); path(e2 * .97 + (p >= 1 ? .03 : 0)); ctx.clip();
    if (i % 2 === 0) { ctx.scale(-1, 1); ctx.translate(-W, 0); }
    b(); ctx.restore();
  }

  /* ───────── сборка ───────── */
  const sortHits = (h, dur) => h.filter(x => x.t >= 0 && x.t < dur).map(x => ({ t: Math.round(x.t * 1000) / 1000, type: x.type })).sort((a, b) => a.t - b.t);
  const make = (set, trans, tl, theme) => (ctx, t, d) => {
    d = norm(d); const m = pick(set, d.dur);
    set._c = theme(d); // цвета перехода, задаются заново в каждом кадре
    play(ctx, t, d, cutsOf(d.dur, m.w), m.s, trans, tl);
  };
  const cutHits = (set, dur, lead, extra) => {
    const m = pick(set, dur), c = cutsOf(dur, m.w), F = c[c.length - 1], out = [];
    c.forEach((t, i) => { if (i) out.push({ t: t + lead, type: 'whoosh' }); (extra.get(m.s[i]) || (() => []))((i + 1 < c.length ? c[i + 1] : dur) - t).forEach(([q, type]) => out.push({ t: t + q, type })); });
    if (F > 2.5) out.push({ t: Math.max(0, F - 1), type: 'riser' });
    return sortHits(out, dur);
  };
  const podS = POD[15].s, posS = POS[15].s, orbS = ORB[15].s;
  // планы-фабрики создают новые функции, поэтому в наборах 6 и 10 берём те же экземпляры
  POD[6].s = [podS[0], podS[1], podS[3], podS[6]]; POD[10].s = [podS[0], podS[1], podS[2], podS[3], podS[6]];
  POS[6].s = [posS[0], posS[1], posS[2], posS[7]]; POS[10].s = [posS[0], posS[1], posS[2], posS[3], posS[4], posS[7]];
  ORB[6].s = [orbS[0], orbS[1], orbS[3], orbS[5]]; ORB[10].s = [orbS[0], orbS[1], orbS[2], orbS[3], orbS[5]];
  const H1 = new Map([
    [podWide, () => [[0, 'whoosh'], [.2, 'impact']]], [podS[1], () => [[.4, 'pop']]], [podS[4], () => [[.4, 'pop']]], [podTrip, L => [[L * .52 + .2, 'whoosh']]],
    [podFinal, () => [[.2, 'impact'], [.6, 'pop']]]
  ]);
  const H2 = new Map([
    [posS[0], L => [[0, 'impact'], [L / 2, 'impact']]], [posS[1], () => [[.2, 'pop']]], [posS[5], () => [[.2, 'pop']]], [posBars, () => [[.4, 'pop']]],
    [posS[3], L => [.37, .79, 1.21].filter(x => x < L - .1).map(x => [x, 'pop'])], [posPrice, () => [[.3, 'impact']]], [posS[6], L => [[L / 2, 'impact']]],
    [posFinal, () => [[.2, 'impact'], [.45, 'pop']]]
  ]);
  const H3 = new Map([
    [orbBurst, () => [[0, 'whoosh'], [.15, 'pop']]], [orbS[1], () => [[.3, 'pop']]], [orbS[4], () => [[.3, 'pop']]], [orbTiles, () => [[.45, 'whoosh']]],
    [orbFinal, () => [[.2, 'impact'], [.55, 'pop'], [.68, 'pop']]]
  ]);
  const H4 = new Map([
    [prOld, L => [[0, 'pop'], [L * .36, 'impact'], [L * .36 + .3, 'whoosh']]], [prPrice, () => [[.75, 'impact']]], [prTimer, () => [[.52, 'pop']]],
    [prTape, () => [[.3, 'impact']]], [prPunch, L => [.5, 1, 1.5, 2].filter(x => x < L - .1).map(x => [x + .06, 'pop'])],
    [prFinal, () => [[.2, 'impact'], [.55, 'pop'], [.85, 'impact']]]
  ]);

  window.Templates = [
    { id: 'podium', name: 'Студия', hint: 'Мягкий свет, подиум и крупные планы. Для косметики и всего красивого.', hits: dur => cutHits(POD, dur, .02, H1), render: make(POD, podTrans, .75, podiumTheme) },
    { id: 'poster', name: 'Плакат', hint: 'Гигантские буквы, резкие цвета, быстрый монтаж. Для распродаж и новинок.', hits: dur => cutHits(POS, dur, .02, H2), render: make(POS, posTrans, .36, posterTheme) },
    { id: 'orbit', name: 'Витрина', hint: 'Товар среди летающих фигур и копий, с глубиной. Для еды и напитков.', hits: dur => cutHits(ORB, dur, .05, H3), render: make(ORB, orbTrans, .7, orbTheme) },
    { id: 'price', name: 'Акция', hint: 'Главная здесь цена: зачёркиваем старую, выбиваем новую. Для скидок.', hits: dur => cutHits(PRC, dur, .02, H4), render: make(PRC, prTrans, .5, prTheme) }
  ];
})();
