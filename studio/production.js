'use strict'

// This feed has its own renderer, emergency latch and heartbeat.
const confidence = {
  device: '',
  pending: false,
  buffer: null,
  blank: false,
  message: '',
  last: 0,
}
function stageControls() {
  const s = confidence
  const names = info.screens.map((d) => d.id + ' · ' + d.w + ' × ' + d.h)
  const index = s.device
    ? info.screens.findIndex((d) => d.id === s.device)
    : info.screens.findIndex(
        (d, i) => d.id !== (selected || info.screens[0]?.id),
      )
  return (
    '<h3>Independent stage display</h3>' +
    '<canvas id="confidenceView" width="640" height="360" style="width:100%;max-height:22vh;object-fit:contain"></canvas>' +
    select(
      'Stage monitor',
      'stageDevice',
      names.length ? names : ['No extended screen'],
      Math.max(0, index),
      s.buffer || s.pending ? 'disabled' : '',
    ) +
    (s.buffer
      ? '<div class="row">' +
        btn(
          s.blank ? 'Show stage' : 'Blank stage',
          'blankStage(!confidence.blank)',
        ) +
        btn('Disconnect stage', "post('closeStage')", 'danger') +
        '</div>' +
        field(
          'Stage only',
          'speakerText',
          s.message,
          'text',
          'maxlength="120"',
        ) +
        btn(
          'Send message',
          "confidence.message=$('speakerText').value.trim()",
        ) +
        btn('Clear message', "confidence.message=$('speakerText').value=''")
      : btn(
          s.pending ? 'Connecting…' : 'Connect stage',
          'connectStage()',
          'blue',
        )) +
    '<p>Use a separate extended monitor facing the presenters. Cue names and messages will be visible.</p>'
  )
}
function connectStage() {
  const s = confidence
  if (s.pending || s.buffer) return
  const device = info.screens[$('stageDevice').value]?.id
  if (device && device === wallB.device)
    return toast('That monitor is assigned to Wall B')
  if (!device || ((wallWindow || connecting) && device === selected))
    return toast('Choose a separate extended monitor for stage')
  s.device = device
  s.pending = true
  post('selectStage', device)
}
function closeStage() {
  if (confidence.buffer) native.releaseBuffer(confidence.buffer)
  Object.assign(confidence, {
    device: '',
    buffer: null,
    pending: false,
    blank: false,
    message: '',
    header: null,
    pixels: null,
    last: 0,
  })
  if ($('led')) outputs()
}
function stageReady(memory, data) {
  const s = confidence
  if (!s.pending || memory.byteLength !== 64 + 4096 * 4096 * 4) {
    native.releaseBuffer(memory)
    post('closeStage')
    return
  }
  Object.assign(s, {
    pending: false,
    buffer: memory,
    header: new Int32Array(memory, 0, 16),
    pixels: new Uint8Array(memory, 64),
    backend: data.backend,
    hotkey: data.hotkey,
  })
  if ($('led')) outputs()
  toast(
    data.hotkey
      ? 'Stage connected · Ctrl+Shift+F10 blanks stage'
      : 'Stage connected · global stage blackout unavailable',
  )
}
function blankStage(blank) {
  const s = confidence
  if (!s.buffer) return
  if (!blank && !releaseBlackout(s.header, s)) return
  s.blank = blank
  if (blank) s.header[3] = 1
  s.last = 0
  if ($('led')) outputs()
}
function drawStage() {
  const s = confidence,
    preview = $('confidenceView'),
    now = performance.now()
  if (!s.buffer && !preview) return
  if (s.buffer) {
    s.header[4]++
    if (s.header[9] && !s.blank) blankStage(true)
  }
  if (!preview && (s.blank || s.header[0])) return
  if (now - s.last < 100) return
  s.last = now
  const canvas = (s.canvas ??= surface(1280, 720)),
    c = canvas.getContext('2d', { willReadFrequently: true })
  if (s.blank) {
    c.fillStyle = '#000'
    c.fillRect(0, 0, 1280, 720)
  } else if (presentation.live) speakerView(c, s.message)
  else stageView(c, 1280, 720, s.message)
  if (preview) preview.getContext('2d').drawImage(canvas, 0, 0, 640, 360)
  if (!s.buffer || s.blank || s.header[0]) return
  s.pixels.set(c.getImageData(0, 0, 1280, 720).data)
  s.header[1] = 1280
  s.header[2] = 720
  s.header[7] = 100
  s.header[8] = 100
  s.header[10] = outputFrameId
  s.header[3] = 0
  s.header[0] = 1
}

const profileIds = ['cpu', 'nvenc', 'qsv', 'amf', 'auto', 'direct']
let tested = null,
  probingFps = 0
