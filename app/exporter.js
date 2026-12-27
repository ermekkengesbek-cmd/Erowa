/* Экспорт ролика в файл: WebCodecs + mp4-muxer, запасной путь MediaRecorder. Контракт: app/CONTRACT.md */
(function () {
  'use strict';

  const NOTE_OPUS = 'Звук записан в формате Opus: в некоторых плеерах и приложениях видео может быть без звука.';
  const NOTE_VP9 = 'Браузер не умеет H.264, видео записано в VP9: Instagram и часть плееров могут не принять файл. Для публикации экспортируйте в Chrome, Edge или Safari.';
  const NOTE_WEBM = 'Браузер сохранил файл в WebM: для Instagram и TikTok его нужно перевести в MP4.';
  const NOTE_REALTIME = 'Запись шла в реальном времени: на слабом устройстве движение может быть менее плавным.';

  // High, Main, Baseline. Уровень 4.0 вмещает 1080×1920 при 30 к/с, старшие — запас для 60 к/с.
  const H264 = ['avc1.640028', 'avc1.64002A', 'avc1.640033', 'avc1.4D0028', 'avc1.4D002A', 'avc1.42E028', 'avc1.42E02A'];
  const VP9 = ['vp09.00.40.08', 'vp09.00.41.08', 'vp09.00.51.08'];

  const abortError = () => new DOMException('Экспорт отменён', 'AbortError');
  const check = (signal) => { if (signal && signal.aborted) throw abortError(); };

  // Уступаем поток интерфейсу. В отличие от setTimeout не тормозится в фоновой вкладке.
  function pause() {
    return new Promise((res) => {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => { ch.port1.close(); res(); };
      ch.port2.postMessage(0);
    });
  }

  function makeCanvas(width, height) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Не удалось создать холст для экспорта');
    return { canvas, ctx };
  }

  function closeQuietly(enc) {
    if (enc && enc.state !== 'closed') { try { enc.close(); } catch (e) { /* уже закрыт */ } }
  }

  /* ---------- Подбор кодеков ---------- */

  // isConfigSupported иногда обещает лишнее, поэтому кодируем несколько кадров на пробу.
  // Заодно отсеиваем настройки с перестановкой кадров: муксер ждёт их по порядку.
  async function probeVideo(config) {
    let enc;
    try {
      const s = await VideoEncoder.isConfigSupported(config);
      if (!s.supported) return false;
      let error = null, described = false, ordered = true, last = -1, count = 0;
      enc = new VideoEncoder({
        output(chunk, meta) {
          count++;
          if (meta && meta.decoderConfig) described = true;
          if (chunk.timestamp <= last) ordered = false;
          last = chunk.timestamp;
        },
        error(e) { error = e; }
      });
      enc.configure(config);
      const { canvas, ctx } = makeCanvas(config.width, config.height);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = 'hsl(' + i * 50 + ',60%,50%)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / config.framerate), alpha: 'discard' });
        enc.encode(frame, { keyFrame: i === 0 });
        frame.close();
      }
      await enc.flush();
      return !error && described && ordered && count > 0;
    } catch (e) {
      return false;
    } finally {
      closeQuietly(enc);
    }
  }

  async function pickVideo(codecs, o) {
    if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
    const bitrate = Math.round(Math.max(1e6, 10e6 * (o.width * o.height * o.fps) / (1080 * 1920 * 30)));
    for (const latencyMode of ['quality', 'realtime']) {
      for (const codec of codecs) {
        check(o.signal);
        const config = { codec, width: o.width, height: o.height, framerate: o.fps, bitrate, latencyMode };
        if (codec.startsWith('avc1')) config.avc = { format: 'avc' };
        if (await probeVideo(config)) return config;
      }
    }
    return null;
  }

  async function pickAudio(audio) {
    if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
    for (const [codec, mux] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) {
      for (const bitrate of [192000, 128000]) {
        const config = { codec, sampleRate: audio.sampleRate, numberOfChannels: 2, bitrate };
        try {
          if ((await AudioEncoder.isConfigSupported(config)).supported) return { config, mux };
        } catch (e) { /* пробуем следующий */ }
      }
    }
    return null;
  }

  /* ---------- WebCodecs ---------- */

  // Муксер требует colorSpace для VP9 и не терпит в нём пустых полей.
  function fixColor(meta, isAvc) {
    const dc = meta && meta.decoderConfig;
    if (!dc) return meta;
    const c = dc.colorSpace;
    if (c && c.primaries && c.transfer && c.matrix) return meta;
    const colorSpace = isAvc ? undefined : { primaries: 'bt709', transfer: 'bt709', matrix: 'bt709', fullRange: false };
    return Object.assign({}, meta, { decoderConfig: Object.assign({}, dc, { colorSpace }) });
  }

  async function runWebCodecs(o, video, sound) {
    const { draw, fps, signal } = o;
    const frames = Math.max(1, Math.round(o.dur * fps));
    const { canvas, ctx } = makeCanvas(o.width, o.height);
    const isAvc = video.codec.startsWith('avc1');
    const target = new window.Mp4Muxer.ArrayBufferTarget();
    const muxOpts = {
      target,
      fastStart: 'in-memory',
      firstTimestampBehavior: 'offset',
      video: { codec: isAvc ? 'avc' : 'vp9', width: o.width, height: o.height, frameRate: fps }
    };
    if (sound) muxOpts.audio = { codec: sound.mux, numberOfChannels: 2, sampleRate: sound.config.sampleRate };
    const muxer = new window.Mp4Muxer.Muxer(muxOpts);

    let venc, aenc, error = null, written = 0, wake = null;
    const fail = (e) => { if (!error) error = e; if (wake) wake(); };
    const guard = () => { check(signal); if (error) throw error; };
    const safely = (fn) => (chunk, meta) => { try { fn(chunk, meta); } catch (e) { fail(e); } };
    // Ждём очередь или flush, но сразу просыпаемся при отмене и ошибке кодировщика.
    const wait = (promise) => new Promise((res, rej) => {
      wake = res;
      promise.then(res, rej);
    }).then(() => { wake = null; guard(); }, (e) => { wake = null; guard(); throw e; });
    const drain = async (enc, limit) => {
      guard();
      while (enc.encodeQueueSize > limit) {
        await wait(new Promise((res) => {
          const timer = setTimeout(res, 50);
          enc.addEventListener('dequeue', () => { clearTimeout(timer); res(); }, { once: true });
        }));
      }
    };
    const onAbort = () => { if (wake) wake(); };
    // Звук кодируется первым, а в файл ложится вперемежку с видео.
    const packets = [];
    let sent = 0;
    const addAudioUpTo = (ts) => {
      while (sent < packets.length && packets[sent][0].timestamp <= ts) muxer.addAudioChunk(...packets[sent++]);
    };
    if (signal) signal.addEventListener('abort', onAbort);

    try {
      if (sound) {
        aenc = new AudioEncoder({ output: safely((c, m) => { packets.push([c, m]); }), error: fail });
        aenc.configure(sound.config);
        const a = o.audio, sr = a.sampleRate;
        const total = Math.min(a.length, Math.round(o.dur * sr));
        const left = a.getChannelData(0), right = a.getChannelData(a.numberOfChannels > 1 ? 1 : 0);
        const step = 9600;
        for (let pos = 0; pos < total; pos += step) {
          await drain(aenc, 20);
          const n = Math.min(step, total - pos);
          const data = new Float32Array(n * 2);
          data.set(left.subarray(pos, pos + n), 0);
          data.set(right.subarray(pos, pos + n), n);
          const ad = new AudioData({
            format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 2,
            timestamp: Math.round(pos * 1e6 / sr), data
          });
          try { aenc.encode(ad); } finally { ad.close(); }
        }
        await wait(aenc.flush());
      }

      venc = new VideoEncoder({
        output: safely((c, m) => {
          addAudioUpTo(c.timestamp);
          muxer.addVideoChunk(c, fixColor(m, isAvc));
          written++;
        }),
        error: fail
      });
      venc.configure(video);
      const keyEvery = Math.max(1, Math.round(fps * 2));
      let lastYield = performance.now();
      for (let i = 0; i < frames; i++) {
        await drain(venc, 4);
        draw(ctx, i / fps);
        const ts = Math.round(i * 1e6 / fps);
        const frame = new VideoFrame(canvas, {
          timestamp: ts, duration: Math.round((i + 1) * 1e6 / fps) - ts, alpha: 'discard'
        });
        try { venc.encode(frame, { keyFrame: i % keyEvery === 0 }); } finally { frame.close(); }
        if (performance.now() - lastYield > 12) {
          o.progress((i + 1) / frames * 0.97);
          await pause();
          lastYield = performance.now();
        }
      }
      await wait(venc.flush());
      if (!written) throw new Error('Кодировщик не выдал ни одного кадра');
      addAudioUpTo(Infinity);
      muxer.finalize();
    } finally {
      if (signal) signal.removeEventListener('abort', onAbort);
      closeQuietly(venc);
      closeQuietly(aenc);
    }

    const notes = [];
    if (!isAvc) notes.push(NOTE_VP9);
    if (sound && sound.mux === 'opus') notes.push(NOTE_OPUS);
    return { blob: new Blob([target.buffer], { type: 'video/mp4' }), ext: 'mp4', mime: 'video/mp4', notes };
  }

  /* ---------- MediaRecorder ---------- */

  const supportsType = (t) => {
    try { return typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t); } catch (e) { return false; }
  };

  function recorderTypes(hasAudio) {
    const mp4 = ['avc1.640028', 'avc1.4D0028', 'avc1.42E028', 'avc1.42E01E', 'avc1']
      .map((v) => 'video/mp4;codecs=' + v + (hasAudio ? ',mp4a.40.2' : ''));
    const rest = hasAudio
      ? ['video/mp4;codecs=avc1.640028,opus', 'video/mp4;codecs=avc1.42E028,opus', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
      : ['video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    return { mp4: mp4.filter(supportsType), rest: rest.filter(supportsType) };
  }

  async function runRecorder(o) {
    const { draw, dur, signal } = o;
    const { canvas, ctx } = makeCanvas(o.width, o.height);
    if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
      throw new Error('Этот браузер не умеет сохранять видео. Откройте страницу в свежем Chrome, Edge или Safari.');
    }
    const types = recorderTypes(!!o.audio);
    const type = types.mp4[0] || types.rest[0] || '';
    const notes = [NOTE_REALTIME];
    let stream, audioCtx, source, rec, raf = 0, kick = 0, onHide, onAbort;

    try {
      draw(ctx, 0);
      stream = canvas.captureStream(o.fps);
      if (o.audio) {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC({ sampleRate: o.audio.sampleRate });
        // Без жеста пользователя resume() может ждать вечно.
        if (audioCtx.state !== 'running') {
          await Promise.race([audioCtx.resume(), new Promise((r) => setTimeout(r, 1500))]);
        }
        check(signal);
        if (audioCtx.state !== 'running') throw new Error('Браузер не разрешил звук. Нажмите кнопку экспорта ещё раз.');
        const dest = audioCtx.createMediaStreamDestination();
        source = audioCtx.createBufferSource();
        source.buffer = o.audio;
        source.connect(dest);
        // Дорожка должна идти с самого начала: Chrome не запускает запись WebM, пока звука нет.
        const hum = audioCtx.createOscillator(), mute = audioCtx.createGain();
        mute.gain.value = 0;
        hum.connect(mute);
        mute.connect(dest);
        hum.start();
        dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
      }

      const recOpts = { videoBitsPerSecond: 10e6, audioBitsPerSecond: 192000 };
      if (type) recOpts.mimeType = type;
      rec = new MediaRecorder(stream, recOpts);
      const parts = [];

      await new Promise((resolve, reject) => {
        let base = 0, started = 0, running = false, begun = false;
        const clock = () => base + (running ? (performance.now() - started) / 1000 : 0);
        const tick = () => {
          if (!running) return;
          try {
            const t = clock();
            draw(ctx, Math.min(t, Math.max(0, dur - 1 / o.fps)));
            o.progress(Math.min(1, t / dur) * 0.98);
            if (t >= dur) { running = false; rec.stop(); return; }
            raf = requestAnimationFrame(tick);
          } catch (e) { running = false; reject(e); }
        };
        // В скрытой вкладке кадры не рисуются: ставим запись на паузу вместо застывшей картинки.
        onHide = () => {
          if (rec.state === 'inactive') return;
          if (document.hidden && running) {
            base = clock(); running = false;
            cancelAnimationFrame(raf);
            rec.pause();
            if (audioCtx) audioCtx.suspend();
          } else if (!document.hidden && !running && rec.state === 'paused') {
            Promise.resolve(audioCtx && audioCtx.resume()).then(() => {
              if (rec.state !== 'paused') return;
              rec.resume();
              started = performance.now(); running = true;
              tick();
            }, reject);
          }
        };
        onAbort = () => { running = false; reject(abortError()); };
        document.addEventListener('visibilitychange', onHide);
        if (signal) signal.addEventListener('abort', onAbort);
        rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
        rec.onerror = (e) => { running = false; reject(e.error || new Error('Ошибка записи видео')); };
        rec.onstop = resolve;
        const begin = () => {
          if (begun) return;
          begun = true;
          clearTimeout(kick);
          cancelAnimationFrame(raf);
          if (rec.state !== 'recording') return;
          if (source) source.start();
          started = performance.now(); running = true;
          tick();
          if (document.hidden) onHide();
        };
        rec.onstart = begin;
        rec.start();
        kick = setTimeout(begin, 700);   // если событие start не пришло
        // Chrome начинает WebM с первого нового кадра, поэтому до старта повторяем нулевой.
        const warm = () => {
          if (begun || rec.state !== 'recording') return;
          try { draw(ctx, 0); } catch (e) { reject(e); return; }
          raf = requestAnimationFrame(warm);
        };
        warm();
      });

      check(signal);
      if (!parts.length) throw new Error('Браузер записал пустой файл');
      const full = (rec.mimeType || type || parts[0].type || 'video/webm').toLowerCase();
      const isMp4 = full.includes('mp4');
      if (!isMp4) notes.push(NOTE_WEBM);
      else {
        if (/vp0?9|av01/.test(full)) notes.push(NOTE_VP9);
        if (o.audio && full.includes('opus')) notes.push(NOTE_OPUS);
      }
      const mime = isMp4 ? 'video/mp4' : 'video/webm';
      return { blob: new Blob(parts, { type: mime }), ext: isMp4 ? 'mp4' : 'webm', mime, notes };
    } finally {
      cancelAnimationFrame(raf);
      clearTimeout(kick);
      if (onHide) document.removeEventListener('visibilitychange', onHide);
      if (onAbort && signal) signal.removeEventListener('abort', onAbort);
      if (rec) {
        rec.onstop = rec.onstart = rec.onerror = rec.ondataavailable = null;
        if (rec.state !== 'inactive') { try { rec.stop(); } catch (e) { /* уже остановлен */ } }
      }
      if (source) { try { source.stop(); } catch (e) { /* не запускался */ } }
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (audioCtx) audioCtx.close().catch(() => {});
    }
  }

  /* ---------- Выбор пути ---------- */

  async function run(opts) {
    const o = Object.assign({ fps: 30, width: 1080, height: 1920, audio: null }, opts);
    check(o.signal);
    if (typeof o.draw !== 'function' || !(o.dur > 0)) throw new Error('Exporter.run: нужны draw и dur');
    let best = 0;
    o.progress = (p) => {
      best = Math.max(best, Math.min(1, p));
      if (o.onProgress) o.onProgress(best);
    };
    o.progress(0);

    let result = null;
    if (window.Mp4Muxer) {
      const sound = o.audio ? await pickAudio(o.audio) : null;
      // Если звук закодировать нечем (Safari до 26), MediaRecorder сделает файл со звуком.
      if (!o.audio || sound) {
        let video = await pickVideo(H264, o);
        // VP9 в MP4 — только когда и MediaRecorder не может дать H.264.
        if (!video && !recorderTypes(!!o.audio).mp4.length) video = await pickVideo(VP9, o);
        check(o.signal);
        if (video) result = await runWebCodecs(o, video, sound);
      }
    }
    if (!result) result = await runRecorder(o);
    check(o.signal);
    o.progress(1);
    return result;
  }

  window.Exporter = { run };
})();
