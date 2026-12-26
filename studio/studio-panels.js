'use strict'

function floatingTools() {
  modal('Studio panels', '<p>Move these windows to a spare operator display. Close a window to return to the main controls.</p>' +
    row(btn('Detach mixer', 'detachStudio(0)'), btn('Detach scene cues', 'detachStudio(1)'),
      btn('Mix snapshots', 'snapshotDesk()', 'blue')))
}
const panelSession = crypto.randomUUID()
const panelKinds = ['mixer', 'scenes']
const readOnlyPanels = new Set(['Preflight', 'Broadcast monitor', 'Performance', 'Show runner', 'Diagnostics'])
const panelLocked = () =>
  ($('confirmDialog')?.open || ($('panel').open && !readOnlyPanels.has(panelKind)))
const panelLinks = panelKinds.map((kind, index) => {
  const link = new BroadcastChannel(panelSession + kind)
  let lastSeen = 0, sentRevision = -1
  function publish() {
    if (performance.now() - lastSeen > 3500 || !lastSeen) return
    if (panelLocked()) return link.postMessage({ locked: true, light: !!P.light })
    if (!index) {
      resume()
      link.postMessage({ light: !!P.light, tracks: channels.map((c,i) => ({
        label: labels[i], muted: !!c.muted, level: c.value,
        meter: $('meter' + i)?.style.clipPath || 'inset(100%)',
      })) })
    } else {
      const names = sentRevision === revision ? null : P.scenes.map(s=>s.name)
      link.postMessage({ light: !!P.light, names, revision, program: P.program, preview: P.preview })
      sentRevision = revision
    }
  }
  link.onmessage = ({data}) => {
    if (data?.action === 'hello') {
      lastSeen = performance.now()
      if (data.initial) sentRevision = -1
      publish()
      return
    }
    if (!data || !Number.isInteger(data.i) || data.i < 0 ||
        panelLocked() || !lastSeen || performance.now() - lastSeen > 3500) return
    const i = data.i
    if (index === 1) {
      if (data.action !== 'cue' || data.revision !== revision || !P.scenes[i] || transition) return
      // Always preview, even when the main shelf uses direct cuts.
      stopCycle()
      P.preview = i
      render()
    } else if (i < channels.length) {
      if (data.action === 'level' && Number.isFinite(data.value) && data.value >= 0 && data.value <= 1.5)
        volume(i, data.value)
      if (data.action === 'mute' && typeof data.value === 'boolean' && !!channels[i].muted !== data.value)
        mute(i)
    }
    publish()
  }
  setInterval(publish, index ? 300 : 125)
  return publish
})
function detachStudio(i) {
  home()
  if (!native) return toast('Detached panels require the Windows studio')
  post('studioPanel', panelKinds[i], {session:panelSession})
}

// Snapshots only automate post-route trim and pan. No route, mute or master changes.
let previousMix = null
function captureMix() {
  resume()
  return mixes.map(m => m.stems.map(s => [s.trim.gain.value, s.pan.pan.value]))
}
function usableMix(data) {
  return Array.isArray(data) && mixes.length > 0 && data.length === mixes.length && data.every((bus,i) =>
    Array.isArray(bus) && bus.length === mixes[i].stems.length &&
    bus.every(pair => Array.isArray(pair) && pair.length === 2 &&
      Number.isFinite(pair[0]) && pair[0] >= 0 && pair[0] <= 1.201 &&
      Number.isFinite(pair[1]) && Math.abs(pair[1]) <= 1))
}
function snapshotDesk() {
  resume()
  modal('Mix snapshots', '<p>Save levels and stereo pan for all 15 sends in this show. Recall fades over 250 ms. Routing, mutes, master and processing stay unchanged.</p>' +
    ['A','B'].map(key => {
      const saved = usableMix(P['mix' + key])
      return '<div class="row"><strong>Mix ' + key + '</strong><span class="grow"></span>' +
        btn(saved ? 'Replace ' + key : 'Save ' + key, "saveMix('" + key + "')") +
        (saved ? btn('Recall ' + key, "recallMix('" + key + "')", 'blue') : '') + '</div>'
    }).join('') + (previousMix ? btn('Undo recall', 'recallMix()') : '') +
    btn('Audio Studio', 'audioDesk()'))
}
async function saveMix(key) {
  resume()
  if (P['mix'+key] && !(await askConfirm('Replace mix ' + key + '?', { title: 'Save mix snapshot', confirmText: 'Replace' }))) return
  P['mix'+key] = captureMix()
  save()
  snapshotDesk()
}
async function recallMix(key) {
  resume()
  const next = key ? P['mix'+key] : previousMix
  if (!usableMix(next)) return
  if (!(await askConfirm('Change live send levels and pan on all five buses?', { title: 'Recall mix snapshot', confirmText: 'Recall' }))) return
  previousMix = key ? captureMix() : null
  const now = ctx.currentTime
  mixes.forEach((bus,i) => bus.stems.forEach((s,j) => {
    for (const [n,param] of [s.trim.gain,s.pan.pan].entries()) {
      const current = param.value
      param.cancelScheduledValues(0)
      param.setValueAtTime(current, now)
      param.linearRampToValueAtTime(next[i][j][n], now + .25)
    }
  }))
  snapshotDesk()
}
