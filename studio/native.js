'use strict'

// Match engine/protocol.h. The producer owns the pixel region until it
// publishes pending=1. The renderer releases it after the D3D upload.
let outputBuffer = null,
  stats = { backend: 'Disconnected', skipped: 0 },
  connecting = false
const modes = {
  Live: 0,
  Blackout: 1,
  Bars: 2,
  Grid: 3,
  Hold: 4,
  Standby: 0,
  Stage: 0,
}
// Codes 5–7 are published by the Direct3D device recovery loop.
function releaseBlackout(header, port) {
  if (header[9] === 5) {
    toast('Display device is rebuilding. Wait for it to reconnect.')
    return false
  }
  if (header[9] === 6 || header[9] === 7)
    port.backend = header[9] === 7 ? 'WARP' : 'GPU'
  header[9] = 0
  return true
}
function releaseFrameBuffer() {
  if (outputBuffer) {
    native.releaseBuffer(outputBuffer.memory)
    outputBuffer = null
  }
  stats = { backend: 'Disconnected', skipped: 0 }
  connecting = false
}
function initRenderer() {
  native?.addEventListener('sharedbufferreceived', (event) => {
    const memory = event.getBuffer()
    if (event.additionalData.role === "replay") return replayMapping(memory,event.additionalData.id,event.additionalData.config)
    if (event.additionalData.role === "hardware") return hardwareReady(memory,event.additionalData.id)
    if (event.additionalData.role === 'encoder')
      return attachPictures(memory, event.additionalData)
    if (event.additionalData.role === 'recording') {
      const job = active.get('record')
      if (
        !job ||
        job.transfer ||
        job.session !== event.additionalData.session ||
        memory.byteLength !== 4 * 1024 * 1024
      )
        return native.releaseBuffer(memory)
      job.transfer = memory
      return
    }
    if (event.additionalData.role === 'srt') return receiveBuffer(memory)
    if (event.additionalData.role === 'second')
      return secondReady(memory, event.additionalData)
    if (event.additionalData.role === 'stage')
      return stageReady(memory, event.additionalData)
    if (!connecting || memory.byteLength !== 64 + 4096 * 4096 * 4) {
      native.releaseBuffer(memory)
      post('close')
      return
    }
    connecting = false
    outputBuffer = {
      memory,
      header: new Int32Array(memory, 0, 16),
      pixels: new Uint8Array(memory, 64),
    }
    stats = {
      backend: event.additionalData.backend,
      hotkey: event.additionalData.hotkey,
      skipped: 0,
    }
    if (roomLocks[0]) {
      wallMode = 'Blackout'
      outputBuffer.header[3] = 1
    }
    wallWindow = { native: true }
    home()
    routes()
    toast(
      stats.hotkey
        ? 'LED connected · Ctrl+Shift+F11 emergency blackout'
        : 'LED connected · global blackout shortcut unavailable',
    )
  })
}
// Pending clears on upload, before scanout. Avoid losing a static picture
// if it was discarded during blackout release, without flooding a slow GPU.
function staticDelivered(port, signature, now = performance.now()) {
  return (
    signature &&
    signature === port.last &&
    (port.header[11] === port.header[10] || now - port.sentAt < 250)
  )
}
// Only the primary, unmapped program wall can bypass the canvas composite.
// Any downstream canvas consumer, animated layer or route change falls back.
function wallMix(t) {
  if (!t || !outputBuffer || stats.backend!=='GPU' || wallMode!=='Live' ||
      multiview || $('led') || P.wall>=0 || P.maps[0].enabled ||
      fade || fadeTarget || replay.play || hd.player?.air || presentation.live ||
      onAir.size || pluginLive || score.live || gfxSlots[2].some(Boolean) ||
      8+8*led.width*led.height>outputBuffer.pixels.length) return null
  const effect=['','Fade','Wipe','Barn doors'].indexOf(t.effect)
  if (effect<1 || !(t.duration>0)) return null
  const scenes=[P.scenes[P.program],P.scenes[t.target]]
  const sources=scenes.map(s=>media[s?.src])
  const keys=scenes.map((s,i)=>{
    const m=sources[i]
    if (m instanceof HTMLImageElement) return replayStill(s)
    if (!(m instanceof HTMLVideoElement) || m.readyState<2 || m.seeking ||
        !m.videoWidth || !m.videoHeight || splitScene(s) || s.style>=18 ||
        s.design || s.green || s.draftLook || cameraLook(P.sources[s.src]?.look) ||
        s.pip>=0 || s.bg>=0) return null
    // Without frame counters the safe fallback is to refresh every tick.
    return replayStill(s) || false
  })
  if (keys.includes(null)) return null
  // A canvas fade applies opacity separately to art and source. Only
  // flatten single-image fades. Wipes can include static titles.
  if (effect===1 && (scenes[1].title || scenes[1].sub)) return null
  const linear=Math.max(0,Math.min(1,(performance.now()-t.start)/t.duration))
  const progress=effect===3?linear*linear*(3-2*linear):linear
  return {t,effect,scenes,progress:Math.round(progress*65535),
    sources,keys,fit:P.fit,width:led.width,height:led.height}
}
function submitMix(port,mix) {
  const {width,height}=led, {pixels,header}=port
  const old=port.mix
  const same=old?.t===mix.t && old.fit===mix.fit && old.width===width && old.height===height
  const ids=new DataView(pixels.buffer,pixels.byteOffset,8)
  const c=led.getContext('2d')
  led.cached=null
  port.last=null
  port.mix=null
  for (let i=0;i<2;i++) {
    if (same && mix.keys[i] && old.keys[i]===mix.keys[i] && old.sources[i]===mix.sources[i]) continue
    if (i && mix.effect===1) c.clearRect(0,0,width,height)
    else {
      c.fillStyle='black'
      c.fillRect(0,0,width,height)
    }
    paint(c,mix.scenes[i],width,height,P.fit)
    pixels.set(c.getImageData(0,0,width,height).data,8+i*width*height*4)
    port.layerId=((port.layerId+1)>>>0)||1
    ids.setUint32(4*i,port.layerId,true)
    stats.mixUploads=(stats.mixUploads||0)+1
  }
  port.mix=mix
  // The payload remains intact across progress-only updates and device resets.
  header[1]=width|(mix.effect<<16)
  header[2]=height|(mix.progress<<16)
  stats.mixFrames=(stats.mixFrames||0)+1
}
function submitFrame(skipPixels = false, mix = null) {
  if (!outputBuffer) return
  const { header, pixels } = outputBuffer
  if (header[9] && wallMode !== 'Blackout') {
    wallMode = 'Blackout'
    outputBuffer.last = null
    routes()
    toast(blackoutReason(header) + '. Select Live to release.')
  }
  header[7] = Math.round(Math.min(150, Math.max(0, Number(P.gain ?? 100) || 0)))
  header[8] = Math.round(Math.min(250, Math.max(50, Number(P.gamma) || 100)))
  header[3] = modes[wallMode] ?? 1
  header[4]++
  if (header[3] !== 0) return
  if (skipPixels || header[0] !== 0) {
    stats.skipped++
    return
  }
  if (!mix && wallMode === 'Live' && staticDelivered(outputBuffer, led.cached)) return
  try {
    if (mix) submitMix(outputBuffer,mix)
    else {
      outputBuffer.mix=null
      const { width, height } = led
      const data = led.getContext('2d').getImageData(0, 0, width, height)
      pixels.set(data.data)
      header[1] = width
      header[2] = height
      outputBuffer.last = wallMode === 'Live' ? led.cached : null
    }
    outputBuffer.sentAt = performance.now()
    header[10] = outputFrameId
    header[0] = 1
  } catch {
    header[3] = 1
    wallMode = 'Blackout'
    routes()
    toast('Could not transfer LED frame. Output blacked out.')
  }
}
function grid(c, w, h) {
  c.fillStyle = 'black'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i <= 16; i++) {
    c.fillStyle = i === 8 ? '#00ff80' : 'white'
    c.fillRect(Math.min(w - 2, (w * i) / 16), 0, 2, h)
  }
  for (let i = 0; i <= 9; i++) {
    c.fillStyle = 'white'
    c.fillRect(0, Math.min(h - 2, (h * i) / 9), w, 2)
  }
  c.fillStyle = '#00ff80'
  c.fillRect(0, h / 2, w, 2)
}
function calibration() {
  modal(
    'LED calibration',
    field(
      'Brightness %',
      'gain',
      P.gain ?? 100,
      'number',
      'min="0" max="150"',
    ) +
      field(
        'Gamma × 100',
        'gamma',
        P.gamma ?? 100,
        'number',
        'min="50" max="250"',
      ) +
      '<p>These adjustments apply at the Direct3D output. Test patterns bypass calibration.</p>' +
      btn(
        'Apply',
        "P.gain=Math.min(150,Math.max(0,+$('gain').value));P.gamma=Math.min(250,Math.max(50,+$('gamma').value));save();outputs()",
        'blue',
      ),
  )
}
