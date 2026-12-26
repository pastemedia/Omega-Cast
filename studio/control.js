'use strict'
let multiview = false,
  scenePage = 0,
  bankSize = 8,
  editing
function toggleMultiview() {
  multiview = !multiview
  scenePage = Math.floor(P.preview / bankSize)
  render()
}
function sourceReady(i) {
  if (hardwareMissing(i)) return false
  if (
    inputSrt &&
    inputSrt.i === i &&
    (!inputSrt.last || Date.now() - inputSrt.last > 2000)
  )
    return false
  const m = media[i]
  if (!m) return false
  if (m instanceof HTMLImageElement) return m.complete && m.naturalWidth > 0
  if (m.srcObject && !m.srcObject.active) return false
  return !m.error && m.readyState >= 2
}
function missing(index) {
  const s = P.scenes[index]
  if (!s) return 'No scene'
  const ids = [s.src, s.bg, s.pip]
  for (const i of [s.src, s.pip]) {
    const look = cameraLook(P.sources[i]?.look)
    if (
      look?.key &&
      look.backdrop >= 0 &&
      !(
        media[look.backdrop] instanceof HTMLImageElement &&
        sourceReady(look.backdrop)
      )
    )
      return 'Camera background'
  }
  const id = ids.find((i) => i >= 0 && !sourceReady(i))
  return id === undefined ? '' : P.sources[id]?.name || 'Missing layer'
}
function canTake(index, withRoutes = false) {
  const s = P.scenes[index]
  const ids = [index]
  if (withRoutes && s)
    for (const k of ['wall', 'wallB', 'vertical']) if (s[k] >= 0) ids.push(s[k])
  for (const i of ids) {
    const problem = missing(i)
    if (problem) {
      toast('Take blocked · ' + problem + ' is unavailable. Check Media.')
      return false
    }
  }
  return true
}
function protectScene() {
  if (transition) return toast('Wait for the transition to finish')
  editing = P.scenes[P.preview]
  return true
}
function applyPreview(change) {
  if (transition || editing !== P.scenes[P.preview]) {
    home()
    toast('Preview changed. Reopen the editor to edit the current scene.')
    return false
  }
  const updated = { ...editing, ...change }
  const shared = [P.program, P.wall, P.wallB, P.vertical].includes(P.preview)
  if (shared) {
    updated.name += ' · Edit'
    P.preview = P.scenes.push(updated) - 1
  } else P.scenes[P.preview] = updated
  home()
  render()
  if (shared) toast('Saved as a preview copy. Take it when ready.')
  return true
}
function pageScenes(step) {
  scenePage += step
  renderBoard()
  icons()
}
function renderBoard() {
  document.body.classList.toggle('multi', multiview)
  $('multiToggle').classList.toggle('tab', multiview)
  $('multiToggle').setAttribute('aria-pressed', String(multiview))
  $('studioTab').classList.toggle('tab', !multiview)
  if (!multiview) return
  const pages = Math.max(1, Math.ceil(P.scenes.length / bankSize))
  scenePage = Math.max(0, Math.min(scenePage, pages - 1))
  $('findProgram').disabled = Math.floor(P.program / bankSize) === scenePage
  $('pageNum').textContent = scenePage + 1 + ' / ' + pages
  $('backPage').disabled = !scenePage
  $('forwardPage').disabled = scenePage === pages - 1
  $('tiles').innerHTML =
    P.scenes
      .slice(scenePage * bankSize, scenePage * bankSize + bankSize)
      .map((scene, n) => {
        const i = scenePage * bankSize + n
        return (
          '<button class="tile ' +
          (i === P.program
            ? 'programTile'
            : i === P.preview
              ? 'previewTile'
              : '') +
          '" onclick="cue(' +
          i +
          ')"><canvas width="480" height="270" id="tile' +
          i +
          '"></canvas><div><kbd>' +
          (n + 1) +
          '</kbd><span>' +
          esc(scene.name) +
          '</span><small id="state' +
          i +
          '"></small></div></button>'
        )
      })
      .join('') || btn('Add source', 'addSource()')
  const free = bankSize - $('tiles').children.length
  $('cueHint').hidden = free < 2
  $('miniLevels').innerHTML = free >= 2 ? '' : labels.map((name,i) =>
    '<div title="' + name + '"><small>' + ['Mic','Media','Screen','Mix'][i] +
    '</small><div class="meter"><div id="level' + i + '"></div></div></div>').join('')
  boardSignals()
  if (free >= 2) {
    $('tiles').insertAdjacentHTML(
      'beforeend',
      '<div class="booth"><h2>' +
        icon('radio') +
        'Destinations</h2><div id="signals"></div></div><div class="booth"><h2>' +
        icon('audio-lines') +
        'Audio levels</h2>' +
        labels
          .map(
            (name, i) =>
              '<div class="level"><small>' +
              name +
              '</small><div class="meter"><div id="level' +
              i +
              '"></div></div><button aria-label="Mute ' +
              name +
              ' in multiview" onclick="mute(' +
              i +
              ')" id="boardMute' +
              i +
              '"></button></div>',
          )
          .join('') +
        '</div>',
    )
    boardAudio()
  }
  boardLabels()
}
function boardAudio() {
  for (let i = 0; i < 4; i++) {
    const el = $('boardMute' + i)
    if (!el) continue
    const muted = !!channels[i]?.muted
    el.classList.toggle('danger', muted)
    el.innerHTML = icon(muted ? 'volume-x' : 'volume-2')
    el.setAttribute('aria-pressed', String(muted))
  }
}
function boardLabels() {
  if (!multiview) return
  if ($('signals'))
    $('signals').innerHTML = targets
      .map(
        (t, i) =>
          '<button onclick="destinationDialog(' +
          i +
          ')">' +
          icon(['youtube', 'facebook', 'instagram', 'radio'][i]) +
          esc(t.name) +
          '<span class="grow"></span><small class="' +
          (t.status === 'Sending' ? 'pv' : t.status === 'Failed' ? 'pg' : '') +
          '">' +
          esc(t.status) +
          '</small></button>',
      )
      .join('')
  $('nextTitle').textContent = P.scenes[nextIndex()]?.name || 'End of show'
  const name = (n) => (n === -1 ? 'Program' : P.scenes[n]?.name || 'Empty')
  $('ledLabel').textContent =
    (wallWindow ? wallMode : (wallMode !== 'Live' ? 'Disconnected · ' + wallMode : 'Disconnected')) + ' · ' + name(P.wall)
  $('portraitLabel').textContent = name(P.vertical)
  $('ledBlack').classList.toggle('danger', wallMode === 'Blackout')
  $('ledHold').classList.toggle('tab', wallMode === 'Hold')
  $('ledHold').disabled = false
  $('ledBlack').disabled = false
  $('ledResume').disabled = wallMode === 'Live'
}
function boardSignals() {
  if (!multiview) return
  const sending = targets.filter(t => t.status === 'Sending').length
  const failed = targets.filter(t => t.status === 'Failed').length
  const label = sending + ' sending' + (failed ? ' · ' + failed + ' failed' : '') +
    (active.has('record') ? ' · REC' : '')
  const button = $('boardSignals')
  if (button.textContent !== label) button.textContent = label
  button.classList.toggle('danger', !!failed)
}
function boardFrames() {
  if (!multiview) return
  for (
    let i = scenePage * bankSize;
    i < Math.min(P.scenes.length, scenePage * bankSize + bankSize);
    i++
  ) {
    const canvas = $('tile' + i)
    if (!canvas) continue
    draw(canvas, P.scenes[i])
    const state = $('state' + i)
    const offline = missing(i)
    const label = [
      offline && 'Offline', i === P.program && 'PGM', i === P.preview && 'PVW',
      i === P.wall && 'A', i === P.wallB && 'B', i === P.vertical && '9:16',
    ].filter(Boolean).join(' · ')
    if (state.textContent !== label) state.textContent = label
    state.className = offline ? 'offline' : ''
  }
  for (const [src, id] of [
    [led, 'ledView'],
    [portrait, 'verticalView'],
  ]) {
    const dest = $(id)
    dest.style.aspectRatio = src.width + '/' + src.height
    dest.getContext('2d').drawImage(src, 0, 0, dest.width, dest.height)
  }
}
const actions = [
  ['Multiview', 'M', toggleMultiview],
  ['Next cue', 'N', () => stepCue(1)],
  ['Previous cue', 'P', () => stepCue(-1)],
  ['Hold LED', 'H', () => setMode('Hold')],
  ['Resume LED', 'L', () => setMode('Live')],
  ['Mute master', 'A', () => mute(3)],
  ['Fade to black', 'B', black],
  ['Preflight', 'F', () => preflight()],
  ['Camera Studio', 'Off', () => cameraBank()],
  ['Previous ready shot', 'Off', () => stepBank(-1), 'bank'],
  ['Next ready shot', 'Off', () => stepBank(1), 'bank'],
  ['Cut preview', 'Off', () => take('Cut'), 'bank'],
  ['Auto transition', 'Off', () => take(), 'bank'],
  ['Replay panel', 'Off', () => directorPanel()],
  ['Play replay on Program', 'Off', () => playReplay(), 'replay'],
  ['Pause or resume replay', 'Off', () => toggleReplayPause(), 'replay'],
  ['Previous replay frame', 'Off', () => stepReplay(-1), 'replay'],
  ['Next replay frame', 'Off', () => stepReplay(1), 'replay'],
  ['Next replay angle', 'Off', () => nextReplayAngle(), 'replay'],
  ['Return live', 'Off', () => { if (replay.play || hd.player?.air) returnLive() }, 'replay'],
]

