'use strict'

const replayRates = [0.125, 0.25, 0.5, 0.75, 1]
function bufferLiveFrame(canvas, now) {
  const f = replay.frames
  const period = 1000 / replay.cadence
  if (now - (f.at(-1)?.time ?? -Infinity) < period - 2) return
  const limit = 90 * period
  let frame = f.length >= 90 || now - f[0]?.time > limit ? f.shift() : null
  // Never recycle a capture still referenced by an on-air replay.
  if (!frame || replay.play?.protected.has(frame))
    frame = { image: surface(640, replay.angles.some(Boolean) ? 540 : 360) }
  captureReplay(frame, canvas, now)
  f.push(frame)
  while (f.length > 1 && now - f[0].time > limit) f.shift()
}
function replayEnd(frames) {
  const last = frames.at(-1).time
  return last + Math.max(16, Math.min(100, last - frames.at(-2).time))
}
function replayOptions() {
  const lengths = replay.cadence === 30 ? [1,2,3] : [2,4,6]
  return '<div class="sportsOptions">' +
    (replay.play ? '' :
      select('Capture', 'captureMode', ['6 s · 15 fps','3 s · 30 fps'],
        replay.cadence===30 ? 1 : 0, 'onchange="setCaptureMode(+this.value)"') +
      select('Clip length','clipDuration',lengths.map(n=>n+' s'),lengths.indexOf(replay.duration),
        'onchange="replay.duration=(+this.value+1)*(replay.cadence===30?1:2)"')) +
    select('Playback speed','clipRate',['⅛ speed','¼ speed','½ speed','¾ speed','Real time'],
      replayRates.indexOf(replay.speed),'onchange="changeReplaySpeed(replayRates[this.value])"') +
    (replay.play ? '<div class="speedPads">'+[0.125,0.25,0.5,0.75,1].map(speed=>
      '<button data-speed="'+speed+'" aria-pressed="'+(replay.speed===speed)+'" class="'+
      (replay.speed===speed?'blue':'')+'" onclick="changeReplaySpeed('+speed+')">'+speed+'×</button>'
    ).join('')+'</div>' : '') + '</div>'
}
async function setCaptureMode(mode) {
  if (replay.play) return
  if (
    replay.frames.length &&
    !(await askConfirm(
      'Clear the rolling buffer and change capture speed? Saved highlights will stay.',
      { title: 'Change capture speed', confirmText: 'Change', danger: true },
    ))
  )
    return directorPanel()
  replay.frames.length = 0
  replay.cadence = mode ? 30 : 15
  replay.duration = mode ? 3 : 6
  directorPanel()
}
function highlightBank() {
  if (!replay.clips.length) return ''
  const used = replay.clips.reduce((total,q)=>total+q.frames.length,0)
  const rows = replay.clips.map((q,i)=>{
    const seconds = (replayEnd(q.frames.slice(q.first,q.last+1)) - q.frames[q.first].time) / 1000
    return '<div class="reelItem">' +
      '<button class="reelClip" onclick="clipEditor('+i+')" aria-label="'+esc(q.title)+'">' +
      '<canvas data-highlight="'+i+'" width="128" height="72"></canvas><span>' +
      esc(q.title)+'<small>'+esc(q.names[q.angle])+' · '+seconds.toFixed(2)+' s</small></span></button>' +
      '<button aria-label="Move highlight '+(i+1)+' up" onclick="moveHighlight('+i+',-1)" '+(i?'':'disabled')+'>'+icon('chevron-up')+'</button>' +
      '<button aria-label="Move highlight '+(i+1)+' down" onclick="moveHighlight('+i+',1)" '+(i+1<replay.clips.length?'':'disabled')+'>'+icon('chevron-down')+'</button>' +
      btn('Play','playHighlight('+i+')') + '</div>'
  })
  return '<div class="reelBank"><div class="row"><strong>Highlight reel</strong><small>'+used+
    ' / 90 frames</small><span class="grow"></span>'+btn('Play reel on Program','playReel()','blue')+
    '</div>'+rows.join('')+'</div>'
}
function drawHighlightBank() {
  for (const tile of document.querySelectorAll('[data-highlight]')) {
    const q = replay.clips[+tile.dataset.highlight]
    drawReplayView(tile.getContext('2d'),q.frames[q.first],q.angle,0,0,tile.width,tile.height)
  }
}
function moveHighlight(i,delta) {
  const clips = replay.clips
  if (replay.play || !clips[i] || !clips[i+delta]) return
  clips.splice(i+delta,0,clips.splice(i,1)[0])
  directorPanel()
}
function playReel() {
  if (replay.play || !replay.clips.length) return
  const reel = replay.clips.map(q=>({
    frames:q.frames.slice(q.first,q.last+1), angle:q.angle, names:q.names, title:q.title,
  }))
  beginReplay(reel[0].frames,reel[0].names,reel[0].angle,reel)
}
function loadReelPart(p, part, now) {
  const clip = p.reel[part]
  Object.assign(p,{part,frames:clip.frames,angle:clip.angle,names:clip.names,index:0,
    start:clip.frames[0].time,at:now,end:replayEnd(clip.frames),paused:null})
  revision++
  if ($('replayRead')) directorPanel()
}
function skipReel() {
  const p = replay.play
  if (!p?.reel) return
  if (p.part+1 >= p.reel.length) return returnLive()
  loadReelPart(p,p.part+1,performance.now())
}

// Store the shot deadline in game-clock seconds so pausing the game
// freezes both clocks and a shot violation never stops the game clock.
function shotSeconds() {
  if (score.shotEnd == null) return null
  const left = gameSeconds()
  return Math.ceil(Math.min(left, Math.max(0,left-score.shotEnd)))
}
function resetShot(seconds) {
  score.shotEnd = seconds ? gameSeconds()-seconds : null
  revision++
  directorStatus()
}
function undoScore() {
  if (!score.history.length) return
  score.points = score.history.pop()
  revision++
  directorStatus()
}
function setPossession(side) {
  score.possession = side
  revision++
  directorStatus()
}
function sportsControls() {
  return '<div class="reelBank"><div class="row"><strong>Possession</strong><span class="grow"></span>' +
    ['Home','Neither','Away'].map((name,i)=>{
      const side = [0,-1,1][i]
      return '<button data-side="'+side+'" onclick="setPossession('+side+')">'+name+'</button>'
    }).join('')+'<button id="undoScore" onclick="undoScore()">Undo score</button></div>' +
    '<div class="row"><strong>Shot clock</strong><output id="shotRead"></output><span class="grow"></span>'+
    btn('24 s','resetShot(24)')+btn('14 s','resetShot(14)')+btn('Hide','resetShot(0)')+'</div></div>'
}
function refreshSports() {
  $('shotRead').textContent = shotSeconds() ?? 'Off'
  $('shotRead').classList.toggle('urgent',shotSeconds()!=null && shotSeconds()<=5)
  $('undoScore').disabled = !score.history.length
  for (const b of document.querySelectorAll('[data-side]')) {
    const active = +b.dataset.side === score.possession
    b.classList.toggle('blue',active)
    b.setAttribute('aria-pressed',String(active))
  }
}
