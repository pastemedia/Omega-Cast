'use strict'
let show = null,
  deadline = 0,
  cueTimer
const cueEffects = [
  'Cut',
  'Fade',
  'Wipe',
  'Dip to black',
  'Iris',
  'Barn doors',
  'Slide left',
  'Diagonal',
  'Blinds',
]
const cueDuration = (s) =>
  Math.min(86400, Math.max(1, Number(s?.duration) || 10))
const cueEffect = (s) => (cueEffects.includes(s?.effect) ? s.effect : 'Cut')
const transitionMs = (s) =>
  Math.min(3000, Math.max(100, Number(s?.transitionMs) || 500))
function nextIndex(step = 1) {
  const count = show?.count ?? P.scenes.length
  if (!count) return -1
  if (show?.phase === 'waiting' || show?.prior === 'waiting') return show.index
  const i = P.program + step
  if (show && !show.loop && (i >= count || i < 0)) return -1
  return (i + count) % count
}
function stepCue(step) {
  if (transition) return
  const index = nextIndex(step)
  if (index < 0) {
    if (step > 0) stopSchedule()
    return
  }
  runCue(index, false)
}
function stopSchedule() {
  clearTimeout(cueTimer)
  deadline = 0
  show = null
  $('schedule').hidden = true
  refreshRunner()
}
function refreshRunner() {
  if ($('runList') && $('panel').open) runner()
  if (multiview) boardLabels()
}
function arm(delay) {
  clearTimeout(cueTimer)
  deadline = Date.now() + delay
  const expected = show
  cueTimer = setTimeout(() => {
    if (!show || show !== expected) return
    stepCue(1)
  }, delay)
}
function pauseSchedule() {
  if (!show || transition) return
  if (show.phase === 'paused') {
    show.phase = show.prior
    delete show.prior
    arm(show.remaining)
  } else if (['running', 'waiting'].includes(show.phase)) {
    show.remaining = Math.max(0, deadline - Date.now())
    show.prior = show.phase
    show.phase = 'paused'
    clearTimeout(cueTimer)
    deadline = 0
  }
  refreshRunner()
  updateClock()
}
function startSchedule() {
  if (!P.scenes.length || transition) return toast('A ready scene is required')
  const at = $('at').value ? new Date($('at').value).getTime() : Date.now()
  if (!Number.isFinite(at) || at < Date.now() - 1000)
    return toast('Pick a future time or leave the start blank')
  if (at - Date.now() > 2147483647)
    return toast('Choose a start within 24 days')
  const index = Number($('fromCue').value)
  const durations = P.scenes.map((_, i) => Number($('duration' + i)?.value))
  if (durations.some((d) => !Number.isFinite(d) || d < 1 || d > 86400))
    return toast('Enter 1–86400 seconds for each cue.')
  const loop = $('repeat').checked
  stopCycle()
  stopSchedule()
  P.scenes.forEach((s, i) => (s.duration = durations[i]))
  show = { phase: 'waiting', index, count: P.scenes.length, loop }
  save()
  home()
  arm(Math.max(0, at - Date.now()))
  updateClock()
}
function runCue(i, showRunner = true) {
  if (transition || !P.scenes[i]) return
  if (show && i >= show.count)
    return toast('Stop playback before taking a newly added cue.')
  if (!canTake(i, true)) {
    stopSchedule()
    return
  }
  if (show) {
    clearTimeout(cueTimer)
    deadline = 0
    show.index = i
    show.phase = 'taking'
    delete show.prior
  }
  P.preview = i
  const s = P.scenes[i]
  const effect = P.program === i ? 'Cut' : cueEffect(s)
  take(effect, { index: i, duration: transitionMs(s), session: show })
  if (showRunner || ($('runList') && $('panel').open)) runner()
}
function finishCue(cue) {
  const s = P.scenes[cue.index]
  for (const k of ['wall', 'wallB', 'vertical']) {
    const n = s[k]
    if (Number.isInteger(n) && (n === -1 || P.scenes[n])) P[k] = n
  }
  if (show && cue.session === show) {
    show.phase = s.manual ? 'hold' : 'running'
    if (!s.manual) arm(cueDuration(s) * 1000)
  }
  updateClock()
}
function cueClock() {
  const remaining =
    show?.phase === 'paused'
      ? show.remaining
      : Math.max(0, deadline - Date.now())
  const label = show
    ? {
        waiting: 'Starts in',
        running: 'Remaining',
        paused: 'Paused',
        hold: 'Manual hold',
        taking: 'Transition',
      }[show.phase]
    : 'Manual'
  const time =
    show && ['waiting', 'running', 'paused'].includes(show.phase)
      ? timer(remaining + 999)
      : ''
  return { remaining, label, time }
}
function updateClock() {
  const { remaining, label, time } = cueClock()
  $('schedule').hidden = !show
  if (show) $('schedule').textContent = 'Stop show · ' + (time || label)
  if ($('runTime')) {
    $('runTime').textContent = time || '—'
    $('runPhase').textContent = label
    $('runTime').classList.toggle(
      'pg',
      show?.phase === 'running' && remaining <= 5000,
    )
  }
}
function runner() {
  const next = nextIndex()
  const current = P.scenes[P.program]
  const upcoming = P.scenes[next]
  const controls = show
    ? (['paused', 'waiting', 'running'].includes(show.phase)
        ? btn(
            show.phase === 'paused' ? 'Resume timer' : 'Pause timer',
            'pauseSchedule()',
          )
        : '') + btn('Stop show', 'stopSchedule()', 'danger')
    : btn(icon('timer') + 'Timed playback', 'playlist()')
  const list = P.scenes
    .map((s, i) => {
      const state = i === P.program ? 'onAir' : i === next ? 'queued' : ''
      return (
        '<div class="cueRow ' +
        state +
        '"><small>' +
        pad(i + 1) +
        '</small><canvas id="cueImg' +
        i +
        '" width="192" height="108"></canvas><div class="cueInfo"><strong>' +
        esc(s.name) +
        '</strong><small>' +
        esc(s.note || '') +
        '</small></div><small>' +
        cueEffect(s) +
        '</small><small>' +
        (s.manual ? 'Hold' : timer(cueDuration(s) * 1000)) +
        '</small>' +
        btn(
          i === P.program ? 'Program' : i === next ? 'Take next' : 'Take',
          'runCue(' + i + ')',
          i === next ? 'blue' : '',
        ) +
        '<button title="Edit cue" onclick="cueSettings(' +
        i +
        ')">' +
        icon('settings-2') +
        '</button>' +
        '<button title="Move earlier" ' +
        (!i || show ? 'disabled' : '') +
        ' onclick="moveCue(' +
        i +
        ')">' +
        icon('arrow-up') +
        '</button></div>'
      )
    })
    .join('')
  const scroll = $('runList')?.scrollTop || 0
  modal(
    'Show Runner',
    '<div id="runHead"><div><small class="pg">PROGRAM</small><strong>' +
      esc(current?.name || 'No scene') +
      '</strong></div><div><small class="pv">UP NEXT</small><strong>' +
      esc(upcoming?.name || 'End of show') +
      '</strong></div><div><small id="runPhase"></small><strong id="runTime"></strong></div></div>' +
      '<div id="runList">' +
      (list || '<p>Add media to build your show.</p>') +
      '</div>' +
      '<div class="row runControls">' +
      btn(icon('plus') + 'Scene', 'scene()') +
      controls +
      '<span class="grow"></span>' +
      btn(icon('skip-back') + 'Previous', 'stepCue(-1)') +
      btn(
        next < 0 && show ? 'Finish' : 'Next cue ' + icon('skip-forward'),
        'stepCue(1)',
        'blue',
      ) +
      '</div>',
  )
  $('runList').scrollTop = scroll
  $('runList .queued')?.scrollIntoView({ block: 'nearest' })
  updateClock()
  runnerFrames()
}
function runnerFrames() {
  if (!$('runList') || !$('panel').open) return
  const list = $('runList')
  for (const row of list.children) {
    if (
      row.offsetTop + row.offsetHeight < list.scrollTop ||
      row.offsetTop > list.scrollTop + list.clientHeight
    )
      continue
    const c = row.querySelector('canvas')
    if (c) draw(c, P.scenes[+c.id.slice(6)])
  }
}
function cueSettings(i) {
  if (transition) return toast('Wait for the transition to finish.')
  let s = P.scenes[i]
  const list = [
    'Keep current',
    'Follow program',
    ...P.scenes.map((s) => s.name),
  ]
  modal(
    'Cue ' + pad(i + 1) + ' · ' + s.name,
    field('Operator note', 'cueNote', s.note, 'text', 'maxlength="180"') +
      select(
        'Transition',
        'cueEffect',
        cueEffects,
        cueEffects.indexOf(cueEffect(s)),
      ) +
      field(
        'Transition (ms)',
        'cueMs',
        transitionMs(s),
        'number',
        'min="100" max="3000"',
      ) +
      field(
        'Time on air (seconds)',
        'cueSeconds',
        cueDuration(s),
        'number',
        'min="1" max="86400"',
      ) +
      check('Wait for Next cue', 'cueManual', s.manual) +
      select('Wall A', 'wallCue', list, (s.wall ?? -2) + 2) +
      select('Wall B', 'secondCue', list, (s.wallB ?? -2) + 2) +
      select('Portrait', 'portraitCue', list, (s.vertical ?? -2) + 2) +
      '<p>Time on air starts after the transition. Changes apply on the next take. Notes stay in Show Runner.</p>' +
      '<div class="row">' +
      btn('Back', 'runner()') +
      btn('Save cue', 'saveCue(' + i + ')', 'blue') +
      '</div>',
  )
}
function saveCue(i) {
  const s = P.scenes[i],
    duration = Number($('cueSeconds').value),
    ms = Number($('cueMs').value)
  if (!(duration >= 1 && duration <= 86400 && ms >= 100 && ms <= 3000))
    return toast('Use 1–86400 seconds and a transition of 100–3000 ms.')
  Object.assign(s, {
    duration,
    transitionMs: ms,
    effect: cueEffects[+$('cueEffect').value],
    manual: $('cueManual').checked,
    note: $('cueNote').value.trim(),
  })
  for (const [key, id] of [
    ['wall', 'wallCue'],
    ['wallB', 'secondCue'],
    ['vertical', 'portraitCue'],
  ]) {
    const value = Number($(id).value) - 2
    if (value === -2) delete s[key]
    else s[key] = value
  }
  save()
  runner()
}
function playlist() {
  const html = P.scenes
    .map((s, i) =>
      field(
        pad(i + 1) +
          ' · ' +
          esc(s.name) +
          (s.manual ? ' · Hold' : ' · seconds'),
        'duration' + i,
        cueDuration(s),
        'number',
        'min="1" max="86400"' + (s.manual ? ' disabled' : ''),
      ),
    )
    .join('')
  modal(
    'Timed playback',
    select(
      'Start with',
      'fromCue',
      P.scenes.map((s, i) => pad(i + 1) + ' · ' + s.name),
      0,
    ) +
      field('Start · blank for now', 'at', '', 'datetime-local') +
      check('Loop show', 'repeat', false) +
      html +
      '<p>Manual holds wait for Next cue. Loop returns to cue 01. Playback never starts streaming or recording.</p>' +
      btn('Start playback', 'startSchedule()', 'blue') +
      btn('Back', 'runner()'),
  )
}
setInterval(updateClock, 250)
