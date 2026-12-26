'use strict'

// Templates belong to a show. Live slots and unsaved edits belong to a session.
const gfxOutputs = ['Program', 'Portrait', 'Wall A', 'Wall B']
const gfxTypes = ['Lower third', 'Ticker', 'Logo']
const gfxFonts = [
  'Segoe UI',
  'Arial',
  'Georgia',
  'Verdana',
  'Consolas',
  'Impact',
]
const gfxMotion = ['Cut', 'Fade', 'Slide', 'Reveal', 'Rise', 'Cascade']
const gfxSlots = gfxOutputs.map(() => [null, null, null])
const gfxDrafts = new Map()
let gfxFeed = 0,
  gfxType = 0,
  gfxDemoStart = 0
function graphicFeed(canvas) {
  if (canvas.isWall || canvas === led) return canvas.wallIndex === 1 ? 3 : 2
  if (canvas === portrait) return 1
  return canvas === $('program') ? 0 : -1
}
function graphicsLive() {
  return gfxSlots.some((row) => row.some(Boolean))
}
function movingGraphics(feed) {
  return (
    feed >= 0 &&
    gfxSlots[feed].some(
      (g) =>
        g && (g.type === 1 || g.leaving != null || (g.motion && performance.now() - g.start < 500)),
    )
  )
}
function resetGraphics() {
  clearGraphics()
  resetTitleData()
  gfxDrafts.clear()
  gfxFeed = gfxType = 0
}
function clearGraphics(feed = -1, type = -1) {
  gfxSlots.forEach((slots, i) => {
    if (feed !== -1 && i !== feed) return
    slots.forEach((item, j) => {
      if (!item || (type !== -1 && j !== type)) return
      clearTimeout(item.timer)
      slots[j] = null
    })
  })
  revision++
  layerStatus()
  graphicStatus()
}
function graphicSettings(raw = {}) {
  const n = (key, fallback, min, max) =>
    Number.isFinite(raw[key])
      ? Math.min(max, Math.max(min, Math.round(raw[key])))
      : fallback
  const color = (key, fallback) =>
    typeof raw[key] === 'string' && /^#[a-f0-9]{6}$/i.test(raw[key])
      ? raw[key]
      : fallback
  const str = (key, fallback, len) =>
    typeof raw[key] === 'string' ? raw[key].slice(0, len) : fallback
  const type = n('type', 0, 0, 2)
  return {
    type,
    layout: n('layout', 0, 0, 3),
    title: str(
      'title',
      type === 1
        ? 'Coming up next   •   Live from the main stage'
        : 'Maya Chen',
      type === 1 ? 600 : 100,
    ),
    sub: str('sub', 'Creative Director', 120),
    image: n('image', -1, -1, 100000),
    x: n('x', [6, 0, 94][type], 0, 100),
    y: n('y', [82, 100, 6][type], 0, 100),
    width: n('width', [52, 100, 13][type], 5, 100),
    size: n('size', 100, 60, 155),
    font: n('font', 0, 0, gfxFonts.length - 1),
    weight: n('weight', 2, 0, 3),
    motion: n('motion', type === 0 ? 2 : 1, 0, gfxMotion.length - 1),
    exit: n('exit', 0, 0, gfxMotion.length - 1),
    seconds: n('seconds', 0, 0, 3600),
    opacity: n('opacity', type === 2 ? 80 : 100, 5, 100),
    speed: n('speed', 12, 2, 60),
    from: color('from', '#102044'),
    to: color('to', '#4935ae'),
    ink: color('ink', '#ffffff'),
    accent: color('accent', '#69e0ff'),
  }
}
function logoSource(g) {
  const m = media[g.image]
  return m instanceof HTMLImageElement && m.naturalWidth ? m : null
}
function graphicBox(g, w, h) {
  const width = (w * g.width) / 100
  const img = g.bitmap || logoSource(g)
  let height =
    g.type === 2
      ? width * (img ? img.height / img.width : 1)
      : (Math.min(h, w * 0.9) * (g.type === 0 ? 0.157 : 0.078) * g.size) / 100
  const scale = Math.min(1, h / height)
  height *= scale
  return {
    x: ((w - width * scale) * g.x) / 100,
    y: ((h - height) * g.y) / 100,
    w: width * scale,
    h: height,
  }
}
function paintGraphic(c, g, w, h, now) {
  if (g.clock) {
    const time = new Date().toTimeString().slice(0,8)
    g = {...g,title:g.title.replaceAll('\0',time),sub:g.sub.replaceAll('\0',time)}
  }
  const box = graphicBox(g, w, h),
    elapsed = Math.max(0, now - g.start)
  const amount = g.motion ? 1 - (1 - Math.min(1, elapsed / 420)) ** 3 : 1
  const W = box.w,
    H = box.h
  c.save()
  const out = g.leaving == null ? 0 : Math.min(1, Math.max(0, (now - g.leaving) / 420)) ** 3
  const travel = (mode) => Math.max(g.motion === mode ? 1 - amount : 0, g.exit === mode ? out : 0)
  c.translate(box.x - travel(2) * (box.x + W), box.y + H * travel(4))
  c.globalAlpha *= (1 - travel(4)) * (g.exit === 1 ? 1 - out : 1)
  c.globalAlpha *= (g.opacity / 100) * (g.motion === 1 ? amount : 1)
  c.beginPath()
  c.rect(0, 0, W * (1 - travel(3)), H)
  c.clip()
  if (g.type === 2) {
    const logo = g.bitmap || logoSource(g)
    if (logo) c.drawImage(logo, 0, 0, W, H)
    c.restore()
    return
  }
  const style = g.type === 0 ? g.layout : 0
  const cascade = 1 - travel(5)
  if (style === 3) {
    c.beginPath()
    c.roundRect(0,0,W,H,H/2)
    c.clip()
  }
  c.beginPath()
  c.rect(0,0,W * Math.min(1,cascade*1.4),H)
  c.clip()
  const gradient = c.createLinearGradient(0, 0, W, H)
  gradient.addColorStop(0, g.from)
  gradient.addColorStop(1, g.to)
  c.fillStyle = gradient
  c.fillRect(0, 0, W, H)
  c.fillStyle = g.accent
  if (style === 1) c.fillRect(0,H*.925,W,H*.075)
  else if (style === 2) {
    c.beginPath()
    c.moveTo(0,0)
    c.lineTo(W*.115,0)
    c.lineTo(W*.052,H)
    c.lineTo(0,H)
    c.fill()
    c.fillRect(W*.982,0,W*.018,H)
  } else if (style === 3) {
    c.beginPath()
    c.arc(Math.min(W*.14,H*.51),H/2,Math.min(W*.07,H*.17),0,Math.PI*2)
    c.fill()
  } else if (g.type === 0) c.fillRect(0, 0, H * 0.052, H)
  else c.fillRect(0, 0, W, H * 0.055)
  c.textBaseline = 'middle'
  c.textAlign = 'left'
  c.fillStyle = g.ink
  const face = '"' + gfxFonts[g.font] + '", sans-serif'
  c.font =
    [400, 500, 700, 900][g.weight] +
    ' ' +
    H * (g.type === 1 ? 0.52 : 0.38) +
    'px ' +
    face
  c.globalAlpha *= Math.max(0,Math.min(1,(cascade-.32)*2.4))
  c.translate(0,(1-cascade)*H*.35)
  if (g.type === 1) {
    const period = c.measureText(g.title).width + W * 0.16
    const offset = (((elapsed / 1000) * w * g.speed) / 100) % period
    for (let x = -offset; x < W; x += period) c.fillText(g.title, x, H * 0.53)
  } else {
    const pad = style === 2 ? W*.145 : style === 3 ? Math.min(H*.92,W*.25) : Math.min(H*.24,W*.08)
    if (style === 1) c.textAlign = 'center'
    const anchor = style === 1 ? W/2 : pad
    c.fillText(g.title, anchor, g.sub ? H * 0.35 : H * 0.5, W - 2 * pad)
    if (g.sub) {
      c.font = '500 ' + H * 0.22 + 'px ' + face
      c.globalAlpha *= Math.max(0,(cascade-.65)/.35)
      c.fillText(g.sub, anchor, H * 0.70, W - 2 * pad)
    }
  }
  c.restore()
}
function paintFeed(c, feed, w, h, now = performance.now()) {
  gfxSlots[feed].forEach((g) => {
    if (g) paintGraphic(c, g, w, h, now)
  })
}
function retireGraphic(feed, type) {
  const g = gfxSlots[feed][type]
  if (!g || g.leaving != null) return
  if (!g.exit) return clearGraphics(feed, type)
  clearTimeout(g.timer)
  g.leaving = performance.now()
  g.timer = setTimeout(() => {
    if (gfxSlots[feed][type] === g) clearGraphics(feed, type)
  }, 420)
  revision++
  graphicStatus()
}
function takeGraphic() {
  if (!$('gfx_seconds').reportValidity()) return
  const g = { ...resolveTitle(currentGraphic()), start: performance.now() }
  if (g.missing?.length) return toast('Resolve missing fields before Take')
  if (g.type === 2) {
    const img = logoSource(g)
    if (!img) return toast('Select a loaded image from the media library')
    // Snapshot the logo so relinking an asset cannot change a live watermark.
    const scale = Math.min(
      1,
      2048 / Math.max(img.naturalWidth, img.naturalHeight),
    )
    g.bitmap = surface(
      Math.max(1, Math.round(img.naturalWidth * scale)),
      Math.max(1, Math.round(img.naturalHeight * scale)),
    )
    g.bitmap
      .getContext('2d')
      .drawImage(img, 0, 0, g.bitmap.width, g.bitmap.height)
  } else if (!g.title.trim())
    return toast('Enter text before taking this graphic')
  const feed = gfxFeed,
    type = gfxType
  clearGraphics(feed, type)
  gfxSlots[feed][type] = g
  if (g.seconds)
    g.timer = setTimeout(() => {
      if (gfxSlots[feed][type] === g) retireGraphic(feed, type)
    }, g.seconds * 1000)
  revision++
  layerStatus()
  graphicStatus()
}

