'use strict'

// Operator preferences stay on the workstation, separate from show files.
const deskModes = ['Studio', 'Monitor focus', 'Compact']
let desk = { mode: 0, panels: 0, density: 0 }
function setDesk(settings) {
  desk = {}
  for (const key of ['mode', 'panels', 'density']) {
    const n = Number(settings?.[key])
    desk[key] = [0, 1, 2].includes(n) ? n : 0
    document.body.dataset[key] = desk[key]
  }
}
function workspacePanel() {
  modal(
    'Workspace',
    '<div class="deskModes">' +
      deskModes
        .map((name, i) =>
          btn(
            icon(['panels-top-left', 'monitor', 'grid-2x2'][i]) + name,
            'setDesk({...desk,mode:' + i + '});workspacePanel()',
            desk.mode === i ? 'blue' : '',
          ),
        )
        .join('') +
      '</div>' +
      select(
        'First panel',
        'panelOrder',
        ['Scenes', 'Audio mixer', 'Outputs'],
        desk.panels,
        'onchange="setDesk({...desk,panels:this.value})"',
      ) +
      select(
        'Source thumbnails',
        'cardScale',
        ['Standard', 'Large', 'Small'],
        desk.density,
        'onchange="setDesk({...desk,density:this.value})"',
      ) +
      '<p>Drag a source thumbnail onto Preview to compose a scene. Drag the inset to reposition it. Workspace settings apply to Studio on this computer.</p>' +
      row(
        btn('Reset layout', 'setDesk({});saveDesk();workspacePanel()'),
        btn('Save layout', 'saveDesk()', 'blue'),
      ) +
      row(
        btn(icon('history') + 'Recovery', 'recoveryPanel()'),
        btn(icon('activity') + 'Diagnostics', 'diagnosticPanel()'),
      ),
  )
}
function saveDesk() {
  try {
    localStorage.castDesk = JSON.stringify(desk)
    home()
  } catch {
    toast('Layout storage is full')
  }
}
function sourceIcon(s, i) {
  return s.ndi
    ? 'network'
    : s.screen
      ? 'screen-share'
      : s.live
        ? 'video'
        : s.audio
          ? 'music'
          : s.asset || media[i] instanceof HTMLImageElement
            ? 'image'
            : 'film'
}
function toggleGuides() {
  const guide = $('safeAreas')
  guide.hidden = !guide.hidden
  $('guideToggle').setAttribute('aria-pressed', String(!guide.hidden))
}
function resetShelf() {
  $('sourceFind').value = $('sourceGroup').value = ''
  filterShelf(true)
}
function filterShelf(resetScroll = false) {
  const search = $('sourceFind').value.trim().toLocaleLowerCase()
  const group = $('sourceGroup').value
  const filtering = !!(search || group)
  const cards = $('cards')
  let matches = 0
  for (const card of cards.querySelectorAll('[data-source]')) {
    const kind = card.dataset.kind
    const type = ['network','screen-share','video'].includes(kind) ? 'live' : kind
    card.hidden = (!!group && group !== type) ||
      (!!search && !card.title.toLocaleLowerCase().includes(search))
    if (!card.hidden) matches++
  }
  $('count').textContent = (filtering ? matches + ' / ' : '') + P.sources.length
  $('noSources').hidden = !filtering || !!matches
  $('clearShelf').hidden = !filtering
  cards.hidden = !$('noSources').hidden
  if (resetScroll) cards.scrollLeft = 0
}
$('sourceFind').addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    resetShelf()
    e.target.blur()
  }
})
function decorateCards() {
  document.querySelectorAll('#cards .card').forEach((card, i) => {
    card.draggable = !isOperator() && !P.sources[i].audio
    const poster = sourcePosters.get(P.sources[i])
    if (poster) {
      const canvas = card.querySelector('canvas')
      canvas.dataset.poster = 'true'
      canvas.getContext('2d').drawImage(poster, 0, 0)
    }
    card.dataset.source = i
    card.dataset.kind = sourceIcon(P.sources[i], i)
    if (P.sources[i].audio && media[i]) {
      const mark = document.createElement('span')
      mark.className = 'audioMark'
      mark.innerHTML = icon('audio-lines')
      card.append(mark)
    }
    const info = document.createElement('span')
    info.className = 'sourceKind'
    info.textContent = {
      network: 'NDI',
      'screen-share': 'Screen',
      video: 'Live',
      music: 'Audio',
      image: 'Still',
      film: 'Clip',
    }[sourceIcon(P.sources[i], i)]
    card.querySelector('div').append(info)
  })
  filterShelf()
}
let draggingSource = null
$('cards').addEventListener('dragstart', (e) => {
  const card = e.target.closest('[data-source]')
  if (!card || !card.draggable) return
  draggingSource = { index: +card.dataset.source, project: P }
  e.dataTransfer.setData('application/x-omega-source', card.dataset.source)
  e.dataTransfer.effectAllowed = 'copy'
  $('preview').classList.add('dropReady')
})
function endSourceDrag() {
  draggingSource = null
  $('preview').classList.remove('dropReady')
}
document.addEventListener('dragend', endSourceDrag)
function point(canvas, e) {
  const r = canvas.getBoundingClientRect()
  return {
    x: (e.clientX - r.left) / r.width,
    y: (e.clientY - r.top) / r.height,
  }
}
const unitValue = (n, d, max = 1) =>
  Number.isFinite(n) ? Math.min(max, Math.max(0, n)) : d
