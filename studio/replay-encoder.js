'use strict'

// Short, self-contained WebM files. Both streams use the Web Audio sample
// clock. A segment normally fits in one signed 16-bit millisecond cluster.
function replayWebM(packets, duration, opus, codec='V_VP8',av1=null) {
  const bytes=(value,length)=>Uint8Array.from({length},(_,i)=>
    Math.floor(value/256**(length-i-1))&255)
  const float=value=>{
    const data=new DataView(new ArrayBuffer(8))
    data.setFloat64(0,value)
    return data.buffer
  }
  // Keep encoded payloads as views until the final Blob snapshots them.
  // No intermediate Blob handles or segment-sized staging buffer.
  const encoder=new TextEncoder()
  function element(id,...contents) {
    const parts=contents.map(x=>typeof x==='string'?encoder.encode(x):x)
    const size=parts.reduce((n,x)=>n+x.byteLength,0)
    if (!Number.isSafeInteger(size) || size>=0x0fffffff) throw Error('Replay segment too large')
    const prefix=bytes(id,Math.ceil(Math.log2(id+1)/8))
    return {byteLength:prefix.length+4+size,parts:[prefix,bytes(0x10000000+size,4),...parts]}
  }
  const buffers=[]
  function append(node) {
    if (node.parts) node.parts.forEach(append)
    else buffers.push(node)
  }
  const num=(id,n)=>element(id,bytes(n,Math.max(1,Math.ceil(Math.log2(n+1)/8))))
  const header=element(0x1a45dfa3,num(0x4286,1),num(0x42f7,1),num(0x42f2,4),
    num(0x42f3,8),element(0x4282,'webm'),num(0x4287,4),num(0x4285,2))
  const info=element(0x1549a966,num(0x2ad7b1,1000000),element(0x4489,float(duration)),
    element(0x4d80,'Omega Cast'),element(0x5741,'Omega Cast'))
  const tracks=element(0x1654ae6b,
    element(0xae,num(0xd7,1),num(0x73c5,1),num(0x83,1),element(0x86,codec),
      ...(codec==='V_AV1'?[element(0x63a2,av1)]:[]),
      element(0xe0,num(0xb0,1920),num(0xba,1080))),
    element(0xae,num(0xd7,2),num(0x73c5,2),num(0x83,2),element(0x86,'A_OPUS'),
      element(0x63a2,opus),num(0x56bb,80000000),
      element(0xe1,element(0xb5,float(48000)),num(0x9f,2))))
  let base=0,blocks=[]
  const clusters=[]
  function closeCluster() {
    clusters.push(element(0x1f43b675,num(0xe7,base),...blocks))
    blocks=[]
  }
  for (const packet of packets.sort((a,b)=>a.ms-b.ms)) {
    if (packet.ms-base>30000) {closeCluster();base=packet.ms}
    const t=packet.ms-base
    const size=packet.data.byteLength+4
    if (size>=0x0fffffff) throw Error('Replay segment too large')
    const block=new Uint8Array(9)
    block[0]=0xa3
    const fields=new DataView(block.buffer)
    fields.setUint32(1,0x10000000+size)
    block[5]=128+packet.track
    fields.setInt16(6,t)
    block[8]=packet.key?128:0
    blocks.push(block,packet.data)
  }
  closeCluster()
  append(header)
  append(element(0x18538067,info,tracks,...clusters))
  return new Blob(buffers,{type:'video/webm'})
}

// Keep codecs warm. Each cut requests a keyframe for the next file.
// Late packets are assigned by timestamp, never by callback arrival order.
async function replayVideoConfig() {
  if (nativeReplayAvailable && [2,3,4].includes(hd.nativeMode)) {
    const backend=['qsv','nvenc','amf'][hd.nativeMode-2]
    return {native:true,gpu:true,backend,codec:backend==='qsv'?'vp09.00.40.08':'av01.0.08M.08'}
  }
  if (hd.nativeMode && nativeReplayAvailable) return {native:true}
  const config={codec:'vp8',width:1920,height:1080,framerate:30,
    bitrate:6500000,latencyMode:'realtime'}
  let fallback
  for (const [codec,hardwareAcceleration] of [
    ['vp8','prefer-hardware'],['vp09.00.40.08','prefer-hardware'],['vp8','no-preference']
  ]) {
    const candidate={...config,codec,hardwareAcceleration}
    try {
      if (!(await VideoEncoder.isConfigSupported(candidate)).supported) continue
      const probe=globalThis.navigator?.mediaCapabilities
      if (!probe?.encodingInfo) return candidate
      fallback ??= candidate
      // Only advance a supported profile on positive real-time capability
      // evidence. Keep the original preference if the API gives no answer.
      const result=await probe.encodingInfo({type:'webrtc',video:{
        contentType:codec==='vp8'?'video/VP8':'video/VP9',width:1920,height:1080,
        bitrate:config.bitrate,framerate:config.framerate}})
      if (result.supported && result.smooth && result.powerEfficient) return candidate
    } catch { /* runtime lacks this codec */ }
  }
  if (fallback) return fallback
  throw Error('No 1080p VP8 or VP9 encoder available')
}

