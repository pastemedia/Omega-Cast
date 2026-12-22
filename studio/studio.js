'use strict'
const $ = (id) => document.getElementById(id),
  native = window.chrome?.webview
const post = (action, id, extra = {}) =>
  native?.postMessage({ action, id, ...extra })
const icon = (n) => '<b data-lucide="' + n + '"></b>',
  icons = () => lucide.createIcons()
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const btn = (text, action, cls = '') =>
  '<button class="' + cls + '" onclick="' + action + '">' + text + '</button>'
const field = (label, id, value, type = 'text', extra = '') =>
  '<label>' +
  label +
  '<input id="' +
  id +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  extra +
  '></label>'
const select = (label, id, items, value, extra = '') =>
  '<label>' +
  label +
  '<select id="' +
  id +
  '" ' +
  extra +
  '>' +
  items
    .map(
      (x, i) =>
        '<option value="' +
        i +
        '" ' +
        (i == value ? 'selected' : '') +
        '>' +
        esc(x) +
        '</option>',
    )
    .join('') +
  '</select></label>'
const check = (label, id, value) =>
  field(label, id, '', 'checkbox', value ? 'checked' : '')
function modal(title, html) {
  clearPfl()
  $('heading').textContent = title
  $('content').innerHTML = html
  icons()
  if (!$('panel').open) $('panel').showModal()
}
function home() {
  clearPfl()
  $('panel').close()
  $('content').replaceChildren()
}
let timeout
function toast(msg) {
  let t = $('toast')
  ;($('panel').open ? $('panel') : document.body).append(t)
  t.textContent = msg
  clearTimeout(timeout)
  timeout = setTimeout(() => (t.textContent = ''), 4000)
}
const samples = [
  ['Main Stage', '1506157786151-b8491531f063'],
  ['Lead Guitar', '1498038432885-c6f3f1b912ee'],
  ['Crowd', '1501386761578-eac5c94b800a'],
  ['Wide Shot', '1470229722913-7c0e2dbbafd3'],
  ['Acoustic Set', '1521337581100-8ca9a73a5f79'],
  ['Encore', '1459749411175-04bf5292ceea'],
]
const blank = () => ({
  name: 'New Show',
  version: 1,
  sources: [],
  scenes: [],
  preview: 0,
  program: 0,
  wall: -1,
  vertical: -1,
  width: 1920,
  height: 1080,
  fit: 1,
  fps: 30,
  codec: 0,
  light: false,
  simple: false,
})
function demo() {
  let p = blank()
  p.name = 'Pulse Festival'
  p.preview = 1
  p.sources = samples.map(([name, asset]) => ({ name, asset }))
  p.scenes = samples.map(([name], src) => ({ name, src }))
  return p
}
let revision = 0,
  P = demo(),
  media = [],
  transition,
  fade = 0,
  fadeTarget = 0,
  started = performance.now(),
  last = 0,
  renderedFrames = 0,
  wallMode = 'Live',
  hold,
  wallWindow