function insetBox(s) {
  const size = Math.max(0.12, unitValue(s.insetSize, 0.32, 0.75))
  return {
    size,
    x: unitValue(s.insetX, Math.min(0.64, 1 - size), 1 - size),
    y: unitValue(s.insetY, 0.05, 1 - size),
  }
}
$('preview').addEventListener('drop', (e) => {
  if (!draggingSource) return
  e.preventDefault()
  e.stopPropagation()
  const { index, project } = draggingSource
  endSourceDrag()
  if (project !== P || !P.scenes[P.preview] || !protectScene()) return
  const p = point($('preview'), e)
  modal(
    'Compose · ' + P.sources[index].name,
    '<p>Choose a role for this source in Preview. Inset position follows the drop point. Background appears behind transparent or keyed regions.</p>' +
      row(
        btn('Main picture', 'applyPreview({src:' + index + '})'),
        btn('Background', 'applyPreview({bg:' + index + '})'),
        btn(
          'Inset',
          'applyPreview({pip:' +
            index +
            ',composition:0,insetSize:.32,insetX:' +
            unitValue(p.x - 0.16, 0, 0.68) +
            ',insetY:' +
            unitValue(p.y - 0.16, 0, 0.68) +
            '})',
          'blue',
        ),
      ),
  )
})
let insetDrag
$('preview').addEventListener('pointerdown', (e) => {
  const s = P.scenes[P.preview]
  if (isOperator() || e.button !== 0 || !(s?.pip >= 0) || splitScene(s) || transition || multiview) return
  const p = point(e.target, e),
    b = insetBox(s)
  if (p.x < b.x || p.y < b.y || p.x > b.x + b.size || p.y > b.y + b.size) return
  e.target.setPointerCapture(e.pointerId)
  insetDrag = { source: s, dx: p.x - b.x, dy: p.y - b.y }
})
function previewScene() {
  const s = P.scenes[P.preview]
  return insetDrag?.source === s && insetDrag?.change
    ? { ...s, ...insetDrag.change }
    : s
}
$('preview').addEventListener('pointermove', (e) => {
  if (!insetDrag || !e.target.hasPointerCapture(e.pointerId)) return
  const p = point(e.target, e),
    limit = 1 - insetBox(insetDrag.source).size
  insetDrag.change = {
    insetX: unitValue(p.x - insetDrag.dx, 0, limit),
    insetY: unitValue(p.y - insetDrag.dy, 0, limit),
  }
  e.target.cached = null
})
$('preview').addEventListener('lostpointercapture', () => {
  insetDrag = null
  $('preview').cached = null
})
$('preview').addEventListener('pointerup', () => {
  const d = insetDrag
  insetDrag = null
  if (d?.change && d.source === P.scenes[P.preview] && protectScene())
    applyPreview(d.change)
})

