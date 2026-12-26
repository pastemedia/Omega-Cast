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
      const batch=action.batch || (add?[{clip:add,file}]:null)
      if (batch) list.unshift(...batch.map(item=>item.clip))
      else {
        const entry=list.find(q=>q.id===id)
        if (!entry) { reason='Clip no longer available';tx.abort();return }
        if (remove) {list=list.filter(q=>q!==entry);clips.delete(id);media.delete(id)}
        else {
          if (keep!=null) entry.keep=keep
          if (title) entry.title=title
          if (action.trim) Object.assign(entry,action.trim)
          clips.put(entry)
        }
      }
      const groups=new Set()
      list=list.filter(q=>{
        if (q.keep) return true
        groups.add(q.group || q.id)
        if (groups.size<=hd.recent) return true
        clips.delete(q.id)
        media.delete(q.id)
        return false
      })
      if (list.length>100 || list.reduce((sum,q)=>sum+q.size,0)>hd.limit) {
        reason='Replay storage full. Export and remove clips to continue.'
        tx.abort()
        return
      }
      if (batch) for (const item of batch) {clips.add(item.clip);media.add(item.file,item.clip.id)}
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
function refreshDisk(background = false) {
  if (!$('diskDesk')) return
  if (background && $('diskList')) {
    $('diskList').innerHTML = renderDiskList()
    if ($('diskCounts'))
      $('diskCounts').textContent =
        hd.clips.length +
        ' / 100 clips · ' +
        (hd.clips.reduce((n, q) => n + q.size, 0) / 1048576).toFixed(1) +
        ' / 2048 MB'
    icons()
    diskStatus()
    return
  }
  renderDiskPanel()
}
function renderDiskList() {
  const cap = hd.capture
  return (
    hd.clips
      .map((q) => {
        const key = "'" + q.id + "'"
        return (
          '<div class="diskItem"><img alt="" src="' +
          esc(q.thumb || '') +
          '"><div><strong>' +
          esc(q.title) +
          '</strong><small>' +
          esc(q.show) +
          ' · ' +
          (q.encoder ? esc(q.encoder) + ' · ' : '') +
          (q.ms / 1000).toFixed(1) +
          ' s · ' +
          (q.times?.length > 1
            ? ((q.times.length - 1) * 1000 / q.times.at(-1)).toFixed(1) + ' fps · '
            : '') +
          (q.size / 1048576).toFixed(1) +
          ' MB · ' +
          (q.coverage?.issue ? esc(q.coverage.issue) : q.keep ? 'Saved' : 'Rolling') +
          (q.gaps ? ' · ' + q.gaps + ' render gaps' : '') +
          '</small></div>' +
          btn('Cue', 'cueDisk(' + key + ')') +
          (q.keep
            ? btn('Rename', 'renameDisk(' + key + ')') +
              btn('Unkeep', 'unkeepDisk(' + key + ')')
            : btn('Keep', 'editDisk({id:' + key + ',keep:true})')) +
          btn('Export', 'exportDisk(' + key + ')') +
          '<button class="diskDelete" aria-label="Delete recording" title="Delete recording" onclick="deleteDisk(' +
          key +
          ')">' +
          icon('trash-2') +
          '</button></div>'
        )
      })
      .join('') ||
    (cap
      ? '<p>Recording the first segment…</p>'
      : '<p>Arm capture to start your first segment.</p>')
  )
}
function renderDiskPanel() {
  const cap = hd.capture,
    p = hd.player
  const capture = cap
    ? row(
        btn('Save & cue', 'finishDisk(true,false,false,true)', 'blue'),
        btn('Save segment', 'finishDisk(true)'),
        btn('Stop capture', 'stopDisk()', 'danger'),
      )
    : row(
        select(
          'Segment',
          'diskLength',
          ['5 s', '10 s', '20 s'],
          [5, 10, 20].indexOf(hd.seconds),
          'onchange="hd.seconds=[5,10,20][this.value]"',
        ),
        nativeReplayAvailable
          ? select(
              'Encoder',
              'replayCodec',
              ['Auto codec', 'Native C++', 'Intel QSV', 'NVIDIA NVENC', 'AMD AMF'],
              hd.nativeMode || 0,
              'onchange="hd.nativeMode=+this.value"',
            )
          : '',
        btn(hd.multi ? 'All angles' : 'Program only', 'hd.multi=!hd.multi;refreshDisk()'),
        hd.multi ? btn('Choose angles', 'anglePanel()') : '',
        btn('Arm Full HD', 'armDisk()', 'blue'),
      )
  const controls = p
    ? '<div class="diskPreview"><canvas width="480" height="270" id="diskVideo"></canvas><div><strong>' +
      esc(p.clip.title) +
      '</strong><p id="diskPosition"></p>' +
      angleControls(p) +
      trimControls(p) +
      select(
        'Rate',
        'diskSpeed',
        ['½×', '¾×', '1×'],
        [0.5, 0.75, 1].indexOf(hd.speed),
        'onchange="diskRate([.5,.75,1][this.value])"',
      ) +
      (p.air
        ? row(btn('Return live', 'endDisk()', 'danger'))
        : row(
            '<button id="diskPreviewBtn" onclick="previewDisk()">' +
              (p.video.paused ? 'Preview' : 'Pause') +
              '</button>',
            btn(
              hd.sound ? 'Recorded audio' : 'Live audio',
              'hd.sound=!hd.sound;refreshDisk()',
            ),
            btn('Take replay', 'takeDisk()', 'blue'),
            btn('Clear', 'endDisk()'),
          )) +
      '</div></div>'
    : ''
  modal(
    'Full HD replay',
    '<div id="diskDesk">' +
      row(
        btn('Back to Replay', 'directorPanel()'),
        '<span class="grow"></span><strong id="diskStatus"></strong>',
      ) +
      capture +
      '<small>All angles (experimental) records the scenes selected in Choose angles. 1920 × 1080 · Up to 30 fps · Live A audio including microphones. Six recent segments rotate automatically. Keep protects a clip.</small>' +
      '<output id="replayHealth"></output><p id="diskError" class="notice"></p>' +
      controls +
      '<div class="row"><strong>Local library</strong><span class="grow"></span><small id="diskCounts">' +
      hd.clips.length +
      ' / 100 clips · ' +
      (hd.clips.reduce((n, q) => n + q.size, 0) / 1048576).toFixed(1) +
      ' / 2048 MB</small></div>' +
      '<div class="diskList" id="diskList">' +
      renderDiskList() +
      '</div></div>',
  )
  diskStatus()
}
function trimStart(p) {return (p.clip.times?.[p.clip.first || 0] || 0)/1000}
function trimEnd(p) {return (p.clip.times?.[p.clip.last+1] ?? p.clip.ms)/1000}
function checkTrim(p) {
  if (p.starting || p.video.paused || p.video.currentTime<trimEnd(p)) return false
  if (p.air) endDisk()
  else p.video.pause()
  return true
}
function trimControls(p) {
  const {times,first=0,last=times?.length-1}=p.clip
  if (!times || p.air || p.starting) return ''
  const slider=(label,key,value,min,max)=>'<label>'+label+' '+(value+1)+' / '+times.length+
    ' <input type="range" aria-label="'+label+'" min="'+min+'" max="'+max+'" value="'+value+
    '" onchange="setDiskTrim(this.dataset.key,+this.value)" data-key="'+key+'"></label>'
  return slider('In frame','first',first,0,last)+slider('Out frame','last',last,first,times.length-1)+
    btn('Reset trim','setDiskTrim()')
}
async function setDiskTrim(key,value) {
  const p=hd.player
  if (!p || p.air || p.starting || !p.clip.times) return
  const {times,id}=p.clip
  const trim={first:0,last:times.length-1}
  if (key) {
    trim.first=p.clip.first??0
    trim.last=p.clip.last??trim.last
    trim[key]=value
  }
  if (trim.first<0 || trim.first>trim.last || trim.last>=times.length) return
  p.video.pause()
  Object.assign(p.clip,trim)
  p.video.currentTime=times[trim[key] || 0]/1000
  await editDisk({id,trim})
}
function previewDisk() {
  const p=hd.player
  if (!p || p.air || p.starting) return
  if (p.video.paused) {
    if (p.video.currentTime<trimStart(p) || p.video.currentTime>=(p.clip.times?.[p.clip.last]/1000 || trimEnd(p)-.001))
      p.video.currentTime=trimStart(p)
    p.video.play().catch(()=>toast('Preview unavailable'))
  }
  else p.video.pause()
  if ($('diskPreviewBtn')) $('diskPreviewBtn').textContent = p.video.paused ? 'Preview' : 'Pause'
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
  $('diskStatus').textContent=(cap?((cap.encoderLabel || 'Preparing')+' · '+(cap.views?.length || 1)+'× · ')+Math.max(0,(performance.now()-cap.start)/1000).toFixed(1)+' s':'Capture off')+
    (hd.pending?' · Saving':'')
  replayMonitor(cap)
  $('diskError').textContent=hd.error || hd.notice || (cap?.gaps ? 'Slow capture · '+cap.gaps+' render or encoder gaps. Check sync before taking live.' : '')
  if (player && $('diskVideo') && player.video.readyState>=2)
    $('diskVideo').getContext('2d').drawImage(activeAngle(player),0,0,480,270)
  if (player && $('diskPosition')) $('diskPosition').textContent=(player.air?'ON AIR':'Silent preview')+
      ' · '+player.video.currentTime.toFixed(1)+' s · '+(hd.sound?'Recorded audio':'Live audio')
  if (player && $('diskPreviewBtn')) $('diskPreviewBtn').textContent = player.video.paused ? 'Preview' : 'Pause'
}
async function editDisk(action, background = false) {
  try { await diskUpdate(action); refreshDisk(background) } catch(e) { diskFailure(e) }
}
async function unkeepDisk(id) {
  if (await askConfirm('Allow this clip to rotate automatically once full?', { title: 'Unkeep recording', confirmText: 'Unkeep' }))
    editDisk({id,keep:false})
}
async function deleteDisk(id) {
  if (hd.player?.clip.id===id) return toast('Clear the cued clip first')
  if (await askConfirm('Delete this local recording permanently?', { title: 'Delete recording', confirmText: 'Delete', danger: true }))
    editDisk({id,remove:true})
}
async function renameDisk(id) {
  const q=hd.clips.find(q=>q.id===id)
  if (!q) return
  const raw = await askPrompt('Highlight name', q.title, { maxLength: 80 })
  const title = raw?.trim().slice(0,80)
  if (title) editDisk({id,title})
}
async function exportDisk(id) {
  try {
    const q=hd.clips.find(q=>q.id===id)
    download(await diskFile(id),q.title.replace(/[^\p{L}\p{N} _-]/gu,'_')+'.webm')
  } catch(e) { diskFailure(e) }
}

