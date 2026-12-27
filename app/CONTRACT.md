# Конструктор роликов: контракт модулей

Обычные `<script>` без сборки и модулей, каждый файл в своей IIFE. Интерфейс на русском. Кадр 1080×1920, 30 к/с.

## templates.js → `window.Templates`
Массив из 4 шаблонов `{id, name, hint, hits(dur), render(ctx, t, d)}`.
- `render` — чистая функция от времени: `t` в секундах, 0..d.dur. Никакого Math.random/Date/состояния между кадрами: кадры рисуются в любом порядке и при экспорте. Каждый кадр полностью перекрывает холст 1080×1920. save/restore сбалансированы.
- `d = {product, cutout, logo, name, tagline, price, oldPrice, cta, c1, c2, c3, dur}`
  - `product`: canvas или null. `cutout: true` — с прозрачным фоном (класть на сцену с тенью), `false` — обычное фото (показывать карточкой со скруглением).
  - `logo`: canvas или null. Тексты могут быть пустыми или длинными: переносить и уменьшать, не вылезать за поля 80px.
  - `c1` фон, `c2` второй цвет, `c3` акцент, все `#rrggbb` и любые: цвет текста выбирать по контрасту с тем, на чём он лежит.
  - `dur`: 6, 10 или 15.
- `hits(dur)` → `[{t, type}]`, `type`: `whoosh | impact | pop | riser`, совпадает с движением на экране.
- Важное держать в y 220..1560 (сверху и снизу интерфейс Reels). Последняя четверть ролика — финальный кадр: товар, название, цена, призыв; последние 1.2 с он читается целиком.

## sound.js → `window.Sound`
- `Sound.moods = [{id, name}]`: 4 настроения + `{id:'none', name:'Без музыки'}`.
- `await Sound.render({mood, dur, hits, seed})` → стерео AudioBuffer 48000 Гц ровно `dur` секунд, через OfflineAudioContext. Всё синтезировано, без файлов. Пик ≤ 0.95, без щелчков, затухание в конце.

## exporter.js → `window.Exporter`
- `await Exporter.run({draw(ctx, t), dur, fps, width, height, audio, onProgress(0..1), signal})` → `{blob, ext, mime, notes}`; отмена через AbortSignal бросает AbortError.
- Предпочтительно WebCodecs + `window.Mp4Muxer` (mp4-muxer 5.2.2, страница грузит его с cdn.jsdelivr.net) → MP4 H.264 + AAC. Если чего-то нет, запасной путь: MediaRecorder в реальном времени, mp4 или webm. `audio` может быть null.
