'use strict'

// Presets travel with the show. Actual on-air state is session-only.
const layers = ['Lower third', 'Corner badge', 'Announcement']
const onAir = new Map()
function clearLayer(i) {
  clearTimeout(onAir.get(i)?.timeout)
  const hadPicture = onAir.get(i)?.source >= 0
  onAir.delete(i)
  if (hadPicture) syncAudio()
  revision++
  layerStatus()
}
function layerStatus() {
  $('layers').classList.toggle(
    'danger',
    !!onAir.size || !!pluginLive || graphicsLive(),
  )
  layers.forEach((_, i) => {
    const button = $('clearLayer' + i)
    if (!button) return
    const item = onAir.get(i)
    button.disabled = !item
    button.textContent = item
      ? 'Clear' +
        (item.end
          ? ' · ' + Math.max(0, Math.ceil((item.end - Date.now()) / 1000)) + 's'
          : '')
      : 'Off'
  })
}
function layerPanel(i = 0) {
  const item = P.layers?.[i] || {}
  modal(
    'Live overlays',
    row(
      btn(icon('palette') + 'Graphics Studio', 'graphicsDesk()', 'blue'),
      btn('Graphics plugins', 'pluginPanel()'),
    ) +
      '<div class="layerTabs">' +
      layers
        .map(
          (name, n) =>
            '<div>' +
            btn(name, 'guardDirty(()=>layerPanel(' + n + '))', i === n ? 'blue' : '') +
            '<button id="clearLayer' +
            n +
            '" onclick="clearLayer(' +
            n +
            ')">Off</button></div>',
        )
        .join('') +
      '</div>' +
      '<canvas id="layerDemo" width="800" height="450" style="display:block;width:100%;max-height:30vh;object-fit:contain"></canvas>' +
      select(
        'Picture · silent',
        'layerSource',
        ['None', ...P.sources.map((s) => s.name)],
        (item.source ?? -1) + 1,
      ) +
      '<div class="row">' +
      select(
        'Picture layout',
        'layerLayout',
        layouts().map((l) => l.name),
        item.layout || 0,
      ) +
      btn('Delete layout', 'deleteCustomLayout()') +
      '</div>' +
      '<label>Import layout<input type="file" accept=".json" onchange="importLayout(this.files[0]);this.value=\'\'"></label>' +
      field('Text', 'layerText', item.text, 'text', 'maxlength="100"') +
      (i === 0
        ? field('Second line', 'layerSub', item.sub, 'text', 'maxlength="100"')
        : '') +
      field('Accent', 'layerColor', item.color || '#416aff', 'color') +
      field(
        'Seconds · 0 stays on',
        'layerTime',
        item.seconds || 0,
        'number',
        'min="0" max="86400"',
      ) +
      check('Program and recording', 'layerMain', item.main ?? true) +
      check('Portrait', 'layerVertical', item.vertical ?? true) +
      check('LED in Live mode', 'layerWall', item.wall) +
      '<div class="modalFooter row">' +
      btn('Save preset', 'sendLayer(' + i + ',false)') +
      btn('Take overlay', 'sendLayer(' + i + ',true)', 'blue') +
      '<span class="grow"></span>' +
      btn('Clear all', 'clearAllOverlays()', 'danger') +
      '</div>',
  )
  const demo = $('layerDemo')
  const previewLayer = () => {
    if (!demo.isConnected) return
    const c = demo.getContext('2d')
    c.fillStyle = '#000'
    c.fillRect(0, 0, 800, 450)
    paint(c, P.scenes[P.program], 800, 450)
    paintLayer(c, i, readLayer(), 800, 450)
  }
  $('content')
    .querySelectorAll('input,select')
    .forEach((input) =>
      input.addEventListener('input', () => {
        if (input.type !== 'file') setDirty()
        previewLayer()
      }),
    )
  previewLayer()
  layerStatus()
}
async function clearAllOverlays() {
  const anyLive = !!(onAir.size || pluginLive || graphicsLive())
  if (
    anyLive &&
    !(await askConfirm('Clear all live overlays, Studio graphics and active plugins?', {
      title: 'Clear all overlays',
      confirmText: 'Clear all',
      danger: true,
    }))
  )
    return
  layers.forEach((_, idx) => clearLayer(idx))
  clearGraphics()
  if (pluginLive) stopPlugin(pluginLive)
  layerStatus()
}
async function deleteCustomLayout() {
  const idx = +$('layerLayout').value
  const list = P.layouts || []
  const builtinCount = layouts().length - list.length
  const customIdx = idx - builtinCount
  if (customIdx < 0 || !list[customIdx])
    return toast('Built-in layouts cannot be deleted')
  if (
    !(await askConfirm('Delete layout “' + list[customIdx].name + '”?', {
      title: 'Delete layout',
      confirmText: 'Delete',
      danger: true,
    }))
  )
    return
  list.splice(customIdx, 1)
  save()
  layerPanel()
}
function readLayer() {
  return {
    source: +$('layerSource').value - 1,
    layout: +$('layerLayout').value,
    text: $('layerText').value.trim(),
    sub: $('layerSub')?.value.trim() || '',
    color: $('layerColor').value,
    seconds: Number($('layerTime').value),
    main: $('layerMain').checked,
    vertical: $('layerVertical').checked,
    wall: $('layerWall').checked,
  }
}
function sendLayer(i, take) {
  const value = readLayer()
  if (
    (!value.text && value.source < 0) ||
    !$('layerTime').checkValidity() ||
    !(value.main || value.vertical || value.wall)
  )
    return toast(
      'Choose a picture or text, a whole duration from 0 to 86400 and a destination',
    )
  if (take && value.source >= 0 && !pictureReady(value.source))
    return toast('Choose an available image, camera or video')
  if (!Array.isArray(P.layers)) P.layers = []
  P.layers[i] = value
  save()
  if (!take) return toast('Preset saved')
  clearLayer(i)
  const item = { ...value, entered: performance.now() }
  if (item.seconds) {
    item.end = Date.now() + item.seconds * 1000
    item.timeout = setTimeout(() => clearLayer(i), item.seconds * 1000)
  }
  onAir.set(i, item)
  if (value.source >= 0) syncAudio()
  layerStatus()
}
function paintLayer(c, i, item, w, h) {
  if (item.source >= 0) paintPicture(c, item, w, h)
  if (!item.text) return
  c.save()
  if (i === 0 && item.entered) {
    const t = Math.min(1, Math.max(0, (performance.now() - item.entered) / 340))
    c.globalAlpha *= 1 - (1 - t) ** 3
    c.translate(-w * 0.055 * (1 - t) ** 3, 0)
  }
  const u = Math.min(w / 16, h / 9)
  const size = i === 1 ? 0.41 : 0.54
  c.font = 'bold ' + size * u + 'px "Segoe UI", sans-serif'
  const width = Math.min(
    0.9 * w,
    c.measureText(item.text).width + u,
    i === 1 ? w * 0.65 : w,
  )
  const box =
    i === 0
      ? Math.min(
          0.9 * w,
          Math.max(width, w * 0.5, c.measureText(item.sub).width * 0.7 + u),
        )
      : width
  const x = i === 0 ? w * 0.05 : i === 1 ? w * 0.95 - box : (w - box) / 2
  const height = (item.sub ? 1.65 : 1.05) * u
  const y = i === 0 ? h * 0.92 - height : i === 1 ? h * 0.06 : h * 0.24
  c.fillStyle = 'rgba(9,15,29,.94)'
  c.fillRect(x, y, box, height)
  c.fillStyle = item.color
  c.fillRect(x, y, 0.1 * u, height)
  c.fillStyle = '#fff'
  c.textBaseline = 'middle'
  c.fillText(item.text, x + 0.44 * u, y + 0.54 * u, box - 0.8 * u)
  if (item.sub) {
    c.font = '500 ' + 0.35 * u + 'px "Segoe UI", sans-serif'
    c.fillStyle = '#dae3f4'
    c.fillText(item.sub, x + 0.44 * u, y + 1.17 * u, box - 0.8 * u)
  }
  c.restore()
}
function stageView(c, w, h, message = stageMessage) {
  const u = Math.min(w / 16, h / 9)
  c.save()
  c.fillStyle = '#080d17'
  c.fillRect(0, 0, w, h)
  c.textBaseline = 'middle'
  function line(text, x, y, size, color, width) {
    c.font = 'bold ' + u * size + 'px "Segoe UI", sans-serif'
    c.fillStyle = color
    c.fillText(text, w * x, h * y, w * width)
  }
  line('NOW', 0.05, 0.11, 0.38, '#52e2b0', 0.52)
  line(P.scenes[P.program]?.name || '—', 0.05, 0.26, 1, 'white', 0.53)
  line('UP NEXT', 0.05, 0.51, 0.38, '#91aaff', 0.53)
  line(P.scenes[nextIndex()]?.name || '—', 0.05, 0.66, 0.8, '#d3ddfa', 0.53)
  const { label, time, remaining } = cueClock()
  line(label.toUpperCase(), 0.63, 0.11, 0.38, '#91aaff', 0.32)
  line(
    time || '—',
    0.63,
    0.26,
    1,
    show?.phase === 'running' && remaining <= 5000 ? '#ff726a' : 'white',
    0.32,
  )
  line('LOCAL TIME', 0.63, 0.51, 0.38, '#91aaff', 0.32)
  line(new Date().toTimeString().slice(0, 8), 0.63, 0.66, 0.8, 'white', 0.32)
  if (message) line(message, 0.05, 0.88, 0.57, '#ffd26a', 0.9)
  c.restore()
}
let stageMessage = ''
setInterval(() => {
  if ($('layerDemo')) layerStatus()
}, 250)

function applyVoice() {
  for (const id of ['lowCut', 'voiceThreshold', 'voiceRatio']) {
    const input = $(id)
    input.required = true
    if (!input.reportValidity()) return false
  }
  highPass.frequency.value = +$('lowCut').value
  voiceCompressor.threshold.value = +$('voiceThreshold').value
  voiceCompressor.ratio.value = +$('voiceRatio').value
  return true
}
