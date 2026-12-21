'use strict'

// NDI Tools owns network discovery and decoding. Only bind explicitly
// selected Windows capture endpoints, never a fallback default device.
async function ndiPanel(index = -1, permission = false) {
  const project = P
  try {
    if (permission) {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      })
      stream.getTracks().forEach((track) => track.stop())
    }
    const devices = await navigator.mediaDevices.enumerateDevices()
    if (project !== P) return
    const devicesFor = (kind) =>
      devices.filter(
        (d) => d.kind === kind && d.deviceId && /\bNDI\b/i.test(d.label),
      )
    const cameras = devicesFor('videoinput'),
      sounds = devicesFor('audioinput')
    const options = (list) =>
      list
        .map(
          (d) =>
            '<option value="' +
            esc(d.deviceId) +
            '">' +
            esc(d.label) +
            '</option>',
        )
        .join('')
    modal(
      'NDI Webcam input',
      '<p>Select a network source in NDI Webcam from the optional NDI Tools package. Choose its Windows video endpoint here. Audio follows Program through the Screen channel.</p>' +
        (cameras.length
          ? '<label>Video<select id="ndiVideo">' +
            options(cameras) +
            '</select></label><label>Audio<select id="ndiAudio"><option value="">Silent</option>' +
            options(sounds) +
            '</select></label>' +
            btn('Connect input', 'connectNdi(' + index + ')', 'blue')
          : '<p>No labelled NDI video input found. Start NDI Webcam, then refresh.</p>') +
        row(
          btn('Refresh', 'ndiPanel(' + index + ')'),
          btn('Allow camera and mic labels', 'ndiPanel(' + index + ',true)'),
        ) +
        '<p>Allow briefly opens the default camera and microphone to request device labels. Connect uses only the selected endpoints.</p>',
    )
  } catch {
    toast('Check Windows camera and microphone permissions')
  }
}
function connectNdi(index) {
  const video = $('ndiVideo')?.value
  if (!video) return toast('Choose an NDI Webcam device')
  return capture(false, index, false, { video, audio: $('ndiAudio').value })
}

function editBankGroup() {
  const scene = P.scenes[P.preview]
  if (!scene) return
  modal(
    'Group preview shot',
    '<p>' +
      esc(scene.name) +
      ' · Use the same name on other shots to group them. Leave blank to remove the group.</p>' +
      field(
        'Group',
        'bankGroupName',
        scene.cameraGroup || '',
        'text',
        'maxlength="40"',
      ) +
      row(
        btn('Cancel', 'cameraBank()'),
        btn('Save group', 'saveBankGroup()', 'blue'),
      ),
  )
  $('bankGroupName').scene = scene
}
function saveBankGroup() {
  const scene = $('bankGroupName').scene
  if (!P.scenes.includes(scene)) return cameraBank()
  scene.cameraGroup = $('bankGroupName').value.trim()
  replay.group = ''
  save()
  cameraBank()
}
function cameraBank(page = 0) {
  const groups = [
    '',
    ...new Set(P.scenes.map((s) => s.cameraGroup).filter(Boolean)),
  ]
  if (!groups.includes(replay.group)) replay.group = ''

  const list = P.scenes
    .map((s, i) => i)
    .filter(
      (i) =>
        !P.sources[P.scenes[i].src]?.audio &&
        (!replay.group || P.scenes[i].cameraGroup === replay.group),
    )
  list.sort(
    (a, b) =>
      Number(!!P.sources[P.scenes[b].src].live) -
      Number(!!P.sources[P.scenes[a].src].live),
  )
  const tiles = list.slice(page * 6, page * 6 + 6)
  modal(
    'Camera Studio',
    row(
      btn('Adjust preview', 'cameraDesk()', 'blue'),
      btn('Rotation', 'rotationPanel()'),
      btn('Record inputs', 'monitorPanel()'),
      btn('PTZ', 'directorPanel(4)'),
      btn('Add source', 'addSource()'),
      btn('NDI Webcam', 'ndiPanel()'),
      btn('Headphones', 'headphonePanel()'),
      '<span class="grow"></span>',
      page ? btn('Previous', 'cameraBank(' + (page - 1) + ')') : '',
      list.length > (page + 1) * 6
        ? btn('Next', 'cameraBank(' + (page + 1) + ')')
        : '',
    ) +
      row(
        select(
          'Group',
          'bankGroup',
          groups.map((g) => g || 'All shots'),
          groups.indexOf(replay.group),
        ),
        btn('Group preview', 'editBankGroup()'),
        btn('Replay', 'directorPanel()'),
        check('Single-click cut', 'bankDirect', false),
      ) +
      '<div class="cameraBank">' +
      tiles
        .map(
          (i) =>
            '<button data-angle="' +
            i +
            '" onclick="bankCue(' +
            i +
            ')"><canvas width="320" height="180"></canvas><span>' +
            esc(P.scenes[i].name) +
            '</span><small></small></button>',
        )
        .join('') +
      '</div>' +
      row(
        '<strong id="bankReady"></strong><span class="grow"></span>',
        '<button id="bankStop" class="danger" hidden onclick="stopCycle()">Stop rotation</button>',
        btn('Cut', 'take("Cut")'.replaceAll('"', '&quot;'), 'danger'),
        btn('Auto · ' + esc($('effect').value), 'take()', 'blue'),
      ) +
      '<p>Choose a picture to preview, then Cut or Auto to take it live. Cameras appear first. A manual take stops the show runner.</p>',
  )
  if ($('bankGroup'))
    $('bankGroup').onchange = (e) => {
      replay.group = groups[+e.target.value]
      cameraBank()
    }
  bankFrames()
}
function bankCue(i) {
  stopCycle()
  if (transition || !P.scenes[i]) return
  const direct = $('bankDirect')?.checked
  if (direct && (fade || fadeTarget || i === P.program || !canTake(i))) return
  P.preview = i
  render()
  if (direct) take('Cut')
  bankFrames()
}
function bankFrames() {
  if (!$('bankReady') || !$('panel').open) return
  for (const tile of document.querySelectorAll('[data-angle]')) {
    const i = +tile.dataset.angle,
      offline = !!missing(i)
    const state = offline
      ? 'Offline'
      : i === P.program
        ? 'Program'
        : transition?.target === i
          ? 'Taking'
          : P.preview === i
            ? 'Preview'
            : 'Ready'
    tile.dataset.tally = state
    tile.querySelector('small').textContent = state
    draw(tile.querySelector('canvas'), P.scenes[i])
  }
  $('bankStop').hidden = !cameraCycle
  if (cameraCycle)
    $('bankStop').textContent =
      'Stop rotation · ' +
      Math.max(0, Math.ceil((cameraCycle.next - Date.now()) / 1000)) +
      's'
  $('bankReady').textContent =
    'Preview · ' + (P.scenes[P.preview]?.name || 'None')
}

