'use strict'

const audioRingSize = 32768
let embeddedModule
function wireMute(r) {
  return r.stopping || r.flag[4] || r.flag[5] || r.flag[10] || r.flag[12] || r.flag[15]
}
function sendEmbedded(r, data) {
  const h = r.flag
  if (wireMute(r)) return
  const w = h[6] & 32767, count = data.length / 2
  if (count >= audioRingSize - ((w - h[7]) & 32767)) { h[9]++; return }
  const part = Math.min(count, audioRingSize-w)*2
  r.sound.set(data.subarray(0,part),2*w)
  if (part<data.length) r.sound.set(data.subarray(part))
  h[6] = (w+count) & 32767
}
async function loadEmbeddedTap() {
    embeddedModule ??= (async () => {
      const response = await fetch('embedded-processor.js')
      if (!response.ok) throw Error('Missing embedded audio processor')
      const url=URL.createObjectURL(new Blob([await response.text()],{type:'text/javascript'}))
      try { await ctx.audioWorklet.addModule(url) }
      finally { URL.revokeObjectURL(url) }
    })()
    await embeddedModule
}
async function startEmbedded(r) {
  resume()
  r.sound = new Float32Array(r.memory,64+1920*1080*4,audioRingSize*2)
  if (r.canvas) {
    r.sources = new Set()
    r.m.node = ctx.createGain()
    r.m.node.gain.value = 0
    r.m.node.connect(channels[2].input)
    syncAudio()
    return
  }
  r.flag[15] = Number(channels[3].muted || !channels[3].value)
  try {
    await loadEmbeddedTap()
    if (r.closed || r.stopping) return
    const tap = r.tap = new AudioWorkletNode(ctx,'embedded-tap',{
      numberOfOutputs:0,channelCount:2,channelCountMode:'explicit',
    })
    tap.port.onmessage = ({data:{samples,at,skipped}}) => {
      if (r.closed || r.stopping) return
      if (skipped || ctx.currentTime-at>0.1) r.flag[9]++
      else sendEmbedded(r,samples)
      tap.port.postMessage(samples,[samples.buffer])
    }
    tap.onprocessorerror = () => { r.audioFailed=true }
    mixes[0].air.connect(tap)
  } catch {
    embeddedModule = null
    r.audioFailed = true
    toast('Embedded audio unavailable · check AudioWorklet support')
  }
}
function flushEmbedded(r) {
  if (!r.sources) return
  for (const node of r.sources) { node.stop(); node.disconnect() }
  r.sources.clear()
  r.nextAudio = 0
  r.flag[7] = r.flag[6]
}
function receiveEmbedded(r) {
  const h = r.flag
  if (wireMute(r) || hardwareMissing(r.i)) { flushEmbedded(r); return }
  const w = h[6] & 32767
  let read = h[7] & 32767, n = (w-read)&32767
  if (!n) return
  // Use the Web Audio clock for continuous playout. Limit late bursts and
  // re-prime after a gap instead of replaying a backlog after reconnect.
  const now=ctx.currentTime, lead=0.055+h[11]/1000
  if (n>7200) { n=2400; read=(w-n)&32767; h[9]++ }
  if (r.nextAudio>now+lead+0.09) { h[7]=w; h[9]++; return }
  if (!r.nextAudio || r.nextAudio<now) {
    if (r.nextAudio) h[8]++
    r.nextAudio=now+lead
  }
  const buffer=ctx.createBuffer(2,n,48000)
  for (let c=0;c<2;c++) {
    const channel=buffer.getChannelData(c)
    for (let i=0;i<n;i++) channel[i]=r.sound[2*((read+i)&32767)+c]
  }
  h[7]=w
  const node=ctx.createBufferSource()
  node.buffer=buffer
  node.connect(r.m.node)
  node.onended=()=>{r.sources.delete(node);node.disconnect()}
  r.sources.add(node)
  node.start(r.nextAudio)
  r.nextAudio+=buffer.duration
}
function closeEmbedded(r) {
  r.closed=true
  flushEmbedded(r)
  r.m?.node?.disconnect()
  if (r.tap) {
    mixes[0].air.disconnect(r.tap)
    r.tap.port.onmessage=null
    r.tap.port.postMessage('close')
  }
}
function embeddedControls(id,r) {
  if (!r.flag) return ''
  return '<div class="row">'+btn(r.flag[10]?'Unmute':'Mute',"toggleEmbedded('"+id+"')")+
    '<label>Sync ms <input type="number" min="'+(r.canvas?0:-100)+'" max="300" step="1" value="'+r.flag[11]+
    '" onchange="trimEmbedded(\''+id+'\',this)"></label></div>'
}
function toggleEmbedded(id) {
  const r=hardwareRoutes.get(id)
  r.flag[10]=Number(!r.flag[10])
  flushEmbedded(r)
  refreshHardware()
}
function trimEmbedded(id,input) {
  const r=hardwareRoutes.get(id)
  r.flag[11]=Math.max(r.canvas?0:-100,Math.min(300,Math.round(Number(input.value)||0)))
  input.value=r.flag[11]
  flushEmbedded(r)
}
function embeddedStatus(r) {
  const h=r.flag
  if (!h) return ''
  const received=h[13]!==r.previousSamples
  r.previousSamples=h[13]
  if (received && h[13]) r.audioAt=Date.now()
  const label=r.audioFailed||h[12]?'Audio unavailable':h[10]||h[15]||h[5]?'Muted':
    r.audioAt && Date.now()-r.audioAt<1500?'48 kHz stereo':'Waiting for audio'
  return ' · '+label+' · '+h[8]+' gaps · '+h[9]+' trims'
}
