'use strict'

// Short, self-contained WebM files. Both streams use the Web Audio sample
// clock. A segment normally fits in one signed 16-bit millisecond cluster.
function replayWebM(packets, duration, opus) {
  const bytes=(value,length)=>Uint8Array.from({length},(_,i)=>
    Math.floor(value/256**(length-i-1))&255)
  const float=value=>{
    const data=new DataView(new ArrayBuffer(8))
    data.setFloat64(0,value)
    return data.buffer
  }
  function element(id,...contents) {
    const body=new Blob(contents)
    if (body.size>=0x0fffffff) throw Error('Replay segment too large')
    return new Blob([bytes(id,Math.ceil(Math.log2(id+1)/8)),bytes(0x10000000+body.size,4),body])
  }
  const num=(id,n)=>element(id,bytes(n,Math.max(1,Math.ceil(Math.log2(n+1)/8))))
  const header=element(0x1a45dfa3,num(0x4286,1),num(0x42f7,1),num(0x42f2,4),
    num(0x42f3,8),element(0x4282,'webm'),num(0x4287,4),num(0x4285,2))
  const info=element(0x1549a966,num(0x2ad7b1,1000000),element(0x4489,float(duration)),
    element(0x4d80,'Omega Cast'),element(0x5741,'Omega Cast'))
  const tracks=element(0x1654ae6b,
    element(0xae,num(0xd7,1),num(0x73c5,1),num(0x83,1),element(0x86,'V_VP8'),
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
    blocks.push(element(0xa3,new Uint8Array([128+packet.track,t>>8,t&255,packet.key?128:0]),packet.data))
  }
  closeCluster()
  return new Blob([header,element(0x18538067,info,tracks,...clusters)],{type:'video/webm'})
}

class ReplayEncoder {
  constructor(failure) {
    this.origin=ctx.currentTime
    this.packets=[]
    this.last=-1
    this.total=0
    this.audio=new AudioEncoder({output:(chunk,meta)=>{
      if (meta?.decoderConfig?.description) this.opus=meta.decoderConfig.description
      this.add(2,chunk)
    },error:failure})
    this.video=new VideoEncoder({output:chunk=>this.add(1,chunk),error:failure})
    try {
      this.audio.configure({codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:160000})
      this.video.configure({codec:'vp8',width:1920,height:1080,framerate:30,
        bitrate:6500000,latencyMode:'realtime'})
    } catch(e) {this.close();throw e}
  }
  add(track,chunk) {
    this.total+=chunk.byteLength
    if (this.total>64*1024*1024) return
    const data=new Uint8Array(chunk.byteLength)
    chunk.copyTo(data)
    this.packets.push({track,data,key:chunk.type==='key',ms:Math.max(0,Math.round(chunk.timestamp/1000))})
  }
  picture(canvas) {
    const ms=Math.round((ctx.currentTime-this.origin)*1000)
    if (ms<=this.last || this.video.encodeQueueSize>=4) return false
    // A sampled picture represents the interval centered on its capture.
    // Bound the adjustment so a stalled source cannot move far back in time.
    const begin=this.last<0 ? 0 : ms-Math.min(65,Math.floor((ms-this.last)/2))
    const frame=new VideoFrame(canvas,{timestamp:begin*1000,alpha:'discard'})
    try {
      const keyFrame=this.last<0 || ms-this.key>=2000
      this.video.encode(frame,{keyFrame})
      if (keyFrame) this.key=ms
      this.last=ms
      return true
    } finally {frame.close()}
  }
  sound(samples,at) {
    const stamp=Math.round((at-this.origin-384/48000)*1e6)
    if (stamp<0 || this.audio.encodeQueueSize>100) return
    const data=new AudioData({format:'f32',sampleRate:48000,numberOfFrames:samples.length/2,
      numberOfChannels:2,timestamp:stamp,data:samples})
    try {this.audio.encode(data)} finally {data.close()}
  }
  close() {
    for (const enc of [this.video,this.audio]) if (enc.state!=='closed') enc.close()
  }
  async finish(duration) {
    let timer
    try {
      await Promise.race([Promise.all([this.video.flush(),this.audio.flush()]),
        new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Replay encoder timeout')),8000)})])
      if (this.total>64*1024*1024 || !this.opus) throw Error('Missing audio or excessive segment size')
      return replayWebM(this.packets,duration,this.opus)
    } finally {clearTimeout(timer);this.close()}
  }
}
