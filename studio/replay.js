'use strict'

// A single atlas and timestamp per tick keep all three views together.
// Slot zero holds Program at 640x360. The two optional views share a row.
function captureReplay(frame, canvas, now) {
  const c = frame.image.getContext('2d')
  c.drawImage(canvas, 0, 0, 640, 360)
  frame.time = now
  frame.available = [true]
  replay.angles.forEach((scene, i) => {
    if (!scene) return
    const index = P.scenes.indexOf(scene)
    c.save()
    try {
      c.translate(i * 320, 360)
      c.beginPath()
      c.rect(0, 0, 320, 180)
      c.clip()
      c.fillStyle = 'black'
      c.fillRect(0, 0, 320, 180)
      if (index < 0 || missing(index)) return
      paint(c, scene, 320, 180)
      frame.available[i + 1] = true
    } catch {
      frame.available[i + 1] = false
    } finally {
      c.restore()
    }
  })
}
function drawReplayView(c, frame, angle, x, y, w, h) {
  if (!frame.available[angle]) angle = 0
  if (angle)
    c.drawImage(frame.image, (angle - 1) * 320, 360, 320, 180, x, y, w, h)
  else c.drawImage(frame.image, 0, 0, 640, 360, x, y, w, h)
}
function replaySetup() {
  if (replay.play) return toast('Return live before selecting angles')
  const choices = P.scenes
    .map((s, i) =>
      P.sources[s.src]?.audio
        ? ''
        : '<option value="' + i + '">' + esc(s.name) + '</option>',
    )
    .join('')
  modal(
    'Replay angles',
    '<p>Choose up to two additional scenes. Changing angles clears the rolling buffer. Saved highlights stay in this session.</p>' +
      [0, 1]
        .map(
          (i) =>
            '<label>Angle ' +
            (i + 1) +
            '<select id="angle' +
            i +
            '"><option value="-1">Off</option>' +
            choices +
            '</select></label>',
        )
        .join('') +
      row(
        btn('Cancel', 'directorPanel()'),
        btn('Apply angles', 'setReplayAngles()', 'blue'),
      ),
  )
  replay.angles.forEach((s, i) => ($('angle' + i).value = P.scenes.indexOf(s)))
}
function setReplayAngles() {
  const angles = [0, 1].map((i) => P.scenes[+$('angle' + i).value] || null)
  if (angles[0] && angles[0] === angles[1])
    return toast('Choose different scenes')
  if (angles.some((s) => s && missing(P.scenes.indexOf(s))))
    return toast('Choose ready scenes')
  returnLive()
  replay.angles = angles
  replay.angle = 0
  directorPanel()
}
function angleNames() {
  return ['Program', ...replay.angles.map((s) => s?.name)]
}
function angleStrip(names) {
  return (
    '<div class="replayStrip">' +
    names
      .map((name, i) =>
        name == null
          ? ''
          : '<button data-view="' +
            i +
            '" onclick="selectReplayView(' +
            i +
            ')"><canvas width="320" height="180"></canvas><span>' +
            esc(name) +
            '</span></button>',
      )
      .join('') +
    '</div>'
  )
}
function selectReplayView(i) {
  if (replay.play) replay.play.angle = i
  else replay.angle = i
  refreshReplayViews()
}
function refreshReplayViews() {
  const play = replay.play
  const frame = play ? play.frames[play.index] : replay.frames.at(-1)
  for (const b of document.querySelectorAll('[data-view]')) {
    const i = +b.dataset.view
    b.classList.toggle('blue', (play?.angle ?? replay.angle) === i)
    const c = b.querySelector('canvas').getContext('2d')
    if (frame?.available[i]) drawReplayView(c, frame, i, 0, 0, 320, 180)
    else {
      c.fillStyle = '#0c1422'
      c.fillRect(0, 0, 320, 180)
      c.fillStyle = '#bac6da'
      c.font = '20px sans-serif'
      c.textAlign = 'center'
      c.fillText(frame ? 'No signal' : 'Waiting', 160, 90)
    }
  }
}
function beginReplay(frames, names, angle, reel = null) {
  if (hd.player?.air || hd.player?.starting || replay.play || frames.length < 2 || fade || fadeTarget || transition)
    return toast('Finish the transition or blackout and check the clip')
  stopCycle()
  stopSchedule()
  replay.play = {
    frames,
    names,
    angle,
    start: frames[0].time,
    end: replayEnd(frames),
    protected: new Set(frames),
    reel,
    part: 0,
    at: performance.now(),
    speed: replay.speed,
    index: 0,
  }
  revision++
  if ($('replayRead')) directorPanel()
}
// Anchor to the captured timestamp, not an assumed frame rate. All angles
// share this clock, including when a source drops out during a replay.
function seekReplay(index) {
  const p = replay.play
  if (!p || !Number.isFinite(index)) return
  p.index = Math.min(p.frames.length - 1, Math.max(0, Math.round(index)))
  p.start = p.frames[p.index].time
  p.paused = p.at = performance.now()
  revision++
  directorStatus()
}
function stepReplay(delta) {
  if (replay.play) seekReplay(replay.play.index + delta)
}
function nextReplayAngle() {
  const p = replay.play
  if (!p) return
  for (let n = 1; n <= p.names.length; n++) {
    const i = (p.angle + n) % p.names.length
    if (p.names[i] != null && p.frames[p.index].available[i]) {
      selectReplayView(i)
      directorStatus()
      return
    }
  }
}
function replayTransport(p) {
  return '<div id="replayTransport">' +
    '<div class="row"><strong>On-air position</strong><span class="grow"></span><output id="replayPosition"></output></div>' +
    '<input type="range" id="replaySeek" aria-label="On-air replay frame" min="0" max="' +
    (p.frames.length - 1) + '" value="' + p.index + '" oninput="seekReplay(+this.value)">' +
    row(btn('Previous frame', 'stepReplay(-1)'), btn('Next frame', 'stepReplay(1)'),
      btn('Next angle', 'nextReplayAngle()')) +
    '<small>Scrubbing or stepping pauses the picture on air. Audio stays live.</small></div>'
}
function refreshReplayPosition() {
  const p = replay.play
  if (!p || !$('replaySeek')) return
  const elapsed = p.frames[p.index].time - p.frames[0].time
  const duration = p.frames.at(-1).time - p.frames[0].time
  $('replaySeek').value = p.index
  $('replayPosition').textContent = 'Frame ' + (p.index + 1) + ' / ' + p.frames.length +
    ' · ' + (elapsed / 1000).toFixed(2) + ' / ' + (duration / 1000).toFixed(2) + ' s'
  $('replayPause').textContent = p.paused == null ? 'Pause' : 'Resume'
}
function toggleReplayPause() {
  const p = replay.play
  if (!p) return
  if (p.paused == null) p.paused = performance.now()
  else {
    p.at += performance.now() - p.paused
    p.paused = null
  }
  directorStatus()
}
function changeReplaySpeed(speed) {
  if (!replayRates.includes(speed)) return
  const p = replay.play
  if (p) {
    const now = p.paused ?? performance.now()
    p.start += (now - p.at) * p.speed
    p.at = now
    p.speed = speed
  }
  replay.speed = speed
  if ($('clipRate')) $('clipRate').value = replayRates.indexOf(speed)
  for (const button of document.querySelectorAll('.speedPads button')) {
    const selected = Number(button.dataset.speed) === speed
    button.classList.toggle('blue',selected)
    button.setAttribute('aria-pressed',String(selected))
  }
}
function saveHighlight() {
  const f = replay.frames
  if (replay.play || !replay.armed || f.length < 2 || fade || fadeTarget)
    return toast('Fill the buffer before saving')
  const frames = f.filter(
    (q) => q.time >= f.at(-1).time - replay.duration * 1000,
  )
  if (frames.length < 2) return toast('Wait for more footage')
  if (
    replay.clips.reduce((n, q) => n + q.frames.length, 0) + frames.length >
    90
  )
    return toast('Highlight storage full. Export and remove a clip first.')
  // Transfer ownership so the rolling buffer cannot overwrite a saved clip.
  replay.frames = []
  replay.clips.push({
    frames,
    names: angleNames(),
    angle: replay.angle,
    first: 0,
    last: frames.length - 1,
    title: 'Highlight ' + ++replay.serial,
  })
  clipEditor(replay.clips.length - 1)
  toast('Highlight saved · rolling buffer restarted')
}
function clipEditor(i) {
  const q = replay.clips[i]
  if (!q || replay.play) return toast('Return live before editing')
  const max = q.frames.length - 1
  modal(
    'Highlight editor',
    field('Name', 'clipName', q.title, 'text', 'maxlength="64"') +
      '<canvas id="clipView" width="640" height="360"></canvas><div id="clipTime" class="directorReadout"></div>' +
      field(
        'Scrub',
        'clipSeek',
        q.first,
        'range',
        'min="0" max="' + max + '"',
      ) +
      select(
        'Angle',
        'clipAngle',
        q.names.map((n) => n ?? 'Off'),
        q.angle,
      ) +
      row(
        btn('Mark in', 'markClip(true)'),
        btn('Mark out', 'markClip(false)'),
        btn('Full clip', 'markClip(null)'),
      ) +
      row(
        btn('Back', 'directorPanel()'),
        btn('Play on Program', 'playHighlight(' + i + ')', 'blue'),
        btn('Export WebM', 'exportHighlight(' + i + ')'),
        replay.speed !== 1 ? btn('Export at ' + replay.speed + '×', 'exportHighlight(' + i + ', replay.speed)') : '',
        btn('Remove', 'removeHighlight(' + i + ')', 'danger'),
      ) +
      '<p>Changes are kept in this session. Export WebM uses real time. Speed export follows the selected rate. Both are silent. Missing views use Program.</p>',
  )
  $('clipView').clip = q
  for (const option of $('clipAngle').options)
    option.disabled = q.names[+option.value] == null
  $('clipName').oninput = (e) =>
    (q.title = e.target.value.trim() || 'Highlight')
  $('clipAngle').onchange = (e) => {
    q.angle = +e.target.value
    previewClip()
  }
  $('clipSeek').oninput = previewClip
  previewClip()
}
function markClip(first) {
  const q = $('clipView').clip,
    n = +$('clipSeek').value
  if (first === null) {
    q.first = 0
    q.last = q.frames.length - 1
  } else if (first ? n >= q.last : n <= q.first)
    return toast('Out must follow In')
  else q[first ? 'first' : 'last'] = n
  previewClip()
}
function previewClip() {
  const canvas = $('clipView'),
    q = canvas.clip,
    n = +$('clipSeek').value
  const seconds = (i) =>
    ((q.frames[i].time - q.frames[0].time) / 1000).toFixed(2)
  drawReplayView(canvas.getContext('2d'), q.frames[n], q.angle, 0, 0, 640, 360)
  $('clipTime').textContent =
    'Frame ' +
    (n + 1) +
    ' · ' +
    seconds(n) +
    ' s　 In ' +
    seconds(q.first) +
    '　 Out ' +
    seconds(q.last) +
    (q.frames[n].available[q.angle] ? '' : ' · Program fallback')
}
function playHighlight(i) {
  const q = replay.clips[i]
  if (!q) return
  beginReplay(q.frames.slice(q.first, q.last + 1), q.names, q.angle)
  if (replay.play && !$('replayRead')) directorPanel()
}
async function removeHighlight(i) {
  if (replay.play || replay.exporting) return toast('Wait for export to finish')
  if (
    !(await askConfirm('Remove this highlight from the session?', {
      title: 'Remove highlight',
      confirmText: 'Remove',
      danger: true,
    }))
  )
    return
  replay.clips.splice(i, 1)
  directorPanel()
}
async function exportHighlight(i, speed = 1) {
  const state = replay,
    q = state.clips[i]
  if (!q || state.exporting) return toast('Check the clip or wait for export')
  const { angle, title } = q,
    frames = q.frames.slice(q.first, q.last + 1)
  state.exporting = true
  let stream
  try {
    const canvas = surface(640, 360),
      c = canvas.getContext('2d'),
      chunks = []
    stream = canvas.captureStream(30)
    const recorder = new MediaRecorder(stream, {
      mimeType: 'video/webm;codecs=vp8',
      videoBitsPerSecond: 3000000,
    })
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data)
    }
    const finished = new Promise((resolve) => {
      recorder.onerror = () => resolve(false)
      recorder.onstop = () => resolve(true)
    })
    recorder.start()
    toast('Exporting ' + title)
    const start = performance.now()
    for (const [index, frame] of frames.entries()) {
      if (state !== replay || recorder.state === 'inactive') break
      drawReplayView(c, frame, angle, 0, 0, 640, 360)
      const next = frames[index + 1]
      await new Promise((resolve) => {
        setTimeout(
          resolve,
          start + ((next?.time ?? replayEnd(frames)) - frames[0].time) / speed - performance.now(),
        )
      })
    }
    if (recorder.state !== 'inactive') recorder.stop()
    if (!(await finished) || !chunks.length) throw Error()
    if (state === replay)
      download(
        new Blob(chunks, { type: 'video/webm' }),
        title.replace(/[^\p{L}\p{N} _-]/gu, '_') + (speed === 1 ? '' : '-' + speed + 'x') + '.webm',
      )
  } catch {
    toast('WebM export failed. Check VP8 support.')
  } finally {
    stream?.getTracks().forEach((t) => t.stop())
    state.exporting = false
  }
}
