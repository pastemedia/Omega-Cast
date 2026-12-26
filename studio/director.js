'use strict'

// Session-only state. No guest IDs, device handles or captured frames in shows.
let replay, score, guestId, csvTitles, midiPort, cameraPresets, bass, treble
function resetDirector() {
  if (midiPort) midiPort.onmidimessage = null
  midiPort = null
  cameraPresets = new WeakMap()
  guestId = ''
  csvTitles = { rows: [], index: 0 }
  replay = {
    clips: [],
    serial: 0,
    angles: [null, null],
    angle: 0,
    group: '',
    armed: false,
    frames: [],
    cadence: 15,
    duration: 4,
    speed: 0.5,
  }
  score = {
    names: ['HOME', 'AWAY'],
    points: [0, 0],
    period: 'Q1',
    history: [],
    possession: -1,
    shotEnd: null,
    remaining: 600,
    until: 0,
    live: false,
  }
}
function row(...parts) {
  return '<div class="row">' + parts.join('') + '</div>'
}
function directorPanel(tab = 0) {
  if (tab === 7) return cameraBank()
  resume()
  const tabs = [
    'Replay',
    'Score',
    'Titles',
    'Guest',
    'PTZ',
    'Controls',
    'Voice',
    'Cameras',
  ]
  modal(
    'Live tools',
    '<div class="director">' +
      tabs
        .map((t, i) =>
          btn(t, 'directorPanel(' + i + ')', tab === i ? 'blue' : 'plain'),
        )
        .join('') +
      '</div>' +
      [
        replayPanel,
        scorePanel,
        titlePanel,
        guestPanel,
        cameraPanel,
        controlPanel,
        voicePanel,
      ][tab](),
  )
  if (tab === 0) drawHighlightBank()
  directorStatus()
}
function returnLive() {
  if (hd.player?.air || hd.player?.starting) endDisk()
  const playing = replay.play
  if (!playing) replay.frames.length = 0
  replay.play = null
  if (playing && $('replayRead')) directorPanel()
  revision++
}
function playReplay() {
  const f = replay.frames
  if (replay.play || !replay.armed || f.length < 2 || fade || fadeTarget)
    return toast('Arm replay and allow the buffer to fill')
  const start = Math.max(f[0].time, f.at(-1).time - replay.duration * 1000)
  beginReplay(
    f.filter((q) => q.time >= start),
    angleNames(),
    replay.angle,
  )
}
function replayFrame(canvas, c, w, h) {
  if ((!replay.armed && !replay.play) || fade || fadeTarget) return
  const now = performance.now()
  // Capture the clean live mix before drawing any replay, even while paused.
  if (canvas === $('program') && replay.armed) bufferLiveFrame(canvas, now)
  const play = replay.play
  if (!play) return
  let time = play.start + ((play.paused ?? now) - play.at) * play.speed
  while (time >= play.end) {
    if (!play.reel || play.part + 1 >= play.reel.length) return returnLive()
    const over = time - play.end
    loadReelPart(play, play.part + 1, now)
    time = play.start += over
  }
  const f = play.frames
  while (f[play.index + 1]?.time <= time) play.index++
  const width = Math.min(w, (h * 16) / 9),
    height = (width * 9) / 16
  c.save()
  c.fillStyle = 'black'
  c.fillRect(0, 0, w, h)
  drawReplayView(
    c,
    f[play.index],
    play.angle,
    (w - width) / 2,
    (h - height) / 2,
    width,
    height,
  )
  c.fillStyle = '#df2044'
  c.fillRect(w * 0.77, h * 0.055, w * 0.18, w * 0.044)
  c.fillStyle = 'white'
  c.font = 'bold ' + w * 0.023 + 'px sans-serif'
  c.fillText('REPLAY', w * 0.81, h * 0.055 + w * 0.031, w * 0.13)
  c.restore()
}
function replayPanel() {
  return (
    '<div class="directorReadout" id="replayRead"></div>' +
    angleStrip(replay.play?.names ?? angleNames()) +
    (replay.play ? replayTransport(replay.play) : '') +
    replayOptions() +
    row(
      ...(replay.play
        ? [
            '<button id="replayPause" onclick="toggleReplayPause()">Pause</button>',
            ...(replay.play.reel ? [btn('Skip clip','skipReel()')] : []),
            btn('Return live', 'returnLive()', 'danger'),
          ]
        : [
            btn('Full HD library','diskPanel()'),
            btn('Choose angles', 'replaySetup()'),
            btn(
              replay.armed ? 'Disarm' : 'Arm buffer',
              'returnLive();replay.armed=!replay.armed;directorPanel()',
            ),
            btn('Play on Program', 'playReplay()', 'blue'),
            btn('Save highlight', 'saveHighlight()'),
          ]),
    ) +
    (!replay.play ? highlightBank() : '') +
    '<p>Capture continues behind replay. Audio and graphics stay live. Missing views use Program. Highlights last for this session.</p>'
  )
}
function gameSeconds() {
  return score.until
    ? Math.max(0, (score.until - performance.now()) / 1000)
    : score.remaining
}
function toggleClock() {
  score.remaining = gameSeconds()
  score.until =
    score.until || !score.remaining
      ? 0
      : performance.now() + score.remaining * 1000
  directorStatus()
}
function changeScore(i, n) {
  const points = Math.min(999, Math.max(0, score.points[i] + n))
  if (points === score.points[i]) return
  score.history.push(score.points.slice())
  if (score.history.length > 50) score.history.shift()
  score.points[i] = points
  revision++
  directorStatus()
}
function paintScore(c, w, h) {
  const s = Math.ceil(gameSeconds())
  c.save()
  c.translate(w * 0.05, h * 0.055)
  const scale = Math.min((w * 0.9) / (score.shotEnd == null ? 600 : 660), h / 420)
  c.scale(scale, scale)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = 'bold 23px "Segoe UI",sans-serif'
  let x = 0
  function block(text, width, color) {
    c.fillStyle = color
    c.fillRect(x, 0, width, 52)
    c.fillStyle = 'white'
    c.fillText(text, x + width / 2, 27, width - 12)
    x += width
  }
  score.names.forEach((name, i) => {
    block(name, 135, i ? '#b92c50' : '#1552b6')
    if (score.possession === i) {
      c.fillStyle = '#ffd65a'
      c.fillRect(x - 135, 47, 135, 5)
    }
    block(score.points[i], 65, '#101829')
  })
  block(score.period, 75, '#26334a')
  block(
    Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'),
    112,
    '#101829',
  )
  if (score.shotEnd != null) {
    const shot = shotSeconds()
    block(shot, 60, shot <= 5 ? '#c5253d' : '#354259')
  }
  c.restore()
}
function scorePanel() {
  return (
    '<div class="directorReadout"><canvas id="scoreDemo" width="690" height="80"></canvas></div>' +
    score.names
      .map((n, i) =>
        row(
          '<span class="team">' +
            field(
              i ? 'Away' : 'Home',
              'team' + i,
              n,
              'text',
              'maxlength="18" oninput="score.names[' +
                i +
                ']=this.value;revision++;directorStatus()"',
            ) +
            '</span>',
          btn('−', 'changeScore(' + i + ',-1)'),
          btn('+1', 'changeScore(' + i + ',1)'),
          btn('+2', 'changeScore(' + i + ',2)'),
          btn('+3', 'changeScore(' + i + ',3)'),
        ),
      )
      .join('') +
    sportsControls() +
    field(
      'Period',
      'periodName',
      score.period,
      'text',
      'maxlength="8" oninput="score.period=this.value;revision++;directorStatus()"',
    ) +
    field(
      'Reset clock to seconds',
      'gameTime',
      score.initial ?? 600,
      'number',
      'required min="0" max="5999"',
    ) +
    row(
      '<button id="gameToggle" onclick="toggleClock()"></button>',
      btn(
        'Reset clock',
        'resetGameClock()',
      ),
      btn(
        score.live ? 'Clear scoreboard' : 'Take to Program',
        'score.live=!score.live;revision++;directorPanel(1)',
        score.live ? 'danger' : 'blue',
      ),
    ) +
    '<p>Edits update immediately on all outputs following Program when the scoreboard is on air.</p>'
  )
}
async function resetGameClock() {
  if (!$('gameTime').reportValidity()) return
  const next = +$('gameTime').value
  if (
    (score.until || score.shotEnd || score.remaining !== score.initial) &&
    !(await askConfirm('Reset the game clock and clear the shot clock?', {
      title: 'Reset clock',
      confirmText: 'Reset',
      danger: true,
    }))
  )
    return
  score.shotEnd = null
  score.until = 0
  score.initial = score.remaining = next
  revision++
  directorStatus()
}
function directorStatus() {
  if (score.until && gameSeconds() === 0) {
    score.until = score.remaining = 0
    revision++
  }
  if (score.live && (score.last !== Math.ceil(gameSeconds()) || score.lastShot !== shotSeconds())) {
    score.lastShot = shotSeconds()
    score.last = Math.ceil(gameSeconds())
    revision++
  }
  if ($('scoreDemo')) {
    refreshSports()
    const c = $('scoreDemo').getContext('2d')
    c.clearRect(0, 0, 690, 80)
    paintScore(c, 690, 420)
    $('gameToggle').textContent = score.until ? 'Pause' : 'Start'
  }
  const f = replay.frames
  if ($('replayRead')) {
    refreshReplayViews()
    refreshReplayPosition()
  }
  if ($('replayRead'))
    $('replayRead').textContent = replay.play
      ? (replay.play.paused != null ? 'Paused on air' : 'On air · Replay') +
        ' · ' +
        (replay.play.frames[replay.play.index].available[replay.play.angle]
          ? replay.play.names[replay.play.angle]
          : 'Program fallback')
      : replay.armed
        ? 'Buffered · ' +
          (f.length ? (f.at(-1).time - f[0].time) / 1000 : 0).toFixed(1) +
          ' s'
        : 'Buffer off'
  if ($('replayRead') && replay.play?.reel) {
    const p = replay.play
    $('replayRead').textContent += ' · ' + (p.part+1) + ' / ' + p.reel.length + ' · ' + p.reel[p.part].title
  }
  $('liveTools').classList.toggle('danger', !!(replay.play || score.live))
}
setInterval(directorStatus, 200)