function gfxKey() {
  return gfxFeed * 3 + gfxType
}
function currentGraphic() {
  if (!gfxDrafts.has(gfxKey()))
    gfxDrafts.set(gfxKey(), graphicSettings({ type: gfxType }))
  return gfxDrafts.get(gfxKey())
}
function graphicPresets() {
  return Array.isArray(P.graphics)
    ? P.graphics
        .filter(
          (x) =>
            typeof x?.name === 'string' &&
            x.design &&
            typeof x.design === 'object',
        )
        .slice(0, 32)
    : []
}
async function saveGraphic() {
  if (!$('gfx_seconds').reportValidity()) return
  const name = $('gfxName').value.trim().slice(0, 48)
  if (!name) return toast('Enter a template name')
  const list = graphicPresets()
  const index = list.findIndex((x) => x.name === name)
  if (index < 0 && list.length === 32) return toast('Remove a template first')
  if (
    index >= 0 &&
    !(await askConfirm('Replace the template “' + name + '”?', {
      title: 'Replace template',
      confirmText: 'Replace',
    }))
  )
    return
  list[index < 0 ? list.length : index] = {
    name,
    design: { ...currentGraphic() },
  }
  P.graphics = list
  save()
  graphicsDesk()
  $('gfxName').value = name
  $('gfxPreset').value = String(index < 0 ? list.length : index + 1)
}
async function recallGraphic(remove = false) {
  const list = graphicPresets(),
    index = +$('gfxPreset').value - 1
  if (!list[index]) return toast('Select a saved template')
  const { name, design } = list[index]
  if (remove) {
    if (
      !(await askConfirm('Delete the template “' + name + '”?', {
        title: 'Delete template',
        confirmText: 'Delete',
        danger: true,
      }))
    )
      return
    list.splice(index, 1)
    P.graphics = list
    save()
    return graphicsDesk()
  }
  const g = graphicSettings(design)
  gfxType = g.type
  gfxDrafts.set(gfxKey(), g)
  graphicsDesk()
  $('gfxName').value = name
  $('gfxPreset').value = String(index + 1)
}
function graphicStatus() {
  if (!$('gfxStatus')) return
  $('gfxStatus').innerHTML = gfxOutputs
    .map((name, i) => {
      const items = gfxSlots[i]
        .map((g, j) => (g ? gfxTypes[j] : ''))
        .filter(Boolean)
      return (
        '<button onclick="graphicsDesk(' +
        i +
        ')" aria-pressed="' +
        (i === gfxFeed) +
        '"><strong>' +
        name +
        '</strong><small class="' +
        (items.length ? 'pg' : '') +
        '">' +
        (items.join(' · ') || 'Idle') +
        '</small></button>'
      )
    })
    .join('')
  const live = gfxSlots[gfxFeed][gfxType]
  $('gfxClear').disabled = !live
  $('gfxOut').hidden = !live?.exit
  $('gfxOut').disabled = live?.leaving != null
}
async function resetGraphicDraft() {
  if (
    panelDirty &&
    !(await askConfirm('Reset this graphic draft to defaults?', {
      title: 'Reset draft',
      confirmText: 'Reset',
      danger: true,
    }))
  )
    return
  gfxDrafts.delete(gfxKey())
  graphicsDesk()
}
async function clearAllStudioGraphics() {
  if (
    graphicsLive() &&
    !(await askConfirm('Clear all live Studio graphics across every output?', {
      title: 'Clear all graphics',
      confirmText: 'Clear all',
      danger: true,
    }))
  )
    return
  clearGraphics()
}
function graphicsDesk(feed = gfxFeed, type = gfxType) {
  gfxFeed = feed
  gfxType = type
  const g = currentGraphic(),
    ticker = type === 1,
    logo = type === 2
  const slider = (label, key, min, max, unit = '') =>
    '<label>' +
    label +
    ' <output id="gfx_' +
    key +
    'Out">' +
    g[key] +
    unit +
    '</output><input id="gfx_' +
    key +
    '" type="range" value="' +
    g[key] +
    '" min="' +
    min +
    '" max="' +
    max +
    '"></label>'
  const images = P.sources
    .map((s, i) => [s, i])
    .filter(
      ([s, i]) => media[i] instanceof HTMLImageElement || s.kind === 'image',
    )
  const tools = logo
    ? '<label>Library image<select id="gfx_image"><option value="-1">Select image</option>' +
      images
        .map(
          ([s, i]) =>
            '<option value="' +
            i +
            '" ' +
            (g.image === i ? 'selected' : '') +
            '>' +
            esc(s.name) +
            '</option>',
        )
        .join('') +
      '</select></label><p>Import a transparent PNG through Media library. Drag the watermark to place it.</p>'
    : field(
        ticker ? 'Ticker text' : 'Title',
        'gfx_title',
        g.title,
        'text',
        'maxlength="' + (ticker ? 600 : 100) + '"',
      ) +
      (ticker
        ? slider('Speed · % width/s', 'speed', 2, 60)
        : field('Subtitle', 'gfx_sub', g.sub, 'text', 'maxlength="120"')) +
      select('Typeface', 'gfx_font', gfxFonts, g.font) +
      select(
        'Weight',
        'gfx_weight',
        ['Regular', 'Medium', 'Bold', 'Black'],
        g.weight,
      ) +
      slider('Text scale', 'size', 60, 155, '%') +
      '<div class="gfxColors">' +
      [
        ['Start', 'from'],
        ['End', 'to'],
        ['Text', 'ink'],
        ['Accent', 'accent'],
      ]
        .map(([label, key]) => field(label, 'gfx_' + key, g[key], 'color'))
        .join('') +
      '</div>'
  modal(
    'Graphics Studio',
    '<div id="gfxStatus"></div><div class="gfxDesk"><div><div class="gfxStage"><canvas id="graphicPreview"></canvas></div>' +
      '<p>Draft over the assigned scene · drag or enter X/Y to position. Only Take changes the live design.</p>' +
      '<div class="gfxActions">' +
      btn('Replay motion', 'gfxDemoStart=performance.now()') +
      '<button id="gfxOut" onclick="retireGraphic(gfxFeed,gfxType)">Animate out</button>' +
      '<button id="gfxClear" onclick="clearGraphics(gfxFeed,gfxType)">Clear layer</button>' +
      btn('Take to ' + gfxOutputs[feed], 'takeGraphic()', 'blue') +
      '</div>' +
      (type === 0 ? titleGallery() : '') +
      '<div class="gfxBank">' +
      select(
        'Templates',
        'gfxPreset',
        ['Choose template', ...graphicPresets().map((x) => x.name)],
        0,
      ) +
      btn('Load', 'recallGraphic()') +
      btn('Delete', 'recallGraphic(true)') +
      field('Name', 'gfxName', '', 'text', 'maxlength="48"') +
      btn('Save template', 'saveGraphic()') +
      '</div></div>' +
      '<div id="gfxTools"><div class="gfxActions">' +
      gfxTypes
        .map((label, i) =>
          btn(
            label,
            'graphicsDesk(gfxFeed,' + i + ')',
            i === type ? 'blue' : '',
          ),
        )
        .join('') +
      '</div>' +
      (logo ? '' : titleDataControls()) +
      tools +
      '<div class="grid">' +
      field('X %', 'gfx_x', g.x, 'number', 'min="0" max="100"') +
      field('Y %', 'gfx_y', g.y, 'number', 'min="0" max="100"') +
      '</div>' +
      slider('Width', 'width', 5, 100, '%') +
      slider('Opacity', 'opacity', 5, 100, '%') +
      select('Entrance', 'gfx_motion', gfxMotion, g.motion) +
      select('Exit', 'gfx_exit', gfxMotion, g.exit) +
      field(
        'Exit after (s) · 0 manual',
        'gfx_seconds',
        g.seconds,
        'number',
        'required min="0" max="3600"',
      ) +
      btn('Reset draft', 'resetGraphicDraft()') +
      btn('Clear all Studio graphics', 'clearAllStudioGraphics()', 'danger') +
      '</div></div>',
  )
  paintGallery()
  populateTitleRows()
  $('gfxTools').oninput = ({ target }) => {
    if (!target.id.startsWith('gfx_')) return
    const key = target.id.slice(4)
    if (!Object.hasOwn(g, key)) return
    const value =
      typeof g[key] === 'number' ? Number(target.value) : target.value
    g[key] = graphicSettings({ ...g, [key]: value })[key]
    const out = $(target.id + 'Out')
    if (out) out.textContent = g[key] + (['size', 'width', 'opacity'].includes(key) ? '%' : '')
    setDirty()
    refreshBindings()
    if (key === 'motion' || key === 'exit') gfxDemoStart = performance.now()
  }
  const canvas = $('graphicPreview')
  const ratio = feed === 1 ? 9 / 16 : feed >= 2 ? P.width / P.height : 16 / 9
  canvas.width = Math.max(1, Math.round(1024 * Math.min(1, ratio)))
  canvas.height = Math.max(1, Math.round(1024 * Math.min(1, 1 / ratio)))
  let drag
  canvas.onpointerdown = (e) => {
    const box = graphicBox(g, canvas.width, canvas.height)
    drag = { x: e.clientX, y: e.clientY, box }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    const rect = canvas.getBoundingClientRect(),
      b = drag.box
    const pct = (position, delta, full, display, size) =>
      Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((position + (delta * full) / display) * 100) /
              Math.max(1, full - size),
          ),
        ),
      )
    g.x = pct(b.x, e.clientX - drag.x, canvas.width, rect.width, b.w)
    g.y = pct(b.y, e.clientY - drag.y, canvas.height, rect.height, b.h)
    if ($('gfx_x')) $('gfx_x').value = g.x
    if ($('gfx_y')) $('gfx_y').value = g.y
    setDirty()
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  gfxDemoStart = ticker ? performance.now() : -Infinity
  graphicStatus()
  previewGraphic(performance.now())
}
function previewGraphic(now) {
  const canvas = $('graphicPreview')
  if (!canvas || !$('panel').open) return
  const w = canvas.width,
    h = canvas.height,
    c = canvas.getContext('2d')
  const route = [-1, P.vertical, P.wall, P.wallB][gfxFeed]
  const scene = P.scenes[route >= 0 ? route : P.program]
  c.save()
  c.fillStyle = '#090a10'
  c.fillRect(0, 0, w, h)
  if (scene) paint(c, scene, w, h, gfxFeed >= 2 ? P.fit : undefined)
  const g = currentGraphic()
  gfxSlots[gfxFeed].forEach((live, i) => {
    const replay = Number.isFinite(gfxDemoStart) && now - gfxDemoStart < 1600
    const item = i === gfxType ? {
      ...resolveTitle(g),
      start: Number.isFinite(gfxDemoStart) ? gfxDemoStart : now - 500,
      leaving: replay && g.exit ? gfxDemoStart + 1100 : null,
    } : live
    if (item) paintGraphic(c, item, w, h, now)
  })
  c.restore()
}