function headphonePanel() {
  resume()
  const mix = mixes[3]
  modal(
    'Headphone mix',
    '<p>Post-fader controls affect headphones only. Solo respects monitor routing and master mute. Use headphones to avoid feedback.</p>' +
      check(
        'Enable monitoring',
        'listenOn',
        monitorGain.gain.value > 0,
      ).replace(
        '<input',
        '<input onchange="monitorGain.gain.value=+this.checked"',
      ) +
      mix.stems
        .map(
          (stem, i) =>
            '<section class="listenStrip">' +
            row(
              '<strong>' +
                esc(labels[i]) +
                '</strong><span class="grow"></span><span id="listenRead' +
                i +
                '"></span>',
              btn(
                'Solo',
                'monitorSolo(' + i + ')',
                mix.solo === i ? 'blue' : '',
              ),
            ) +
            field(
              'Level',
              'listenLevel' + i,
              Math.round(stem.trim.gain.value * 100),
              'range',
              'min="0" max="120" oninput="adjustMonitor(' + i + ')"',
            ) +
            field(
              'Pan',
              'listenPan' + i,
              Math.round(stem.pan.pan.value * 100),
              'range',
              'min="-100" max="100" oninput="adjustMonitor(' + i + ')"',
            ) +
            '</section>',
        )
        .join('') +
      row(btn('Reset mix', 'resetMonitor()'), btn('Routing', 'audioRoutes()')),
  )
  mix.stems.forEach((_, i) => adjustMonitor(i))
}
function adjustMonitor(i) {
  const stem = mixes[3].stems[i],
    level = +$('listenLevel' + i).value,
    pan = +$('listenPan' + i).value
  stem.trim.gain.value = level / 100
  stem.pan.pan.value = pan / 100
  $('listenRead' + i).textContent =
    (stem.gain.value ? '' : 'Unrouted · ') +
    level +
    '% · ' +
    (pan ? (pan < 0 ? 'L ' : 'R ') + Math.abs(pan) : 'Center')
}
function monitorSolo(i) {
  const mix = mixes[3]
  mix.solo = mix.solo === i ? null : i
  mix.stems.forEach(
    (s, n) =>
      (s.listen.gain.value = Number(mix.solo == null || n === mix.solo)),
  )
  headphonePanel()
}
function resetMonitor() {
  mixes[3].stems.forEach((s) => {
    s.trim.gain.value = 1
    s.pan.pan.value = 0
  })
  monitorSolo(null)
}
