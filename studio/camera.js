'use strict'

// Source corrections are shared by scenes. Device constraints stay on the track.
const cameraRanges = {
  exposure: [0, -200, 200],
  contrast: [100, 0, 200],
  saturation: [100, 0, 200],
  warmth: [0, -100, 100],
  key: [0, 0, 3],
  threshold: [55, 0, 800],
  feather: [265, 1, 600],
  spill: [100, 0, 100],
  backdrop: [-1, -1, 100000],
}
const cameraCache = new WeakMap()
function cameraLook(raw) {
  if (!raw || typeof raw !== 'object') return null
  if (cameraCache.has(raw)) return cameraCache.get(raw)
  const g = {}
  for (const [key, [initial, min, max]] of Object.entries(cameraRanges)) {
    g[key] = Number.isFinite(raw[key])
      ? Math.max(min, Math.min(max, Math.round(raw[key])))
      : initial
  }
  g.color =
    typeof raw.color === 'string' && /^#[0-9a-f]{6}$/i.test(raw.color)
      ? raw.color
      : '#00ff00'
  cameraCache.set(raw, g)
  return g
}
function keySettings(scene, g) {
  return {
    look: g,
    matte: scene.matte,
    green: !!(g.key || scene.green),
    blueKey: g.key ? g.key === 2 : scene.blueKey,
    keyThreshold: g.key ? g.threshold : scene.keyThreshold,
    keyFeather: g.key ? g.feather : scene.keyFeather,
    keySpill: g.key ? g.spill : scene.keySpill,
  }
}
function cameraSlider(label, name, g) {
  const [, min, max] = cameraRanges[name]
  return (
    '<label class="camSlide">' +
    label +
    '<input type="range" id="cam_' +
    name +
    '" value="' +
    g[name] +
    '" min="' +
    min +
    '" max="' +
    max +
    '" oninput="this.nextElementSibling.textContent=this.value"><output>' +
    g[name] +
    '</output></label>'
  )
}
function cameraDesk(i = P.scenes[P.preview]?.src, reset = false) {
  const source = P.sources[i]
  if (!source || !sourceReady(i) || source.audio)
    return toast('Choose an available video or image first')
  const g = { ...cameraLook((!reset && source.look) || {}) }
  const choices = P.sources
    .map((s, n) =>
      n !== i && media[n] instanceof HTMLImageElement
        ? '<option value="' +
          n +
          '" ' +
          (g.backdrop === n ? 'selected' : '') +
          '>' +
          esc(s.name) +
          '</option>'
        : '',
    )
    .join('')
  modal(
    'Camera Studio',
    '<div class="cameraDesk"><div><div class="row"><strong>' +
      esc(source.name) +
      '</strong><span class="grow"></span>' +
      btn('Camera bank', 'guardDirty(()=>cameraBank())') +
      '</div>' +
      '<canvas id="cameraView" width="800" height="450"></canvas>' +
      select(
        'Inspect',
        'camInspect',
        ['Composite', 'Original · click to sample', 'Key matte'],
        0,
      ) +
      '<p>Choose Original and click the background to sample a key color. Use an evenly lit backdrop. Changes stay in the draft until applied.</p>' +
      '<div id="deviceControls"></div></div><div id="lookTools"><strong>Color correction</strong>' +
      cameraSlider('Exposure × 0.01 EV', 'exposure', g) +
      cameraSlider('Contrast', 'contrast', g) +
      cameraSlider('Saturation', 'saturation', g) +
      cameraSlider('Warmth', 'warmth', g) +
      '<strong>Chroma key</strong>' +
      select(
        'Remove',
        'cam_key',
        ['Off', 'Green', 'Blue', 'Sampled color'],
        g.key,
      ) +
      field('Sample', 'cam_color', g.color, 'color') +
      cameraSlider('Threshold', 'threshold', g) +
      cameraSlider('Feather', 'feather', g) +
      cameraSlider('Spill removal', 'spill', g) +
      '<label>Background<select id="cam_backdrop"><option value="-1">Scene background</option>' +
      choices +
      '</select></label>' +
      '<p>Applies to every scene and processed recording using this source. Clean recordings keep the camera feed.</p>' +
      row(
        btn('Reset draft', 'guardDirty(()=>cameraDesk(' + i + ',true))'),
        btn('Apply to source', 'applyCameraLook()', 'blue'),
      ) +
      '</div></div>',
  )
  const canvas = $('cameraView')
  canvas.draft = { i, source, g, track: ptzTrack(i) }
  $('lookTools').oninput = ({ target }) => {
    if (!target.id.startsWith('cam_')) return
    const key = target.id.slice(4)
    g[key] = key === 'color' ? target.value : +target.value
    if (key === 'color') $('cam_key').value = g.key = 3
    setDirty()
    drawCameraDraft(canvas)
  }
  $('camInspect').onchange = () => drawCameraDraft(canvas)
  canvas.onclick = (e) => {
    if ($('camInspect').value !== '1')
      return toast('Switch Inspect to Original to sample a key color')
    const r = canvas.getBoundingClientRect()
    const pixel = canvas
      .getContext('2d')
      .getImageData(
        ((e.clientX - r.left) * canvas.width) / r.width,
        ((e.clientY - r.top) * canvas.height) / r.height,
        1,
        1,
      ).data
    g.color = $('cam_color').value =
      '#' +
      Array.from(pixel.slice(0, 3), (v) =>
        v.toString(16).padStart(2, '0'),
      ).join('')
    $('cam_key').value = g.key = 3
    $('camInspect').value = 0
    drawCameraDraft(canvas)
  }
  devicePanel(canvas.draft.track)
  drawCameraDraft(canvas)
}
function drawCameraDraft(canvas) {
  const { g, i } = canvas.draft
  const mode = $('camInspect').value,
    c = canvas.getContext('2d')
  c.fillStyle = '#111218'
  c.fillRect(0, 0, canvas.width, canvas.height)
  paint(
    c,
    { src: i, draftLook: g, rawCamera: mode === '1', matte: mode === '2' },
    canvas.width,
    canvas.height,
  )
}
function applyCameraLook() {
  const { i, source, g } = $('cameraView').draft
  if (P.sources[i] !== source || !sourceReady(i))
    return toast('Source changed or offline')
  if (
    g.key &&
    g.backdrop >= 0 &&
    (!sourceReady(g.backdrop) ||
      !(media[g.backdrop] instanceof HTMLImageElement))
  )
    return toast('Select a loaded background image')
  const neutral =
    !g.key &&
    !g.exposure &&
    !g.warmth &&
    g.contrast === 100 &&
    g.saturation === 100
  if (!neutral && !applyKey) return toast('Camera effects require WebGL')
  if (neutral) delete source.look
  else source.look = { ...g }
  render()
  cameraBank()
}
const deviceAxes = [
  ['exposureMode', 'exposureTime', 'Exposure'],
  ['whiteBalanceMode', 'colorTemperature', 'White balance'],
]
function devicePanel(track) {
  const el = $('deviceControls')
  if (!el || !track) return
  const caps = track.getCapabilities?.() || {},
    settings = track.getSettings()
  let html = ''
  for (const [mode, key, label] of deviceAxes) {
    const modes = caps[mode],
      range = caps[key]
    if (!Array.isArray(modes) || !modes.length) continue
    html +=
      '<label>' +
      label +
      '<select id="' +
      mode +
      '">' +
      modes
        .map(
          (v) =>
            '<option ' +
            (v === settings[mode] ? 'selected' : '') +
            '>' +
            esc(v) +
            '</option>',
        )
        .join('') +
      '</select></label>'
    if (modes.includes('manual') && range?.max > range.min)
      html += field(
        key === 'colorTemperature' ? 'Temperature (K)' : 'Time (device units)',
        key,
        settings[key] ?? range.min,
        'number',
        'min="' +
          range.min +
          '" max="' +
          range.max +
          '" step="' +
          (range.step || 'any') +
          '"',
      )
  }
  el.innerHTML = html
    ? '<strong>Device controls</strong>' +
      html +
      btn('Apply to device', 'applyDeviceSettings()') +
      '<p>Manual values require manual mode. Hardware changes affect the live feed and clean recordings immediately.</p>'
    : '<p>This device exposes no exposure or white balance controls.</p>'
}
async function applyDeviceSettings() {
  const canvas = $('cameraView'),
    { i, track } = canvas.draft
  if (!track || track !== ptzTrack(i) || track.readyState === 'ended')
    return toast('Camera disconnected')
  const values = {}
  for (const [mode, key] of deviceAxes) {
    if (!$(mode)) continue
    values[mode] = $(mode).value
    if (values[mode] === 'manual' && $(key)) {
      if (!$(key).value || !$(key).reportValidity())
        return toast('Check manual values')
      values[key] = +$(key).value
    }
  }
  try {
    await track.applyConstraints({ advanced: [values] })
    if (canvas !== $('cameraView') || track !== ptzTrack(i)) return
    const actual = track.getSettings()
    devicePanel(track)
    toast(
      Object.keys(values).every((k) =>
        typeof values[k] === 'number'
          ? Math.abs((actual[k] ?? NaN) - values[k]) <= 0.05
          : actual[k] === values[k],
      )
        ? 'Camera settings confirmed'
        : 'Camera did not confirm all settings',
    )
  } catch {
    toast('Camera settings unavailable')
  }
}

