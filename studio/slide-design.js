'use strict'
const slidePlacements = ['Full screen', 'Reading', 'Lower third']
const slideAlignments = ['center', 'left', 'right']
const slideEffects = ['Cut', 'Fade', 'Wipe', 'Rise']
const slideFonts = ['Segoe UI', 'Georgia', 'Arial']
function defaultTheme(s) {
  const full = s.kind === 'Slide'
  return {
    placement: full ? 0 : s.kind === 'Lyrics' ? 2 : 1,
    align: 0,
    font: 0,
    size: s.kind === 'Scripture' ? 65 : 84,
    background: full ? '#101a31' : '#060c1a',
    ink: '#ffffff',
    opacity: full ? 100 : 86,
  }
}
function validTheme(t) {
  const range = (v, a, b) => Number.isInteger(v) && v >= a && v <= b
  return (
    t &&
    range(t.placement, 0, 2) &&
    range(t.align, 0, 2) &&
    range(t.font, 0, 2) &&
    range(t.size, 30, 140) &&
    range(t.opacity, 0, 100) &&
    [t.background, t.ink].every(
      (color) => typeof color === 'string' && /^#[a-f0-9]{6}$/i.test(color),
    )
  )
}
function validSlideDesign(d) {
  return (
    d === undefined ||
    !!(
      d &&
      validTheme(d.audience) &&
      validTheme(d.broadcast) &&
      Number.isInteger(d.effect) &&
      d.effect >= 0 &&
      d.effect < slideEffects.length &&
      Number.isInteger(d.seconds) &&
      d.seconds >= 0 &&
      d.seconds <= 3600
    )
  )
}
function designSlide() {
  stopSlideClock()
  const s = service()[presentation.index]
  if (!s) return
  const d = s.design || {
    broadcast: defaultTheme(s),
    audience: defaultTheme(s),
    effect: 0,
    seconds: 0,
  }
  const pane = (key, title) => {
    const t = d[key]
    return (
      '<section><strong>' +
      title +
      '</strong><canvas width="960" height="540" id="' +
      key +
      'Sample"></canvas><div class="themeFields">' +
      select('Placement', key + 'placement', slidePlacements, t.placement) +
      select('Alignment', key + 'align', ['Center', 'Left', 'Right'], t.align) +
      select('Typeface', key + 'font', slideFonts, t.font) +
      field('Text size', key + 'size', t.size, 'range', 'min="30" max="140"') +
      field('Text', key + 'ink', t.ink, 'color') +
      field('Panel', key + 'background', t.background, 'color') +
      field(
        'Panel opacity',
        key + 'opacity',
        t.opacity,
        'range',
        'min="0" max="100"',
      ) +
      '</div></section>'
    )
  }
  modal(
    'Slide designer · ' + (s.title || s.kind),
    '<div class="themeDesk">' +
      pane('audience', 'Audience · LED') +
      pane('broadcast', 'Broadcast · Program') +
      '</div>' +
      row(
        select('Entrance', 'slideEffect', slideEffects, d.effect),
        field(
          'Auto seconds · 0 holds',
          'slideSeconds',
          d.seconds,
          'number',
          'min="0" max="3600"',
        ),
        select(
          'Apply to',
          'slideScope',
          ['Selected cue', 'All ' + s.kind + ' cues'],
          0,
        ),
      ) +
      row(
        btn('Cancel', 'presentPanel()'),
        btn('Save design', 'saveSlideDesign()', 'blue'),
      ),
  )
  function preview() {
    for (const key of ['broadcast', 'audience']) {
      const c = $(key + 'Sample').getContext('2d')
      paint(c, P.scenes[P.program], 960, 540)
      paintSlide(c, 960, 540, { ...s, design: readSlideDesign() }, key)
    }
  }
  document.querySelector('.themeDesk').oninput = () => { setDirty(); preview() }
  if ($('slideEffect')) $('slideEffect').onchange = () => { setDirty(); preview() }
  if ($('slideSeconds')) $('slideSeconds').oninput = () => setDirty()
  preview()
}
function readSlideDesign() {
  const theme = (key) =>
    Object.fromEntries(
      Object.keys(defaultTheme({})).map((k) => {
        const v = $(key + k).value
        return [k, ['background', 'ink'].includes(k) ? v : Number(v)]
      }),
    )
  return {
    broadcast: theme('broadcast'),
    audience: theme('audience'),
    seconds: $('slideSeconds').valueAsNumber,
    effect: +$('slideEffect').value,
  }
}
function saveSlideDesign() {
  const d = readSlideDesign(),
    i = presentation.index,
    s = service()[i]
  if (!validSlideDesign(d)) return toast('Use whole seconds from 0 to 3600')
  const updated = service().map((q) =>
    q === s || ($('slideScope').value === '1' && q.kind === s.kind)
      ? { ...q, design: d }
      : q,
  )
  if (presentation.live) {
    const liveIdx = service().indexOf(presentation.live.source)
    if (liveIdx >= 0 && updated[liveIdx] !== presentation.live.source) {
      presentation.live = {
        ...presentation.live,
        design: updated[liveIdx].design,
        source: updated[liveIdx],
      }
      revision++
    }
  }
  changeService(updated, i)
}
function slideProgress() {
  const s = presentation.live
  return s?.design?.effect
    ? Math.min(1, (performance.now() - s.started) / 450)
    : 1
}
function renderLiveSlide(c, w, h, target) {
  const s = presentation.live,
    p = slideProgress()
  c.save()
  if (s.design?.effect === 1) c.globalAlpha *= p
  if (s.design?.effect === 2) {
    c.beginPath()
    c.rect(0, 0, w * p, h)
    c.clip()
  }
  if (s.design?.effect === 3) c.translate(0, h * (1 - p) ** 2)
  paintSlide(c, w, h, s, target)
  c.restore()
}
function stopSlideClock() {
  clearInterval(presentation?.timer)
  if (presentation) {
    presentation.timer = null
    presentation.pausedAt = null
    slideClockControls()
  }
}
function slideClockControls() {
  if (!$('autoSlide')) return
  const paused = presentation.pausedAt != null
  $('pauseSlides').hidden = !presentation.timer
  $('pauseSlides').textContent = paused ? 'Resume timer' : 'Pause timer'
  const remaining = presentation.until - (presentation.pausedAt ?? performance.now())
  $('autoSlide').textContent = presentation.timer
    ? 'Stop · ' + Math.max(0, Math.ceil(remaining / 1000)) + 's'
    : 'Play timed'
}
function pauseSlides() {
  if (!presentation.timer) return
  const now = performance.now()
  if (presentation.pausedAt == null) presentation.pausedAt = now
  else {
    presentation.until += now - presentation.pausedAt
    presentation.pausedAt = null
  }
  slideClockControls()
}
function playTimed() {
  if (presentation.timer) return stopSlideClock()
  if (fadeTarget) return toast('Release blackout before playback')
  if (!service()[presentation.index]?.design?.seconds)
    return toast('Set auto seconds in Design first')
  takeSlide(presentation.index)
  function tick() {
    const live = presentation.live,
      i = service().indexOf(live?.source)
    if (!live || i < 0 || fadeTarget) return stopSlideClock()
    if (presentation.pausedAt != null) return
    if (performance.now() >= presentation.until) {
      stopSlideClock()
      if (service()[i + 1]) {
        takeSlide(i + 1)
        if (presentation.live.design?.seconds) start()
      }
    } else slideClockControls()
  }
  function start() {
    presentation.until = presentation.live.started + presentation.live.design.seconds * 1000
    presentation.timer = setInterval(tick, 150)
    tick()
  }
  start()
}
async function pdfTextSlides(file) {
  const pdf = await import('./pdf.js')
  pdf.GlobalWorkerOptions.workerSrc = './pdf.worker.js'
  const doc = await pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  }).promise
  try {
    if (doc.numPages > 500) throw Error()
    const result = []
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const { items } = await page.getTextContent()
      const lines = items
        .map((t) => t.str + (t.hasEOL ? '\n' : ' '))
        .join('')
        .trim()
        .split(/\s*\n\s*/)
        .filter(Boolean)
      page.cleanup()
      if (!lines.length) continue
      result.push(...deckCues(lines, 'Page ' + n, ''))
      if (result.length > 500) throw Error()
    }
    if (!result.length) throw Error()
    return result
  } finally {
    await doc.destroy()
  }
}
function deckCues(lines, title, note) {
  const result = []
  let text = ''
  function flush() {
    if (text) result.push({ title, text, kind: 'Slide', note })
    text = ''
  }
  for (const line of lines) {
    if (text.length + line.length >= 600 || text.split('\n').length > 10)
      flush()
    for (const ch of line) {
      if (text.length + ch.length > 600) flush()
      text += ch
    }
    text = text.trimEnd()
    if (text) text += '\n'
  }
  // Remove line separators used for counting as we paginate.
  flush()
  return result
    .map((q) => ({ ...q, text: q.text.trim() }))
    .filter((q) => q.text)
}
