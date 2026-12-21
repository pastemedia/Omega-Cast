'use strict'

// Locks belong to display slots. A reconnect must not release a room blackout.
const roomLocks = [false, false]
let restoreRequest = null
function roomPort(i) {
  return i ? wallB.header : outputBuffer?.header
}
function roomConnected(i) {
  return !!(i ? wallB.buffer : wallWindow)
}
function blackoutRoom() {
  restoreRequest = null
  for (const i of [0, 1]) {
    if (!roomConnected(i) && !(i ? wallB.pending : connecting)) continue
    roomLocks[i] = true
    const h = roomPort(i)
    if (h) h[3] = 1
  }
  if (roomLocks[0]) setMode('Blackout')
  if (roomLocks[1]) setSecond('Blackout')
  refreshRecovery()
  toast(roomLocks.some(Boolean)
    ? 'Audience blackout locked · open Recovery to restore each wall'
    : 'No audience walls connected')
}
function audienceRecoveryPanel() {
  restoreRequest = null
  modal('Audience recovery',
    btn('Black out audience walls', 'blackoutRoom()', 'danger') +
    '<p>Ctrl+Shift+B while Studio has focus. Stage, Program, audio, recordings and streams continue. Check each physical screen before restoring.</p>' +
    [0,1].map(i => '<div class="signalCard"><div class="row"><strong>Wall ' +
      (i ? 'B' : 'A') + '</strong><span class="grow"></span>' +
      '<button id="armWall' + i + '" onclick="armWall(' + i + ')">Prepare Live</button>' +
      '</div><p id="roomState' + i + '"></p></div>').join('') +
    '<div id="restoreActions" hidden><p id="restoreHint" aria-live="polite"></p>' +
    btn('Cancel', 'cancelRestore()') + btn('Restore selected wall', 'restoreWall()', 'blue') +
    '</div><p id="stageState"></p><p id="continuity"></p>' +
    row(btn('Output timing','timingPanel()'),btn('Broadcast monitor','monitorPanel()')))
  refreshRecovery()
}
function cancelRestore() {
  restoreRequest = null
  refreshRecovery()
}
function armWall(i) {
  const h = roomPort(i)
  if (!roomConnected(i) || h?.[9] === 5) return
  restoreRequest = { i, h, window: wallWindow, reason: h?.[9], presents: h?.[13],
    until: performance.now() + 8000 }
  refreshRecovery()
}
function restoreReady(r) {
  if (!r || r.h !== roomPort(r.i)) return false
  const now = performance.now()
  if (r.h && r.h[13] !== r.presents) {
    r.presents = r.h[13]
    r.advanced = now
  }
  return now < r.until && roomConnected(r.i) &&
    r.h === roomPort(r.i) && (r.i || r.window === wallWindow) &&
    r.reason === r.h?.[9] && r.reason !== 5 &&
    (!r.h || (!r.h[0] && now - r.advanced < 750))
}
function restoreWall() {
  const r = restoreRequest
  if (!$('panel').open || !$('restoreActions') || !restoreReady(r)) return cancelRestore()
  restoreRequest = null
  roomLocks[r.i] = false
  if (r.i) setSecond('Live')
  else setMode('Live')
  refreshRecovery()
}
function refreshRecovery() {
  const locked = roomLocks.some(Boolean)
  $('roomRecovery').classList.toggle('danger', locked)
  if (!$('panel').open || !$('restoreActions')) { restoreRequest = null; return }
  for (const i of [0,1]) {
    const h = roomPort(i), connected = roomConnected(i)
    const reason = blackoutReason(h)
    const mode = i ? wallB.mode : wallMode
    $('roomState' + i).textContent = [
      connected ? mode : 'Disconnected',
      roomLocks[i] ? 'Locked' : '', reason,
      connected && h ? ((i ? wallB : stats).hotkey ? 'Global shortcut ready' : 'Global shortcut unavailable') : '',
    ].filter(Boolean).join(' · ')
    $('armWall' + i).disabled = !connected || h?.[9] === 5 ||
      (mode !== 'Blackout' && !roomLocks[i] && !reason)
  }
  const r = restoreRequest
  if (r && (performance.now() >= r.until || r.h !== roomPort(r.i) ||
      !roomConnected(r.i) || r.reason !== r.h?.[9])) restoreRequest = null
  $('restoreActions').hidden = !restoreRequest
  if (restoreRequest) {
    $('restoreActions').querySelector('.blue').disabled = !restoreReady(r)
    $('restoreHint').textContent = 'Wall ' + (r.i ? 'B' : 'A') +
      (restoreReady(r) ? ' · Confirm Live within ' + Math.ceil((r.until - performance.now()) / 1000) + 's' : ' · Waiting for display refresh')
  }
  $('stageState').textContent = 'Stage · ' + (!confidence.buffer ? 'Disconnected'
    : blackoutReason(confidence.header) || (confidence.blank ? 'Blank' : 'Live'))
  const jobs = [...active.values()]
  $('continuity').textContent = 'Program recording · ' +
    (active.get('record')?.stopping ? 'Saving' : active.has('record') ? 'Active' : 'Off') +
    ' · ' + jobs.filter(j => j.policy && !j.retry && !j.stopping).length +
    ' stream jobs · ' + jobs.filter(j => j.retry).length + ' retrying'
}
setInterval(refreshRecovery, 250)