async function armDisk(recovery=null) {
  if (hd.capture || hd.pending) return
  if ((!window.VideoEncoder && !(hd.nativeMode && nativeReplayAvailable)) || !window.AudioEncoder)
    return toast('Full HD replay requires WebCodecs')
  resume()
  const cap=hd.capture={show:P.name,start:performance.now()}
  hd.error=''
  hd.notice=recovery?.notice || ''
  try {
    await loadEmbeddedTap()
    if (hd.capture!==cap) return
    const config=recovery?{native:true}:await replayVideoConfig()
    const device={qsv:'Intel QSV',nvenc:'NVIDIA NVENC',amf:'AMD AMF'}[config.backend]
    if (hd.capture!==cap) return
    const scenes=recovery?.scenes ?? (hd.multi?replay.angles.filter(Boolean):[])
    if (hd.multi && !scenes.length) throw Error('Select scenes in Replay angles first')
    cap.views=[{name:'Program'},...scenes.map(scene=>({
      scene,name:scene.name
    }))]
    cap.encoderLabel=config.gpu?device+(config.backend==='qsv'?' · VP9':' · AV1'):config.native?'C++ VP8':config.hardwareAcceleration==='prefer-hardware'?
      'GPU preferred · '+(config.codec==='vp8'?'VP8':'VP9'):'Auto · VP8'
    const create=opts=>new ReplayEncoder(opts,cap.views.length,error=>{
      if (hd.capture!==cap) return
      // Never mix codecs in a segment, retry recursively or rearm after Stop.
      const retry=opts.gpu && cap.clip && !cap.request?.stop && !hd.pending
      stopDisk(true)
      if (retry) {
        const notice=device+' lost · '+error.message+'. Incomplete segment discarded. Restarting on CPU.'
        toast(notice)
        armDisk({scenes,notice})
      } else diskFailure(error)
    })
    const start=async()=>{
      if (config.codec?.startsWith('av01') &&
          !document.createElement('video').canPlayType('video/webm; codecs="av01.0.08M.08,opus"'))
        throw Error('AV1 playback unavailable')
      cap.rec=create(config)
      diskStatus()
      refreshDisk()
      await cap.rec.ready
    }
    try {await start()}
    catch(e) {
      if (!config.gpu || hd.capture!==cap) throw e
      cap.rec?.close()
      cap.encoderLabel='C++ VP8 · '+device+' unavailable'
      hd.notice=device+' · '+e.message+'. Using native CPU encoding.'
      cap.rec=create({native:true})
      await cap.rec.ready
    }
    if (hd.capture!==cap) return
    cap.rec.origin=ctx.currentTime
    cap.rec.health=new ReplayHealth(cap.views.length,performance.now())
    cap.tap=new AudioWorkletNode(ctx,'embedded-tap',{
      numberOfOutputs:0,channelCount:2,channelCountMode:'explicit',processorOptions:{archive:true},
    })
    cap.tap.port.onmessage=({data:{samples,at,skipped}})=>{
      if (hd.capture!==cap && !cap.draining) return
      try {
        if (skipped) throw Error('Replay audio capture overload')
        cap.rec.sound(samples,at)
        cap.tap.port.postMessage(samples,[samples.buffer])
      } catch(e) {if (hd.capture===cap) stopDisk(true);diskFailure(e)}
    }
    cap.gate=ctx.createGain()
    cap.gate.gain.value=fade || fadeTarget ? 0 : 1
    mixes[0].ceiling.connect(cap.gate).connect(cap.tap)
    if (recovery) hd.notice=recovery.notice.replace('Restarting on CPU.','Recording resumed on CPU.')
    startSegment(cap)
    diskStatus()
    refreshDisk()
  } catch(e) { if (hd.capture===cap) { stopDisk(true);diskFailure(e) } }
}
function startSegment(cap) {
  cap.clip={id:crypto.randomUUID(),created:Date.now(),show:cap.show,keep:false,
    title:new Date().toLocaleString(),ms:0}
  cap.start=performance.now()
  cap.pictures=cap.gaps=cap.last=0
  cap.timer=setTimeout(()=>finishDisk(false),hd.seconds*1000)
}
async function storeSegment(cap,clip,cut,thumbs) {
    try {
      const outputs=await cut
      const generation=clip.cueGeneration
      delete clip.cueGeneration
      const batch=await Promise.all(outputs.map(async({file,times},i)=>{
        const coverage=await replayCoverage(file)
        if (coverage.issue) hd.error=coverage.issue+' · export for inspection only'
        const view=cap.views[i]
        return {file,clip:{...clip,group:clip.id,id:i?crypto.randomUUID():clip.id,
          title:view.name+' · '+clip.title,size:file.size,thumb:thumbs[i],times,coverage}}
      }))
      await diskUpdate({batch})
      if (generation===hd.generation && !hd.player?.air && !hd.player?.starting && !replay.play)
        await cueDisk(clip.id)
    } catch(e) {
      if (hd.capture===cap) stopDisk(true)
      diskFailure(e)
    } finally {
      if (cap.draining && cap.rec.audio.state==='closed') {
        cap.draining=false
        cap.tap.port.onmessage=null
      }
      if (clip.ms) hd.pending--
      refreshDisk(true)
      diskStatus()
    }
}
function finishDisk(keep=false,stop=false,discard=false,cue=false,boundary=null) {
  const cap=hd.capture
  if (!cap) return
  if (boundary==null && cue && (hd.player?.air || hd.player?.starting || replay.play))
    return toast('Return live first, or use Save segment')
  const clip=cap.clip
  const end=boundary ?? cap.rec.time()
  const elapsed=end-cap.rec.current.begin
  if (keep && (elapsed<750 || cap.pictures<2)) return toast('Wait for more footage')
  // Cut on a freshly submitted picture, not a timer between render ticks.
  clearTimeout(cap.timer)
  if (!discard && boundary==null && elapsed>=500) {
    const request=cap.request || {keep,stop,cue}
    request.stop ||= stop
    request.keep ||= keep
    request.cue ||= cue
    cap.request=request
    cap.timer=setTimeout(()=>finishDisk(request.keep,request.stop,false,request.cue,cap.rec.time()),800)
    return
  }
  cap.request=null
  if (!stop && hd.pending>=2) {
    hd.error='Capture stopped because storage is falling behind.'
    stop=true
  }
  if (discard || elapsed<500 || cap.pictures<2) {
    cap.rec.close()
    releaseDisk(cap)
    if (!stop) diskFailure(Error('Capture stopped · insufficient frames'))
    return
  }
  clip.keep=keep
  clip.ms=elapsed
  clip.encoder=cap.encoderLabel
  clip.offset=cap.rec.current.begin
  clip.gaps=cap.gaps
  if (cue) clip.cueGeneration=++hd.generation
  cap.draining=stop
  const cut=cap.rec.cut(end,stop)
  const thumbs=cap.views.map(view=>view.thumb.toDataURL('image/jpeg',.75))
  hd.pending++
  storeSegment(cap,clip,cut,thumbs)
  if (stop) releaseDisk(cap)
  else startSegment(cap)
  diskStatus()
}
function releaseDisk(cap) {
  clearTimeout(cap.timer)
  hd.capture=null
  if (cap.gate) {mixes[0].ceiling.disconnect(cap.gate);cap.gate.disconnect()}
  if (cap.tap) {if (!cap.draining) cap.tap.port.onmessage=null;cap.tap.port.postMessage('close')}
  refreshDisk()
}
function stopDisk(discard=false) {
  const cap=hd.capture
  if (!cap) return
  if (!cap.rec || !cap.clip) {cap.rec?.close();releaseDisk(cap)}
  else finishDisk(false,true,discard)
}

