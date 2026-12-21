'use strict'

// Retain numerical samples only. Never export project, endpoint or device names.
const performanceHistory = []
let systemSample = null
function blackoutReason(h) {
  return (
    [
      '',
      'Emergency blackout',
      'Heartbeat lost',
      'Studio interrupted',
      'Renderer stalled',
      'Rebuilding display device',
      'GPU restored · release blackout',
      'WARP restored · release blackout',
    ][h?.[9]] || ''
  )
}
function displayHealth() {
  return [
    [outputBuffer?.header, stats],
    [wallB.header, wallB],
    [confidence.header, confidence],
  ].map(([h, port], i) => {
    const label = ['Wall A', 'Wall B', 'Stage'][i]
    if (!h) return { label, connected: false }
    const state = outputSamples.get(h)
    return {
      label,
      connected: true,
      backend: port.backend === 'WARP' ? 'WARP' : 'GPU',
      hotkey: !!port.hotkey,
      blackout: blackoutReason(h),
      presents: state?.rate ?? null,
      uploads: state?.uploadRate ?? null,
    }
  })
}
// Counter baselines belong to the job, so reconnecting cannot inherit old drops.
const previousCounters = new WeakMap()
function sampleEncoder(id, job, now) {
  const m = job.stats
  const count = (key) => Number.isSafeInteger(m?.[key]) && m[key] >= 0 ? m[key] : 0
  const counters = {
    dropped: count('dropped'), skipped: count('skipped'),
    repeated: count('repeats'), replaced: count('replaced'),
  }
  const prior = previousCounters.get(job)
  if (m) previousCounters.set(job, counters)
  const delta = (k) => prior ? Math.max(0, counters[k] - prior[k]) : 0
  return {
    slot: id === 'record' ? 0 : Number(id) + 1,
    native: !!job.pipeline,
    retry: !!job.retry,
    backup: !!job.policy?.usingBackup,
    fallback: !!job.policy?.softwareFallback,
    speed: Number.isFinite(m?.speed) ? m.speed : null,
    ageMs: job.reportTime ? Math.max(0, now - job.reportTime) : null,
    queued: Number.isFinite(job.bytes) ? job.bytes : 0,
    ...counters,
    newSkips: delta('skipped'),
    newDrops: delta('dropped'),
  }
}
const previewModes = ['Adaptive', 'Economy', 'Render timing only']
let previewMode = 0, busySamples = 0, clearSamples = 0
function choosePreviewMode(mode) {
  if (!Number.isInteger(mode) || !previewModes[mode]) return
  previewMode = mode
  busySamples = clearSamples = 0
  framePacer.pressure = mode === 1 ? 'Economy selected' : ''
  showPreviewStatus()
}
function adaptPreviews(outputs, machine) {
  if (previewMode !== 0) return
  const running = outputs.filter((o) => !o.retry)
  if (!running.length) return choosePreviewMode(0)
  const reason = running.some((o) => o.newDrops || o.newSkips)
    ? 'Output frames missed'
    : running.some((o) => o.queued > 8000000) ? 'Output queue growing'
    : running.some((o) => o.speed > 0 && o.speed < 0.9) ? 'Encoder below real time'
    : machine?.cpu >= 90 ? 'High CPU load'
    : machine?.gpu >= 95 ? 'High GPU load' : ''
  busySamples = reason ? busySamples + 1 : 0
  clearSamples = reason ? 0 : clearSamples + 1
  if (busySamples >= 3) framePacer.pressure = reason
  if (clearSamples >= 10) framePacer.pressure = ''
}
function previewStatus() {
  return framePacer.limited
    ? 'Reduced previews · ' + (framePacer.pressure || 'Late render frames')
    : 'Full previews'
}
function showPreviewStatus() {
  if ($('previewStatus')) $('previewStatus').textContent = previewStatus()
}
function recordPerformance(fps, now = Date.now()) {
  const jobs = [...active.values()]
  const sending = jobs.filter((j) => j.policy && !j.retry && !j.stopping)
  const speeds = sending.map((j) => j.stats?.speed).filter(Number.isFinite)
  const machine =
    systemSample && now - systemSample.time < 3500 ? systemSample : null
  const outputs = [...active]
    .filter(([id, j]) => /^(record|[0-3])$/.test(id) && !j.stopping)
    .map(([id, j]) => sampleEncoder(id, j, now))
  adaptPreviews(outputs, machine)
  const sample = {
    outputs,
    previewMode,
    pressure: framePacer.pressure,
    time: now,
    fps,
    target: P.fps,
    deferredThumbnails,
    missedSlots: framePacer.missed,
    reducedPreviews: framePacer.limited,
    cpu: machine?.cpu ?? null,
    gpu: machine?.gpu ?? null,
    queue: jobs.reduce((n, j) => n + (j.bytes || 0), 0),
    streams: sending.length,
    retrying: jobs.filter((j) => j.retry).length,
    backup: sending.filter((j) => j.policy.usingBackup).length,
    stalled: sending.filter((j) => now - (j.reportTime || j.started) > 5500)
      .length,
    slowest: speeds.length ? Math.min(...speeds) : null,
    dropped: sending.reduce((n, j) => n + (j.stats?.dropped || 0), 0),
    latches: displayHealth().filter((d) => d.blackout).length,
  }
  performanceHistory.push(sample)
  while (
    performanceHistory.length > 300 ||
    performanceHistory[0].time < now - 300000
  )
    performanceHistory.shift()
  return sample
}
function refreshPerformance() {
  if (!$('performanceSummary')) return
  showPreviewStatus()
  const data = performanceHistory,
    s = data.at(-1)
  if (!s) return
  const pct = (v) => (v == null ? '—' : v + '%')
  const peak = (k) => Math.max(...data.map((x) => x[k]))
  $('performanceSummary').textContent =
    s.fps +
    ' / ' +
    s.target +
    ' fps · CPU ' +
    pct(s.cpu) +
    ' · GPU ' +
    pct(s.gpu)
  $('performanceDetails').textContent =
    s.streams +
    ' sending · ' +
    s.backup +
    ' on backup · ' +
    s.retrying +
    ' retrying · ' +
    s.stalled +
    ' stalled · ' +
    s.dropped +
    ' dropped frames · ' +
    (s.slowest == null ? '—' : s.slowest.toFixed(2) + '×') +
    ' slowest stream · ' +
    s.outputs.reduce((n,o) => n + o.newSkips, 0) + ' new native skips · ' +
    s.outputs.reduce((n,o) => n + o.newDrops, 0) + ' new drops'
  $('performancePeak').textContent =
    data.length +
    ' samples · ' +
    data.filter((x) => x.fps < x.target * 0.9).length +
    ' below 90% of target · ' +
    (peak('queue') / 1048576).toFixed(2) +
    ' MiB peak queue · ' +
    s.deferredThumbnails +
    ' shortened thumbnail passes · ' +
    s.missedSlots +
    ' missed frame slots · ' +
    (s.reducedPreviews ? 'Reduced preview rate' : 'Full preview rate')
  $('displayHealth').innerHTML = displayHealth()
    .map(
      (d) =>
        '<p><strong>' +
        d.label +
        '</strong> · ' +
        (!d.connected
          ? 'Disconnected'
          : d.backend +
            ' · ' +
            (d.hotkey ? 'Shortcut ready' : 'Shortcut unavailable') +
            ' · ' +
            (d.presents ?? '—') +
            ' presents/s · ' +
            (d.uploads ?? '—') +
            ' uploads/s' +
            (d.blackout ? ' · ' + d.blackout : '')) +
        '</p>',
    )
    .join('')
  const canvas = $('performanceChart'),
    c = canvas.getContext('2d')
  c.fillStyle = '#111723'
  c.fillRect(0, 0, 900, 156)
  c.fillStyle = '#354151'
  for (let y = 12; y <= 144; y += 33) c.fillRect(0, y, 900, 1)
  for (const [key, color] of [
    ['cpu', '#ffbf68'],
    ['gpu', '#b39aff'],
    ['fps', '#63e7b4'],
  ]) {
    c.strokeStyle = color
    c.lineWidth = 3
    c.beginPath()
    let previous = null
    for (const v of data) {
      if (v[key] == null) {
        previous = null
        continue
      }
      const x = 896 - (s.time - v.time) * 0.00297,
        y = 144 - 132 * Math.min(1, v[key] / (key === 'fps' ? v.target : 100))
      if (!previous || v.time - previous > 2500) c.moveTo(x - 1, y)
      c.lineTo(x, y)
      previous = v.time
    }
    c.stroke()
  }
}
function performancePanel() {
  modal(
    'Performance · Last five minutes',
    '<div class="directorReadout" id="performanceSummary">Collecting samples…</div>' +
      '<p><span style="color:#63e7b4">Render rate / target</span>　<span style="color:#ffbf68">System CPU</span>　<span style="color:#b39aff">Busiest GPU engine</span></p>' +
      '<canvas id="performanceChart" width="900" height="156" style="width:100%;height:auto;border-radius:10px"></canvas><p id="performancePeak"></p><p id="performanceDetails"></p><div id="displayHealth"></div>' +
      '<label>Preview workload<select id="previewMode" onchange="choosePreviewMode(+this.value)">' +
      previewModes.map((name,i) => '<option value="' + i + '"' +
        (i === previewMode ? ' selected' : '') + '>' + name + '</option>').join('') +
      '</select></label><p id="previewStatus"></p>' +
      '<p>Adaptive reduces previews during sustained load. Economy limits previews to 10 fps and tiles to 2 fps. Program and display settings stay unchanged.</p>' +
      '<p>Rates measure software activity. Static screens intentionally repeat less often. Hardware readings require Windows counters. Gaps indicate missing samples.</p>' +
      row(
        btn('Output timing', 'timingPanel()'),
        btn('Broadcast monitor', 'monitorPanel()'),
        btn(
          'Export report',
          "download(new Blob([JSON.stringify(diagnosticReport(),null,2)],{type:'application/json'}),'Omega-Cast-diagnostics.json')",
          'blue',
        ),
      ),
  )
  post('systemLoad')
  refreshPerformance()
}
