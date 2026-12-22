'use strict'

// Keep recovery settings and alternate credentials out of project files.
const retryDelays = [3000, 6000, 12000]
const segmentMinutes = [0, 1, 5, 15, 30, 60]
let segmentChoice = 0
function serverHost(url) {
  try {
    const u = new URL(url)
    return ['rtmp:', 'rtmps:'].includes(u.protocol) &&
      !u.username &&
      !u.password &&
      !u.hash &&
      u.hostname
      ? u.host
      : ''
  } catch {
    return ''
  }
}
function endpointLabel(t) {
  if (t.srt) return 'SRT ' + t.srt.host + ':' + t.srt.port
  return (
    t.name +
    ' (' +
    serverHost(t.url) +
    ')' +
    (t.backup ? ' → backup ' + serverHost(t.backup.url) : '')
  )
}
function delayField(t) {
  return field('Audio delay (ms) · session only', 'streamDelay',
    t.audioDelayMs ?? 0, 'number', 'min="0" max="1000" step="1"') +
    '<p>If sound arrives before the picture, delay this destination by 0–1000 ms. Check with a clap at the receiver.</p>'
}
function readStreamDelay() {
  const ms = $('streamDelay').valueAsNumber
  if (Number.isInteger(ms) && ms >= 0 && ms <= 1000) return ms
  toast('Enter a whole audio delay from 0 to 1000 ms')
  return null
}
function streamMix(t) {
  return (t.audioBus === 4 ? 'Live B' : 'Live A') + ' · ' + (t.audioDelayMs ?? 0) + ' ms'
}
// Compare only in memory. Report the slot names without disclosing either key.
function duplicateRoute(list) {
  const seen = new Map()
  for (const t of list) {
    if (t.srt) continue
    for (const route of [t, t.backup]) {
      if (!route?.key || !route.url) continue
      let server
      try { server = new URL(route.url).href.replace(/\/$/, '') }
      catch { continue }
      const identity = JSON.stringify([server, route.key])
      if (seen.has(identity)) return seen.get(identity) + ' and ' + t.name
      seen.set(identity, t.name)
    }
  }
  return ''
}
function reliabilityPanel() {
  const list = targets.filter((t) => t.srt || (t.url && t.key))
  const conflict = duplicateRoute(list)
  const estimate =
    Math.ceil((list.reduce((sum, t) => sum + t.rate + 160, 0) * 1.25) / 100) /
    10
  const checks = [
    [
      'Network link',
      navigator.onLine ? 'Online · delivery unverified' : 'Offline',
    ],
    ['Destination check', conflict ? 'Duplicate route · ' + conflict
      : list.length ? list.length + ' configured · no duplicate routes' : 'No routes configured'],
    ['Program', missing(P.program) ? 'Source unavailable' : 'Sources ready'],
    [
      'Portrait',
      !list.some((t) => t.vertical)
        ? 'Unused'
        : missing(P.vertical < 0 ? P.program : P.vertical)
          ? 'Source unavailable'
          : 'Sources ready',
    ],
    [
      'Stream encoder',
      info.encoder ? profileName(streamProfile()) : 'FFmpeg unavailable',
    ],
    [
      'Upload estimate',
      list.length
        ? estimate + ' Mbps including 25% reserve'
        : 'No destinations configured',
    ],
    [
      'Record drive',
      Number.isFinite(info.free)
        ? (info.free / 1073741824).toFixed(1) +
          ' GB free' +
          (info.free < 536870912 ? ' · too low' : '')
        : 'Unknown',
    ],
    ...list.map((t) => [
      t.name,
      (t.srt
        ? 'SRT caller · ' + (t.srt.passphrase ? 'passphrase set' : 'unencrypted')
        : serverHost(t.url) + (t.backup ? ' · backup configured' : '')) +
        ' · ' + (t.vertical ? 'Portrait' : 'Landscape') + ' · ' + streamMix(t),
    ]),
  ]
  modal(
    'Broadcast readiness',
    checks
      .map(
        ([label, value]) =>
          '<label>' +
          esc(label) +
          '<strong>' +
          esc(value) +
          '</strong></label>',
      )
      .join('') +
      '<p>Estimate covers configured destinations and excludes backup duplication. Verify actual bandwidth, account access and reception in the platform dashboards. Stop cancels queued retries.</p>' +
      select(
        'Program recording',
        'segmentMode',
        segmentMinutes.map((n) =>
          n
            ? n + ' min MKV segments'
            : nativeProgram
              ? 'Native H.264 MKV'
              : directRecording
                ? 'Direct H.264 MKV + indexed copy'
                : 'WebM + MKV after stop',
        ),
        segmentChoice,
        active.has('record') || nativeProgram
          ? 'disabled'
          : 'onchange="segmentChoice=+this.value"',
      ) +
      '<p>Segment lengths follow video keyframes. Separate segments do not create a full WebM or support last-recording MP4 export. Recovery attempts a new MKV from a local WebM or MKV and leaves the original untouched.</p>' +
      row(
        btn(
          'Refresh',
          'post("info");reliabilityPanel()'.replaceAll('"', '&quot;'),
        ),
        btn('Destinations', 'broadcast()'),
        native
          ? btn('Recover recording', "post('recoverRecording')", 'blue')
          : '',
      ),
  )
}
function healthSignal(j) {
  if (j.networkDeadline)
    return 'Waiting for network · ' + Math.max(0, Math.ceil((j.networkDeadline - Date.now()) / 1000)) + 's left'
  if (j.retry)
    return (
      'Retry ' +
      j.attempt +
      ' of ' +
      retryDelays.length +
      ' in ' +
      Math.max(0, Math.ceil((j.retryAt - Date.now()) / 1000)) +
      's'
    )
  if (j.stopping) return 'Finalizing'
  if (j.bytes > 8000000) return 'Queue growing'
  if (j.pipeline && !targets[j.id]) return 'Native H.264 MKV'
  if (!targets[j.id])
    return j.segment
      ? 'MKV · ' + j.segment + ' min segments'
      : directRecording
        ? 'H.264 MKV'
        : 'Local file'
  if (!navigator.onLine) return 'Network offline'
  if (!j.reportTime) return 'Starting encoder'
  if (Date.now() - j.reportTime > 5500) return 'Progress stalled'
  if (j.stats?.speed > 0 && j.stats.speed < 0.9)
    return 'Encoder below real time'
  return 'Encoder reporting'
}
function nextEncoder(job) {
  if (!job.autoHardware || !job.policy || tested?.fps!==P.fps) return null
  const tried=job.policy.triedEncoders ??= new Set()
  tried.add(job.codec)
  return tested.ids.find(id=>!tried.has(id) &&
    (id==='cpu' || !tested.rates || tested.rates[id]>=P.fps))
}
function retryStream(job) {
  if (!job.policy || job.stopping || job.retry) return false
  const { id, policy } = job
  if (job.connectedAt && job.reportTime - job.connectedAt >= 60000)
    policy.attempt = 0
  const wait = retryDelays[policy.attempt]
  if (!wait) return false
  policy.attempt++
  if (policy.attempt >= 2 && policy.backup) policy.usingBackup = true
  // Keep the retry budget and endpoint schedule even when switching encoders.
  // A lost connection alone does not prove a hardware fault.
  const fallback = job.connectedAt && nextEncoder(job)
  if (fallback) {
    policy.softwareFallback = fallback==='cpu'
    toast('Stream interrupted · retrying this destination with '+profileName(fallback))
  }
  const pending = {
    id,
    retry: true,
    policy,
    codec: fallback || job.codec,
    attempt: policy.attempt,
    retryAt: Date.now() + wait,
  }
  active.set(id, pending)
  if (job.rec.state === 'recording') job.rec.stop()
  releasePictures(job)
  job.video?.stop()
  targets[id].status = policy.usingBackup ? 'Retrying backup' : 'Retrying'
  routes()
  pending.timer = setTimeout(() => resumeRetry(pending), wait)
  return true
}
// Only defer a scheduled retry. Do not interrupt working LAN streams or
// spend the remaining primary/backup attempts while Windows reports offline.
function retryNow(index) {
  const pending = active.get(String(index))
  if (pending?.networkDeadline) resumeRetry(pending, true)
  broadcast()
}
function resumeRetry(pending, manual = false) {
  const { id, policy } = pending
  if (active.get(id) !== pending) return
  clearTimeout(pending.timer)
  if (pending.networkDeadline && Date.now() >= pending.networkDeadline) {
    finish(id, true)
    toast('Network wait expired · restart the destination when connected')
    return
  }
  if (!manual && !navigator.onLine) {
    if (!pending.networkDeadline) {
      pending.networkDeadline = Date.now() + 120000
      targets[id].status = 'Waiting for network'
      routes()
    }
    pending.timer = setTimeout(() => resumeRetry(pending), 1000)
    return
  }
  active.delete(id)
  start(id, pending.codec, null, policy)
}
window.addEventListener('online', () => {
  for (const job of [...active.values()])
    if (job.networkDeadline) resumeRetry(job)
})
function newPolicy(t) {
  return {
    audioBus: t.audioBus ?? 0,
    audioDelayMs: t.audioDelayMs ?? 0,
    attempt: 0,
    usingBackup: false,
    backup: t.srt ? null : t.backup,
  }
}

// Keep the hot path proportional to visible cards. Rebuild the ordered list
// only when visibility changes, never while walking a frame budget.
const visibleTiles = new Set()
let tileSchedule = []
const thumbnailObserver = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!target.isConnected) continue
    target.offscreen = !isIntersecting
    if (isIntersecting) visibleTiles.add(target)
    else visibleTiles.delete(target)
  }
  tileSchedule = Array.from(visibleTiles)
})
function watchThumbnails() {
  thumbnailObserver.disconnect()
  visibleTiles.clear()
  tileSchedule = []
  thumbnailCursor = 0
  document.querySelectorAll('#cards canvas,#scenes canvas').forEach(tile => {
    const source = tile.id.startsWith('src')
    const i = Number(tile.id.slice(source ? 3 : 5))
    tile.thumbnailScene = source ? {src:i} : P.scenes[i]
    tile.offscreen = false
    thumbnailObserver.observe(tile)
  })
}