let db
const database = new Promise((resolve) => {
  const req = indexedDB.open('cast-media', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('files')
  req.onsuccess = () => {
    db = req.result
    resolve(db)
  }
  req.onerror = () => resolve(null)
})
async function blob(key, file) {
  if (!(await database)) return
  return new Promise((resolve) => {
    const tx = db.transaction('files', file ? 'readwrite' : 'readonly')
    const store = tx.objectStore('files')
    const req = file ? store.put(file, key) : store.get(key)
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = () => resolve(null)
    req.onerror = () => resolve(null)
  })
}
function save() {
  try {
    storeShow()
    $('save').textContent = 'Saved locally'
  } catch {
    $('save').textContent = 'Save failed'
  }
}
function valid(p) {
  return (
    p?.version === 1 &&
    (p.service === undefined || validService(p.service)) &&
    typeof p.name === 'string' &&
    Array.isArray(p.scenes) &&
    Array.isArray(p.sources) &&
    p.sources.every(
      (x) =>
        typeof x?.name === 'string' &&
        (!x.asset || samples.some((a) => a[1] === x.asset)),
    ) &&
    p.scenes.every(
      (x) =>
        typeof x?.name === 'string' &&
        (x.cameraGroup === undefined ||
          (typeof x.cameraGroup === 'string' && x.cameraGroup.length <= 40)) &&
        Number.isInteger(x.src) &&
        p.sources[x.src] &&
        (!x.title || typeof x.title === 'string'),
    ) &&
    [p.preview, p.program].every(
      (x) =>
        Number.isInteger(x) && (p.scenes[x] || (!p.scenes.length && x === 0)),
    ) &&
    [p.wall, p.vertical, p.wallB ?? -1].every(
      (x) => x === -1 || (Number.isInteger(x) && p.scenes[x]),
    ) &&
    [p.width, p.height].every(
      (x) => Number.isInteger(x) && x >= 64 && x <= 4096,
    ) &&
    [24, 30, 60].includes(p.fps)
  )
}
async function load(p) {
  if (!valid(p)) return toast('Invalid project or unsupported version')
  if (
    active.size || hd.capture || hd.pending || hd.player?.air ||
    inputSrt ||
    hardwareRoutes.size ||
    wallWindow ||
    connecting ||
    wallB.pending ||
    wallB.buffer ||
    confidence.pending ||
    confidence.buffer
  )
    return toast('Stop replay, recording, streams, hardware and LED output first')
  endDisk(false)
  media.forEach((m) => {
    m?.pause?.()
    m?.srcObject?.getTracks().forEach((t) => t.stop())
    if (m?.src?.startsWith('blob:')) URL.revokeObjectURL(m.src)
  })
  stopSchedule()
  stopCycle()
  resetDirector()
  resetPresentation()
  resetPlugins()
  resetGraphics()
  layers.forEach((_, i) => clearLayer(i))
  stageMessage = ''
  scenePage = 0
  media = []
  P = p
  previousMix = null
  restorePosters(p)
  $('sourceFind').value = $('sourceGroup').value = ''
  $('cards').scrollLeft = 0
  normalizeMaps()
  transition = null
  fade = fadeTarget = 0
  wallMode = roomLocks[0] ? 'Blackout' : 'Live'
  home()
  const pending = []
  for (let [i, s] of p.sources.entries()) {
    if (s.asset) {
      let m = (media[i] = new Image())
      m.src = 'assets/' + s.asset + '.jpg'
    }
    if (s.key) {
      pending.push([i, s])
    }
  }
  render()
  if (!pending.length) return
  async function restore() {
    while (pending.length && P === p) {
      const [i, s] = pending.shift()
      const file = await blob(s.key)
      if (P === p && P.sources[i] === s && file) attach(file, i)
    }
  }
  await Promise.all([restore(), restore(), restore()])
  if (P === p && p.sources.length) {
    render()
    refreshShelf()
  }
}
function project() {
  modal(
    'Project',
    field('Show name', 'title', P.name) +
      btn('Checkpoints and recovery', 'recoveryPanel()') +
      '<div class="grid">' +
      btn(icon('file-plus') + 'New show', 'newShow(false)') +
      btn(icon('folder-open') + 'Open show or package', 'pick()') +
      btn(icon('download') + 'Export project', 'exportShow()') +
      btn('Export portable show', 'packShow()') +
      btn(icon('music') + 'Festival demo', 'newShow(true)') +
      '</div>' +
      '<p>Changes save locally. Export a project before replacing it. Media is cached on this computer and can be relinked. Reconnect live devices after opening.</p>' +
      btn(
        'Apply name',
        "$('name').textContent=P.name=$('title').value.trim()||'New Show';save();home()",
        'blue',
      ),
  )
}
function newShow(sample) {
  if (confirm('Replace this show? Export it first to keep a copy.'))
    load(sample ? demo() : blank())
}
function download(data, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(data)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
function exportShow() {
  download(new Blob([JSON.stringify(P, null, 2)]), P.name + '.ocast')
}
function render() {
  revision++
  document.body.className =
    (P.light ? 'light ' : '') + (P.simple && !multiview ? 'simple' : '')
  $('name').textContent = P.name
  $('pvName').textContent = P.scenes[P.preview]?.name || 'No scene'
  $('pgName').textContent = P.scenes[P.program]?.name || 'No scene'
  $('cards').innerHTML =
    P.sources
      .map((s, i) => {
        let state =
          P.scenes[P.program]?.src === i
            ? 'now'
            : P.scenes[P.preview]?.src === i
              ? 'next'
              : ''
        return (
          '<button class="card ' +
          state +
          '" onclick="choose(' +
          i +
          ')" ondblclick="if(!isOperator()) edit()" title="' +
          esc(s.name) +
          '"><canvas width="384" height="216" id="src' +
          i +
          '"></canvas><small>' +
          (i + 1) +
          '</small>' +
          (state
            ? '<b class="badge">' + (state === 'now' ? 'PGM' : 'PVW') + '</b>'
            : '') +
          '<div>' +
          sourceGlyph(sourceIcon(s, i)) +
          '<span>' +
          esc(s.name) +
          '</span></div></button>'
        )
      })
      .join('') || btn('+ Import media', 'pick()')
  $('scenes').innerHTML =
    P.scenes
      .map(
        (s, i) =>
          '<button class="cue ' +
          (i === P.preview ? 'active' : '') +
          '" onclick="cue(' +
          i +
          ')" ondblclick="if(!isOperator()) edit()"><small>' +
          String(i + 1).padStart(2, '0') +
          '</small><canvas width="144" height="81" id="scene' +
          i +
          '"></canvas><span>' +
          esc(s.name) +
          '</span><div class="grow"></div>' +
          (i === P.program
            ? '<small class="sceneState pg">PGM</small>'
            : i === P.preview
              ? '<small class="sceneState pv">PVW</small>'
              : '') +
          '</button>',
      )
      .join('') || btn('Add Source', 'addSource()')
  $('format').textContent = '1080p · ' + P.fps + ' fps'
  decorateCards()
  panelLinks[1]()
  watchThumbnails()
  renderBoard()
  routes()
  icons()
  save()
  syncAudio()
}
function choose(src) {
  if (!P.sources[src]) return
  let n = P.scenes.findIndex((s) => s.src === src)
  if (n === -1) n = P.scenes.push({ name: P.sources[src].name, src }) - 1
  cue(n)
}
function cue(i) {
  stopCycle()
  if (transition || !P.scenes[i]) return
  P.preview = i
  render()
  if (P.simple && !multiview) take('Cut')
}
function take(effect = $('effect').value, cue = null, automated = false) {
  if (!automated) stopCycle()
  if (transition || !P.scenes.length) return
  if (!canTake(P.preview, !!cue)) {
    if (cue) stopSchedule()
    syncAudio()
    return
  }
  if (hd.player?.air || hd.player?.starting) endDisk()
  if (replay.play) returnLive()
  if (!cue && show) stopSchedule()
  const target = P.preview
  const source = P.scenes[target].src
  const m = media[source]
  if (
    P.sources[source]?.restart &&
    m?.node &&
    !m.srcObject &&
    source !== P.scenes[P.program]?.src
  ) {
    m.currentTime = 0
    m.play().catch(() => toast('Unable to restart media'))
  }
  const job = {
    effect,
    cue,
    target,
    start: performance.now(),
    duration: cue?.duration ?? parseInt($('length').value),
  }
  if (effect === 'Cut') {
    commitTake(job)
    return
  }
  transition = job
  syncAudio()
}
function commitTake(job) {
  transition = null
  if (job.effect !== 'Cut' && !canTake(job.target, !!job.cue)) {
    stopSchedule()
    syncAudio()
    return
  }
  const previous = P.program
  P.program = job.target
  P.preview = previous
  if (job.cue) finishCue(job.cue)
  render()
  refreshRunner()
}
function black() {
  stopSlideClock()
  stopCycle()
  endDisk()
  returnLive()
  replay.frames.length = 0
  fadeTarget = 1 - fadeTarget
  $('black').classList.toggle('danger', !!fadeTarget)
}
function expand(id) {
  $(id)
    .requestFullscreen()
    .catch(() => toast('Fullscreen unavailable'))
}
function scene() {
  if (!P.sources.length) return addSource()
  modal(
    'New scene',
    field('Scene name', 'sn', 'Scene ' + (P.scenes.length + 1)) +
      select(
        'Source',
        'source',
        P.sources.map((s) => s.name),
        0,
      ) +
      btn(
        'Create scene',
        "P.scenes.push({name:$('sn').value,src:+$('source').value});P.preview=P.scenes.length-1;home();render();edit()",
        'blue',
      ),
  )
}
function edit() {
  if (!protectScene()) return
  let s = P.scenes[P.preview]
  if (!s) return addSource()
  const list = P.sources.map((x) => x.name)
  modal(
    'Scene inspector',
    '<canvas id="inspect" width="640" height="360"></canvas>' +
      field('Name', 'sn', s.name) +
      select(
        'Scale',
        'scale',
        ['Fit', 'Fill', 'Stretch', 'Original'],
        s.fit ?? 1,
      ) +
      select(
        'Second source',
        'pip',
        ['None', ...list],
        (s.pip ?? -1) + 1,
      ) +
      select('Layout', 'composition', ['Picture in picture', 'Side by side', 'Stacked'],
        s.composition ?? 0, 'onchange="layoutControls()"') +
      deskSlider('mainShare', 'Main share', splitShare(s), 20, 80, 1, '', '%') +
      check('Accent divider', 'divider', s.divider) +
      select('Background', 'bg', ['Black', ...list], (s.bg ?? -1) + 1) +
      field(
        'Inset size %',
        'insetScale',
        Math.round(insetBox(s).size * 100),
        'range',
        'min="12" max="75"',
      ) +
      check('Chroma key', 'green', s.green) +
      select('Screen color', 'keyHue', ['Green', 'Blue'], s.blueKey ? 1 : 0) +
      field(
        'Threshold',
        'keyThreshold',
        s.keyThreshold ?? 55,
        'range',
        'min="0" max="800"',
      ) +
      field(
        'Edge softness',
        'keyFeather',
        s.keyFeather ?? 265,
        'range',
        'min="1" max="600"',
      ) +
      field(
        'Spill suppression %',
        'keySpill',
        s.keySpill ?? 100,
        'range',
        'min="0" max="100"',
      ) +
      '<p>Choose an image or video as the background. Adjust the key while watching the preview.</p>' +
      field(
        'Opacity %',
        'opacity',
        s.opacity ?? 100,
        'range',
        'min="0" max="100"',
      ) +
      field(
        'Rotation',
        'rotation',
        s.rotation || 0,
        'range',
        'min="-180" max="180"',
      ) +
      field('Zoom %', 'zoom', s.zoom || 100, 'range', 'min="25" max="300"') +
      field(
        'Horizontal offset',
        'ox',
        s.x || 0,
        'range',
        'min="-100" max="100"',
      ) +
      field(
        'Vertical offset',
        'oy',
        s.y || 0,
        'range',
        'min="-100" max="100"',
      ) +
      field(
        'Brightness',
        'bright',
        s.bright || 100,
        'range',
        'min="10" max="200"',
      ) +
      field('Title', 'title', s.title) +
      field('Subtitle', 'sub', s.sub) +
      field('Accent', 'color', s.color || '#377af6', 'color') +
      '<div class="row">' +
      btn('Graphics', 'if(applyScene())graphics()') +
      btn('Duplicate', 'duplicateScene()') +
      btn('Remove', 'removeScene()') +
      btn('Apply', 'applyScene()', 'blue') +
      '</div>',
  )
  layoutControls()
}
function layoutControls() {
  const split = +$('composition').value !== 0
  for (const key of ['mainShare', 'divider', 'insetScale'])
    $(key).closest('label').style.display = (key === 'insetScale' ? split : !split) ? 'none' : ''
}
function draft() {
  return {
    ...P.scenes[P.preview],
    name: $('sn').value,
    fit: +$('scale').value,
    pip: $('pip').value - 1,
    composition: +$('composition').value,
    mainShare: +$('mainShare').value,
    divider: $('divider').checked,
    insetSize: +$('insetScale').value / 100,
    bg: $('bg').value - 1,
    green: $('green').checked,
    blueKey: $('keyHue').value === '1',
    keyThreshold: +$('keyThreshold').value,
    keyFeather: +$('keyFeather').value,
    keySpill: +$('keySpill').value,
    opacity: +$('opacity').value,
    rotation: +$('rotation').value,
    zoom: +$('zoom').value,
    x: +$('ox').value,
    y: +$('oy').value,
    bright: +$('bright').value,
    title: $('title').value,
    sub: $('sub').value,
    color: $('color').value,
  }
}
function applyScene() {
  return applyPreview(draft())
}
function duplicateScene() {
  if (editing !== P.scenes[P.preview])
    return toast('Preview changed. Reopen the editor.')
  const s = draft()
  s.name += ' copy'
  P.preview = P.scenes.push(s) - 1
  home()
  render()
}
const titles = [
  'Speaker',
  'Artist',
  'Panelist',
  'Host',
  'Guest of honour',
  'Sponsor',
  'Opening',
  'Interval',
  'Welcome',
  'Closing',
  'Lyrics',
  'Announcement',
  'Breaking news',
  'Venue',
  'Event',
  'Session',
  'Next up',
  'Thank you',
  'Local time',
  'Countdown',
]
function graphics() {
  if (!protectScene()) return
  let s = P.scenes[P.preview]
  if (!s) return addSource()
  modal(
    'Graphics · Preview scene',
    btn(icon('palette') + 'Title designer', 'titleDesigner()') +
      btn('Graphics Studio', 'graphicsDesk()') +
      select('Template', 'template', titles, s.style || 0) +
      field('Title', 'title', s.title) +
      field('Subtitle', 'sub', s.sub) +
      field('Accent', 'color', s.color || '#406fff', 'color') +
      field('Countdown seconds', 'secs', 300, 'number') +
      btn(
        'Apply to preview',
        "applyPreview({design:null,style:+$('template').value,title:$('title').value,sub:$('sub').value,color:$('color').value,end:Date.now()+1000*Number($('secs').value)})",
        'blue',
      ) +
      btn(
        'Remove graphic',
        "applyPreview({design:null,title:'',sub:'',style:0})",
      ),
  )
}
function moveCue(i) {
  if (!i || transition) return
  stopSchedule()
  ;[P.scenes[i - 1], P.scenes[i]] = [P.scenes[i], P.scenes[i - 1]]
  for (let key of ['preview', 'program', 'wall', 'wallB', 'vertical'])
    P[key] = P[key] === i ? i - 1 : P[key] === i - 1 ? i : P[key]
  for (let s of P.scenes)
    for (let k of ['wall', 'wallB', 'vertical'])
      if (k in s) s[k] = s[k] === i ? i - 1 : s[k] === i - 1 ? i : s[k]
  render()
  runner()
}
const pad = (x) => String(x).padStart(2, '0')
function timer(ms) {
  let n = Math.max(0, Math.floor(ms / 1000))
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map(pad)
    .join(':')
}
function art(c, s, w, h) {
  let k = Number(s.style) || 0,
    title =
      k === 18
        ? new Date().toLocaleTimeString()
        : k === 19
          ? timer(s.end - Date.now())
          : s.title
  if (!title && !s.sub) return
  if (s.design) return paintDesign(c, s, w, h)
  c.save()
  let u = Math.min(w / 16, h / 9)
  c.translate(w / 2, h / 2)
  c.scale(u, u)
  let center = (k >= 6 && k <= 11) || k >= 14,
    right = k % 3 === 1
  c.translate(
    center ? 0 : right ? (w / u) * 0.44 : (-w / u) * 0.44,
    center ? 0 : (h / u) * 0.38,
  )
  c.textAlign = center ? 'center' : right ? 'right' : 'left'
  let max = (w / u) * 0.86
  if (center) {
    c.fillStyle = '#08091097'
    c.fillRect(-w / u / 2, -h / u / 2, w / u, h / u)
  } else {
    c.fillStyle = '#0a0c15db'
    let len = Math.min(9, max)
    c.fillRect(right ? -len - 0.26 : -0.26, -1.02, len + 0.52, 1.56)
    max = len
  }
  c.fillStyle = s.color || '#387aff'
  c.fillRect(center ? -1 : right ? -2 : 0, center ? 0.26 : -1.05, 2, 0.09)
  c.scale(0.01, 0.01)
  c.fillStyle = '#fff'
  c.font = 'bold ' + (center ? 87 : 54) + 'px "Segoe UI",sans-serif'
  c.fillText(title || '', 0, -22, max * 100)
  c.font = '32px "Segoe UI",sans-serif'
  c.fillText(s.sub || '', 0, center ? 85 : 28, max * 100)
  c.restore()
}
function splitShare(s) {
  return Number.isFinite(s.mainShare) ? Math.max(20, Math.min(80, Math.round(s.mainShare))) : 50
}
function splitScene(s) {
  return s.pip >= 0 && (s.composition === 1 || s.composition === 2)
}
function paintSplit(c, s, w, h, override) {
  const stacked = s.composition === 2
  const edge = Math.round((stacked ? h : w) * splitShare(s) / 100)
  function pane(scene, x, y, width, height, fit) {
    if (!width || !height) return
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, width, height)
    c.clip()
    paint(c, scene, width, height, fit)
    c.restore()
  }
  // Draw titles once in output coordinates, independent of the divider.
  const main = { ...s, pip: -1, title: '', sub: '', style: 0 }
  pane(main, 0, 0, stacked ? w : edge, stacked ? edge : h, override)
  pane({ src: s.pip }, stacked ? 0 : edge, stacked ? edge : 0,
    stacked ? w : w - edge, stacked ? h - edge : h, override)
  if (s.divider) {
    c.save()
    c.fillStyle = s.color || '#377af6'
    const line = Math.max(2, Math.round(Math.min(w, h) / 180))
    if (stacked) c.fillRect(0, edge - line / 2, w, line)
    else c.fillRect(edge - line / 2, 0, line, h)
    c.restore()
  }
  art(c, s, w, h)
}
function paint(c, s, w, h, override) {
  if (!s) return
  if (splitScene(s)) return paintSplit(c, s, w, h, override)
  const look = s.rawCamera
    ? null
    : (s.draftLook ?? cameraLook(P.sources[s.src]?.look))
  const background = look?.key && look.backdrop >= 0 ? look.backdrop : s.bg
  if (!s.matte && background >= 0 && media[background])
    paint(c, { src: background, rawCamera: true }, w, h)
  let m = media[s.src],
    a = m?.videoWidth || m?.naturalWidth,
    b = m?.videoHeight || m?.naturalHeight
  if (a && b && (!(m instanceof HTMLVideoElement) || m.readyState >= 2)) {
    let fit = override ?? s.fit ?? 1,
      r =
        fit === 0
          ? Math.min(w / a, h / b)
          : fit === 3
            ? 1
            : Math.max(w / a, h / b)
    let z = (s.zoom || 100) / 100,
      dw = (fit === 2 ? w : a * r) * z,
      dh = (fit === 2 ? h : b * r) * z
    c.save()
    if (s.bright && s.bright !== 100) c.filter = 'brightness(' + s.bright + '%)'
    c.globalAlpha *= (s.opacity ?? 100) / 100
    c.translate(w / 2 + ((s.x || 0) * w) / 100, h / 2 + ((s.y || 0) * h) / 100)
    c.rotate(((s.rotation || 0) * Math.PI) / 180)
    if (!s.rawCamera && (s.green || look)) {
      if (applyKey === undefined) {
        applyKey = createKeyer()
        if (!applyKey) toast('Chroma key requires WebGL')
      }
      if (applyKey)
        m = applyKey(
          m,
          a,
          b,
          look ? keySettings(s, look) : { ...s, look: null },
        )
    }
    c.drawImage(m, -dw / 2, -dh / 2, dw, dh)
    c.restore()
  } else if (!m) {
    c.fillStyle = '#aaa'
    c.textAlign = 'center'
    c.font = w / 24 + 'px sans-serif'
    c.fillText('Source offline', w / 2, h / 2)
  }
  if (s.pip >= 0 && media[s.pip]) {
    c.save()
    const box = insetBox(s)
    c.translate(w * box.x, h * box.y)
    c.beginPath()
    c.rect(0, 0, w * box.size, h * box.size)
    c.clip()
    paint(c, { src: s.pip }, w * box.size, h * box.size)
    c.restore()
  }
  art(c, s, w, h)
}
function draw(canvas, s, program = false, fit) {
  const live =
    media[s?.bg] instanceof HTMLVideoElement ||
    media[s?.src] instanceof HTMLVideoElement ||
    media[s?.pip] instanceof HTMLVideoElement ||
    media[P.sources[s?.src]?.look?.backdrop] instanceof HTMLVideoElement
  const feed = graphicFeed(canvas)
  const signature = [
    revision,
    feed,
    s?.src,
    media[s?.src]?.naturalWidth,
    media[s?.pip]?.naturalWidth,
    media[s?.bg]?.naturalWidth,
    media[P.sources[s?.src]?.look?.backdrop]?.naturalWidth,
    (s?.style >= 18 || (feed >= 0 && gfxSlots[feed][0]?.clock)) ? Math.floor(Date.now() / 1000) : 0,
    program ? fade : 0,
    fit,
    canvas.width,
    canvas.height,
  ].join(':')
  const force =
    (program && slideProgress() < 1) ||
    movingGraphics(feed) ||
    (program && (replay.armed || replay.play || hd.capture || hd.player?.air)) ||
    canvas.id === 'inspect' ||
    ((canvas.isWall ||
      canvas === led ||
      canvas === portrait ||
      canvas === $('program')) &&
      [...onAir.values()].some(
        (item) => item.source >= 0 || item.entered > performance.now() - 400,
      )) ||
    ((canvas.isWall || canvas === led) && program && !!transition) ||
    // Recording needs continuous canvas paints. Avoid invalidating static
    // wall surfaces solely because an encoder is running.
    (active.size &&
      (canvas === portrait || canvas === $('program')) &&
      [...active.values()].some(
        (job) => !job.pipeline && job.video && job.canvas === canvas,
      )) ||
    (program && (transition || score.live || presentation.live || pluginLive))
  if (!force && !live && signature === canvas.cached) return
  canvas.cached = force || live ? null : signature
  const c = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height
  c.fillStyle = 'black'
  c.fillRect(0, 0, w, h)
  paint(c, s, w, h, fit)
  if (program && transition) {
    const t = transition,
      progress = Math.min(1, (performance.now() - t.start) / t.duration)
    c.save()
    const eased = progress * progress * (3 - 2 * progress)
    if (
      t.effect === 'Iris' ||
      t.effect === 'Barn doors' ||
      t.effect === 'Slide left'
    ) {
      c.beginPath()
      if (t.effect === 'Iris')
        c.arc(w / 2, h / 2, (Math.hypot(w, h) * eased) / 2, 0, 2 * Math.PI)
      else if (t.effect === 'Barn doors')
        c.rect((w * (1 - eased)) / 2, 0, w * eased, h)
      else {
        c.translate(w * (1 - eased), 0)
        c.rect(0, 0, w, h)
      }
      c.clip()
      c.fillStyle = 'black'
      c.fillRect(0, 0, w, h)
    } else if (t.effect === 'Diagonal' || t.effect === 'Blinds') {
      c.beginPath()
      if (t.effect === 'Diagonal') {
        const edge = eased * 1.3 * w
        c.moveTo(0, 0)
        c.lineTo(edge, 0)
        c.lineTo(edge - 0.3 * w, h)
        c.lineTo(-0.3 * w, h)
        c.closePath()
      } else {
        for (let n = 0; n < 8; n++)
          c.rect(n * w / 8, 0, w * eased / 8, h)
      }
      c.clip()
      c.fillStyle = 'black'
      c.fillRect(0, 0, w, h)
    } else if (t.effect === 'Wipe') {
      c.beginPath()
      c.rect(0, 0, w * progress, h)
      c.clip()
    } else if (t.effect === 'Fade') c.globalAlpha = progress
    else {
      c.fillStyle = 'black'
      c.globalAlpha = Math.min(1, progress * 2)
      c.fillRect(0, 0, w, h)
      c.globalAlpha = Math.max(0, progress * 2 - 1)
    }
    paint(c, P.scenes[t.target], w, h, fit)
    c.restore()
  }
  if (program) {
    if (hd.player?.air && replay.armed && canvas===$('program') && !fade && !fadeTarget)
      bufferLiveFrame(canvas,performance.now())
    if (hd.capture || hd.player?.air) diskFrame(canvas,c,w,h)
    if (!hd.player?.air) replayFrame(canvas,c,w,h)
  }
  if (program && presentation.live)
    renderLiveSlide(
      c,
      w,
      h,
      canvas.isWall || canvas === led ? 'audience' : 'broadcast',
    )
  if (onAir.size || pluginLive) {
    const route =
      canvas.isWall || canvas === led
        ? 'wall'
        : canvas === portrait
          ? 'vertical'
          : canvas === $('program')
            ? 'main'
            : null
    if (route && pluginLive?.[route]) paintPlugin(c, pluginLive, w, h)
    if (route)
      layers.forEach((_, i) => {
        const item = onAir.get(i)
        if (item?.[route]) paintLayer(c, i, item, w, h)
      })
  }
  if (score.live && program) paintScore(c, w, h)
  if (feed >= 0) paintFeed(c, feed, w, h)
  if (program && fade) {
    c.fillStyle = 'rgba(0,0,0,' + fade + ')'
    c.fillRect(0, 0, w, h)
  }
}
// Spread optional thumbnail work across ticks when the frame budget is tight.
// Program, stage, recording and output cadence never depend on this cursor.
let thumbnailCursor = 0,
  deferredThumbnails = 0
function drawThumbnails(budgetMs) {
  const count = tileSchedule.length
  const until = performance.now() + budgetMs
  let drawn = 0
  for (let n = 0; n < count; n++) {
    const tile = tileSchedule[thumbnailCursor % count]
    thumbnailCursor = (thumbnailCursor + 1) % count
    if (tile.dataset.poster || !tile.thumbnailScene) continue
    const cold = !tile.thumbnailPainted
    draw(tile, tile.thumbnailScene)
    tile.thumbnailPainted = true
    drawn++
    // Under load, allow one extra cold tile, then return to one per tick.
    if (n + 1 < count && (!cold || drawn >= 2) && performance.now() >= until) {
      deferredThumbnails++
      break
    }
  }
}
// Advance an absolute deadline instead of rounding each interval up to
// the display refresh period. A pause consumes missed slots in one step.
class FramePacer {
  target = 0
  missed = 0
  renderLimited = false
  pressure = ''
  get limited() { return this.renderLimited || !!this.pressure }
  late = 0
  healthy = 0
  previewAt = -Infinity
  tilesAt = -Infinity
  due(now, fps) {
    const period = 1000 / fps
    if (this.target !== fps) {
      this.target = fps
      this.next = now
      this.late = this.healthy = 0
      this.renderLimited = false
    }
    if (now + 0.5 < this.next) return false
    const skipped = Math.floor((now + 0.5 - this.next) / period)
    this.next += (skipped + 1) * period
    this.missed += skipped
    if (skipped) {
      this.healthy = 0
      this.late += Math.min(3, skipped)
      if (this.late >= 3) this.renderLimited = true
    } else {
      this.late = Math.max(0, this.late - 0.25)
      if (++this.healthy >= fps) this.renderLimited = false
    }
    return true
  }
  preview(now) {
    if (this.limited && now - this.previewAt < 100) return false
    this.previewAt = now
    return true
  }
  tiles(now) {
    if (now - this.tilesAt < (this.limited ? 500 : 4000 / this.target - 1))
      return false
    this.tilesAt = now
    return true
  }
}
const framePacer = new FramePacer()
function frame(now) {
  requestAnimationFrame(frame)
  if (!framePacer.due(now, P.fps)) return
  const workStart = performance.now()
  let delta = now - last
  last = now
  renderedFrames++
  nextOutputFrame()
  if (transition && now - transition.start >= transition.duration) {
    commitTake(transition)
  }
  fade = Math.min(1, Math.max(0, fade + ((fadeTarget ? 1 : -1) * delta) / 500))
  draw($('program'), P.scenes[P.program], true)
  const programEnd = performance.now()
  ingestFrame()
  hardwareFrame(now)
  pluginFrame(now)
  drawStage()
  const tilesDue = framePacer.tiles(now)
  drawOutputs(tilesDue)
  if (nativeProgram || nativeStreams) publishPictures(now)
  cameraFrames()
  const outputEnd = performance.now()
  if (framePacer.preview(now)) {
    if ($('cameraView') && $('panel').open) drawCameraDraft($('cameraView'))
    draw($('preview'), previewScene())
    if ($('inspect')) draw($('inspect'), draft())
    if ($('graphicPreview')) previewGraphic(now)
  }
  if (renderedFrames % 4 === 1) meters()
  if (tilesDue) {
    if (!multiview)
      drawThumbnails(
        framePacer.limited
          ? 0
          : Math.max(1, Math.min(5, framePacer.next - performance.now())),
      )
    bankFrames()
    boardFrames()
    runnerFrames()
  }
  renderWindow.add(workStart, programEnd, outputEnd, performance.now(), P.fps)
}
let relink = -1
function pick(i = -1) {
  relink = i
  $('files').multiple = i < 0
  $('files').value = ''
  $('files').click()
}
$('files').onchange = (e) => importFiles([...e.target.files])
document.ondragover = (e) => e.preventDefault()
document.ondrop = (e) => {
  e.preventDefault()
  if (!e.dataTransfer.files.length) return
  relink = -1
  importFiles([...e.dataTransfer.files])
}
async function importFiles(files, fitSlide = false) {
  home()
  resume()
  const projectAtStart = P
  let target = fitSlide ? -1 : relink
  if (!fitSlide) relink = -1
  for (const file of files) {
    if (P !== projectAtStart) return
    if (target >= 0 && !/^(video|image|audio)\//.test(file.type))
      return toast('Choose a media file')
    if (/\.ocpack$/i.test(file.name)) return unpackShow(file)
    if (/\.pdf$/i.test(file.name)) {
      try {
        await importDeck(file)
      } catch {
        toast('Cannot open PDF. Check the file or remove password protection.')
      }
      continue
    }
    if (/\.ocast$/i.test(file.name)) {
      if (file.size > packLimit) return toast('Project exceeds the 16 MB show limit')
      try {
        const incoming = JSON.parse(await file.text())
        if (P === projectAtStart) await load(incoming)
      } catch {
        toast('Unable to open project')
      }
      return
    }
    if (!/^(video|image|audio)\//.test(file.type)) {
      toast('Unsupported file format')
      continue
    }
    const old = P.sources[target]
    if (target >= 0 && !old) return toast('Source no longer available')
    const key = crypto.randomUUID()
    const s = {
      ...old,
      name: file.name,
      key,
      kind: file.type.split('/')[0],
      audio: file.type.startsWith('audio'),
    }
    // A relinked sample must only use the newly cached file on reload.
    delete s.asset
    // Cache independent bytes so moving the source file cannot break a show.
    const chunks = []
    try {
      const step = 4 * 1024 * 1024
      for (let start = 0; start < file.size; start += step) {
        if (P !== projectAtStart) return
        chunks.push(
          new Blob([await file.slice(start, start + step).arrayBuffer()]),
        )
      }
    } catch {
      toast('Could not read ' + file.name)
      continue
    }
    const copy = new File(chunks, file.name, { type: file.type })
    const cached = await blob(key, copy)
    if (P !== projectAtStart || (target >= 0 && P.sources[target] !== old))
      return
    if (!cached && old) return toast('Cache full. Original link retained.')
    if (!cached) toast('Could not cache media. Relink after opening.')
    const i = target < 0 ? append(s) : target
    if (fitSlide) P.scenes[P.preview].fit = 0
    if (old) {
      const m = media[i]
      m?.pause?.()
      m?.node?.disconnect()
      if (m?.src?.startsWith('blob:')) URL.revokeObjectURL(m.src)
      P.sources[i] = s
      target = -1
    }
    attach(copy, i)
    render()
  }
}
function append(source) {
  let src = P.sources.push(source) - 1
  P.preview = P.scenes.push({ name: source.name, src }) - 1
  return src
}
function attach(file, i) {
  let image = file.type.startsWith('image'),
    m = (media[i] = document.createElement(
      image ? 'img' : file.type.startsWith('audio') ? 'audio' : 'video',
    ))
  m.onerror = () => {
    if (media[i] !== m) return
    m.dataset.failed = 'true'
    refreshShelf()
    toast('Cannot decode ' + file.name + '. Try another format.')
  }
  m.addEventListener(image ? 'load' : 'loadeddata', refreshShelf, {
    once: true,
  })
  m.src = URL.createObjectURL(file)
  if (!image) {
    m.loop = P.sources[i].loop ?? true
    m.playsInline = true
    m.preload = 'auto'
    m.onloadeddata = () => syncAudio()
    connectMedia(m)
  }
}
function player(i) {
  let m = media[i]
  modal(
    'Playback',
    field(
      'Position',
      'pos',
      m.currentTime,
      'range',
      'min="0" max="' +
        (m.duration || 0) +
        '" oninput="media[' +
        i +
        '].currentTime=+this.value"',
    ) +
      check('Loop', 'loop', m.loop) +
      check('Restart on program take', 'restart', P.sources[i].restart) +
      btn(
        'Play / Pause',
        'media[' +
          i +
          '].paused?media[' +
          i +
          '].play():media[' +
          i +
          '].pause()',
      ) +
      btn(
        'Apply',
        'media[' +
          i +
          '].loop=P.sources[' +
          i +
          "].loop=$('loop').checked;P.sources[" +
          i +
          "].restart=$('restart').checked;save();home()",
        'blue',
      ),
  )
}
async function addSource() {
  modal(
    'Add source',
    '<div class="grid">' +
      btn(icon('folder') + 'Media files', 'pick()') +
      btn(icon('video') + 'Camera', 'capture(false)') +
      btn('NDI Webcam', 'ndiPanel()') +
      (native ? btn('Native NDI & SDI', 'hardwarePanel()') : '') +
      btn('Camera switcher', 'cameraBank()') +
      btn('PTZ camera', 'capture(false,-1,true)') +
      btn(icon('monitor') + 'Share screen', 'capture(true)') +
      (native
        ? inputSrt
          ? btn('Disconnect SRT', "post('stopSrt');home()")
          : btn('SRT video', 'srtPanel(true)')
        : '') +
      btn(icon('mic') + 'Microphone', 'mic()') +
      '</div><div id="devices"></div><p>Drop photos, audio or video directly into the studio. Use Share screen to present a slide window.</p>',
  )
  try {
    let devices = await navigator.mediaDevices.enumerateDevices()
    if ($('devices'))
      $('devices').innerHTML = ['videoinput', 'audioinput']
        .map((kind, i) => {
          let list = devices.filter((d) => d.kind === kind)
          return list.length
            ? '<label>' +
                (i ? 'Microphone' : 'Camera') +
                '<select id="' +
                kind +
                '">' +
                list
                  .map(
                    (d, j) =>
                      '<option value="' +
                      esc(d.deviceId) +
                      '">' +
                      esc(d.label || 'Default ' + (j + 1)) +
                      '</option>',
                  )
                  .join('') +
                '</select></label>'
            : ''
        })
        .join('')
  } catch {}
}
async function capture(screen, i = -1, ptz = false, ndi = null) {
  try {
    resume()
    if (
      i >= 0 &&
      (P.sources[i]?.hardware || inputSrt?.i === i || [...active.values()].some((j) => j.iso === i))
    )
      return toast('Stop that input first')
    let device = ndi?.video || $('videoinput')?.value
    let stream = screen
      ? await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: true,
        })
      : await navigator.mediaDevices.getUserMedia({
          audio: ndi?.audio
            ? {
                deviceId: { exact: ndi.audio },
                echoCancellation: false,
                autoGainControl: false,
                noiseSuppression: false,
              }
            : false,
          video: {
            ...(ptz ? { pan: true, tilt: true, zoom: true } : {}),
            width: { ideal: 1920 },
            deviceId: device ? { exact: device } : undefined,
          },
        })
    let track = stream.getVideoTracks()[0]
    if (i < 0)
      i = append({
        name: track.label || 'Camera',
        live: true,
        screen,
        ndi: !!ndi,
      })
    media[i]?.node?.disconnect()
    media[i]?.srcObject?.getTracks().forEach((t) => t.stop())
    const m = (media[i] = document.createElement('video'))
    m.muted = true
    m.srcObject = stream
    track.onended = () => {
      if (media[i] === m) {
        for (const [id, job] of active) if (job.iso === i) stop(id)
        m.node?.disconnect()
        stream.getTracks().forEach((t) => t.stop())
        media[i] = null
        toast('Capture ended')
        render()
      }
    }
    if (stream.getAudioTracks().length) {
      let input = ctx.createMediaStreamSource(stream)
      m.node = ctx.createGain()
      m.node.gain.value = 0
      input.connect(m.node).connect(channels[2].input)
      syncAudio()
    }
    await m.play()
    home()
    render()
  } catch {
    toast('Capture unavailable. Check device access and permissions.')
  }
}
let ctx,
  destination,
  monitorGain,
  limiter,
  channels = [],
  microphone,
  eq,
  highPass,
  voiceCompressor,
  delay
