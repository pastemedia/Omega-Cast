'use strict'

// Layouts carry only the geometric and color treatment. Each wall keeps
// its own route, physical screen assignment and emergency state.
function layoutsForShow() {
  return Array.from({ length: 6 }, (_, i) => {
    const slot = P.projectionLayouts?.[i]
    return typeof slot?.name === 'string' &&
      slot.name.length <= 50 &&
      validMap(slot.map)
      ? slot
      : null
  })
}
function layoutTools(slot = 0) {
  return (
    '<div id="layoutTools">' +
    select(
      'Preview source',
      'mapPattern',
      ['Wall picture', 'Calibration chart'],
      0,
      'onchange="changeMap(false);renderMapPreview()"',
    ) +
    select(
      'Projection layout',
      'projectionSlot',
      layoutsForShow().map((s, i) => i + 1 + ' · ' + (s?.name || 'Empty')),
      slot,
      'onchange="selectLayoutSlot()"',
    ) +
    field(
      'Layout name',
      'projectionName',
      layoutsForShow()[slot]?.name || '',
      'text',
      'maxlength="50"',
    ) +
    row(
      btn('Save draft', 'storeLayout()'),
      btn('Load into preview', 'recallLayout()'),
      btn('Clear slot', 'clearLayoutSlot()', 'danger'),
    ) +
    '<small>Layouts keep mapping and color. The chart stays in Preview.</small></div>'
  )
}
function selectLayoutSlot() {
  $('projectionName').value =
    layoutsForShow()[+$('projectionSlot').value]?.name || ''
}
async function clearLayoutSlot() {
  const list = layoutsForShow(),
    index = +$('projectionSlot').value
  if (!list[index]) return toast('Slot is already empty')
  if (
    !(await askConfirm('Clear projection layout “' + list[index].name + '”?', {
      title: 'Clear slot',
      confirmText: 'Clear',
      danger: true,
    }))
  )
    return
  list[index] = null
  P.projectionLayouts = list
  save()
  $('projectionSlot').options[index].textContent = index + 1 + ' · Empty'
  $('projectionName').value = ''
  $('mapError').textContent = 'Slot cleared · live outputs unchanged'
}
async function storeLayout() {
  readMap()
  const list = layoutsForShow(),
    index = +$('projectionSlot').value,
    name = $('projectionName').value.trim()
  if (!name || mapping.invalid)
    return toast('Enter a name and check the draft values')
  if (
    list[index] &&
    !(await askConfirm('Replace ' + list[index].name + '?', {
      title: 'Replace layout',
      confirmText: 'Replace',
    }))
  )
    return
  list[index] = { name, map: structuredClone(mapping.m) }
  P.projectionLayouts = list
  save()
  $('projectionSlot').options[index].textContent = index + 1 + ' · ' + name
  $('mapError').textContent =
    'Layout stored in project · live outputs unchanged'
}
function recallLayout() {
  const i = +$('projectionSlot').value,
    slot = layoutsForShow()[i]
  if (!slot) return toast('Choose a saved projection layout')
  const route = $('mapScene').value,
    pattern = $('mapPattern').value
  mapPanel(mapping.index, false, { ...mapDefaults(), ...slot.map })
  $('projectionSlot').value = i
  $('mapScene').value = route
  $('mapPattern').value = pattern
  selectLayoutSlot()
  readMap()
  renderMapPreview()
}
function calibrationChart(canvas) {
  if (canvas.cached === 'calibration') return
  const c = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height
  const strips = [
    ['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f', '#000'],
    [0, 4, 8, 16, 32, 64, 96, 128, 160, 192, 224, 235, 240, 247, 251, 255].map(
      (n) => 'rgb(' + [n, n, n].join(',') + ')',
    ),
  ]
  strips.forEach((colors, row) =>
    colors.forEach((color, i) => {
      c.fillStyle = color
      c.fillRect(
        Math.floor((i * w) / colors.length),
        row ? Math.floor(h * 0.55) : 0,
        Math.ceil(w / colors.length) + 1,
        h,
      )
    }),
  )
  const gradient = c.createLinearGradient(0, 0, w, 0)
  gradient.addColorStop(0, 'black')
  gradient.addColorStop(1, 'white')
  c.fillStyle = gradient
  c.fillRect(0, h * 0.8, w, h * 0.21)
  canvas.cached = 'calibration'
}

