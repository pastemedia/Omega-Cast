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
function recordPerformance(fps, now = Date.now()) {
  const jobs = [...active.values()]
  const sending = jobs.filter((j) => j.policy && !j.retry && !j.stopping)
  const speeds = sending.map((j) => j.stats?.speed).filter(Number.isFinite)
  const machine =
    systemSample && now - systemSample.time < 3500 ? systemSample : null
  const sample = {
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
    ' slowest encoder'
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
