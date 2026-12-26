'use strict'
let recordingSession = 0,
  directRecording = false
const active = new Map(),
  targets = ['YouTube', 'Facebook', 'Instagram', 'Custom RTMP'].map(
    (name, i) => ({
      name,
      url: ['rtmps://a.rtmps.youtube.com/live2/', '', '', ''][i],
      key: '',
      vertical: i === 2,
      rate: i === 2 ? 3500 : 6000,
      status: 'Offline',
    }),
  )
let info = { screens: [], encoder: false },
  selected = '',
  recordStart,
  wallStarted
const codecs = [
  'Software · x264',
  'NVIDIA NVENC',
  'Intel Quick Sync',
  'AMD AMF',
  'Auto · tested hardware first',
  'Direct H.264 · WebView2',
]
function surface(w, h) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
const portrait = surface(720, 1280),
  led = surface(1920, 1080)
function routes() {
  boardLabels()
  $('routes').innerHTML = ['LED Wall', ...targets.map((t) => t.name)]
    .slice(0, targets[3].status === 'Offline' ? 4 : 5)
    .map((name, i) => {
      let status = i
        ? targets[i - 1].status
        : wallWindow
          ? wallMode
          : 'Disconnected'
      return (
        '<button class="route" onclick="' +
        (i ? 'destinationDialog(' + (i - 1) + ')' : 'outputs()') +
        '"><span style="display:flex;color:' +
        ['#83acff', '#ff4148', '#468bff', '#ef65bf', '#aea9fe'][i] +
        '">' +
        icon(['monitor', 'youtube', 'facebook', 'instagram', 'radio'][i]) +
        '</span>' +
        name +
        '<span class="grow"></span><small class="' +
        (['Sending', 'Live'].includes(status)
          ? 'pv'
          : status === 'Failed'
            ? 'pg'
            : '') +
        '">' +
        status +
        (i &&
        active.get(String(i - 1))?.policy?.usingBackup &&
        status !== 'Retrying backup'
          ? ' · Backup'
          : '') +
        '</small>' +
        icon('chevron-right') +
        '</button>'
      )
    })
    .join('')
  $('live').innerHTML =
    icon('radio') +
    (targets.some((t, i) => active.has(String(i)))
      ? 'On Air Controls'
      : 'Go Live')
  updateHealth()
  icons()
}
function updateHealth() {
  const warning = [...active.values()].find(
    (j) =>
      j.retry ||
      j.bytes > 8000000 ||
      (j.policy &&
        (!navigator.onLine || (j.stats?.speed > 0 && j.stats.speed < 0.9))) ||
      (j.reportTime && Date.now() - j.reportTime > 5500),
  )
  const latch = displayHealth().find((d) => d.blackout)
  $('health').classList.toggle('pg', !!warning || !!latch)
  if (latch) {
    $('health').textContent = latch.label + ' · ' + latch.blackout
    return
  }
  $('health').textContent = warning
    ? healthSignal(warning)
    : P.sources.some((_, i) => !sourceReady(i))
      ? 'Check sources'
      : active.size
        ? 'Outputs active'
        : 'Studio ready'
}
function settings() {
  modal(
    'Studio settings',
    btn(icon('activity') + 'Broadcast monitor', 'monitorPanel()') +
      btn(icon('puzzle') + 'Graphics plugins', 'pluginPanel()') +
      btn(icon('keyboard') + 'Keyboard shortcuts', 'keyPanel()') +
      check('Simple mode · switch instantly', 'simple', P.simple) +
      check('Light appearance', 'light', P.light) +
      select(
        'Target frame rate',
        'rate',
        [24, 30, 60],
        [24, 30, 60].indexOf(P.fps),
      ) +
      select('Stream encoder', 'codec', codecs, P.codec) +
      pipelineSettings() +
      (native && MediaRecorder.isTypeSupported(directMime)
        ? check(
            'Record Program directly to H.264 / Opus MKV · this session',
            'directRecording',
            directRecording,
          )
        : '') +
      (native && info.encoder
        ? btn('Test encoders', 'probeProfiles()') +
          '<p id="probeStatus">' +
          esc(probeLabel()) +
          '</p>'
        : '') +
      '<p>Direct H.264 skips VP8. WebView2 chooses the encoder. Use Auto if unsupported.</p>' +
      '<p>Number keys select sources. Enter cuts, Space transitions, Ctrl+S exports and Ctrl+Shift+B blacks out audience walls.</p>' +
      btn(
        'Apply settings',
        'applyStudioSettings()',
        'blue',
      ) +
      (native && info.encoder
        ? btn(
            'Convert last recording to MP4',
            "post('mp4')",
          ) +
          btn('Export audio-clock MP4', "post('syncMp4')") +
          '<p>Audio-clock export makes a separate 30 fps copy of the last full recording. It fills picture gaps with repeated frames and ends at the audio track. Keep the original if video runs longer.</p>'
        : '') +
      (native
        ? '<p>' +
          esc(info.folder) +
          '</p>' +
          btn(
            'Change recording folder',
            "if(stemsActive()||active.has('record')||isoIds.some(id=>active.has(id)))return toast('Stop recording first');home();post('chooseFolder')",
          )
        : '') +
      btn(
        'Open recording folder',
        native
          ? "post('folder')"
          : "toast('Browser recordings save to Downloads')",
      ),
  )
}
function drawOutputs(tilesDue = true) {
  // Detached multiview feeds have no consumer between tile refreshes.
  // Active encoders, native displays and the output designer keep priority.
  const boardDue = multiview && tilesDue
  renderWallB()
  renderMapPreview()
  if (
    boardDue ||
    $('portrait') ||
    targets.some((t, i) => active.has(String(i)) && (t.vertical || active.get(String(i)).canvas === portrait))
  ) {
    draw(
      portrait,
      P.scenes[P.vertical < 0 ? P.program : P.vertical],
      P.vertical < 0,
    )
    $('portrait')?.getContext('2d').drawImage(portrait, 0, 0, 180, 320)
  }
  if (!boardDue && !wallWindow && !outputBuffer && !$('led')) return
  // A busy native wall owns the previous frame. Maintain heartbeat and
  // emergency handling without compositing a 4K picture nobody can read.
  if (outputBuffer?.header[0] && wallMode === 'Live' && !boardDue && !$('led'))
    return submitFrame(true)
  if (led.width !== P.width || led.height !== P.height) {
    led.width = P.width
    led.height = P.height
  }
  const c = led.getContext('2d'),
    w = P.width,
    h = P.height
  const mix=wallMix(transition)
  if (mix) return submitFrame(false,mix)
  if (wallMode === 'Live') drawWall(led, 0)
  else if (wallMode === 'Stage') stageView(c, w, h)
  else if (wallMode === 'Hold' && hold) c.drawImage(hold, 0, 0, w, h)
  else if (wallMode === 'Grid') grid(c, w, h)
  else if (wallMode === 'Bars') {
    ;['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f', '#111'].forEach(
      (v, i) => {
        c.fillStyle = v
        c.fillRect((i * w) / 8, 0, Math.ceil(w / 8), h)
      },
    )
  } else {
    c.fillStyle = 'black'
    c.fillRect(0, 0, w, h)
    if (wallMode === 'Standby') {
      c.fillStyle = 'white'
      c.textAlign = 'center'
      c.font = 'bold ' + Math.min(h / 9, w / 15) + 'px sans-serif'
      c.fillText(P.name, w / 2, h * 0.5, w * 0.9)
    }
  }
  if ($('led')) {
    $('led').style.aspectRatio = w + '/' + h
    $('led').getContext('2d').drawImage(led, 0, 0, 640, 360)
  }
  if (outputBuffer) return submitFrame()
  if (wallWindow) {
    try {
      if (wallWindow.closed) return wallClosed()
      let out = wallWindow.document.querySelector('canvas')
      if (!out) {
        if (Date.now() - wallStarted > 5000) {
          post('close')
          wallClosed()
        }
        return
      }
      if (out.width !== w || out.height !== h) {
        out.width = w
        out.height = h
      }
      out.getContext('2d').drawImage(led, 0, 0)
    } catch {
      post('close')
      wallClosed()
    }
  }
}
function setMode(mode) {
  if (mode !== 'Blackout' && roomLocks[0]) return audienceRecoveryPanel()
  if (mode === 'Hold') {
    hold = surface(led.width, led.height)
    hold.getContext('2d').drawImage(led, 0, 0)
  }
  if (outputBuffer) {
    if (mode === 'Live' && !releaseBlackout(outputBuffer.header, stats)) return
    if (outputBuffer.header[9]) mode = 'Blackout'
    outputBuffer.last = null
    outputBuffer.header[3] = modes[mode] ?? 1
  }
  led.cached = null
  wallMode = mode
  routes()
  if ($('led')) {
    document.querySelectorAll('#ledModes button').forEach((b) => {
      b.classList.toggle('blue', b.dataset.mode === wallMode)
    })
    if ($('stageMsgRow')) $('stageMsgRow').hidden = wallMode !== 'Stage'
    if ($('wallConnectBtn')) {
      $('wallConnectBtn').textContent = wallWindow ? 'Disconnect LED' : 'Connect LED'
      $('wallConnectBtn').className = wallWindow ? 'danger' : 'blue'
    }
  }
}
function applyStudioSettings() {
  const fps = [24, 30, 60][+$('rate').value]
  const codec = +$('codec').value
  const light = $('light').checked
  const simple = $('simple').checked
  const direct = !!$('directRecording')?.checked
  const encoderChanged =
    fps !== P.fps ||
    codec !== P.codec ||
    direct !== directRecording
  if (active.size) {
    if (encoderChanged) {
      P.light = light
      P.simple = simple
      render()
      return toast('Appearance updated. Stop active encoders to change FPS, codec or recording format.')
    }
    P.light = light
    P.simple = simple
    home()
    render()
    return
  }
  if (!applyPipelineSettings()) return
  directRecording = direct
  Object.assign(P, { light, simple, fps, codec })
  home()
  render()
  autoBenchmark()
}
function outputs() {
  const items = ['Follow program', ...P.scenes.map((x) => x.name)]
  modal(
    'Output designer',
    (native ? btn('Native NDI & SDI', 'hardwarePanel()') : '') +
    btn(icon('activity') + 'Output timing', 'timingPanel()') +
      btn(
        icon('grid-3x3') + 'LED mapper · Walls A and B',
        'mapPanel(0)',
        'blue',
      ) +
      '<div class="row"><div style="flex:1">LED wall<canvas style="margin-top:8px" id="led" width="640" height="360"></canvas></div><div style="width:22%">Portrait<canvas style="aspect-ratio:9/16;margin-top:8px" id="portrait" width="180" height="320"></canvas></div></div>' +
      select(
        'LED scene',
        'wall',
        items,
        P.wall + 1,
        "onchange='P.wall=this.value-1;revision++;syncAudio();save()'",
      ) +
      select(
        'Portrait scene',
        'vertical',
        items,
        P.vertical + 1,
        "onchange='P.vertical=this.value-1;revision++;syncAudio();save()'",
      ) +
      select(
        'LED scaling',
        'fit',
        ['Fit', 'Fill', 'Stretch', 'Original size'],
        P.fit,
        "onchange='P.fit=+this.value;save()'",
      ) +
      field('Canvas width', 'w', P.width, 'number') +
      field('Canvas height', 'h', P.height, 'number') +
      btn('Apply resolution', 'resolution()') +
      (native ? btn('LED calibration', 'calibration()') : '') +
      '<div class="row" id="ledModes">' +
      ['Live', 'Stage', 'Hold', 'Bars', 'Grid', 'Standby', 'Blackout']
        .map((m) =>
          '<button data-mode="' + m + '" class="' + (m === wallMode ? 'blue' : '') + '" onclick="setMode(\'' + m + '\')">' + m + '</button>',
        )
        .join('') +
      '</div>' +
      '<div id="stageMsgRow" ' + (wallMode === 'Stage' ? '' : 'hidden') + '>' +
      field(
        'Stage message · visible on LED',
        'stageText',
        stageMessage,
        'text',
        'maxlength="120"',
      ) +
      btn('Send to stage', "stageMessage=$('stageText').value.trim()") +
      btn('Clear message', "stageMessage=$('stageText').value=''") +
      '</div>' +
      (native
        ? select(
            'Extended display',
            'display',
            info.screens.length
              ? info.screens.map((s) => s.id + ' · ' + s.w + ' × ' + s.h)
              : ['No secondary screen'],
            Math.max(
              0,
              info.screens.findIndex((s) => s.id === selected),
            ),
          )
        : '<p>Browser rehearsal opens a separate window. Move it to the extended display and press F11.</p>') +
      '<button id="wallConnectBtn" class="' + (wallWindow ? 'danger' : 'blue') + '" onclick="' + (wallWindow ? 'disconnect()' : 'connectWall()') + '">' +
      (wallWindow ? 'Disconnect LED' : connecting ? 'Connecting…' : 'Connect LED') +
      '</button>' +
      btn('Streaming destinations', 'broadcast()') +
      (native ? stageControls() : ''),
  )
}
function resolution() {
  let w = +$('w').value,
    h = +$('h').value
  if (![w, h].every((n) => Number.isInteger(n) && n >= 64 && n <= 4096))
    return toast('Enter 64–4096 pixels per side')
  P.width = w
  P.height = h
  save()
  toast('Resolution applied')
}
function connectWall() {
  if (native) {
    if (connecting || wallWindow) return
    const device = info.screens[$('display').value]?.id
    if (device && device === wallB.device)
      return toast('That monitor is assigned to Wall B')
    if (device && device === confidence.device)
      return toast('That monitor is assigned to stage')
    selected = device
    if (!selected)
      return toast('Connect a second display and enable Extend in Windows.')
    connecting = true
    if ($('wallConnectBtn')) {
      $('wallConnectBtn').textContent = 'Connecting…'
      $('wallConnectBtn').disabled = true
    }
    post('select', selected)
  } else openWall()
}
function openWall() {
  wallStarted = Date.now()
  wallWindow = window.open('wall.html', 'castLED', 'popup,width=960,height=540')
  if (!wallWindow) return toast('Output window blocked')
  home()
  routes()
}
function disconnect() {
  if (native) post('close')
  else wallWindow?.close()
  wallClosed()
}
function wallClosed() {
  releaseFrameBuffer()
  wallWindow = null
  stageMessage = ''
  routes()
  if ($('wallConnectBtn')) {
    $('wallConnectBtn').textContent = 'Connect LED'
    $('wallConnectBtn').className = 'blue'
    $('wallConnectBtn').disabled = false
  }
}
function preflight() {
  modal(
    'Preflight',
    '<div id="checkSummary" role="status"></div>' +
    '<div class="checkActions">' + btn('Refresh', "post('info');refreshChecks()") +
    btn('Broadcast readiness', 'reliabilityPanel()') +
    btn('Output designer', 'outputs()', 'blue') + '</div>' +
    '<div id="checkRows"></div>' +
    '<p>Refresh to check disk space and screens. Test upload capacity and verify each platform feed separately.</p>',
  )
  refreshChecks()
  post('info')
}
function refreshChecks() {
  const box = $('checkRows')
  if (!box) return
  const rows = []
  function check(label, value, attention = false) {
    rows.push({ label, value, attention: !!attention })
  }
  function scene(label, index) {
    const problem = missing(index)
    check(label, problem ? 'Offline · ' + problem : P.scenes[index].name, problem)
  }
  scene('Program', P.program)
  scene('Preview', P.preview)
  for (const [key, name] of [['wall', 'Wall A'], ['wallB', 'Wall B'], ['vertical', 'Portrait']]) {
    const route = P.scenes[P.preview]?.[key]
    if (route >= 0) scene('On take · ' + name, route)
    if (P[key] >= 0) scene(name + ' source', P[key])
  }
  const absent = P.sources.filter((s, i) => !sourceReady(i))
  check('Available sources', (P.sources.length - absent.length) + ' / ' + P.sources.length)
  for (const s of absent) check('Unavailable', s.name, true)
  displayHealth().forEach((d, i) => {
    const mode = [wallMode, wallB.mode, confidence.blank ? 'Black' : 'Live'][i]
    const status = [roomLocks[i] && 'Locked', d.blackout,
      d.connected ? mode + ' · ' + d.backend : 'Disconnected'].filter(Boolean)
    check(d.label, status.join(' · '), roomLocks[i] || d.blackout || (d.connected && mode !== 'Live'))
  })
  const received = !!native && Number.isFinite(info.free)
  check('Extended screens', native ? info.screens.length : 'Desktop app only')
  check('Direct3D renderer', outputBuffer ? stats.backend : info.engine ? 'Installed' : 'Unavailable', received && !outputBuffer && !info.engine)
  check('LED frames · uploaded / skipped', (outputBuffer?.header[6] || 0) + ' / ' + stats.skipped)
  const profile = streamProfile()
  const verified = tested?.fps === P.fps && tested.ids.includes(profile)
  const needsTest = profile !== 'direct' && !verified && !!native
  check('Stream profile', profileName(profile) + (needsTest ? ' · test at ' + P.fps + ' fps' : verified ? ' · tested' : ''), needsTest)
  check('FFmpeg', info.encoder ? 'Found' : native ? 'Unavailable' : 'Desktop app only', received && !info.encoder)
  const mime = native && nativeStreams ? 'audio/webm;codecs=opus' :
    profile === 'direct' ? directMime : 'video/webm;codecs=vp8,opus'
  const supported = !!window.MediaRecorder?.isTypeSupported(mime)
  check('Stream capture', supported ? 'Supported' : 'Unavailable', !supported)
  check('Microphone', microphone?.active ? 'Connected' : 'Off')
  const low = received && info.free < 512 * 1024 ** 2
  check('Free recording space', received ? (info.free / 1024 ** 3).toFixed(2) + ' GiB' + (low ? ' · low' : '') :
    native ? 'Waiting for Windows' : 'Check Downloads', low || (native && !received))
  const routes = targets.filter(t => t.srt || (t.url && t.key))
  const conflict = duplicateRoute(routes)
  check('Destinations', conflict ? 'Duplicate route · ' + conflict : routes.length + ' configured', conflict)
  check('Network', navigator.onLine ? 'Connected' : 'Offline', routes.length && !navigator.onLine)
  if (routes.length) check('Suggested upload', Math.ceil(routes.reduce((n,t) => n + t.rate + 160, 0) * 1.25 / 100) / 10 + ' Mbps')
  const count = rows.filter(r => r.attention).length
  const summary = count ? count + (count === 1 ? ' check needs attention' : ' checks need attention') : 'No issues detected in local checks'
  if ($('checkSummary').textContent !== summary) $('checkSummary').textContent = summary
  $('checkSummary').classList.toggle('notice', !!count)
  const html = rows.sort((a,b) => b.attention - a.attention).map(r =>
    '<div class="checkLine' + (r.attention ? ' notice' : '') + '"><span>' +
    (r.attention ? '⚠ ' : '') + esc(r.label) + '</span><strong>' + esc(String(r.value)) + '</strong></div>').join('')
  if (box.innerHTML !== html) box.innerHTML = html
}
function broadcast() {
  modal(
    'Live destinations',
    setupBanner() +
      btn('Readiness and recording', 'reliabilityPanel()') +
      btn('Broadcast monitor', 'monitorPanel()') +
      btn('Broadcast mixes', 'productionAudio()') +
      targets
        .map(
          (t, i) =>
            '<div class="row">' +
            esc(t.name) +
            '<small>' +
            t.status +
            ' · ' + streamMix(t) +
            (active.get(String(i))?.policy?.usingBackup &&
            t.status !== 'Retrying backup'
              ? ' · Backup'
              : '') +
            (active.get(String(i))?.codec
              ? ' · ' + profileName(active.get(String(i)).codec)
              : '') +
            '</small><div class="grow"></div>' +
            (active.get(String(i))?.networkDeadline
              ? btn('Retry now', 'retryNow(' + i + ')')
              : active.has(String(i))
                ? '<button disabled title="Stop this stream before editing its settings">Configure</button>'
                : btn('Configure', 'destinationDialog(' + i + ')')) +
            (active.has(String(i))
              ? btn('Stop', 'stopLive(' + i + ')', 'danger')
              : btn('Start', 'go([' + i + '])', 'blue')) +
            '</div>',
        )
        .join('') +
      '<p>Use the official server URL and stream key from each dashboard. Instagram requires an eligible account. Keys are session-only unless you save them in Windows Credential Manager. FFmpeg receives the destination on its local command line. Confirm publication in each platform dashboard.</p>' +
      (!info.encoder
        ? '<p>Live output needs the Windows app with FFmpeg installed. Restart after installing FFmpeg.</p>'
        : '') +
      btn(
        'Start all configured',
        'startAllConfigured()',
        'blue',
      ) +
      btn('Stop all streams', 'stopLive(-1)', 'danger'),
  )
}
function startAllConfigured() {
  const readyIds = []
  let partial = 0
  targets.forEach((t, i) => {
    if (t.srt || (t.url && t.key)) readyIds.push(i)
    else if (t.key || t.url) partial++
  })
  if (partial) toast('Skipped ' + partial + ' incomplete destination' + (partial > 1 ? 's' : '') + ' (missing server or key)')
  if (!readyIds.length) return toast('Configure a server and stream key first')
  go(readyIds)
}
function toggleSecret(id, el) {
  const input = $(id)
  if (!input) return
  const show = input.type === 'password'
  input.type = show ? 'text' : 'password'
  if (el) el.textContent = show ? 'Hide' : 'Show'
}
let activeDestinationDialog = -1
function destinationDialog(i) {
  const t = targets[i]
  if (active.has(String(i))) {
    toast('Stop this stream before editing its settings')
    return broadcast()
  }
  activeDestinationDialog = i
  modal(
    t.name,
    (i === 3 ? btn('Configure SRT caller', 'srtPanel()') : '') +
      field('RTMP(S) server', 'server', t.url) +
      '<div class="row secretRow">' +
      field('Stream key', 'key', t.key, 'password', 'autocomplete="off"') +
      '<button type="button" onclick="toggleSecret(\'key\',this)">Show</button></div>' +
      '<details ' +
      (t.backup ? 'open' : '') +
      '><summary>Automatic backup · optional</summary><p>Session only. After one primary retry, the next two attempts use this endpoint. Supply its own key. Leave both fields empty to disable.</p>' +
      field('Backup RTMP(S) server', 'backupUrl', t.backup?.url) +
      '<div class="row secretRow">' +
      field(
        'Backup key',
        'backupKey',
        t.backup?.key,
        'password',
        'autocomplete="off"',
      ) +
      '<button type="button" onclick="toggleSecret(\'backupKey\',this)">Show</button></div>' +
      '</details>' +
      select(
        'Layout',
        'orient',
        ['Landscape 1920 × 1080', 'Portrait 720 × 1280'],
        +t.vertical,
      ) +
      field(
        'Video bitrate (kbps)',
        'bitrate',
        t.rate,
        'number',
        'min="500" max="30000"',
      ) +
      delayField(t) +
      btn('Use for this session', 'configure(' + i + ')', 'blue') +
      (native
        ? '<small>Note: Loading a saved key resets audio delay to 0 ms and clears backup routes.</small><div class="row">' +
          btn('Save in Windows', 'configure(' + i + ',true)') +
          btn('Load saved', 'vault(' + i + ',1)') +
          btn('Forget saved', 'vault(' + i + ',2)') +
          '</div>'
        : '') +
      btn('All destinations', 'broadcast()'),
    { kind: 'dest:' + i },
  )
}
async function vault(i, action) {
  if (
    action === 2 &&
    !(await askConfirm(
      'Delete the saved Windows credential for ' + targets[i].name + '?',
      { title: 'Forget saved credential', confirmText: 'Forget', danger: true },
    ))
  )
    return
  post('credential', String(i), { op: action === 1 ? 'read' : 'forget' })
}
function configure(i, persist = false) {
  const audioDelayMs = readStreamDelay()
  if (audioDelayMs == null) return
  let url = $('server').value.trim(),
    rate = +$('bitrate').value
  const alt = $('backupUrl').value.trim(),
    secret = $('backupKey').value.trim()
  if (
    (alt || secret) &&
    (!serverHost(alt) || !secret || !url || !$('key').value.trim())
  )
    return toast('Enter primary and backup servers and keys')
  if (
    alt &&
    alt.replace(/\/$/, '') === url.replace(/\/$/, '') &&
    secret === $('key').value.trim()
  )
    return toast('Choose a different backup destination')
  if (
    targets[i].backup &&
    targets[i].backup.url !== alt &&
    targets[i].backup.key === secret
  )
    return toast('Enter a new backup key for the changed server')
  if (url && !serverHost(url))
    return toast('Use a valid RTMP or RTMPS server URL (no username/password or #)')
  if (!Number.isInteger(rate) || rate < 500 || rate > 30000)
    return toast('Use 500–30000 kbps')
  if (persist && (!url || !$('key').value.trim()))
    return toast('Enter both a server and key')
  if (
    targets[i].url !== url &&
    targets[i].key &&
    targets[i].key === $('key').value.trim()
  )
    return toast(
      'Enter a new key for the changed server or clear the old key first',
    )
  if (i === 3) Object.assign(targets[i], { srt: null, name: 'Custom RTMP' })
  Object.assign(targets[i], {
    audioDelayMs,
    backup: alt ? { url: alt, key: secret } : null,
    url,
    key: $('key').value.trim(),
    rate,
    vertical: !!+$('orient').value,
    status: 'Offline',
  })
  if (persist)
    post('credential', String(i), {
      op: 'save',
      server: url,
      key: targets[i].key,
    })
  broadcast()
  routes()
}
async function go(ids) {
  if (!canTake(P.program)) return
  if (
    P.vertical >= 0 &&
    ids.some((i) => targets[i]?.vertical) &&
    !canTake(P.vertical)
  )
    return
  if (probingFps) return toast('Wait for the encoder test to finish')
  if (!info.encoder) return toast('FFmpeg is required in the Windows app')
  ids = ids.filter((i) => !active.has(String(i)))
  const conflict = duplicateRoute(targets.filter((t,i) => ids.includes(i) || active.has(String(i))))
  if (
    conflict &&
    !(await askConfirm(
      'Duplicate stream route · ' + conflict + '. Primary or backup keys overlap. Continue anyway?',
      { title: 'Duplicate route', confirmText: 'Continue', danger: true },
    ))
  )
    return
  if (
    streamProfile() === 'direct' &&
    !MediaRecorder.isTypeSupported(directMime)
  )
    return toast('Direct H.264 unavailable · select Auto in Settings')
  if (
    !ids.length ||
    ids.some((i) => !targets[i].srt && (!targets[i].key || !targets[i].url))
  )
    return toast('Configure a server and stream key first')
  if (
    !(await askConfirm(
      'Send program video and selected audio mixes using ' +
        profileName(streamProfile()) +
        ' to ' +
        ids
          .map(
            (i) =>
              endpointLabel(targets[i]) +
              ' (' + streamMix(targets[i]) + ')',
          )
          .join(', ') +
        '?',
      { title: 'Go live', confirmText: 'Start stream' },
    ))
  )
    return
  home()
  ids.forEach((i) =>
    start(String(i), streamProfile(), null, newPolicy(targets[i])),
  )
}
async function stopLive(i) {
  if (
    !(await askConfirm(
      'Stop ' + (i < 0 ? 'all streams' : targets[i].name) + '?',
      { title: 'Stop stream', confirmText: 'Stop', danger: true },
    ))
  )
    return
  targets.forEach((_, j) => {
    if (i === j || i < 0) stop(String(j))
  })
  home()
}
async function record() {
  if (active.has('record')) {
    if (
      await askConfirm('Stop and save the recording?', {
        title: 'Stop recording',
        confirmText: 'Stop & save',
        danger: true,
      })
    )
      stop('record')
    return
  }
  start('record')
}
function start(
  id,
  codec = streamProfile(),
  iso = null,
  policy = null,
  stemStream = null,
  processed = false,
) {
  resume()
  const t = targets[id],
    endpoint = policy?.usingBackup ? policy.backup : t,
    segment = id === 'record' && native ? segmentMinutes[segmentChoice] : 0,
    canvas = t?.vertical ? portrait : $('program')
  let video
  try {
    if (!stemStream) drawOutputs()
    const pipeline =
      !!native && (id === 'record' ? nativeProgram : !!t && nativeStreams)
    if (pipeline && (codec === 'direct' || segment))
      return toast('Select a native encoder and continuous recording.')
    const direct = id === 'record' ? directRecording : t && codec === 'direct'
    const isoCanvas =
      iso != null && processed
        ? surface(media[iso].videoWidth, media[iso].videoHeight)
        : null
    if (isoCanvas)
      paint(
        isoCanvas.getContext('2d'),
        { src: iso },
        isoCanvas.width,
        isoCanvas.height,
      )
    video =
      stemStream || pipeline
        ? null
        : isoCanvas
          ? isoCanvas.captureStream(P.fps).getVideoTracks()[0]
          : iso != null
            ? media[iso].srcObject.getVideoTracks()[0].clone()
            : canvas.captureStream(P.fps).getVideoTracks()[0]
    const rec = new MediaRecorder(
      stemStream ||
        new MediaStream([
          ...(video ? [video] : []),
          ...mixes[
            t ? (policy?.audioBus ?? t.audioBus ?? 0) : 1
          ].dest.stream.getAudioTracks(),
        ]),
      stemStream || pipeline
        ? { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 192000 }
        : {
            mimeType: direct ? directMime : 'video/webm;codecs=vp8,opus',
            ...(direct || segment
              ? { videoKeyFrameIntervalDuration: 2000 }
              : {}),
            videoBitsPerSecond:
              direct && t
                ? t.rate * 1000
                : t
                  ? Math.max(t.rate * 1200, 5000000)
                  : 10000000,
          },
    )
    let job = {
      id,
      pipeline,
      canvas,
      autoHardware: !!t && P.codec === 4 && ['nvenc', 'qsv', 'amf'].includes(codec),
      session: pipeline || id === 'record' ? ++recordingSession : undefined,
      iso,
      isoCanvas,
      policy,
      segment,
      rec,
      codec,
      video,
      queue: [],
      pending: false,
      ended: false,
      bytes: 0,
      progress: Date.now(),
      started: Date.now(),
    }
    active.set(id, job)
    if (iso != null)
      video.onended = () => {
        if (active.get(id) === job) stop(id)
      }
    rec.ondataavailable = (e) => {
      if (!e.data.size || active.get(id) !== job) return
      job.bytes += e.data.size
      if (native && job.bytes > 24000000) {
        fail(id)
        post('stop', id)
        return
      }
      job.queue.push(e.data)
      pump(job)
    }
    rec.onerror = () => {
      if (active.get(id) !== job) return
      fail(id)
      post('stop', id)
    }
    rec.onstop = () => {
      video?.stop()
      if (active.get(id) !== job) return
      if (!native) {
        if (!job.bytes) return fail(id)
        download(
          new Blob(job.queue, { type: 'video/webm' }),
          'OmegaCast-' + Date.now() + '.webm',
        )
        finish(id)
      } else {
        job.ended = true
        pump(job)
      }
    }
    if (t) t.status = 'Connecting'
    if (native)
      post('start', id, {
        ...(pipeline
          ? {
              pipeline: true,
              width: canvas.width,
              height: canvas.height,
              codec,
              fps: P.fps,
              rate: 10000,
              session: job.session,
            }
          : {}),
        ...(t
          ? {
              ...(t.srt
                ? { srt: t.srt }
                : {
                    url: (() => {
                      const q = endpoint.url.indexOf('?')
                      return q >= 0
                        ? endpoint.url.slice(0, q).replace(/\/$/, '') + '/' + endpoint.key + endpoint.url.slice(q)
                        : endpoint.url.replace(/\/$/, '') + '/' + endpoint.key
                    })(),
                  }),
              audioDelayMs: policy?.audioDelayMs ?? t.audioDelayMs ?? 0,
              rate: t.rate,
              fps: P.fps,
              codec,
            }
          : { segment, session: job.session, direct: !!direct }),
      })
    else ready(id)
    routes()
  } catch {
    video?.stop()
    fail(id)
  }
}
function ready(id) {
  let job = active.get(id)
  if (!job || job.retry) return
  if (job.stopping) {
    post('stop', id)
    return
  }
  if (job.pipeline && !job.firstPicture) {
    job.prepared = true
    job.lastAck = performance.now()
    return
  }
  if (stemIds.includes(id)) return readyStem(job)
  try {
    job.rec.start(250)
  } catch {
    post('stop', id)
    fail(id)
    return
  }
  if (id === 'record') {
    recordStart = Date.now()
    $('rec').classList.add('danger')
  }
}
function pump(job) {
  if (!native || job.pending) return
  if (!job.queue.length) {
    if (job.ended) post('stop', job.id)
    return
  }
  job.pending = true
  job.progress = Date.now()
  const blob = job.queue[0]
  if (job.transfer && blob.size <= job.transfer.byteLength) {
    blob
      .arrayBuffer()
      .then((bytes) => {
        if (active.get(job.id) !== job) return
        new Uint8Array(job.transfer).set(new Uint8Array(bytes))
        post('chunk', job.id, {
          session: job.session,
          length: bytes.byteLength,
        })
      })
      .catch(() => {
        if (active.get(job.id) !== job) return
        fail(job.id)
        post('stop', job.id)
      })
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    if (active.get(job.id) === job)
      post('chunk', job.id, {
        data: reader.result.slice(reader.result.lastIndexOf(',') + 1),
      })
  }
  reader.onerror = () => {
    if (active.get(job.id) !== job) return
    fail(job.id)
    post('stop', job.id)
  }
  reader.readAsDataURL(job.queue[0])
}
function stop(id) {
  const job = active.get(id)
  if (!job || job.stopping) return
  if (job.retry) {
    clearTimeout(job.timer)
    active.delete(id)
    targets[id].status = 'Offline'
    routes()
    return
  }
  job.stopping = true
  if (
    (stemIds.includes(id) || job.pipeline) &&
    job.rec.state === 'inactive' &&
    job.prepared
  )
    post('stop', id)
  if (job.rec.state !== 'inactive') job.rec.stop()
  if (id === 'record') {
    $('rec').textContent = 'Saving…'
    recordStart = null
  } else if (targets[id]) targets[id].status = 'Stopping'
  routes()
}
function fail(id) {
  const job = active.get(id)
  if (job?.retry) return
  if (job && targets[id] && retryStream(job)) return
  finish(id, true)
  toast(
    !targets[id]
      ? 'Recording failed. Check disk space and codec support.'
      : 'Stream failed. Check the server, key, encoder and connection.',
  )
}
function finish(id, error = false) {
  let job = active.get(id)
  active.delete(id)
  releasePictures(job)
  if (job?.transfer) native.releaseBuffer(job.transfer)
  if (job?.rec?.state === 'recording') job.rec.stop()
  job?.video?.stop()
  if (stemIds.includes(id)) finishStem(error)
  if (id === 'record') {
    recordStart = null
    $('rec').innerHTML = '<em></em>Record'
    $('rec').classList.remove('danger')
    if (!error)
      toast(
        native ? 'Recording saved to ' + info.folder : 'Recording downloaded',
      )
  } else if (targets[id]) targets[id].status = error ? 'Failed' : 'Offline'
  else if (isoIds.includes(id)) {
    if (!error) toast(id.toUpperCase() + ' saved to ' + info.folder)
    if ($('outputStats')) monitorPanel()
  }
  routes()
}
native?.addEventListener('message', ({ data: d }) => {
  let job = active.get(d.id)
  switch (d.type) {
    case 'notice':
      toast(d.text)
      break
    case 'systemLoad':
      systemSample = { time: Date.now(), cpu: d.processor, gpu: d.peak, availableMiB: d.availableMiB }
      if ($('machine'))
        $('machine').textContent =
          'System CPU ' +
          (d.processor == null ? '—' : d.processor + '%') +
          ' · Busiest GPU engine ' +
          (d.peak == null ? '—' : d.peak + '%')
      break
    case 'inputClosed':
      inputClosed()
      break
    case 'lowSpace':
      stopStems()
      isoIds.forEach(stop)
      if (active.has('record')) stop('record')
      toast(
        'Recording stopped. Less than 512 MB remains on the recording drive.',
      )
      break
    case 'credential':
      if (!d.ok) {
        toast(
          d.reason === 'tooLarge'
            ? 'Server and key exceed Windows Credential Manager size limit.'
            : d.reason === 'notFound'
              ? 'No saved credential found for this destination.'
              : 'Windows Credential Manager could not complete the request.',
        )
        break
      }
      if (d.op === 'read' && !active.has(d.id)) {
        if (d.id === '3')
          Object.assign(targets[3], { srt: null, name: 'Custom RTMP' })
        Object.assign(targets[d.id], {
          url: d.server,
          key: d.key,
          audioDelayMs: 0,
          backup: null,
        })
        if ($('panel').open && panelKind === 'dest:' + d.id)
          destinationDialog(Number(d.id))
        toast('Saved credential loaded · audio delay reset to 0 ms')
      } else if (d.op === 'forget') {
        if (d.existed !== false) {
          targets[d.id].key = ''
          toast('Saved credential removed')
        } else {
          toast('No saved credential existed for this destination')
        }
        if ($('panel').open && panelKind === 'dest:' + d.id)
          destinationDialog(Number(d.id))
      } else toast('Saved in Windows Credential Manager')
      break
    case 'info':
      info = d
      refreshChecks()
      if ($('segmentMode')) reliabilityPanel()
      break
    case 'conversion':
      toast(
        d.ok
          ? 'MP4 saved beside the original recording'
          : d.detail || 'Check for a completed recording or existing MP4',
      )
      break
    case 'profiles':
      if (!probingFps || (d.fps && d.fps!==probingFps)) break
      {
        const ids=d.available.filter(x=>profileIds.slice(0,4).includes(x))
        const rates=d.rates && Object.fromEntries(ids.filter(id=>Number.isFinite(d.rates[id]) &&
          d.rates[id]>=0).map(id=>[id,d.rates[id]]))
        tested={fps:probingFps,ids:rankProfiles(ids,rates,probingFps),rates}
      }
      probingFps = 0
      if ($('probeStatus')) $('probeStatus').textContent = probeLabel()
      toast(probeLabel())
      break
    case 'selected':
      if (d.role === 'second') {
        closeSecond()
        toast('Choose another extended monitor for Wall B')
        break
      }
      if (d.role === 'stage') {
        closeStage()
        toast('Choose a different extended display for stage')
        break
      }
      connecting = false
      if (d.ok) openWall()
      else toast('Select an extended display')
      break
    case 'closed':
      if (d.role === 'second') {
        closeSecond()
        if (d.message) toast(d.message)
        break
      }
      if (d.role === 'stage') closeStage()
      else wallClosed()
      if (d.message) toast(d.message)
      break
    case 'ready':
      ready(d.id)
      break
    case 'ack':
      if (job?.queue?.length) {
        job.bytes -= job.queue.shift().size
        job.pending = false
        job.progress = Date.now()
        pump(job)
      }
      break
    case 'pictureAck':
      if (job?.pipeline && job.session === d.session && job.awaiting) {
        job.awaiting = false
        job.lastAck = performance.now()
        if (!job.firstPicture && !job.stopping) {
          job.firstPicture = true
          ready(d.id)
        }
      }
      break
    case 'sending':
      if (job && Number.isFinite(d.fps)) {
        if (job.retry) break
        job.connectedAt ??= Date.now()
        if (!job.stats || d.frames !== job.stats.frames)
          job.reportTime = Date.now()
        job.stats = d
      }
      if (
        job &&
        !job.retry &&
        !job.stopping &&
        targets[d.id] &&
        targets[d.id].status !== 'Sending'
      ) {
        targets[d.id].status = 'Sending'
        routes()
      }
      break
    case 'failed':
      if (!job || job.retry) break
      if (
        job.autoHardware &&
        !job.stopping &&
        targets[d.id]?.status === 'Connecting'
      ) {
        active.delete(d.id)
        if (job.rec.state === 'recording') job.rec.stop()
        releasePictures(job)
        job.video?.stop()
        const next=nextEncoder(job) || 'cpu'
        if (job.policy) job.policy.softwareFallback = next==='cpu'
        toast('Hardware stream failed to start · trying '+profileName(next))
        start(d.id, next, null, job.policy)
        break
      }
      fail(d.id)
      break
    case 'stopped':
      if (job?.stopping) finish(d.id)
      break
    case 'remuxFailed':
      toast(d.detail || 'MKV remux failed. Original recording retained.')
      break
  }
})
window.addEventListener('beforeunload', (e) => {
  if (active.size) {
    e.preventDefault()
    e.returnValue = true
  }
})
setInterval(() => {
  updateHealth()
  refreshMonitor()
  refreshChecks()
  boardSignals()
  $('time').textContent = timer(performance.now() - started)
  $('clock').textContent = new Date().toLocaleTimeString()
  for (const [id, job] of active)
    if (
      (job.pending && Date.now() - job.progress > 18000) ||
      (job.policy &&
        !job.retry &&
        !job.stopping &&
        Date.now() - (job.reportTime || job.started) > 30000)
    ) {
      post('stop', id)
      fail(id)
    }
  if (recordStart) $('rec').textContent = '● ' + timer(Date.now() - recordStart)
  if (
    !$('outputStats') &&
    (active.size ||
      wallB.buffer ||
      outputBuffer ||
      confidence.buffer ||
      $('performanceSummary'))
  )
    post('systemLoad')
  sampleRenderRate()
  refreshPerformance()
}, 1000)
initRenderer()
post('info')
mixer()
startWorkspace()
load(P)
requestAnimationFrame(frame)