let outputFrameId = 0
const outputSamples = new WeakMap()
function timingSample(header) {
  if (!header) return null
  const seq = header[15]
  if (seq & 1) return null
  const data = {
    id: header[11] >>> 0,
    tick: header[12] >>> 0,
    presents: header[13] >>> 0,
    interval: header[14] >>> 0,
    uploads: header[6] >>> 0,
  }
  return header[15] === seq ? data : null
}
function collectOutput(header, now) {
  const sample = timingSample(header)
  if (!sample) return
  let state = outputSamples.get(header)
  if (!state) {
    state = { frames: new Map(), since: now, base: sample, rate: null }
    outputSamples.set(header, state)
  }
  state.last = sample
  if (sample.id && !state.frames.has(sample.id)) {
    state.frames.set(sample.id, { tick: sample.tick, observed: now })
    if (state.frames.size > 90)
      state.frames.delete(state.frames.keys().next().value)
  }
  const elapsed = now - state.since
  if (elapsed >= 1000) {
    state.rate = (
      (((sample.presents - state.base.presents) >>> 0) * 1000) /
      elapsed
    ).toFixed(1)
    state.uploadRate = (
      (((sample.uploads - state.base.uploads) >>> 0) * 1000) /
      elapsed
    ).toFixed(1)
    state.base = sample
    state.since = now
  }
}
function matchedTiming(a, b, now) {
  if (!a || !b) return null
  const diffs = []
  for (const [id, x] of a.frames) {
    const y = b.frames.get(id)
    if (y && now - Math.min(x.observed, y.observed) < 3000)
      diffs.push(Math.abs((x.tick - y.tick) | 0))
  }
  if (!diffs.length) return null
  return { count: diffs.length, latest: diffs.at(-1), peak: Math.max(...diffs) }
}
function nextOutputFrame() {
  outputFrameId = (outputFrameId + 1) >>> 0 || 1
  const now = performance.now()
  if (outputBuffer) collectOutput(outputBuffer.header, now)
  if (wallB.buffer) collectOutput(wallB.header, now)
  if (confidence.buffer) collectOutput(confidence.header, now)
}
function timingPanel() {
  modal(
    'Output timing',
    '<div id="timingReport"></div><p>Present rate includes repeated frames. Upload rate counts new pictures. Matching IDs compare Direct3D Present return times for the same studio tick over the last three seconds. Static scenes may have no matches. This cannot measure physical scanout or guarantee frame lock.</p>' +
      btn('Output designer', 'outputs()'),
  )
  refreshTiming()
}
function refreshTiming() {
  if (!$('timingReport') || !$('panel').open) return
  const headers = [outputBuffer?.header, wallB.header, confidence.header]
  const states = headers.map((h) => h && outputSamples.get(h))
  const match = matchedTiming(states[0], states[1], performance.now())
  $('timingReport').innerHTML =
    '<div class="directorReadout">' +
    (match
      ? 'A ↔ B · ' +
        match.latest +
        ' ms · peak ' +
        match.peak +
        ' ms · ' +
        match.count +
        ' matches'
      : 'A ↔ B · No recent matching frames') +
    '</div>' +
    ['Wall A', 'Wall B', 'Stage']
      .map((label, i) => {
        const s = states[i]
        return (
          '<div class="signalCard"><strong>' +
          label +
          '</strong><p>' +
          (!headers[i]
            ? 'Disconnected'
            : !s?.last || s.rate == null
              ? 'Sampling…'
              : s.rate +
                ' presents/s · ' +
                s.uploadRate +
                ' uploads/s · last interval ' +
                s.last.interval +
                ' ms<br>Picture ' +
                (s.last.id || '—') +
                ' · ' +
                s.last.uploads +
                ' uploads' +
                (headers[i][9] ? ' · ' + blackoutReason(headers[i]) : '')) +
          '</p></div>'
        )
      })
      .join('')
}
setInterval(refreshTiming, 500)