function readStored(key) {
  try {
    const p = JSON.parse(localStorage.getItem(key))
    return valid(p) ? p : null
  } catch {
    return null
  }
}
function storeShow() {
  const data = JSON.stringify(P),
    previous = localStorage.cast
  if (previous === data) return
  try {
    localStorage.cast = data
  } catch (err) {
    toast('Local storage is full — export your show (.ocast) to avoid losing work')
    throw err
  }
  if (previous && readStored('cast')) {
    try {
      localStorage.castPrevious = previous
    } catch {}
  }
}
function startWorkspace() {
  try {
    setDesk(JSON.parse(localStorage.castDesk || '{}'))
  } catch {
    setDesk({})
  }
  const current = readStored('cast'),
    backup = readStored('castPrevious') || readStored('castCheckpoint')
  P = current || backup || P
  try {
    const interrupted = localStorage.castRunning === '1'
    localStorage.castRunning = '1'
    if (interrupted || (!current && backup)) {
      $('deskButton').classList.add('attention')
      toast(
        !current && backup
          ? 'Recovered backup · review before going live'
          : 'Previous session interrupted · review Workspace recovery',
      )
    }
  } catch {}
  window.addEventListener('pagehide', () => {
    try {
      localStorage.removeItem('castRunning')
    } catch {}
  })
}
function checkpoint() {
  try {
    localStorage.castCheckpoint = JSON.stringify(P)
    recoveryPanel()
    toast('Checkpoint saved')
  } catch {
    toast('Storage full. Export the project instead.')
  }
}
async function saveCheckpointConfirm() {
  if (
    !readStored('castCheckpoint') ||
    (await askConfirm('Replace the checkpoint?', {
      title: 'Save checkpoint',
      confirmText: 'Replace',
    }))
  )
    checkpoint()
}
function recoveryPanel() {
  $('deskButton').classList.remove('attention')
  const snapshot = (key, label) => {
    const p = readStored(key)
    return row(
      '<strong>' +
        label +
        '</strong><span class="grow"></span>' +
        esc(p?.name || 'Empty'),
      p ? btn('Restore', "restoreShow('" + key + "')") : '',
    )
  }
  modal(
    'Recovery',
    '<p>Projects save locally. Previous save rolls forward when a changed project is saved. A checkpoint stays until you replace it. Devices and broadcasts need manual reconnection.</p>' +
      snapshot('castPrevious', 'Previous save') +
      snapshot('castCheckpoint', 'Manual checkpoint') +
      row(
        btn('Export current project', 'exportShow()'),
        btn('Save checkpoint', 'saveCheckpointConfirm()', 'blue'),
      ),
  )
}
async function restoreShow(key) {
  const p = readStored(key)
  if (!p) return toast('No valid backup')
  if (show || transition)
    return toast('Stop the show runner and finish the transition first')
  if (
    await askConfirm('Replace the current project with ' + p.name + '?', {
      title: 'Restore backup',
      confirmText: 'Restore',
      danger: true,
    })
  )
    return load(p)
}
let faultCount = 0
window.addEventListener('error', () => faultCount++)
window.addEventListener('unhandledrejection', () => faultCount++)
function diagnosticReport() {
  return {
    release: '1.0.1',
    textureSharing: sharingTest,
    encoderBenchmark: tested,
    displays: displayHealth(),
    performance: performanceHistory.slice(),
    time: new Date().toISOString(),
    targetFps: P.fps,
    rendered: $('fps').textContent,
    wall: [P.width, P.height],
    renderer: stats.backend,
    skippedFrames: stats.skipped,
    activeJobs: active.size,
    missingScenes: P.scenes
      .map((_, i) => (missing(i) ? i + 1 : 0))
      .filter(Boolean),
    scriptErrors: faultCount,
    save: $('save').textContent,
    backup: !!readStored('castPrevious'),
    checkpoint: !!readStored('castCheckpoint'),
  }
}
function diagnosticPanel() {
  const d = diagnosticReport()
  modal(
    'Production diagnostics',
    '<div class="directorReadout">' +
      esc(d.rendered) +
      ' · ' +
      d.targetFps +
      ' fps target</div>' +
      '<p>Wall A · ' +
      d.wall.join(' × ') +
      ' · ' +
      esc(d.renderer) +
      ' · ' +
      d.skippedFrames +
      ' skipped frames</p>' +
      '<p>Unavailable scenes · ' +
      (d.missingScenes.join(', ') || 'None') +
      '<br>Active recording and stream jobs · ' +
      d.activeJobs +
      '<br>Script errors this session · ' +
      d.scriptErrors +
      '<br>' +
      esc(d.save) +
      '</p>' +
      row(
        btn('Performance', 'performancePanel()'),
        btn('Refresh', 'diagnosticPanel()'),
        btn('Broadcast monitor', 'monitorPanel()'),
        btn(
          'Export diagnostics',
          "download(new Blob([JSON.stringify(diagnosticReport(),null,2)],{type:'application/json'}),'Omega-Cast-diagnostics.json')",
          'blue',
        ),
      ),
  )
}