class ReplayEncoder {
  constructor(config,count,failure) {
    this.health=new ReplayHealth(count,performance.now())
    this.native=!!config.native
    this.codec=config.codec?.startsWith('av01')?'V_AV1':config.codec?.startsWith('vp09')?'V_VP9':'V_VP8'
    this.origin=ctx.currentTime
    this.segments=[]
    this.videos=[]
    this.audio=new AudioEncoder({output:(chunk,meta)=>{
      if (meta?.decoderConfig?.description) this.opus=meta.decoderConfig.description
      this.add(-1,chunk)
    },error:failure})
    try {
      this.audio.configure({codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:160000})
      for (let i=0;i<count;i++) {
        const Codec=this.native?NativeReplayVideo:VideoEncoder
        const video=new Codec({gpu:!!config.gpu,backend:config.backend,output:chunk=>{
          this.health.packets[i]++
          this.add(i,chunk)
        },error:failure})
        this.videos.push(video)
        if (!this.native) video.configure(config)
      }
      this.start(0)
      this.ready=Promise.all(this.videos.map(v=>v.ready))
    } catch(e) {this.close();throw e}
  }
  start(begin) {
    this.current={begin,bytes:0,audio:[],views:this.videos.map(()=>[])}
    this.segments.push(this.current)
    this.last=-1
  }
  add(view,chunk) {
    const at=Math.max(0,Math.round(chunk.timestamp/1000))
    const part=this.segments.find(s=>at>=s.begin && (s.end==null || at<s.end))
    if (view<0) this.audioAt=at
    if (!part) return
    part.bytes+=chunk.byteLength
    if (part.bytes>64*1024*1024*this.videos.length) return
    const data=new Uint8Array(chunk.byteLength)
    chunk.copyTo(data)
    const list=view<0?part.audio:part.views[view]
    list.push({track:view<0?2:1,data,key:chunk.type==='key',ms:at-part.begin})
  }
  time() {return Math.round((ctx.currentTime-this.origin)*1000)}
  canSubmit(ms) {
    return ms>this.last && this.videos.every(v=>v.encodeQueueSize<(this.native?1:4))
  }
  picture(canvases,ms,views=[]) {
    if (!this.canSubmit(ms)) return false
    const begin=this.last<0 ? this.current.begin : ms-Math.min(65,Math.floor((ms-this.last)/2))
    const keyFrame=this.last<0 || ms-this.key>=2000
    if (this.native && this.videos.length>1)
      submitReplayBatch(this.videos,canvases,begin*1000,keyFrame,views)
    else this.videos.forEach((video,i)=>{
      if (this.native) return video.submit(canvases[i],begin*1000,keyFrame)
      const token=views[i]?.cacheKey
      if (video.stillKey!==token) {
        video.stillFrame?.close()
        video.stillFrame=null
        video.stillKey=token
      }
      const frame=new VideoFrame(video.stillFrame || canvases[i],{timestamp:begin*1000,alpha:'discard'})
      if (token && !video.stillFrame) video.stillFrame=frame.clone()
      try {video.encode(frame,{keyFrame})} finally {frame.close()}
    })
    if (keyFrame) this.key=ms
    this.last=ms
    return true
  }
  sound(samples,at) {
    const stamp=Math.round((at-this.origin-(samples.length/2-128)/48000)*1e6)
    if (stamp<0) return
    if (this.audio.encodeQueueSize>160) throw Error("Replay audio encoder overload")
    const data=new AudioData({format:'f32',sampleRate:48000,numberOfFrames:samples.length/2,
      numberOfChannels:2,timestamp:stamp,data:samples})
    try {this.audio.encode(data)} finally {data.close()}
  }
  close() {
    for (const video of this.videos) {
      video.stillFrame?.close()
      video.stillFrame=null
    }
    for (const enc of [...this.videos,this.audio]) if (enc.state!=='closed') enc.close()
  }
  async cut(end,stop) {
    const part=this.current
    part.end=end
    if (!stop) this.start(end)
    let timer
    try {
      const drains=this.videos.map(v=>v.flush())
      if (stop) drains.push((async()=>{
        // Drain already posted worklet blocks before the final Opus flush.
        for (let n=0;n<100 && !(this.audioAt>=end-65);n++)
          await new Promise(resolve=>{ setTimeout(resolve,10) })
        await this.audio.flush()
      })())
      await Promise.race([Promise.all(drains),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Replay encoder timeout')),8000)})])
      // Allow the worklet and Opus packetizer to cross the cut on the same clock.
      for (let n=0;!stop && n<100 && !(this.audioAt>=end);n++)
        await new Promise(resolve=>{ setTimeout(resolve,10) })
      if (part.bytes>64*1024*1024*this.videos.length || !this.opus)
        throw Error('Missing audio or excessive segment size')
      return part.views.map((frames,i)=>{
        if (!frames[0]?.key) throw Error('Missing opening keyframe')
        return {file:replayWebM([...frames,...part.audio],end-part.begin,this.opus,this.codec,this.videos[i].av1),
          times:frames.map(f=>f.ms)}
      })
    } finally {
      clearTimeout(timer)
      this.segments=this.segments.filter(s=>s!==part)
      if (stop) this.close()
    }
  }
}