function diskRate(speed) {
  if (![.5,.75,1].includes(speed)) return
  hd.speed=speed
  if (hd.player) {hd.player.video.playbackRate=speed;syncAngles(hd.player)}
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
    p.angles=[{video,clip}]
    p.angle=0
    preloadAngles(p)
    video.preload='auto'
    p.source=ctx.createMediaElementSource(video)
    p.gain=ctx.createGain()
    p.gain.gain.value=0
    p.source.connect(p.gain)
    for (const i of [0,1,4]) p.gain.connect(mixes[i].air)
    video.onended=()=>{if(hd.player===p && p.air) endDisk()}
    video.onerror=()=>{if(hd.player===p){endDisk();diskFailure(Error('Cannot decode this highlight'))}}
    video.onloadeddata=()=>{
      if (hd.player!==p) return
      if (clip.first) video.currentTime=trimStart(p)
      diskStatus()
    }
    video.onplay=video.onpause=video.onseeked=()=>{if(hd.player===p) syncAngles(p)}
    video.ontimeupdate=()=>{if(hd.player===p) checkTrim(p)}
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
    p.video.currentTime=trimStart(p)
    p.video.playbackRate=hd.speed
    await p.video.play()
    if (hd.player!==p) return
    if (fade || fadeTarget || transition || replay.play) return endDisk()
    stopCycle()
    stopSchedule()
    p.starting=false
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
  for (const {video,url} of p.angles.slice(1)) {
    video.pause()
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
  p.video.onplay=p.video.onpause=p.video.onseeked=null
  p.video.ontimeupdate=p.video.onended=p.video.onerror=p.video.onloadeddata=null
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
// Only reuse one unchanged source frame. Keying and timed art
// must be evaluated for every picture, even if the scene object is unchanged.
function replayStill(scene) {
  if (!scene || splitScene(scene) || scene.style>=18 || scene.design || scene.green || scene.draftLook ||
      cameraLook(P.sources[scene.src]?.look) || scene.pip>=0 || scene.bg>=0) return null
  const m=media[scene.src]
  // Reuse a camera angle only while the browser reports the same frame.
  // Browsers without playback counters continue painting on every tick.
  if (m instanceof HTMLVideoElement && m.readyState>=2 && !m.seeking) {
    const frames=m.getVideoPlaybackQuality?.().totalVideoFrames
    if (frames>0) return JSON.stringify([revision,scene,m.currentSrc,frames,m.videoWidth,m.videoHeight])
  }
  if (!(m instanceof HTMLImageElement) || !m.complete || !m.naturalWidth) return null
  return JSON.stringify([revision,scene,m.currentSrc,m.naturalWidth,m.naturalHeight])
}
// Borrow Program synchronously. Both encoders snapshot before the next
// overlay is painted. Never borrow the on-air canvas during a fade to black.
function replayInput(cap,view,program) {
  view.direct=false
  view.cacheKey=null
  if (cap.black) {
    if (!cap.blackFrame) {
      cap.blackFrame=surface(1920,1080)
      const c=cap.blackFrame.getContext('2d')
      c.fillStyle='black'
      c.fillRect(0,0,1920,1080)
    }
    view.cacheKey=cap.blackFrame
    return cap.blackFrame
  }
  const scene=view.scene
  if (!scene && program.width===1920 && program.height===1080) {
    view.direct=true
    return program
  }
  if (scene) {
    const index=P.scenes.indexOf(scene)
    if (index<0 || missing(index)) throw Error('Replay angle unavailable · '+view.name)
    const m=media[scene.src]
    // Only unchanged, opaque capture tracks can bypass all canvas transforms.
    if (m instanceof HTMLVideoElement && m.readyState>=2 &&
        m.videoWidth===1920 && m.videoHeight===1080 && m.srcObject?.active &&
        !scene.title && !scene.sub && !scene.design && !(scene.style>=18) &&
        !(scene.bg>=0) && !(scene.pip>=0) && !scene.green && !scene.draftLook &&
        !cameraLook(P.sources[scene.src]?.look) && !scene.rotation && !scene.x && !scene.y &&
        (scene.zoom||100)===100 && (scene.opacity??100)===100 && (scene.bright||100)===100) {
      view.direct=true
      return m
    }
    const signature=replayStill(scene)
    if (signature && view.source===m && view.still===signature) {
      view.cacheKey=view.token
      return view.canvas
    }
    // Only an unchanged rendered still may reuse an encoded keyframe.
    view.token=signature && m instanceof HTMLImageElement ? {} : null
    view.cacheKey=view.token
    view.source=signature?m:null
    view.still=signature
  }
  view.canvas ??= surface(1920,1080)
  const c=view.canvas.getContext('2d')
  c.save()
  try {
    c.fillStyle='black'
    c.fillRect(0,0,1920,1080)
    if (scene) paint(c,scene,1920,1080)
    else c.drawImage(program,0,0,1920,1080)
  } finally {c.restore()}
  return view.canvas
}
function diskFrame(canvas,c,w,h) {
  const cap=hd.capture, p=hd.player
  const now=performance.now()
  if (cap?.clip) cap.rec.health.tick(now,framePacer.limited)
  if (cap?.clip && canvas===$('program') && (!cap.last || now>=cap.nextFrame || cap.black!==!!(fade||fadeTarget))) {
    if (cap.last && now-cap.last>150) cap.gaps++
    cap.last=now
    const step=1000/cap.rec.health.target
    cap.nextFrame=Math.max(now+step*.5,Math.min(now+step,(cap.nextFrame || now)+step))
    cap.black=!!(fade||fadeTarget)
    cap.gate.gain.value=cap.black ? 0 : 1
    try {
      const stamp=cap.rec.time()
      if (!cap.rec.canSubmit(stamp)) {
        cap.gaps++
        cap.rec.health.blocked()
      } else {
        cap.surfaces ??= Array(cap.views.length)
        for (let i=0;i<cap.views.length;i++) {
          const view=cap.views[i]
          const input=replayInput(cap,view,canvas)
          cap.surfaces[i]=input
          // Capture a representative frame before on-air graphics are added.
          if (!cap.pictures || view.wasBlack!==cap.black) {
            view.thumb ??= surface(192,108)
            view.thumb.getContext('2d').drawImage(input,0,0,192,108)
            view.wasBlack=cap.black
          }
        }
        if (cap.rec.picture(cap.surfaces,stamp,cap.views)) {
          cap.pictures++
          const r=cap.request
          if (r) finishDisk(r.keep,r.stop,false,r.cue,stamp+1)
        }
        else cap.gaps++
      }
    } catch(e) {stopDisk(true);diskFailure(e)}
  }
  if (!p?.air || checkTrim(p)) return
  const width=Math.min(w,h*16/9),height=width*9/16
  c.save()
  c.fillStyle='black'
  c.fillRect(0,0,w,h)
  if (p.video.readyState>=2) c.drawImage(activeAngle(p),(w-width)/2,(h-height)/2,width,height)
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
  if (hd.capture?.clip) hd.capture.rec.health.tick(performance.now(),framePacer.limited)
  if (p) syncAngles(p)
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

// All views follow the original clip's playhead. Only the original video is
// connected to the audio graph. A switch changes the canvas source alone.
async function preloadAngles(p) {
  if (!p.clip.group) return
  const views=hd.clips.filter(c=>c.group===p.clip.group && c.id!==p.clip.id &&
    !c.coverage?.issue && c.ms===p.clip.ms).slice(0,2)
  for (const clip of views) {
    try {
      const file=await diskFile(clip.id)
      if (p!==hd.player) return
      const video=document.createElement('video')
      video.muted=true
      video.preload='auto'
      const url=URL.createObjectURL(file)
      p.angles.push({video,clip,url})
      video.src=url
      video.onloadeddata=()=>{if (hd.player===p) syncAngles(p)}
    } catch { /* The rolling library may have rotated since cue. */ }
  }
  if (views.length && hd.player===p) refreshDisk()
}
function angleControls(p) {
  if (p.angles.length<2) return ''
  return '<div class="row replayViews">'+p.angles.map(({clip},i)=>
    btn(esc(clip.title.split(' · ')[0].slice(0,22)),'switchDiskAngle('+i+')',p.angle===i?'blue':'')
  ).join('')+'</div>'
}
function angleReady(p,v) {
  return !!v && !v.error && !v.seeking && v.readyState>=2 &&
    (p.video.paused || !v.paused) && Math.abs(v.currentTime-p.video.currentTime)<=.065
}
function activeAngle(p) {
  const v=p.angles[p.angle].video
  return p.angle && angleReady(p,v)?v:p.video
}
function switchDiskAngle(index) {
  const p=hd.player
  if (!p || p.starting || !p.angles[index]) return
  if (index && !angleReady(p,p.angles[index].video)) return toast('Angle is still synchronizing')
  p.angle=index
  refreshDisk()
}
function syncAngles(p) {
  const main=p.video
  for (let i=1;i<p.angles.length;i++) {
    const view=p.angles[i], v=view.video
    if (v.error || v.readyState<1 || view.failed) continue
    const delta=main.currentTime-v.currentTime
    if (main.paused && !v.paused) v.pause()
    if (!v.seeking && Math.abs(delta)>(main.paused ? .002 : .085)) v.currentTime=main.currentTime
    const rate=main.playbackRate+(main.paused || Math.abs(delta)<.012 ? 0 : Math.sign(delta)*.05)
    if (v.playbackRate!==rate) v.playbackRate=rate
    if (!main.paused && v.paused && !v.ended) v.play().catch(e=>{
      if (e.name!=='AbortError') view.failed=true
    })
  }
  if (p.angle && p.air && activeAngle(p)===main) {
    p.angle=0
    refreshDisk()
    toast('Angle lost sync · original view restored')
  }
}
