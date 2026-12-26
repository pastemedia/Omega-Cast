'use strict'

// Retain numerical samples only. Never export project, endpoint or device names.
// Main-thread work only. GPU completion and encoder delivery are independent.
class RenderWindow {
  constructor() {
    this.samples = new Float64Array(256)
    this.reset()
  }
  reset() {
    this.count = this.over = this.program = this.outputs = this.preview = this.peak = 0
  }
  add(start, programEnd, outputEnd, end, fps) {
    const ms = end - start
    this.samples[this.count++ % this.samples.length] = ms
    this.program += programEnd - start
    this.outputs += outputEnd - programEnd
    this.preview += end - outputEnd
    if (ms > 1000 / fps) this.over++
    this.peak = Math.max(this.peak, ms)
  }
  read() {
    const n = this.count
    if (!n) return null
    const sorted = this.samples.slice(0, Math.min(n, this.samples.length)).sort()
    const round = v => Math.round(v * 100) / 100
    const result = {
      frames: n, overBudget: this.over,
      p95Ms: round(sorted[Math.ceil(sorted.length * .95) - 1]),
      peakMs: round(this.peak),
      programMs: round(this.program / n),
      outputsMs: round(this.outputs / n),
      previewMs: round(this.preview / n),
    }
    this.reset()
    return result
  }
}
const renderWindow = new RenderWindow()
let lastRateAt = performance.now(), lastMissed = 0
function measuredRate(count, elapsedMs) {
  return elapsedMs > 0 ? Math.round(count * 10000 / elapsedMs) / 10 : 0
}
function sampleRenderRate(now = performance.now()) {
  const intervalMs = now - lastRateAt
  lastRateAt = now
  const rate = measuredRate(renderedFrames, intervalMs)
  renderedFrames = 0
  recordPerformance(rate, Date.now(), Math.round(intervalMs))
  $('fps').textContent = rate + ' fps rendered'
}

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
  const delta = (k) => m && prior ? Math.max(0, counters[k] - prior[k]) : 0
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
    reporting: !!m && !!prior,
    newRepeats: delta('repeated'),
    newReplaced: delta('replaced'),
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
function recordPerformance(fps, now = Date.now(), intervalMs = null) {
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
    availableMiB: machine?.availableMiB ?? null,
    replayChannels: replayChannels(hd.capture),
    replayFps: hd.capture?.rec?.health?.fps ?? null,
    replayTarget: hd.capture?.rec?.health?.target ?? null,
    wallMix: stats.mixFrames || 0,
    replayViews: hd.capture?.views?.length || 0,
    previewMode,
    pressure: framePacer.pressure,
    time: now,
    fps,
    target: P.fps,
    deferredThumbnails,
    missedSlots: framePacer.missed,
    newMisses: Math.max(0, framePacer.missed - lastMissed),
    intervalMs,
    render: renderWindow.read(),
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
  lastMissed = framePacer.missed
  performanceHistory.push(sample)
  while (
    performanceHistory.length > 300 ||
    performanceHistory[0].time < now - 300000
  )
    performanceHistory.shift()
  return sample
}
function showFrameHealth(s) {
  const r = s.render
  const budget = 1000 / s.target
  $('frameCost').textContent = r
    ? 'P95 ' + r.p95Ms.toFixed(1) + ' ms · Budget ' + budget.toFixed(1) +
      ' ms · Peak ' + r.peakMs.toFixed(1) + ' ms'
    : 'Waiting for frame timings'
  $('frameLoss').textContent = s.newMisses + ' missed render slots' +
    (r ? ' · ' + r.overBudget + ' of ' + r.frames + ' frames over budget' : '') +
    (s.intervalMs ? ' in ' + (s.intervalMs / 1000).toFixed(2) + ' s' : '')
  const phases = [['Program', r?.programMs], ['Outputs', r?.outputsMs], ['Previews', r?.previewMs]]
  $('phaseCosts').innerHTML = r ? phases.map(([label, ms]) =>
    '<div><span>' + label + '</span><progress max="' + budget + '" value="' +
    ms + '"></progress><strong>' + ms.toFixed(1) + ' ms</strong></div>').join('') : ''
  const recent = performanceHistory.filter(v => v.time > s.time - 60000)
  const totals = recent.reduce((sum, v) => {
    sum.missed += v.newMisses
    for (const o of v.outputs) {
      sum.drops += o.newDrops
      sum.skips += o.newSkips
    }
    return sum
  }, { missed: 0, drops: 0, skips: 0 })
  $('recentLoss').textContent = 'Last minute · ' + totals.missed + ' render misses · ' +
    totals.drops + ' encoder drops · ' + totals.skips + ' native skips'
  const problem = s.outputs.some(o => o.retry || o.ageMs > 5500)
  let note = ''
  if (s.latches) note = 'A display is in blackout. Check display status before restoring it.'
  else if (problem || s.stalled) note = 'Encoder progress interrupted. Check Broadcast monitor and the receiver.'
  else if (s.outputs.some(o => o.newDrops || o.newSkips || o.queued > 8000000))
    note = 'Output under pressure. Check encoder speed and the affected destination’s queue.'
  else if (r && (s.newMisses || r.p95Ms > budget)) {
    const busiest = phases.reduce((a,b) => a[1] >= b[1] ? a : b)[0]
    note = r.p95Ms <= budget
      ? 'Missed render slots with most frames inside budget. Check refresh rate and background activity.'
      : busiest === 'Previews' ? 'Preview work is highest. Try Economy to reduce previews.'
      : busiest === 'Outputs' ? 'Output work is highest. Review display resolution and simultaneous encodes.'
      : 'Program work is highest. Check source resolution, keying and active effects.'
  }
  $('frameAdvice').textContent = note
  $('frameAdvice').hidden = !note
  $('outputLoss').innerHTML = s.outputs.length ? '<table><thead><tr><th>Output</th><th>Drops</th><th>Skips</th><th>Repeats</th><th>Replaced</th><th>Queue</th></tr></thead><tbody>' +
    s.outputs.map(o => '<tr><th>' + (o.slot ? esc(targets[o.slot - 1].name) : 'Record') +
      (o.retry ? ' · retry' : '') + '</th>' +
      [o.newDrops, o.newSkips, o.newRepeats, o.newReplaced].map((v,i) =>
        '<td' + (i < 2 && v ? ' class="notice"' : '') + '>' +
        (o.reporting && (i === 0 || o.native) ? v : '—') + '</td>').join('') +
      '<td>' + (o.queued / 1048576).toFixed(2) + ' MiB</td></tr>').join('') +
    '</tbody></table><small>Changes since the last sample. Repeats can be intentional. A dash means unavailable or awaiting a baseline.</small>' : ''
}

