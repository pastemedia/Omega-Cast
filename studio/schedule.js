'use strict'
let cueTimer,
  deadline = 0,
  scheduleLoop = false
function stopSchedule() {
  clearTimeout(cueTimer)
  deadline = 0
  $('schedule').hidden = true
}
function startSchedule() {
  if (!P.scenes.length) return toast('Create a scene first')
  stopSchedule()
  scheduleLoop = $('repeat').checked
  let at = $('at').value ? new Date($('at').value).getTime() : Date.now()
  if (!Number.isFinite(at) || at < Date.now() - 1000)
    return toast('Pick a future time or leave the start blank')
  P.scenes.forEach((s, i) => {
    s.duration = Math.min(
      86400,
      Math.max(1, Number($('duration' + i).value) || 10),
    )
  })
  save()
  home()
  const cueCount = P.scenes.length
  function schedule(i, ms) {
    deadline = Date.now() + ms
    $('schedule').hidden = false
    $('schedule').textContent = 'Stop show'
    cueTimer = setTimeout(() => {
      if (i >= cueCount) {
        if (!scheduleLoop) return stopSchedule()
        i = 0
      }
      if (!canTake(i, true)) return stopSchedule()
      transition = null
      P.preview = i
      take('Cut')
      let scene = P.scenes[i]
      for (let k of ['wall', 'vertical'])
        if (
          Number.isInteger(scene[k]) &&
          (scene[k] === -1 || P.scenes[scene[k]])
        )
          P[k] = scene[k]
      render()
      schedule(i + 1, 1000 * scene.duration)
    }, ms)
  }
  if (at - Date.now() > 2147483647)
    return toast('Choose a start within 24 days')
  schedule(0, Math.max(0, at - Date.now()))
}
function cueSettings(i) {
  let s = P.scenes[i]
  const list = [
    'Keep current',
    'Follow program',
    ...P.scenes.map((s) => s.name),
  ]
  modal(
    'Cue · ' + s.name,
    select('LED wall', 'wallCue', list, (s.wall ?? -2) + 2) +
      select('Portrait', 'portraitCue', list, (s.vertical ?? -2) + 2) +
      btn('Save cue', 'saveCue(' + i + ')', 'blue'),
  )
}
function saveCue(i) {
  let s = P.scenes[i]
  for (let [key, id] of [
    ['wall', 'wallCue'],
    ['vertical', 'portraitCue'],
  ]) {
    let value = Number($(id).value) - 2
    if (value === -2) delete s[key]
    else s[key] = value
  }
  save()
  runner()
}
function playlist() {
  let html = P.scenes
    .map((s, i) =>
      field(
        esc(s.name) + ' · seconds',
        'duration' + i,
        s.duration || 10,
        'number',
        'min="1" max="86400"',
      ),
    )
    .join('')
  modal(
    'Timed playback',
    field('Start · blank for now', 'at', '', 'datetime-local') +
      check('Loop show', 'repeat', scheduleLoop) +
      html +
      '<p>Plays all cues in order while the studio is open. This never starts a stream or recording.</p>' +
      btn('Start playback', 'startSchedule()', 'blue'),
  )
}
setInterval(() => {
  if (deadline)
    $('schedule').textContent = 'Stop show · ' + timer(deadline - Date.now())
}, 500)