function profileName(id) {
  return codecs[profileIds.indexOf(id)]
}
function streamProfile() {
  const preference = profileIds[P.codec] || 'cpu'
  if (preference !== 'auto') return preference
  return tested?.fps === P.fps ? tested.ids[0] || 'cpu' : 'cpu'
}
function rankProfiles(ids,rates,fps) {
  // Prefer hardware with real-time headroom, then real-time software.
  // Keep the order of the legacy host when no measurement is available.
  if (!rates) return ids
  const score=id=>rates[id]>=fps ? (id==='cpu'?1:2) : 0
  return ids.slice().sort((a,b)=>score(b)-score(a) || (rates[b]||0)-(rates[a]||0))
}
function autoBenchmark() {
  if (P.codec===4 && native && info.encoder && !active.size && !hd.capture &&
      tested?.fps!==P.fps && !probingFps) probeProfiles(P.fps)
}
function probeProfiles(rate) {
  if (probingFps) return
  if (active.size || hd.capture) return toast('Stop active outputs and replay capture before testing encoders')
  probingFps = rate || ($('rate') ? [24, 30, 60][+$('rate').value] : P.fps)
  post('probe', '', { fps: probingFps })
  if ($('probeStatus'))
    $('probeStatus').textContent = 'Encoding and decoding 1080p test video…'
}
function probeLabel() {
  if (probingFps) return 'Encoding and decoding 1080p test video…'
  if (!tested)
    return 'Run the local test before using Auto. Untested frame rates use software.'
  return (
    'Verified at 1080p · ' +
    tested.fps +
    ' fps · ' +
    (tested.ids.map(id=>profileName(id)+(tested.rates?.[id]!=null?
      ' '+tested.rates[id]+' fps'+(tested.rates[id]<tested.fps?' (below target)':''):'')).join(', ') || 'None') +
    (tested.ids.length === 4
      ? ''
      : ' · Unverified: ' + profileIds.slice(0, 4)
          .filter((id) => !tested.ids.includes(id))
          .map(profileName).join(', '))
  )
}

// Data-only media layout extensions. Never load code or external assets.
const defaultLayouts = [
  { name: 'Top right', x: 64, y: 5, width: 32, height: 35, opacity: 100 },
  { name: 'Bottom left', x: 4, y: 60, width: 32, height: 35, opacity: 100 },
  { name: 'Full frame', x: 0, y: 0, width: 100, height: 100, opacity: 100 },
]
function validLayout(l) {
  return (
    typeof l?.name === 'string' &&
    l.name.trim().length > 0 &&
    l.name.length <= 40 &&
    [l.x, l.y, l.width, l.height, l.opacity].every(Number.isFinite) &&
    l.x >= 0 &&
    l.y >= 0 &&
    l.width >= 1 &&
    l.height >= 1 &&
    l.x + l.width <= 100 &&
    l.y + l.height <= 100 &&
    l.opacity >= 1 &&
    l.opacity <= 100
  )
}
function layouts() {
  return [
    ...defaultLayouts,
    ...(Array.isArray(P.layouts)
      ? P.layouts.filter(validLayout).slice(0, 24)
      : []),
  ]
}
async function importLayout(file) {
  if (!file) return
  const menu = $('layerLayout')
  try {
    if (file.size > 4096 || layouts().length >= 27) throw Error()
    const { name, x, y, width, height, opacity } = JSON.parse(await file.text())
    const layout = { name, x, y, width, height, opacity }
    if (!validLayout(layout) || !menu.isConnected) throw Error()
    P.layouts = layouts().slice(defaultLayouts.length)
    P.layouts.push(layout)
    menu.add(new Option(name, String(menu.options.length)))
    menu.selectedIndex = menu.options.length - 1
    menu.dispatchEvent(new Event('input'))
    save()
  } catch {
    toast('Invalid layout or limit reached · up to 24 JSON layouts per show')
  }
}
function pictureReady(index) {
  return (
    sourceReady(index) &&
    (media[index] instanceof HTMLImageElement ||
      (media[index] instanceof HTMLVideoElement && media[index].videoWidth > 0))
  )
}
function paintPicture(c, item, w, h) {
  if (!pictureReady(item.source)) return
  const m = media[item.source],
    box = layouts()[item.layout] || defaultLayouts[0]
  const width = m.videoWidth || m.naturalWidth,
    height = m.videoHeight || m.naturalHeight
  const k = Math.min(
    (w * box.width) / 100 / width,
    (h * box.height) / 100 / height,
  )
  c.save()
  c.globalAlpha = box.opacity / 100
  c.drawImage(
    m,
    (w * (box.x + box.width / 2)) / 100 - (width * k) / 2,
    (h * (box.y + box.height / 2)) / 100 - (height * k) / 2,
    width * k,
    height * k,
  )
  c.restore()
}