// Timed takes run from a fixed list of scene references. Do not take a
// different scene if the operator edits or removes a shot in the meantime.
let cameraCycle = null
function stopCycle() {
  clearTimeout(cameraCycle?.timer)
  cameraCycle = null
  $('stopCycle').hidden = true
  if ($('bankStop')) $('bankStop').hidden = true
  if ($('cycleState')) $('cycleState').textContent = 'Stopped'
}
function rotationPanel() {
  const shots = P.scenes
    .map((s, i) =>
      P.sources[s.src]?.audio
        ? ''
        : '<label>' +
          esc(s.name) +
          '<input type="checkbox" data-shot="' +
          i +
          '" ' +
          (cameraCycle?.shots.includes(s) ? 'checked' : '') +
          '></label>',
    )
    .join('')
  modal(
    'Camera rotation',
    '<strong id="cycleState">' +
      (cameraCycle ? 'Running' : 'Stopped') +
      '</strong>' +
      '<p>Choose at least two ready shots. Rotation takes them live in scene order after each interval. Unavailable shots are skipped. A manual take, blackout or camera bank selection stops rotation.</p>' +
      '<div class="cycleShots">' +
      shots +
      '</div>' +
      field(
        'Seconds per shot',
        'cycleSeconds',
        cameraCycle?.seconds ?? 10,
        'number',
        'min="2" max="3600" required',
      ) +
      select(
        'Transition',
        'cycleEffect',
        ['Cut', 'Fade'],
        cameraCycle?.effect === 'Fade' ? 1 : 0,
      ) +
      row(
        btn('Camera bank', 'cameraBank()'),
        btn('Stop', 'stopCycle()'),
        btn('Start rotation', 'startCycle()', 'blue'),
      ),
  )
}
function startCycle() {
  if (show || transition || fadeTarget || fade)
    return toast('Stop Show Runner and finish transitions or blackout first')
  const shots = [...document.querySelectorAll('[data-shot]:checked')].map(
    (el) => P.scenes[+el.dataset.shot],
  )
  if (!$('cycleSeconds').reportValidity()) return
  if (shots.filter((s) => !missing(P.scenes.indexOf(s))).length < 2)
    return toast('Select at least two ready shots')
  stopCycle()
  cameraCycle = {
    shots,
    seconds: +$('cycleSeconds').value,
    effect: $('cycleEffect').value === '1' ? 'Fade' : 'Cut',
  }
  $('stopCycle').hidden = false
  scheduleAngle(cameraCycle)
  cameraBank()
}
function scheduleAngle(cycle) {
  cycle.next = Date.now() + cycle.seconds * 1000
  cycle.timer = setTimeout(() => rotateAngle(cycle), cycle.seconds * 1000)
}
function rotateAngle(cycle) {
  if (!cycle || cycle !== cameraCycle) return
  clearTimeout(cycle.timer)
  if (show || fadeTarget || fade) return stopCycle()
  if (transition) return scheduleAngle(cycle)
  const shots = cycle.shots,
    at = shots.indexOf(P.scenes[P.program])
  for (let step = 1; step <= shots.length; step++) {
    const i = P.scenes.indexOf(shots[(at + step) % shots.length])
    if (i < 0 || i === P.program || missing(i)) continue
    P.preview = i
    take(cycle.effect, null, true)
    scheduleAngle(cycle)
    return
  }
  stopCycle()
  toast('Rotation stopped · no other shot available')
}
function cameraFrames() {
  for (const job of active.values()) {
    if (!job.isoCanvas || job.stopping) continue
    const canvas = job.isoCanvas,
      c = canvas.getContext('2d')
    if (!sourceReady(job.iso)) {
      stop(job.id)
      continue
    }
    c.fillStyle = 'black'
    c.fillRect(0, 0, canvas.width, canvas.height)
    paint(c, { src: job.iso }, canvas.width, canvas.height)
  }
}
