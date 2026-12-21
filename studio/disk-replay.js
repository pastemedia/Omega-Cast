'use strict'

// Native WebView2 profile storage, independent of projects and the SD ring.
// Metadata and media share a transaction so a failed write cannot evict a clip.
const hd = {
  capture:null, player:null, clips:[], pending:0, seconds:10, generation:0,
  error:'', limit:2*1024**3, recent:6, speed:1, sound:true,
}
let hdDatabase
function diskDB() {
  if (!hdDatabase) hdDatabase = new Promise((resolve,reject)=>{
    const req=indexedDB.open('omega-replay',1)
    req.onupgradeneeded=()=>{
      req.result.createObjectStore('clips',{keyPath:'id'})
      req.result.createObjectStore('media')
    }
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  }).catch(e=>{hdDatabase=null;throw e})
  return hdDatabase
}
async function diskUpdate(action) {
  const db=await diskDB()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['clips','media'],action?'readwrite':'readonly')
    const clips=tx.objectStore('clips'), media=tx.objectStore('media')
    const request=clips.getAll()
    let list,reason
    request.onsuccess=()=>{
      list=request.result.sort((a,b)=>b.created-a.created)
      if (!action) return
      const {add,file,id,remove,keep,title}=action
      if (add) list.unshift(add)
      else {
        const entry=list.find(q=>q.id===id)
        if (!entry) { reason='Clip no longer available';tx.abort();return }
        if (remove) {list=list.filter(q=>q!==entry);clips.delete(id);media.delete(id)}
        else {
          if (keep!=null) entry.keep=keep
          if (title) entry.title=title
          clips.put(entry)
        }
      }
      let count=0
      list=list.filter(q=>{
        if (q.keep || ++count<=hd.recent) return true
        clips.delete(q.id)
        media.delete(q.id)
        return false
      })
      if (list.length>100 || list.reduce((sum,q)=>sum+q.size,0)>hd.limit) {
        reason='Replay storage full. Export and remove clips to continue.'
        tx.abort()
        return
      }
      if (add) { clips.add(add);media.add(file,add.id) }
    }
    tx.onabort=()=>reject(Error(reason || 'Could not save replay. Check local storage.'))
    tx.oncomplete=()=>{hd.clips=list;resolve()}
  })
}
async function diskFile(id) {
  const db=await diskDB()
  return new Promise((resolve,reject)=>{
    const r=db.transaction('media').objectStore('media').get(id)
    r.onerror=()=>reject(r.error)
    r.onsuccess=()=>r.result?resolve(r.result):reject(Error('Clip no longer available'))
  })
}
function diskFailure(e) {
  hd.error=e.message || 'Disk replay unavailable'
  toast(hd.error)
  diskStatus()
}
async function diskPanel() {
  renderDiskPanel()
  try { await diskUpdate(); refreshDisk() } catch(e) { diskFailure(e) }
}
function refreshDisk() {
  if ($('diskDesk')) renderDiskPanel()
}
function renderDiskPanel() {
  const cap=hd.capture,p=hd.player
  const list=hd.clips.map(q=>{
    const key="'"+q.id+"'"
    return '<div class="diskItem"><img alt="" src="'+q.thumb+'"><div><strong>'+esc(q.title)+
      '</strong><small>'+esc(q.show)+' · '+(q.ms/1000).toFixed(1)+' s · '+(q.size/1048576).toFixed(1)+' MB · '+
      (q.coverage?.issue || (q.keep?'Saved':'Rolling'))+(q.gaps?' · '+q.gaps+' render gaps':'')+'</small></div>'+
      btn('Cue','cueDisk('+key+')')+
      btn(q.keep?'Rename':'Keep',q.keep?'renameDisk('+key+')':'editDisk({id:'+key+',keep:true})')+
      btn('Export','exportDisk('+key+')')+btn(icon('trash-2'),'deleteDisk('+key+')','diskDelete')+'</div>'
  }).join('')
  const capture=cap ? row(btn('Save & cue','finishDisk(true,false,false,true)','blue'),
    btn('Save segment','finishDisk(true)'),btn('Stop capture','stopDisk()','danger')) :
    row(select('Segment','diskLength',['5 s','10 s','20 s'],[5,10,20].indexOf(hd.seconds),
      'onchange="hd.seconds=[5,10,20][this.value]"'),btn('Arm Full HD','armDisk()','blue'))
  const controls=p ? '<div class="diskPreview"><canvas width="480" height="270" id="diskVideo"></canvas><div><strong>'+esc(p.clip.title)+
    '</strong><p id="diskPosition"></p>'+
    select('Rate','diskSpeed',['½×','¾×','1×'],[.5,.75,1].indexOf(hd.speed),
      'onchange="diskRate([.5,.75,1][this.value])"')+
    (p.air ? row(btn('Return live','endDisk()','danger')) :
      row(btn('Preview','previewDisk()'),btn(hd.sound?'Recorded audio':'Live audio','hd.sound=!hd.sound;refreshDisk()'),
          btn('Take replay','takeDisk()','blue'),btn('Clear','endDisk()')))+
    '</div></div>' : ''
  modal('Full HD replay',
    '<div id="diskDesk">'+row(btn('Back to Replay','directorPanel()'),'<span class="grow"></span><strong id="diskStatus"></strong>')+
    capture+'<small>1920 × 1080 · Up to 30 fps · Live A audio including microphones. Six recent segments rotate automatically. Keep protects a clip.</small>'+
    '<p id="diskError" class="notice"></p>'+controls+
    '<div class="row"><strong>Local library</strong><span class="grow"></span><small>'+hd.clips.length+
    ' / 100 clips · '+(hd.clips.reduce((n,q)=>n+q.size,0)/1048576).toFixed(1)+' / 2048 MB</small></div>'+
    '<div class="diskList">'+(list||'<p>Arm capture to start your first segment.</p>')+'</div></div>')
  diskStatus()
}
function previewDisk() {
  const p=hd.player
  if (!p || p.air || p.starting) return
  if (p.video.paused) p.video.play().catch(()=>toast('Preview unavailable'))
  else p.video.pause()
}
function diskStatus() {
  const cap=hd.capture, player=hd.player
  const busy=!!(cap || hd.pending)
  if (busy!==hd.busy) {
    hd.busy=busy
    post('diskReplayBusy',busy?'busy':'idle')
  }
  const tally=$('diskTally')
  tally.hidden=!(cap||player||hd.pending)
  tally.textContent=player?.air?'HD Replay':cap?'HD REC':player?'HD Cue':'Saving HD'
  tally.classList.toggle('danger',!!(player?.air||cap))
  if (!$('diskDesk')) return
  $('diskStatus').textContent=(cap?'Capturing · '+Math.max(0,(performance.now()-cap.start)/1000).toFixed(1)+' s':'Capture off')+
    (hd.pending?' · Saving':'')
  $('diskError').textContent=hd.error || (cap?.gaps ? 'Slow capture · '+cap.gaps+' render or encoder gaps. Check sync before taking live.' : '')
  if (player && $('diskVideo') && player.video.readyState>=2)
    $('diskVideo').getContext('2d').drawImage(player.video,0,0,480,270)
  if (player && $('diskPosition')) $('diskPosition').textContent=(player.air?'ON AIR':'Silent preview')+
      ' · '+player.video.currentTime.toFixed(1)+' s · '+(hd.sound?'Recorded audio':'Live audio')
}
async function editDisk(action) {
  try { await diskUpdate(action); refreshDisk() } catch(e) { diskFailure(e) }
}
function deleteDisk(id) {
  if (hd.player?.clip.id===id) return toast('Clear the cued clip first')
  if (confirm('Delete this local recording permanently?')) editDisk({id,remove:true})
}
function renameDisk(id) {
  const q=hd.clips.find(q=>q.id===id)
  const title=q && prompt('Highlight name',q.title)?.trim().slice(0,80)
  if (title) editDisk({id,title})
}
async function exportDisk(id) {
  try {
    const q=hd.clips.find(q=>q.id===id)
    download(await diskFile(id),q.title.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.webm')
  } catch(e) { diskFailure(e) }
}

async function armDisk() {
  if (hd.capture || hd.pending) return
  if (!window.VideoEncoder || !window.AudioEncoder)
    return toast('Full HD replay requires WebCodecs')
  resume()
  const cap=hd.capture={canvas:surface(1920,1080),show:P.name,start:performance.now()}
  hd.error=''
  try {
    await loadEmbeddedTap()
    if (hd.capture!==cap) return
    cap.tap=new AudioWorkletNode(ctx,'embedded-tap',{
      numberOfOutputs:0,channelCount:2,channelCountMode:'explicit',processorOptions:{archive:true},
    })
    cap.tap.port.onmessage=({data:{samples,at,skipped}})=>{
      if (hd.capture!==cap) return
      try {
        if (skipped) cap.gaps++
        const encoder=at-384/48000<cap.rec.origin ? cap.previous : cap.rec
        if (encoder && !encoder.flushing) encoder.sound(samples,at)
        cap.tap.port.postMessage(samples,[samples.buffer])
      } catch(e) {stopDisk(true);diskFailure(e)}
    }
    cap.gate=ctx.createGain()
    cap.gate.gain.value=fade || fadeTarget ? 0 : 1
    mixes[0].ceiling.connect(cap.gate).connect(cap.tap)
    startSegment(cap)
    diskStatus()
    refreshDisk()
  } catch(e) { stopDisk(true);diskFailure(e) }
}
function startSegment(cap) {
  const rec=cap.rec=new ReplayEncoder(error=>{
    if (hd.capture===cap && cap.rec===rec) stopDisk(true)
    diskFailure(error)
  })
  cap.clip={id:crypto.randomUUID(),created:Date.now(),show:cap.show,keep:false,
    title:new Date().toLocaleString(),ms:0}
  cap.start=performance.now()
  cap.pictures=cap.gaps=cap.last=0
  cap.timer=setTimeout(()=>finishDisk(false),hd.seconds*1000)
}
async function storeSegment(cap,clip,encoder) {
    try {
      // Let the worklet deliver audio already sampled before the cut.
      await new Promise(resolve=>setTimeout(resolve,180))
      encoder.flushing=true
      if (cap.previous===encoder) cap.previous=null
      const file=await encoder.finish(clip.ms)
      clip.size=file.size
      clip.coverage=await replayCoverage(file)
      if (clip.coverage.issue) hd.error=clip.coverage.issue+' · export for inspection only'
      const generation=clip.cueGeneration
      delete clip.cueGeneration
      await diskUpdate({add:clip,file})
      if (generation===hd.generation && !hd.player?.air && !hd.player?.starting && !replay.play)
        await cueDisk(clip.id)
    } catch(e) {
      if (hd.capture===cap) stopDisk(true)
      diskFailure(e)
    } finally {
      if (clip.ms) hd.pending--
      refreshDisk()
      diskStatus()
    }
}
function finishDisk(keep=false,stop=false,discard=false,cue=false) {
  const cap=hd.capture
  if (!cap) return
  if (cue && (hd.player?.air || hd.player?.starting || replay.play))
    return toast('Return live first, or use Save segment')
  const clip=cap.clip
  const elapsed=performance.now()-cap.start
  if (keep && (elapsed<750 || cap.pictures<2)) return toast('Wait for more footage')
  clearTimeout(cap.timer)
  clip.keep=keep
  clip.discard=discard || elapsed<500 || cap.pictures<2
  if (!clip.discard) {
    const thumb=surface(192,108)
    thumb.getContext('2d').drawImage(cap.canvas,0,0,192,108)
    clip.thumb=thumb.toDataURL('image/jpeg',.75)
    clip.ms=Math.max(1,(ctx.currentTime-cap.rec.origin)*1000)
    clip.gaps=cap.gaps
    if (cue) clip.cueGeneration=++hd.generation
    hd.pending++
  }
  if (clip.discard) cap.rec.close()
  else {cap.previous=cap.rec;storeSegment(cap,clip,cap.rec)}
  if (stop || hd.pending>=3) {
    if (!stop) hd.error='Capture stopped because storage is falling behind.'
    releaseDisk(cap)
  } else {
    try { startSegment(cap) } catch(e) { releaseDisk(cap);diskFailure(e) }
  }
  diskStatus()
}
function releaseDisk(cap) {
  clearTimeout(cap.timer)
  hd.capture=null
  if (cap.gate) {mixes[0].ceiling.disconnect(cap.gate);cap.gate.disconnect()}
  if (cap.tap) {cap.tap.port.onmessage=null;cap.tap.port.postMessage('close')}
  refreshDisk()
}
function stopDisk(discard=false) {
  const cap=hd.capture
  if (!cap) return
  if (!cap.rec) releaseDisk(cap)
  else finishDisk(false,true,discard)
}

function diskRate(speed) {
  if (![.5,.75,1].includes(speed)) return
  hd.speed=speed
  if (hd.player) hd.player.video.playbackRate=speed
}
async function cueDisk(id) {
  const issue=hd.clips.find(q=>q.id===id)?.coverage?.issue
  if (issue) return toast(issue+' · export for inspection only')
  if (hd.player?.air || hd.player?.starting || replay.play || transition || fade || fadeTarget)
    return toast('Return live and clear transitions first')
  resume()
  endDisk(false)
  const generation=hd.generation
  const clip=hd.clips.find(q=>q.id===id)
  try {
    const file=await diskFile(id)
    if (!clip || generation!==hd.generation || replay.play) return
    const video=document.createElement('video')
    const p=hd.player={video,clip,url:URL.createObjectURL(file)}
    video.preload='auto'
    p.source=ctx.createMediaElementSource(video)
    p.gain=ctx.createGain()
    p.gain.gain.value=0
    p.source.connect(p.gain)
    for (const i of [0,1,4]) p.gain.connect(mixes[i].air)
    video.onended=()=>{if(hd.player===p && p.air) endDisk()}
    video.onerror=()=>{if(hd.player===p){endDisk();diskFailure(Error('Cannot decode this highlight'))}}
    video.onloadeddata=()=>{if(hd.player===p) diskStatus()}
    video.src=p.url
    video.playbackRate=hd.speed
    refreshDisk()
  } catch(e) { if (generation===hd.generation) { endDisk();diskFailure(e) } }
}
function diskMix() {
  const p=hd.player
  const recorded=p?.air && hd.sound
  if (p?.gain) p.gain.gain.value=recorded ? channels[3].gain.gain.value : 0
  for (const i of [0,1,4]) if (mixes[i]) mixes[i].liveGate.gain.value=recorded?0:1
}
async function takeDisk() {
  const p=hd.player
  if (!p || p.air || p.starting || replay.play || fade || fadeTarget || transition || p.video.readyState<2)
    return toast('Wait for the picture and clear transitions')
  p.starting=true
  try {
    p.video.pause()
    p.video.currentTime=0
    p.video.playbackRate=hd.speed
    await p.video.play()
    if (hd.player!==p) return
    if (fade || fadeTarget || transition || replay.play) return endDisk()
    stopCycle()
    stopSchedule()
    p.air=true
    p.progress=performance.now()
    diskMix()
    revision++
    refreshDisk()
  } catch {
    if (hd.player===p) { endDisk();toast('Replay playback unavailable') }
  }
}
function endDisk(refresh=true) {
  hd.generation++
  const p=hd.player
  hd.player=null
  if (!p) return
  p.video.onended=p.video.onerror=p.video.onloadeddata=null
  p.video.pause()
  p.source?.disconnect()
  p.gain?.disconnect()
  diskMix()
  p.video.removeAttribute('src')
  p.video.load()
  URL.revokeObjectURL(p.url)
  revision++
  if (refresh) refreshDisk()
  diskStatus()
}
function diskFrame(canvas,c,w,h) {
  const cap=hd.capture, p=hd.player
  const now=performance.now()
  if (cap?.rec && canvas===$('program') && (!cap.last || now-cap.last>=(cap.gaps || framePacer.limited ? 65 : 32) || cap.black!==!!(fade||fadeTarget))) {
    if (cap.last && now-cap.last>150) cap.gaps++
    cap.last=now
    cap.black=!!(fade||fadeTarget)
    const context=cap.canvas.getContext('2d')
    cap.gate.gain.value=fade || fadeTarget ? 0 : 1
    if (fade || fadeTarget) context.fillRect(0,0,1920,1080)
    else context.drawImage(canvas,0,0,1920,1080)
    try {
      if (cap.rec.picture(cap.canvas)) cap.pictures++
      else cap.gaps++
    } catch(e) {stopDisk(true);diskFailure(e)}
  }
  if (!p?.air) return
  const width=Math.min(w,h*16/9),height=width*9/16
  c.save()
  c.fillStyle='black'
  c.fillRect(0,0,w,h)
  if (p.video.readyState>=2) c.drawImage(p.video,(w-width)/2,(h-height)/2,width,height)
  c.fillStyle='#df2044'
  c.fillRect(.76*w,.055*h,.18*w,.044*w)
  c.fillStyle='white'
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='bold '+w*.022+'px sans-serif'
  c.fillText('REPLAY',.85*w,.055*h+.022*w)
  c.restore()
}
setInterval(()=>{
  const p=hd.player
  if (p?.air) {
    if (p.last!==p.video.currentTime) {p.last=p.video.currentTime;p.progress=performance.now()}
    else if (performance.now()-p.progress>1800) {
      endDisk()
      toast('Replay stalled · returned live')
    }
  }
  if (hd.capture || p || hd.pending || hd.busy) diskStatus()
},200)

native?.addEventListener('message',({data})=>{
  if (data.type==='finishDiskReplay') {
    if (hd.capture) stopDisk()
    diskStatus()
  }
})