// Two or more columns, optional title/subtitle header. Reject broken partial writes.
function titleRows(text) {
  const rows = []
  let fields = [],
    value = '',
    quoted = false,
    closed = false
  text = text.replace(/^\uFEFF/, '') + '\n'
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch !== '"') value += ch
      else if (text[i + 1] === '"') {
        value += '"'
        i++
      } else {
        quoted = false
        closed = true
      }
    } else if (ch === ',' || ch === '\n' || ch === '\r') {
      fields.push(value.trim())
      value = ''
      closed = false
      if (ch === ',') continue
      if (fields.some(Boolean)) {
        if (!fields[0] || rows.length >= 2001)
          throw Error()
        rows.push(fields.slice(0, 2))
      }
      fields = []
    } else if (closed) throw Error()
    else if (ch === '"' && !value) quoted = true
    else value += ch
  }
  if (rows[0]?.join(',').toLowerCase() === 'title,subtitle') rows.shift()
  if (quoted || !rows.length) throw Error()
  return rows
}
async function readTitles(file) {
  if (file.size > 512 * 1024) throw Error()
  return titleRows(await file.text())
}
async function importTitles(file, handle) {
  const previous = csvTitles
  try {
    const rows = await readTitles(file)
    if (previous !== csvTitles) return
    csvTitles = { rows, handle, index: 0 }
    if ($('titleFile')) directorPanel(2)
  } catch {
    toast('Choose a valid two-column CSV up to 512 KB')
  }
}
async function pickTitles() {
  const state = csvTitles
  try {
    const [handle] = await showOpenFilePicker({
      types: [{ description: 'CSV', accept: { 'text/csv': ['.csv'] } }],
    })
    const file = await handle.getFile()
    if (state === csvTitles) await importTitles(file, handle)
  } catch (e) {
    if (e.name !== 'AbortError') $('titleFile')?.click()
  }
}
function takeTitle() {
  const [text, sub = ''] = csvTitles.rows[csvTitles.index]
  clearLayer(0)
  csvTitles.item = {
    entered: performance.now(),
    source: -1,
    text,
    sub,
    main: true,
    vertical: true,
    wall: true,
    color: '#327aff',
  }
  csvTitles.liveIndex = csvTitles.index
  onAir.set(0, csvTitles.item)
  revision++
  layerStatus()
  directorPanel(2)
}
async function refreshTitles() {
  const t = csvTitles
  if (!t.watch || t.busy || !t.handle || !t.item || t.item !== onAir.get(0))
    return
  t.busy = true
  const item = t.item
  try {
    const rows = await readTitles(await t.handle.getFile())
    if (t !== csvTitles || !t.watch || item !== onAir.get(0)) return
    if (!rows[t.liveIndex]) throw Error()
    const [text, sub = ''] = rows[t.liveIndex]
    if (JSON.stringify(rows) !== JSON.stringify(t.rows)) {
      t.rows = rows
      t.index = Math.min(t.index, rows.length - 1)
      Object.assign(item, { text, sub })
      revision++
      if ($('titleFile')) directorPanel(2)
    }
  } catch {
    if (t === csvTitles && item === onAir.get(0)) {
      t.watch = false
      if ($('titleFile')) directorPanel(2)
      toast('CSV watch paused. Last valid title retained.')
    }
  } finally {
    t.busy = false
  }
}
setInterval(refreshTitles, 1000)
function titlePanel() {
  const t = csvTitles
  return (
    '<p>Load UTF-8 CSV with title and subtitle columns. Take replaces the lower third on every destination. Watch follows the on-air row number every second.</p><input hidden type="file" id="titleFile" accept=".csv" onchange="if(this.files.length)importTitles(this.files[0])">' +
    row(
      btn('Import CSV', "$('titleFile').click()"),
      window.showOpenFilePicker ? btn('Connect local CSV', 'pickTitles()') : '',
    ) +
    (t.rows.length
      ? select(
          'Preview row',
          'titleIndex',
          t.rows.map(([a, b], i) => i + 1 + ' · ' + a + (b ? ' — ' + b : '')),
          t.index,
          'onchange="csvTitles.index=+this.value"',
        ) +
        (t.handle
          ? check('Watch live row', 'watchTitles', t.watch).replace(
              '<input',
              '<input onchange="csvTitles.watch=this.checked"',
            )
          : '') +
        row(
          btn('Take lower third', 'takeTitle()', 'blue'),
          btn('Clear lower third', 'clearLayer(0);directorPanel(2)'),
        )
      : '') +
    (t.item && onAir.get(0) === t.item
      ? '<div class="directorReadout">Live · ' +
        esc(t.item.text) +
        ' · ' +
        esc(t.item.sub) +
        '</div>'
      : '')
  )
}
function createGuest() {
  guestId = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  directorPanel(3)
}
function guestPanel() {
  const link = 'https://vdo.ninja/?push=' + guestId
  return (
    '<p>VDO.Ninja is a third-party video service. Anyone with the ID may access this feed. Share privately. Generating a new link does not revoke old links.</p>' +
    btn(guestId ? 'New invitation' : 'Create invitation', 'createGuest()') +
    (guestId
      ? field(
          'Guest link',
          'guestLink',
          link,
          'text',
          'readonly onclick="this.select()"',
        ) +
        row(
          btn('Copy link', 'copyGuest()'),
          btn('Open receiver', 'openReceiver()', 'blue'),
          btn('Capture receiver', 'capture(true)'),
        ) +
        '<p>Open the receiver in your browser, then capture its tab or window. Include tab audio if available. Use headphones and verify the mix before going live. Close the browser and guest sessions when finished.</p>'
      : '')
  )
}
async function copyGuest() {
  $('guestLink').select()
  try {
    await navigator.clipboard.writeText($('guestLink').value)
    toast('Invitation copied')
  } catch {
    toast('Press Ctrl+C to copy')
  }
}
function openReceiver() {
  if (!guestId) return
  if (native) post('guestView', guestId)
  else
    window.open(
      'https://vdo.ninja/?view=' + guestId + '&cleanoutput',
      '_blank',
      'noopener,noreferrer',
    )
}
function ptzTrack(i) {
  return media[i]?.srcObject?.getVideoTracks()[0]
}
function cameraPanel() {
  let html = ''
  media.forEach((m, i) => {
    const track = ptzTrack(i)
    if (!track || track.readyState === 'ended') return
    const caps = track.getCapabilities?.() || {},
      current = track.getSettings()
    const keys = ['pan', 'tilt', 'zoom'].filter(
      (k) => caps[k]?.max > caps[k]?.min,
    )
    if (!keys.length) return
    html +=
      '<strong>' +
      esc(track.label) +
      '</strong>' +
      keys
        .map((k) =>
          field(
            k,
            'axis' + i + k,
            current[k],
            'range',
            'min="' +
              caps[k].min +
              '" max="' +
              caps[k].max +
              '" step="' +
              (caps[k].step || 'any') +
              '" onchange="moveCamera(' +
              i +
              ',{' +
              k +
              ':+this.value})"',
          ),
        )
        .join('') +
      row(
        ...[1, 2, 3, 4, 5, 6].flatMap((n) => {
          const saved = !!cameraPresets.get(ptzTrack(i))?.[n]
          return [
            btn((saved ? '● ' : '') + 'Set ' + n, 'cameraPreset(' + i + ',' + n + ',true)'),
            btn('Go ' + n, 'cameraPreset(' + i + ',' + n + ',false)', saved ? 'blue' : ''),
          ]
        }),
      )
  })
  return (
    html ||
    '<p>Choose PTZ camera in Add source and grant camera movement access. Controls appear for active cameras that expose pan, tilt or zoom through the browser. Presets last until disconnect.</p>'
  )
}
async function moveCamera(i, values) {
  try {
    await ptzTrack(i).applyConstraints({ advanced: [values] })
    const actual = ptzTrack(i).getSettings()
    for (const k in values) {
      if ($('axis' + i + k)) $('axis' + i + k).value = actual[k]
      if (Math.abs((actual[k] ?? NaN) - values[k]) > 0.05)
        return toast('Camera did not confirm position')
    }
  } catch {
    toast('Camera movement unavailable')
  }
}
async function cameraPreset(i, n, save) {
  const track = ptzTrack(i)
  if (!track) return toast('Camera disconnected')
  const presets = cameraPresets.get(track) || {}
  if (save) {
    if (
      presets[n] &&
      !(await askConfirm('Overwrite camera preset ' + n + '?', {
        title: 'Overwrite preset',
        confirmText: 'Overwrite',
      }))
    )
      return
    presets[n] = Object.fromEntries(
      Object.entries(track.getSettings()).filter(([k]) =>
        ['pan', 'tilt', 'zoom'].includes(k),
      ),
    )
    cameraPresets.set(track, presets)
    toast('Position stored')
    if ($('axis' + i + 'pan') || $('axis' + i + 'tilt') || $('axis' + i + 'zoom'))
      directorPanel(4)
  } else if (presets[n]) return moveCamera(i, presets[n])
  else toast('Set this position first')
}
const directorActions = [
  ['Cut', () => take('Cut')],
  ['Fade', () => take('Fade')],
  ['Play replay', playReplay],
  ['Return live', returnLive],
  ['Home +1', () => changeScore(0, 1)],
  ['Away +1', () => changeScore(1, 1)],
  ['Run or pause clock', toggleClock],
  [
    'Clear scoreboard',
    () => {
      score.live = false
      revision++
      if ($('scoreDemo')) directorPanel(1)
    },
  ],
]
window.addEventListener(
  'keydown',
  (e) => {
    if (
      !e.ctrlKey ||
      !e.shiftKey ||
      e.altKey ||
      e.repeat ||
      $('panel').open ||
      $('confirmDialog')?.open ||
      e.target.closest?.('input,select,textarea,[contenteditable]') ||
      !/^Digit[1-8]$/.test(e.code)
    )
      return
    e.preventDefault()
    e.stopImmediatePropagation()
    directorActions[+e.code.slice(-1) - 1][1]()
  },
  true,
)
function midiAction({ data: [status, note, velocity] }) {
  if ((status & 240) === 144 && velocity) directorActions[note - 36]?.[1]()
}
let midiAccess
async function connectMidi() {
  const session = score
  try {
    midiAccess = await navigator.requestMIDIAccess({ sysex: false })
    if (score === session && $('midiConnect')) directorPanel(5)
  } catch {
    toast('MIDI unavailable or permission denied')
  }
}
function selectMidi(id) {
  if (midiPort) midiPort.onmidimessage = null
  midiPort = midiAccess.inputs.get(id)
  if (midiPort) midiPort.onmidimessage = midiAction
}
function controlPanel() {
  return (
    '<p>Assign Stream Deck hotkeys while Omega Cast has focus. MIDI accepts note-on messages on any channel, even in the background.</p><button id="midiConnect" onclick="connectMidi()">Scan MIDI inputs</button>' +
    (midiAccess
      ? '<label>Input<select onchange="selectMidi(this.value)"><option value="">Off</option>' +
        Array.from(
          midiAccess.inputs.values(),
          (p) =>
            '<option value="' +
            esc(p.id) +
            '" ' +
            (p === midiPort ? 'selected' : '') +
            '>' +
            esc(p.name) +
            '</option>',
        ).join('') +
        '</select></label>'
      : '') +
    directorActions
      .map(([name], i) =>
        row(
          '<strong>' +
            name +
            '</strong><span class="grow"></span>Ctrl + Shift + ' +
            (i + 1) +
            '　·　Note ' +
            (36 + i),
        ),
      )
      .join('')
  )
}
function voiceShelves(input) {
  bass = ctx.createBiquadFilter()
  bass.type = 'lowshelf'
  bass.frequency.value = 160
  treble = ctx.createBiquadFilter()
  treble.type = 'highshelf'
  treble.frequency.value = 5500
  return input.connect(bass).connect(treble)
}
function voicePanel() {
  return (
    '<p>Microphone channel · Use Audio settings to enable compression with a ratio above 1.</p>' +
    [
      ['Bass at 160 Hz (dB)', bass.gain.value, -12, 12, 'bass.gain', 1],
      ['Treble at 5.5 kHz (dB)', treble.gain.value, -12, 12, 'treble.gain', 1],
      [
        'Attack (ms)',
        Math.round(voiceCompressor.attack.value * 1000),
        1,
        1000,
        'voiceCompressor.attack',
        1000,
      ],
      [
        'Release (ms)',
        Math.round(voiceCompressor.release.value * 1000),
        1,
        1000,
        'voiceCompressor.release',
        1000,
      ],
    ]
      .map(([name, value, min, max, path, scale], i) =>
        field(
          name,
          'voiceTool' + i,
          value,
          'number',
          'required min="' +
            min +
            '" max="' +
            max +
            '" onchange="if(this.reportValidity())' +
            path +
            '.value=this.value/' +
            scale +
            '"',
        ),
      )
      .join('') +
    btn(
      'Reset these controls',
      'bass.gain.value=treble.gain.value=0;voiceCompressor.attack.value=.005;voiceCompressor.release.value=.16;directorPanel(6)',
    )
  )
}