const letters = ['Off', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']
const defaults = actions.map((a) => a[1])
let shortcuts = defaults
try {
  const keys = JSON.parse(localStorage.castShortcuts)
  if (
    Array.isArray(keys) &&
    keys.length >= 8 && keys.length <= actions.length &&
    new Set(keys.filter(k => k !== 'Off')).size === keys.filter(k => k !== 'Off').length &&
    keys.every((k) => letters.includes(k))
  )
    shortcuts = keys.concat(defaults.slice(keys.length))
} catch {}
function keyPanel(reset = false) {
  modal(
    'Keyboard shortcuts',
    '<p>Keys 1–8 select sources in Studio or tiles in Multiview. Enter cuts and Space transitions (outside buttons and inputs). Ctrl+Shift+B blacks out audience walls. Camera and replay controls also work in their own panels. New assignments are optional.</p><div class="keyGrid">' +
      actions
        .map(([name], i) =>
          select(
            name,
            'shortcut' + i,
            letters,
            letters.indexOf((reset ? defaults : shortcuts)[i]),
          ),
        )
        .join('') +
      '</div><div class="row">' +
      btn('Restore defaults', 'keyPanel(true)') +
      btn('Save shortcuts', 'saveKeys()', 'blue') +
      '</div>',
  )
}
function saveKeys() {
  const next = actions.map((_, i) => letters[+$('shortcut' + i).value])
  const used = next.filter((k) => k !== 'Off')
  if (new Set(used).size !== used.length)
    return toast('Each letter can have only one action.')
  shortcuts = next
  try {
    localStorage.castShortcuts = JSON.stringify(next)
    toast('Keyboard shortcuts saved on this PC')
  } catch {
    toast('Storage full — shortcuts applied for this session only')
  }
  home()
}

function panelShortcut(e) {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat || e.isComposing ||
      e.target?.matches?.('input:not([type=checkbox]),select,textarea,[contenteditable]')) return
  const scope = $('bankReady') ? 'bank' : $('replayRead') ? 'replay' : null
  if (!scope) return
  if (scope === 'bank' && /^[1-6]$/.test(e.key)) {
    const tile = document.querySelectorAll('[data-angle]')[Number(e.key) - 1]
    if (tile) {
      e.preventDefault()
      bankCue(+tile.dataset.angle, true)
    }
    return
  }
  const action = actions[shortcuts.indexOf(e.key.toUpperCase())]
  if (action?.[3] === scope) {
    e.preventDefault()
    action[2]()
  }
}