const labels = ['Microphone', 'Media', 'Screen audio', 'Master']
function audio() {
  if (ctx) return
  ctx = new AudioContext({ sampleRate: 48000 })
  destination = ctx.createMediaStreamDestination()
  limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -4
  limiter.ratio.value = 16
  monitorGain = ctx.createGain()
  monitorGain.gain.value = 0

  channels = labels.map(() => {
    let gain = ctx.createGain(),
      meter = ctx.createAnalyser()
    meter.fftSize = 512
    gain.connect(meter)
    return { gain, meter, muted: false, value: 1 }
  })
  buildStrips()
  buildBuses()
  eq = ctx.createBiquadFilter()
  eq.type = 'peaking'
  eq.frequency.value = 2600
  delay = ctx.createDelay(2)
  highPass = ctx.createBiquadFilter()
  highPass.type = 'highpass'
  highPass.frequency.value = 0
  highPass.Q.value = -3
  voiceCompressor = ctx.createDynamicsCompressor()
  voiceCompressor.threshold.value = -20
  voiceCompressor.ratio.value = 1
  voiceCompressor.knee.value = 6
  voiceCompressor.attack.value = 0.005
  voiceCompressor.release.value = 0.16
  voiceShelves(eq)
    .connect(highPass)
    .connect(voiceCompressor)
    .connect(delay)
    .connect(channels[0].input)
}
function resume() {
  audio()
  ctx.resume().catch(() => {})
}
document.addEventListener('pointerdown', resume)
function connectMedia(m) {
  audio()
  m.node = ctx.createGain()
  m.node.gain.value = 0
  ctx.createMediaElementSource(m).connect(m.node).connect(channels[1].input)
}
function syncAudio() {
  media.forEach((m, i) => {
    if (!m?.node) return
    let live =
      P.scenes[P.program]?.src === i ||
      !!(transition && P.scenes[transition.target]?.src === i)
    const gain = m.node.gain,
      now = ctx.currentTime
    gain.cancelScheduledValues(now)
    if (
      transition &&
      live &&
      P.scenes[P.program]?.src !== P.scenes[transition.target]?.src
    ) {
      const entering = P.scenes[transition.target]?.src === i
      const duration = transition.duration / 1000
      const progress = Math.min(
        1,
        Math.max(
          0,
          (performance.now() - transition.start) / transition.duration,
        ),
      )
      const dip = transition.effect === 'Dip to black'
      const level = entering
        ? dip
          ? Math.max(0, progress * 2 - 1)
          : progress
        : dip
          ? Math.max(0, 1 - progress * 2)
          : 1 - progress
      gain.setValueAtTime(level, now)
      if (dip && progress < 0.5)
        gain.linearRampToValueAtTime(0, now + duration * (0.5 - progress))
      gain.linearRampToValueAtTime(
        entering ? 1 : 0,
        now + duration * (1 - progress),
      )
    } else gain.setTargetAtTime(live ? 1 : 0, now, 0.015)
    if (!m.srcObject) {
      if (
        live ||
        [...onAir.values()].some((item) => item.source === i) ||
        [P.program, P.preview, P.wall, P.wallB, P.vertical].some((n) =>
          [P.scenes[n]?.src, P.scenes[n]?.bg, P.scenes[n]?.pip].includes(i),
        )
      )
        m.play().catch(() => {})
      else m.pause()
    }
  })
}
async function mic() {
  try {
    resume()
    let id = $('audioinput')?.value
    let stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        noiseSuppression: true,
        echoCancellation: true,
        deviceId: id ? { exact: id } : undefined,
      },
    })
    stopMic()
    microphone = stream
    ctx.createMediaStreamSource(stream).connect(eq)
    home()
    toast('Microphone connected')
  } catch {
    toast('Microphone unavailable. Check permissions.')
  }
}
function stopMic() {
  microphone?.getTracks().forEach((t) => t.stop())
  microphone = null
}
function audioSettings() {
  resume()
  modal(
    'Audio processing',
    btn('Audio Studio', 'audioDesk()', 'blue') +
      btn('Audio routing and ducking', 'audioRoutes()') +
      btn('Headphone mix', 'headphonePanel()') +
      field(
        'Mic low cut (Hz) · 0 off',
        'lowCut',
        highPass.frequency.value,
        'number',
        'min="0" max="300"',
      ) +
      field(
        'Mic compressor threshold (dB)',
        'voiceThreshold',
        voiceCompressor.threshold.value,
        'number',
        'min="-60" max="0"',
      ) +
      field(
        'Mic compression ratio · 1 off',
        'voiceRatio',
        voiceCompressor.ratio.value,
        'number',
        'min="1" max="20" step=".5"',
      ) +
      check('Monitor mix · use headphones', 'monitor', monitorGain.gain.value) +
      field(
        'Mic delay (ms)',
        'delay',
        delay.delayTime.value * 1000,
        'number',
        'min="0" max="2000"',
      ) +
      field(
        'Voice presence (dB)',
        'presence',
        eq.gain.value,
        'range',
        'min="-12" max="12"',
      ) +
      field(
        'Live A limiter threshold (dB)',
        'limit',
        limiter.threshold.value,
        'range',
        'min="-40" max="0"',
      ) +
      btn(
        'Apply',
        "if(!applyVoice())return;monitorGain.gain.value=+$('monitor').checked;delay.delayTime.value=Math.max(0,Math.min(2,$('delay').value/1000));eq.gain.value=+$('presence').value;setBusLimit(0,+$('limit').value);home()",
        'blue',
      ) +
      btn(
        microphone ? 'Disconnect microphone' : 'Connect microphone',
        microphone ? 'stopMic();home()' : 'mic()',
      ),
  )
}
function mixer() {
  $('mixer').innerHTML = labels
    .map(
      (name, i) =>
        '<div class="track">' +
        icon(['mic', 'music', 'monitor', 'audio-lines'][i]) +
        '<span>' +
        name +
        '</span><div class="meter"><div id="meter' +
        i +
        '"></div></div><input aria-label="' +
        name +
        '" type="range" min="0" max="150" value="100" style="--level:66.67%" oninput="volume(' +
        i +
        ',this.value/100)"><small id="db' +
        i +
        '">0 dB</small><button id="mute' +
        i +
        '" onclick="mute(' +
        i +
        ')" title="Mute ' +
        name +
        '">' +
        icon('volume-2') +
        '</button></div>',
    )
    .join('')
  icons()
}
function volume(i, v) {
  resume()
  let ch = channels[i]
  ch.value = v
  const slider = document.querySelectorAll('#mixer input')[i]
  if (slider) {
    slider.value = Math.round(v * 100)
    slider.style.setProperty('--level', (slider.value / slider.max) * 100 + '%')
  }
  ch.gain.gain.value = ch.muted ? 0 : v
  if (i === 3) {
    diskMix()
    for (const r of hardwareRoutes.values())
      if (r.flag && !r.canvas) r.flag[15]=Number(ch.muted || !v)
    mixes.slice(1).forEach((m) => (m.fader.gain.value = ch.gain.gain.value))
    mixes[1].stems.forEach((s) => (s.master.gain.value = ch.gain.gain.value))
  }
  $('db' + i).textContent = (v ? Math.round(20 * Math.log10(v)) : '−∞') + ' dB'
}
function mute(i) {
  resume()
  let ch = channels[i]
  ch.muted = !ch.muted
  volume(i, ch.value)
  $('mute' + i).setAttribute('aria-pressed',String(ch.muted))
  $('mute' + i).innerHTML = icon(ch.muted ? 'volume-x' : 'volume-2')
  $('mute' + i).style.color = ch.muted ? 'var(--red)' : ''
  boardAudio()
  icons()
}
const pcm = new Float32Array(512)
function meters() {
  if ($('inputChecks')) readInputs()
  channels.forEach(({ meter }, i) => {
    meter.getFloatTimeDomainData(pcm)
    let peak = 0
    for (let j = 0; j < pcm.length; j++) peak = Math.max(peak, Math.abs(pcm[j]))
    if ($('stripPeak' + i))
      $('stripPeak' + i).value = Math.max(-60, 20 * Math.log10(peak))
    $('meter' + i).style.clipPath =
      'inset(0 ' + Math.min(100, Math.max(0, -35 * Math.log10(peak))) + '% 0 0)'
    if (multiview && $('level' + i))
      $('level' + i).style.clipPath = $('meter' + i).style.clipPath
  })
}
document.onkeydown = (e) => {
  if (e.ctrlKey && e.shiftKey && !e.altKey && e.code === 'KeyB') {
    e.preventDefault()
    if (!e.repeat) blackoutRoom()
    return
  }
  if (
    $('panel').open &&
    $('runList') &&
    !e.repeat &&
    !e.ctrlKey &&
    !e.altKey &&
    !e.metaKey
  ) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault()
      stepCue(e.key === 'ArrowRight' ? 1 : -1)
    }
  }
  if ($('panel').open) return panelShortcut(e)
  if (e.target.matches('input,select,textarea,[contenteditable]')) return
  if (e.ctrlKey && e.key === 's') {
    e.preventDefault()
    exportShow()
    return
  }
  if (
    e.key === 'Enter' &&
    e.target.matches('button') &&
    e.target.matches(':focus-visible')
  )
    return
  if (e.code === 'Space' || e.key === 'Enter') {
    e.preventDefault()
    if (!e.repeat) take(e.code === 'Space' ? undefined : 'Cut')
  }
  if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing) return
  if (/^[1-9]$/.test(e.key)) {
    if (multiview) {
      if (+e.key <= bankSize) cue(scenePage * bankSize + Number(e.key) - 1)
    } else if (!$('src' + (+e.key - 1))?.closest('.card')?.hidden)
      choose(+e.key - 1)
  }
  const action = shortcuts.indexOf(e.key.toUpperCase())
  if (action >= 0) {
    e.preventDefault()
    actions[action][2]()
  }
  if (e.key === 'Escape' && wallWindow) setMode('Blackout')
}

