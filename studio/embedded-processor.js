// Terminal Live A tap. A bounded pool prevents queued messages from
// accumulating if the Studio thread stalls.
class EmbeddedTap extends AudioWorkletProcessor {
  constructor(options) {
    super()
    const archive=options?.processorOptions?.archive
    this.pool = Array.from({length:archive ? 96 : 8},()=>new Float32Array(archive ? 4096 : 1024))
    this.offset = this.skipped = 0
    this.port.onmessage = ({data}) => {
      if (data === 'close') this.closed = true
      else this.pool.push(data)
    }
  }
  process([input]) {
    if (this.closed) return false
    const left=input[0], right=input[1] || left
    if (!left) return true
    for (let i=0;i<left.length;i++) {
      this.block ??= this.pool.pop()
      if (!this.block) { this.skipped++; break }
      this.block[this.offset++]=left[i]
      this.block[this.offset++]=right[i]
      if (this.offset===this.block.length) {
        const samples=this.block
        this.port.postMessage({samples,at:currentTime,skipped:this.skipped},[samples.buffer])
        this.block=null
        this.skipped=this.offset=0
      }
    }
    return true
  }
}
registerProcessor('embedded-tap',EmbeddedTap)