// Title coordinates are normalized so the same layout works on portrait outputs.
const designStyles = ['Midnight', 'Paper', 'Signal', 'Floating']
function designBox(d) {
  const width = Math.max(0.25, unitValue(d.width, 0.6, 0.96))
  return {
    width,
    x: unitValue(d.x, 0.04, 1 - width),
    y: unitValue(d.y, 0.71, 0.78),
  }
}
function paintDesign(c, s, w, h) {
  const d = s.design,
    b = designBox(d),
    width = w * b.width,
    height = h * 0.22
  const palette = ['#0a1023', '#ffffff', s.color || '#356dff', null]
  const fill = palette[d.theme] ?? null
  const u = Math.min(w / 16, h / 9)
  c.save()
  c.translate(b.x * w, b.y * h)
  if (fill) {
    c.save()
    c.globalAlpha *= unitValue(d.opacity, 0.92)
    c.fillStyle = fill
    c.beginPath()
    c.roundRect(0, 0, width, height, u * 0.14)
    c.fill()
    c.restore()
  } else {
    c.shadowBlur = u * 0.1
    c.shadowColor = 'black'
  }
  c.fillStyle = d.theme === 2 ? '#fff' : s.color || '#437fff'
  c.fillRect(0, height * 0.12, u * 0.08, height * 0.76)
  c.fillStyle = d.theme === 1 ? '#0b1834' : 'white'
  c.textAlign = d.center ? 'center' : 'left'
  c.textBaseline = 'middle'
  const x = d.center ? width / 2 : u * 0.4
  const family =
    ['"Segoe UI",sans-serif', 'Georgia,serif', 'Consolas,monospace'][d.font] ||
    'sans-serif'
  c.font =
    'bold ' + u * Math.max(0.3, unitValue(d.scale, 0.64, 0.94)) + 'px ' + family
  c.fillText(s.title || '', x, height * (s.sub ? 0.37 : 0.5), width - u * 0.8)
  if (s.sub) {
    c.font = '500 ' + u * 0.34 + 'px ' + family
    c.fillText(s.sub, x, height * 0.73, width - u * 0.8)
  }
  c.restore()
}
function titleDesigner() {
  const s = editing
  const d = s.design || {},
    b = designBox(d)
  const title = $('title').value,
    sub = $('sub').value,
    color = $('color').value
  modal(
    'Title designer',
    '<div class="designDesk"><div><canvas id="designView" width="960" height="540"></canvas><p>Drag the title to position it. Apply updates Preview.</p></div><div class="designTools">' +
      field('Title', 'designTitle', title) +
      field('Subtitle', 'designSub', sub) +
      select('Style', 'designStyle', designStyles, d.theme || 0) +
      select('Typeface', 'designFont', ['Sans', 'Serif', 'Mono'], d.font || 0) +
      field('Accent', 'designColor', color, 'color') +
      '<label>Width <output id="designWidthOut">' +
      Math.round(b.width * 100) +
      '%</output><input id="designWidth" type="range" min="25" max="96" value="' +
      Math.round(b.width * 100) +
      '" oninput="$(\'designWidthOut\').textContent=this.value+\'%\'"></label>' +
      '<div class="grid">' +
      field('X %', 'designX', Math.round(b.x * 100), 'number', 'min="0" max="75"') +
      field('Y %', 'designY', Math.round(b.y * 100), 'number', 'min="0" max="80"') +
      '</div>' +
      '<label>Type size <output id="designSizeOut">' +
      Math.round((d.scale ?? 0.64) * 100) +
      '%</output><input id="designSize" type="range" min="30" max="94" value="' +
      Math.round((d.scale ?? 0.64) * 100) +
      '" oninput="$(\'designSizeOut\').textContent=this.value+\'%\'"></label>' +
      '<label>Opacity <output id="designOpacityOut">' +
      Math.round((d.opacity ?? 0.92) * 100) +
      '%</output><input id="designOpacity" type="range" min="0" max="100" value="' +
      Math.round((d.opacity ?? 0.92) * 100) +
      '" oninput="$(\'designOpacityOut\').textContent=this.value+\'%\'"></label>' +
      check('Center text', 'designCenter', d.center) +
      '<div class="modalFooter row">' +
      btn('Cancel', 'home()') +
      btn('Apply design', 'applyPreview(designDraft())', 'blue') +
      '</div>' +
      '</div></div>',
  )
  const canvas = $('designView')
  canvas.origin = b
  let drag
  canvas.onpointerdown = (e) => {
    const p = point(canvas, e),
      box = designBox(designDraft().design)
    if (
      p.x < box.x ||
      p.x > box.x + box.width ||
      p.y < box.y ||
      p.y > box.y + 0.22
    )
      return
    drag = { x: p.x - box.x, y: p.y - box.y }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    const p = point(canvas, e)
    canvas.origin = { x: p.x - drag.x, y: p.y - drag.y }
    if ($('designX')) $('designX').value = Math.round(canvas.origin.x * 100)
    if ($('designY')) $('designY').value = Math.round(canvas.origin.y * 100)
    designPreview()
  }
  canvas.onlostpointercapture = () => (drag = null)
  document.querySelector('.designTools').oninput = (e) => {
    if (e.target.id === 'designX' || e.target.id === 'designY') {
      canvas.origin = {
        x: Math.max(0, Math.min(0.75, +$('designX').value / 100)),
        y: Math.max(0, Math.min(0.8, +$('designY').value / 100)),
      }
    }
    designPreview()
  }
  designPreview()
}
function designDraft() {
  const origin = $('designView').origin
  const box = designBox({ ...origin, width: +$('designWidth').value / 100 })
  return {
    title: $('designTitle').value,
    sub: $('designSub').value,
    color: $('designColor').value,
    style: 0,
    design: {
      ...box,
      theme: +$('designStyle').value,
      font: +$('designFont').value,
      center: $('designCenter').checked,
      scale: +$('designSize').value / 100,
      opacity: +$('designOpacity').value / 100,
    },
  }
}
function designPreview() {
  const c = $('designView').getContext('2d')
  c.fillStyle = 'black'
  c.fillRect(0, 0, 960, 540)
  paint(c, { ...editing, ...designDraft() }, 960, 540)
}