async function importDeck(file) {
  const project = P
  const pdf = await import('./pdf.js')
  pdf.GlobalWorkerOptions.workerSrc = './pdf.worker.js'
  const doc = await pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  }).promise
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      if (P !== project) return
      toast('Preparing slide ' + i + ' / ' + doc.numPages)
      const page = await doc.getPage(i),
        base = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({
        scale: Math.min(1920 / base.width, 1080 / base.height),
      })
      const canvas = surface(
        Math.ceil(viewport.width),
        Math.ceil(viewport.height),
      )
      await page.render({ canvasContext: canvas.getContext('2d'), viewport })
        .promise
      const data = await new Promise(done => { canvas.toBlob(done) })
      if (P !== project) return
      if (!data) throw Error('Slide rendering failed')
      await importFiles([
        new File([data], file.name + ' · ' + i, { type: 'image/png' }),
      ], true)
      if (P !== project) return
      page.cleanup()
    }
  } finally {
    await doc.destroy()
  }
  toast('Slides added to the show')
}

function removeScene() {
  if (editing !== P.scenes[P.preview])
    return toast('Preview changed. Reopen the editor.')
  if (active.size || transition || wallWindow || wallB.buffer || show)
    return toast('Stop active outputs and transitions before removing a scene')
  const index = P.preview
  if (!confirm('Remove this scene? The source stays in the media library.'))
    return
  stopCycle()
  stopSchedule()
  P.scenes.splice(index, 1)
  function shift(n) {
    return n === index ? -1 : n > index ? n - 1 : n
  }
  for (const item of [P, ...P.scenes])
    for (const key of ['wall', 'wallB', 'vertical'])
      if (key in item) item[key] = shift(item[key])
  P.program = Math.max(0, shift(P.program))
  P.preview = Math.max(0, index - 1)
  home()
  render()
}
