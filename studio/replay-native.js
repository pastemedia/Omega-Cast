'use strict'

// One outstanding shared RGBA slot per angle. The host returns compressed VP8
// into that slot. ReplayEncoder.add copies it before the next submission.
const replaySlots=new Map()
let nativeReplayAvailable=false
class NativeReplayVideo {
  constructor({output,error}) {
    this.id=crypto.randomUUID()
    this.state='configured'
    this.output=output
    this.error=error
    this.ready=new Promise((resolve,reject)=>{this.resolve=resolve;this.reject=reject})
    replaySlots.set(this.id,this)
    this.watch()
    post('replayOpen',this.id)
  }
  watch() {
    this.timer=setTimeout(()=>this.fail(Error('Native replay timeout')),4000)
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
    if (!this.memory || this.pending) throw Error('Replay encoder busy')
    const image=canvas.getContext('2d').getImageData(0,0,1920,1080)
    new Uint8Array(this.memory).set(image.data)
    this.timestamp=timestamp
    this.requestKey=key
    this.pending=new Promise(resolve=>{this.done=resolve})
    this.watch()
    post('replayEncode',this.id,{key})
  }
  packet(bytes) {
    if (!this.pending || !Number.isInteger(bytes) || !bytes ||
        Math.abs(bytes)>this.memory.byteLength || (this.requestKey && bytes<0))
      return this.fail(Error('Native replay encoder failed'))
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
    else native.releaseBuffer(this.memory)
    post('replayClose',this.id)
  }
}
function replayMapping(memory,id) {
  const slot=replaySlots.get(id)
  if (!slot || slot.memory || memory.byteLength!==1920*1080*4)
    return native.releaseBuffer(memory)
  slot.memory=memory
  clearTimeout(slot.timer)
  slot.resolve()
}
native?.addEventListener('message',({data})=>{
  if (data.type==='info') nativeReplayAvailable=!!data.replayNative
  if (data.type==='replayPacket') replaySlots.get(data.id)?.packet(data.bytes)
})
