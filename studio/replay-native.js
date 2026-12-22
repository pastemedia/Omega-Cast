'use strict'

// One outstanding shared RGBA slot per angle. The host returns compressed VP8, VP9 or AV1
// into that slot. ReplayEncoder.add copies it before the next submission.
const replaySlots=new Map()
let nativeReplayAvailable=false
class NativeReplayVideo {
  constructor({output,error,gpu=false,backend="cpu"}) {
    this.id=crypto.randomUUID()
    this.state='configured'
    this.gpu=gpu
    this.backend=backend
    this.output=output
    this.error=error
    this.ready=new Promise((resolve,reject)=>{this.resolve=resolve;this.reject=reject})
    replaySlots.set(this.id,this)
    this.watch()
    post('replayOpen',this.id,{gpu,backend})
  }
  watch() {
    this.timer=setTimeout(()=>this.fail(Error('Native replay timeout')),this.gpu && !this.memory?9500:4000)
  }
  fail(e) {
    if (this.state==='closed') return
    const starting=!this.memory
    if (starting) this.reject(e)
    this.close()
    if (!starting) this.error(e)
  }
  get encodeQueueSize() {return this.pending?1:0}
  submit(canvas,timestamp,key) {
    this.prepare(canvas,timestamp,key,true).catch(e=>this.fail(e))
  }
  prepare(canvas,timestamp,key,single=false) {
    if (!this.memory || this.pending) throw Error('Replay encoder busy')
    this.began=performance.now()
    this.timestamp=timestamp
    this.requestKey=key
    this.pending=new Promise(resolve=>{this.done=resolve})
    this.watch()
    return this.transfer(canvas,single)
  }
  async transfer(canvas,single) {
    const dest=new Uint8Array(this.memory)
    if (this.direct!==false && typeof VideoFrame==='function') {
      let frame
      this.copying=true
      try {
        frame=new VideoFrame(canvas,{timestamp:this.timestamp,alpha:'discard'})
        // A capture device can renegotiate its size between selection and
        // snapshot. A partial transfer would leave bytes from an older frame.
        if (frame.visibleRect && (frame.visibleRect.width!==1920 || frame.visibleRect.height!==1080 ||
            frame.displayWidth!==1920 || frame.displayHeight!==1080 || frame.rotation || frame.flip))
          throw Error('Camera needs normalization')
        // Snapshot now, before Program receives graphics or a replay overlay.
        await frame.copyTo(dest,{format:'RGBA',layout:[{offset:0,stride:1920*4}]})
        this.direct=true
      } catch {
        this.direct=false
        // An async rejection may arrive after the canvas changed. Use the
        // snapshot, never the current on-air picture, for this frame.
        if (frame && this.state!=='closed') {
          const temp=surface(1920,1080)
          temp.getContext('2d').drawImage(frame,0,0,1920,1080)
          canvas=temp
        }
      } finally {
        frame?.close()
        this.copying=false
        if (this.state==='closed') native.releaseBuffer(this.memory)
      }
    }
    if (this.state==='closed') return
    if (!this.direct) {
      // Camera elements lack a 2D context. Only allocate a staging surface
      // when snapshot transfer is unsupported on this WebView runtime.
      if (!canvas.getContext) {
        this.staging ??= surface(1920,1080)
        this.staging.getContext('2d').drawImage(canvas,0,0,1920,1080)
        canvas=this.staging
      }
      dest.set(canvas.getContext('2d').getImageData(0,0,1920,1080).data)
    }
    if (single) post('replayEncode',this.id,{key:this.requestKey})
  }
  packet(bytes,reason) {
    if (!this.pending || !Number.isInteger(bytes) || !bytes ||
        Math.abs(bytes)>this.memory.byteLength || (this.requestKey && bytes<0))
      return this.fail(Error(reason || 'Native replay encoder failed'))
    this.cachedBytes=this.gpu && this.cacheKey && bytes>0 ? bytes : 0
    this.latency=performance.now()-this.began
    clearTimeout(this.timer)
    const data=new Uint8Array(this.memory,0,Math.abs(bytes))
    this.output({type:bytes>0?'key':'delta',timestamp:this.timestamp,
      byteLength:data.length,copyTo:dest=>dest.set(data)})
    this.pending=null
    this.done(true)
  }
  async flush() {
    if (this.pending && !await this.pending) throw Error('Native replay interrupted')
  }
  close() {
    if (this.state==='closed') return
    this.state='closed'
    clearTimeout(this.timer)
    replaySlots.delete(this.id)
    this.done?.(false)
    if (!this.memory) this.reject(Error('Native replay unavailable'))
    else if (!this.copying) native.releaseBuffer(this.memory)
    post('replayClose',this.id)
  }
}
function replayMapping(memory,id,config) {
  const slot=replaySlots.get(id)
  if (!slot || slot.memory || memory.byteLength!==1920*1080*4)
    return native.releaseBuffer(memory)
  if (['nvenc','amf'].includes(slot.backend)) {
    if (!config || !/^[A-Za-z0-9+/]{6}==$/.test(config)) {
      native.releaseBuffer(memory)
      return slot.fail(Error('Missing AV1 configuration'))
    }
    slot.av1=Uint8Array.from(atob(config),c=>c.charCodeAt(0))
  }
  slot.memory=memory
  clearTimeout(slot.timer)
  slot.resolve()
}
native?.addEventListener('message',({data})=>{
  if (data.type==='info') nativeReplayAvailable=!!data.replayNative
  if (data.type==='replayPacket') replaySlots.get(data.id)?.packet(data.bytes,data.reason)
})

// Snapshot every input synchronously before Program receives graphics.
// Dispatch only after all asynchronous copies have completed successfully.
function submitReplayBatch(videos,inputs,timestamp,key,views=[]) {
  const ids=[], copies=[], cached=[]
  videos.forEach((v,i)=>{
    const token=views[i]?.cacheKey
    // GPU IVF pictures are independently verified keyframes. The previous
    // packet remains in the shared slot until another transfer overwrites it.
    if (v.gpu && token && token===v.cacheKey && v.cachedBytes>0) {
      cached.push(v)
      return
    }
    v.cachedBytes=0
    v.cacheKey=token
    ids.push(v.id)
    copies.push(v.prepare(inputs[i],timestamp,key))
  })
  Promise.all(copies).then(()=>{
    if (videos.some(v=>v.state==='closed')) return
    for (const v of cached) {
      const data=new Uint8Array(v.memory,0,v.cachedBytes)
      v.reused=(v.reused||0)+1
      v.output({type:'key',timestamp,byteLength:data.length,copyTo:dest=>dest.set(data)})
    }
    if (ids.length===1) post('replayEncode',ids[0],{key})
    else if (ids.length) post('replayBatch',ids[0],{ids,key})
  }).catch(e=>{
    for (const video of videos) video.fail(e)
  })
}
