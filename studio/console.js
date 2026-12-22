'use strict'

// Store compressed shelf art with the show. Only the source shelf reads the decoded copy.
async function restorePosters(project) {
  for (const [i,source] of project.sources.entries()) {
    const data = source.poster
    if (typeof data !== 'string' || data.length > 48000 || !/^UklGR[A-Za-z0-9+/=]+$/.test(data)) continue
    const image = new Image()
    image.src = 'data:image/webp;base64,' + data
    try { await image.decode() } catch { continue }
    if (project !== P) return
    if (source !== P.sources[i] || source.poster !== data ||
        image.naturalWidth !== 384 || image.naturalHeight !== 216) continue
    sourcePosters.set(source,image)
    const tile = $('src' + i)
    if (tile) {
      tile.dataset.poster = 'true'
      tile.getContext('2d').drawImage(image,0,0)
    }
  }
}
const sourcePosters = new WeakMap()
function isOperator() {
  return document.body.dataset.studio === 'operator'
}
function saveConsole() {
  try {
    localStorage.castConsole = JSON.stringify({ mode: $('studioMode').value, bankSize })
  } catch {
    toast('Workspace changes apply to this session only')
  }
}
function setStudioMode(mode) {
  document.body.dataset.studio = $('studioMode').value = mode
  saveConsole()
  render()
}
function resizeBank(size) {
  bankSize = size === 4 ? 4 : 8
  document.body.dataset.bank = String(bankSize)
  scenePage = Math.floor(P.preview / bankSize)
  saveConsole()
  pageScenes(0)
}
function locateProgram() {
  scenePage = Math.floor(P.program / bankSize)
  pageScenes(0)
}
function restoreConsole() {
  let prefs
  try { prefs = JSON.parse(localStorage.castConsole || '{}') } catch {}
  document.body.dataset.studio = $('studioMode').value =
    prefs?.mode === 'operator' ? 'operator' : 'advanced'
  bankSize = prefs?.bankSize === 4 ? 4 : 8
  document.body.dataset.bank = $('bankSize').value = String(bankSize)
}
restoreConsole()

function glyph(path) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="' + path + '"/></svg>'
}
const sourcePaths = {
  video: 'M3 6h12v12H3z M15 10l6-4v12l-6-4 M6 9h2',
  music: 'M4 10v4m4-8v12m4-15v18m4-14v10m4-7v4',
  image: 'M3 4h18v16H3z M3 16l6-6 5 5 3-3 4 4 M16 8h1',
  film: 'M3 5h18v14H3z M7 5v14m10-14v14m-14-7h4m10 0h4m-11-3 4 3-4 3z',
  network: 'M9 3h6v6H9z M3 16h6v5H3z M15 16h6v5h-6z M12 9v4m-6 3v-3h12v3',
  'screen-share': 'M3 4h18v13H3z M9 21h6m-3-4v4m-3-10 3-3 3 3m-3-3v6',
}
function sourceGlyph(kind) {
  return glyph(sourcePaths[kind])
}
for (const [selector, path] of Object.entries({
  '#studioTab': 'M2 5h9v11H2z M14 5h8v11h-8z M6 20h12',
  '#multiToggle': 'M3 4h18v8H3z M12 4v8 M3 16h4v4H3z M10 16h4v4h-4z M17 16h4v4h-4z',
  '.switch button:first-child': 'M3 6h8l-5 12H3z M21 18h-11l5-12h6z',
  '.switch .blue': 'M2 8h17l-4-4m7 12H5l4 4 M10 5l-3 6m10 2-3 6',
})) {
  document.querySelector(selector + ' :is(b,svg)').outerHTML = glyph(path)
}

function posterPanel() {
  const i = P.scenes[P.preview]?.src
  const source = P.sources[i]
  if (!source || source.audio) return toast('Preview a visual source first')
  modal('Source thumbnail', '<p>' + esc(source.name) +
    ' · Choose a local JPEG or PNG for the shelf. The resized picture is saved in your show. Multiview and outputs keep showing the live source.</p>' +
    '<input type="file" aria-label="Thumbnail image" id="posterFile" accept="image/jpeg,image/png">' +
    '<button id="clearPoster" class="blue">Use live thumbnail</button>')
  $('posterFile').onchange = async (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (!['image/jpeg','image/png'].includes(file.type) || file.size > 8388608)
      return toast('Choose a JPEG or PNG up to 8 MB')
    try {
      const bitmap = await createImageBitmap(file)
      try {
        if (e.target !== $('posterFile') || P.sources[i] !== source) return
        const canvas = document.createElement('canvas')
        canvas.width = 384
        canvas.height = 216
        const scale = Math.max(384 / bitmap.width, 216 / bitmap.height)
        const w = bitmap.width * scale, h = bitmap.height * scale
        canvas.getContext('2d').drawImage(bitmap, (384-w)/2, (216-h)/2, w, h)
        const poster = canvas.toDataURL('image/webp', .78).split(',')[1]
        if (poster.length > 48000) return toast('Choose a less detailed picture')
        const old = source.poster
        source.poster = poster
        try { storeShow() } catch {
          if (old) source.poster = old
          else delete source.poster
          return toast('Show storage full · thumbnail unchanged')
        }
        sourcePosters.set(source, canvas)
        home()
        render()
      } finally { bitmap.close() }
    } catch { toast('Cannot read this picture') }
  }
  function clear() {
    delete source.poster
    sourcePosters.delete(source)
    home()
    render()
  }
  $('clearPoster').onclick = clear
}

const quickProfiles = [
  { vertical: false, rate: 6000 },
  { vertical: false, rate: 4500 },
  { vertical: true, rate: 3500 },
]
function setupSlots() {
  return quickProfiles.map((_, i) => i).filter(i =>
    !active.has(String(i)) && targets[i].key?.trim() && serverHost(targets[i].url))
}
function setupBanner() {
  const ids = setupSlots()
  return '<section class="quickSetup"><div><strong>One-click setup</strong><p>' +
    (ids.length ? ids.map(i => targets[i].name).join(' · ') + ' · Keep audio routing and keys'
      : 'Configure a social destination to apply its video preset.') +
    '</p></div>' + (ids.length ? '<button class="blue" id="prepareLive" onclick="prepareLive()">Apply presets</button>' : '') + '</section>'
}
function prepareLive() {
  const ids = setupSlots()
  if (!ids.length) return broadcast()
  for (const i of ids) Object.assign(targets[i], quickProfiles[i])
  routes()
  const blocked = !info.encoder || !navigator.onLine || probingFps
  const mbps = Math.ceil(ids.reduce((sum,i) => sum + targets[i].rate + 160, 0) * 1.25 / 100) / 10
  modal('Presets applied', ids.map(i => {
    const t = targets[i]
    return '<div class="row"><strong>' + esc(endpointLabel(t)) +
      '</strong><span class="grow"></span>' + (t.vertical ? 'Portrait' : 'Landscape') +
      ' · ' + t.rate + ' kbps · ' + streamMix(t) + '</div>'
  }).join('') + '<p>Allow ' + mbps + ' Mbps upload for these streams. Nothing has started.</p>' +
    (blocked ? '<p class="notice">Check the encoder and network before starting.</p>' :
      btn('Review and start', 'go([' + ids.join(',') + '])', 'blue')) +
    btn('Destinations', 'broadcast()') + btn('Preflight', 'preflight()'))
}
