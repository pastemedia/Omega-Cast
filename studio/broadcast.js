'use strict'
const directMime = 'video/x-matroska;codecs=avc1,opus'
const isoIds = ['iso1', 'iso2', 'iso3', 'iso4']
let inputSrt = null
function srtPanel(input = false) {
  if (!input && active.has('3')) return broadcast()
  const saved = input ? null : targets[3].srt
  modal(
    input ? 'SRT video input' : 'SRT destination',
    '<p>Caller mode · use a trusted SRT listener. An empty passphrase sends unencrypted traffic. Connection details can appear on the FFmpeg command line.</p>' +
      field('Host or IPv4', 'srtHost', saved?.host || '') +
      field('Port', 'srtPort', saved?.port || 9000, 'number') +
      field('Latency (ms)', 'srtDelay', saved?.latency || 200, 'number') +
      '<div class="row secretRow">' +
      field(
        'Passphrase · optional',
        'srtKey',
        saved?.passphrase || '',
        'password',
        'autocomplete="off"',
      ) +
      '<button type="button" onclick="toggleSecret(\'srtKey\',this)">Show</button></div>' +
      (input
        ? '<p>Video only · 960 × 540 at 25 fps. Connect audio separately.</p>'
        : field('Video bitrate (kbps)', 'srtRate', targets[3].rate, 'number') +
          delayField(targets[3]) +
          check('Portrait', 'srtVertical', targets[3].vertical) +
          '<p>Uses the custom streaming slot for this session. Replaces its current RTMP configuration.</p>') +
      btn(
        input ? 'Connect input' : 'Use for this session',
        'applySrt(' + input + ')',
        'blue',
      ) +
      (input ? '' : btn('Return to RTMP', 'destinationDialog(3)')),
  )
}
function applySrt(input) {
  const srt = {
    host: $('srtHost').value.trim(),
    port: +$('srtPort').value,
    latency: +$('srtDelay').value,
    passphrase: $('srtKey').value,
  }
  if (
    !/^[a-z0-9][a-z0-9.-]{0,252}$/i.test(srt.host) ||
    !Number.isInteger(srt.port) ||
    srt.port < 1 ||
    srt.port > 65535 ||
    !Number.isInteger(srt.latency) ||
    srt.latency < 20 ||
    srt.latency > 8000
  )
    return toast('Enter a host, port 1–65535 and latency 20–8000 ms')
  if (srt.passphrase && !/^[A-Za-z0-9._~-]{10,79}$/.test(srt.passphrase))
    return toast(
      'Use 10–79 letters, digits, dots, underscores, hyphens or tildes',
    )
  if (input) {
    if (inputSrt || !info.encoder)
      return toast('Check FFmpeg and disconnect the existing SRT input')
    inputSrt = { pending: true }
    post('receiveSrt', '', { ...srt })
    home()
    toast('Connecting SRT video…')
    return
  }
  const audioDelayMs = readStreamDelay()
  if (audioDelayMs == null) return
  const rate = +$('srtRate').value
  if (!Number.isInteger(rate) || rate < 500 || rate > 30000)
    return toast('Use 500–30000 kbps')
  Object.assign(targets[3], {
    srt,
    audioDelayMs,
    backup: null,
    rate,
    url: '',
    key: '',
    vertical: $('srtVertical').checked,
    name: 'SRT',
    status: 'Offline',
  })
  broadcast()
  routes()
}
function receiveBuffer(memory) {
  if (!inputSrt?.pending || memory.byteLength !== 64 + 960 * 540 * 4) {
    native.releaseBuffer(memory)
    post('stopSrt')
    return
  }
  const canvas = surface(960, 540),
    m = document.createElement('video')
  const existing = P.sources.findIndex((s, i) => s.srt && !media[i])
  const i =
    existing < 0
      ? append({ name: 'SRT input', live: true, srt: true })
      : existing
  m.muted = true
  m.srcObject = canvas.captureStream(25)
  media[i] = m
  inputSrt = {
    memory,
    canvas,
    m,
    i,
    flag: new Int32Array(memory, 0, 1),
    pixels: new Uint8ClampedArray(memory, 64),
    image: new ImageData(960, 540),
  }
  m.play().catch(() => post('stopSrt'))
  render()
}
function ingestFrame() {
  const s = inputSrt
  if (!s?.flag || !s.flag[0]) return
  s.image.data.set(s.pixels)
  s.flag[0] = 0
  s.canvas.getContext('2d').putImageData(s.image, 0, 0)
  s.last = Date.now()
}
function inputClosed() {
  const s = inputSrt
  inputSrt = null
  if (s?.memory) {
    for (const [id, job] of active) if (job.iso === s.i) stop(id)
    native.releaseBuffer(s.memory)
    s.m.srcObject.getTracks().forEach((track) => track.stop())
    if (media[s.i] === s.m) media[s.i] = null
    render()
  }
  toast('SRT input closed · check the listener and passphrase')
}
function startIso(i, processed = false) {
  if (
    !native ||
    !sourceReady(i) ||
    !media[i].srcObject?.getVideoTracks().length
  )
    return toast('Select a connected video input')
  const id = isoIds.find((key) => !active.has(key))
  if (!id || [...active.values()].some((j) => j.iso === i))
    return toast('Up to four distinct inputs')
  start(id, 'cpu', i, null, null, processed)
  monitorPanel()
}
async function stopIsoConfirm(id) {
  if (
    await askConfirm('Stop recording ' + id.toUpperCase() + ' and save file?', {
      title: 'Stop ISO recording',
      confirmText: 'Stop',
      danger: true,
    })
  ) {
    stop(id)
    monitorPanel()
  }
}
async function disconnectSrtConfirm() {
  if (
    await askConfirm('Disconnect the live SRT video input?', {
      title: 'Disconnect SRT',
      confirmText: 'Disconnect',
      danger: true,
    })
  ) {
    post('stopSrt')
    home()
  }
}
function monitorPanel() {
  const inputs = P.sources
    .map((s, i) => {
      if (!media[i]?.srcObject?.getVideoTracks().length) return ''
      const job = [...active.values()].find((j) => j.iso === i)
      return (
        '<div class="row">' +
        esc(s.name) +
        '<span class="grow"></span>' +
        (job
          ? btn(
              job.stopping ? 'Saving…' : 'Stop ' + job.id.toUpperCase(),
              "stopIsoConfirm('" + job.id + "')",
              'danger',
            )
          : btn('Clean', 'startIso(' + i + ')') +
            btn('Processed', 'startIso(' + i + ',true)')) +
        '</div>'
      )
    })
    .join('')
  modal(
    'Broadcast monitor',
    btn('Readiness and recording', 'reliabilityPanel()') +
      btn('Performance', 'performancePanel()') +
      btn('Audience recovery', 'audienceRecoveryPanel()') +
      '<p id="machine">System CPU — · Busiest GPU engine —</p><div id="outputStats"></div>' +
      '<h3>Individual recordings</h3><p>Up to four inputs with Record mix audio. Clean keeps the input video. Processed includes Camera Studio corrections and background at the initial input size. Scene titles and overlays are excluded.</p>' +
      (native
        ? inputs || '<p>Connect a camera or screen capture to start.</p>'
        : '<p>Requires the Windows app.</p>') +
      '<div class="row">' +
      btn('Add input', 'addSource()') +
      btn('Destinations', 'broadcast()') +
      (inputSrt
        ? btn('Disconnect SRT', 'disconnectSrtConfirm()', 'danger')
        : '') +
      '</div>',
  )
  refreshMonitor()
}
function refreshMonitor() {
  if (!$('outputStats')) return
  post('systemLoad')
  const lines = [...active].map(([id, j]) => {
    const t = targets[id],
      m = j.stats
    const name =
      t?.name ||
      (stemIds.includes(id) ? id : null) ||
      (j.iso != null
        ? id.toUpperCase() +
          (j.isoCanvas ? ' · Processed · ' : ' · Clean · ') +
          P.sources[j.iso]?.name
        : 'Program recording')
    const status = t?.status || (j.stopping ? 'Saving' : 'Recording')
    const detail = m
      ? [
          m.fps.toFixed(1) + ' fps',
          ...(j.pipeline
            ? [
                'Native · ' +
                  m.repeats +
                  ' repeated · ' +
                  m.replaced +
                  ' replaced · ' + (m.skipped || 0) + ' skipped',
              ]
            : []),
          Math.round(m.kbps) + ' kbps',
          m.speed.toFixed(2) + '×',
          j.codec === 'direct' ? 'Video copy' : m.dropped + ' dropped',
          Math.floor((Date.now() - j.reportTime) / 1000) + 's ago',
        ].join(' · ')
      : 'Waiting for encoder data'
    return (
      '<div class="signalCard"><strong>' +
      esc(name) +
      '</strong> · ' +
      esc(status) +
      (t ? ' · ' + streamMix(j.policy || t) : '') +
      (j.policy?.usingBackup ? ' · Backup' : '') +
      (j.policy?.softwareFallback ? ' · Software fallback' : '') +
      ' · ' +
      esc(healthSignal(j)) +
      '<p>' +
      (t || j.pipeline
        ? esc(profileName(j.codec) || '') + ' · ' + detail + '<br>'
        : '') +
      ((j.bytes || 0) / 1048576).toFixed(2) +
      ' MiB queued</p></div>'
    )
  })
  $('outputStats').innerHTML =
    '<h3>Output health</h3><p>' +
    esc($('fps').textContent) +
    ' · LED uploads skipped ' +
    stats.skipped +
    ' · ' + previewStatus() +
    '</p>' +
    (lines.join('') || '<p>No active streams or recordings</p>') +
    '<p>FFmpeg reports local encoding progress. Verify reception at each destination.</p>'
}