// Require a continuous sample window before reporting stable output.
function productionCheck(data) {
  const recent=data.slice(-30), last=recent.at(-1)
  if (!last) return 'Collecting performance samples'
  if (last.latches) return 'Blackout latched · Check the display before releasing it'
  if (last.retrying || last.stalled) return 'Output interrupted · Check the broadcast monitor'
  if (last.availableMiB!=null && last.availableMiB<1024)
    return 'Low available RAM · Close unused applications and retest'
  if (last.replayViews && recent.slice(-3).filter(s=>s.replayFps!=null &&
      s.replayFps<s.replayTarget*.8).length===3)
    return 'Replay below target · Try fewer angles or a different encoder'
  if (recent.some(s=>s.outputs.some(o=>o.newDrops || o.newSkips || o.newReplaced)))
    return 'Recent frame loss · Check output timing and encoder load'
  if (recent.filter(s=>s.fps<s.target*.9 || s.slowest!=null && s.slowest<.95).length>=3)
    return 'Sustained load · Reduce preview work or replay angles and retest'
  if (!last.outputs.length) return 'No active encoder · Rehearse with the intended outputs'
  const routes=s=>s.outputs.map(o=>o.slot).join(',')
  if (recent.length<30 || recent.some((s,i)=>s.retrying || s.stalled || s.latches ||
      s.intervalMs==null || s.intervalMs>2000 || s.intervalMs<500 ||
      (i && s.time-recent[i-1].time>2000) || routes(s)!==routes(last) ||
      s.outputs.some(o=>!o.reporting || o.ageMs==null || o.ageMs>5500)))
    return 'Awaiting 30 consecutive samples with encoder reports'
  return 'Output reports stable for 30 samples · Verify the receiver separately'
}
// Export only numeric channel data, never source labels or device names.
let sharingTest=null, sharingTimeout
function sharingText(code) {
  if (code===0) return 'Six 1080p texture transfers verified between two Direct3D devices'
  if (code===null) return 'Checking the default adapter…'
  if (code===10 || code===11) return 'Two hardware Direct3D devices unavailable'
  if (code===12) return 'Shared texture or keyed mutex unavailable'
  if (code===14 || code===-2) return 'Texture sharing timed out or lost synchronization'
  if (code===13 || code===15 || code===16) return 'Texture readback failed'
  return 'Renderer check unavailable'
}
function checkSharing() {
  if (!native || sharingTest?.code===null) return
  sharingTest={code:null,time:Date.now()}
  sharingTimeout=setTimeout(()=>finishSharing(-2),12000)
  refreshReplayBoard()
  post('checkSharing')
}
function finishSharing(code) {
  if (sharingTest?.code!==null || !Number.isInteger(code)) return
  clearTimeout(sharingTimeout)
  sharingTest={code,time:Date.now()}
  refreshReplayBoard()
}
native?.addEventListener('message',({data})=>{
  if (data.type==='sharingResult') finishSharing(data.result)
})
function replayChannels(cap) {
  if (!cap?.clip || !cap.rec?.health) return []
  const {health,videos}=cap.rec
  return videos.map((v,i)=>({
    fps:health.rates[i]==null?null:Math.round(health.rates[i]*10)/10,
    packets:health.packets[i],reused:v.reused||0,queue:v.encodeQueueSize,
    latencyMs:Number.isFinite(v.latency)?Math.round(v.latency):null,
    direct:!!cap.views[i].direct
  }))
}
function refreshReplayBoard() {
  const panel=$('replayBoard')
  if (!panel) return
  const cap=hd.capture, channels=replayChannels(cap)
  const sharing=$('sharingStatus')
  sharing.textContent=sharingTest?sharingText(sharingTest.code):
    native?'Run before rehearsal. The test uses synthetic pictures on the default adapter.':'Requires the Windows desktop app.'
  $('sharingRun').disabled=!native || sharingTest?.code===null || !!cap || active.size>0
  if (!channels.length) {
    panel.textContent='Arm Full HD replay to compare Program and camera delivery.'
    return
  }
  const health=cap.rec.health
  const rows=channels.map((v,i)=>{
    const fps=v.fps==null?'…':v.fps.toFixed(1)
    const color=v.fps==null?'inherit':v.fps<health.target*.9?'var(--warn-ink)':'var(--ok-ink)'
    return '<tr><td>'+(i?'Angle '+i:'Program')+'</td><td style="color:'+color+'">'+fps+
      '</td><td>'+v.queue+'</td><td>'+(v.latencyMs==null?'—':v.latencyMs+' ms')+
      '</td><td>'+(v.direct?'Direct':'Canvas')+'</td></tr>'
  })
  panel.innerHTML='<strong>'+esc(cap.encoderLabel)+' · Target '+health.target+' fps · '+health.skips+
    ' busy skips · '+channels.reduce((n,v)=>n+v.reused,0)+' reused keyframes</strong><table style="width:100%;text-align:left;font-variant-numeric:tabular-nums"><thead><tr>'+
    '<th>View</th><th>fps</th><th>Queue</th><th>Last native frame</th><th>Input</th></tr></thead><tbody>'+
    rows.join('')+'</tbody></table>'
}
function refreshPerformance() {
  refreshReplayBoard()
  if (!$('performanceSummary')) return
  showPreviewStatus()
  const data = performanceHistory,
    s = data.at(-1)
  if (!s) return
  const checkMsg = productionCheck(data)
  $('productionCheck').className = /stable/i.test(checkMsg) ? 'statusOk' : 'notice'
  $('productionCheck').textContent = checkMsg +
    ' · Available RAM ' + (s.availableMiB==null?'—':s.availableMiB+' MiB') +
    ' · Replay views ' + s.replayViews + (s.replayFps==null?'':' at '+s.replayFps.toFixed(1)+' fps') +
    ' · Wall A D3D mix submissions ' + s.wallMix
  showFrameHealth(s)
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
    ' stream drops total · ' +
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
      '<p class="notice" id="productionCheck"></p>' +
      '<section><div id="replayBoard"></div><div class="row"><button id="sharingRun" onclick="checkSharing()">Test GPU sharing</button><small id="sharingStatus"></small></div></section>' +
      '<section id="frameHealth"><strong id="frameCost"></strong><p id="frameLoss"></p>' +
      '<div id="phaseCosts"></div><small>Bars show average main-thread time. P95 covers 95% of measured frames. Timings exclude GPU completion and platform delivery.</small>' +
      '<p id="frameAdvice" class="notice" hidden></p></section><strong id="recentLoss"></strong><div id="outputLoss"></div>' +
      '<label>Preview workload<select id="previewMode" onchange="choosePreviewMode(+this.value)">' +
      previewModes.map((name,i) => '<option value="' + i + '"' +
        (i === previewMode ? ' selected' : '') + '>' + name + '</option>').join('') +
      '</select></label><p id="previewStatus"></p>' +
      '<p><span style="color:var(--ok-ink)">Render rate / target</span>　<span style="color:var(--warn-ink)">System CPU</span>　<span style="color:var(--accent-ink)">Busiest GPU engine</span></p>' +
      '<canvas id="performanceChart" role="img" aria-label="Performance history chart showing render rate, CPU, and GPU usage over the last five minutes" width="900" height="156" style="width:100%;height:auto;border-radius:10px"></canvas><p id="performancePeak"></p><p id="performanceDetails"></p><div id="displayHealth"></div>' +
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
