'use strict'

// Measure wall-clock packet delivery for the slowest angle. Keep history
// across segment cuts. Only sustained pressure changes the capture target.
class ReplayHealth {
  constructor(count,now) {
    this.packets=Array(count).fill(0)
    this.previous=Array(count).fill(0)
    this.rates=Array(count).fill(null)
    this.start=this.since=now
    this.skips=this.busy=this.bad=this.good=0
    this.target=30
    this.fps=null
  }
  tick(now,limited) {
    const elapsed=now-this.since
    if (elapsed<1000) return
    this.rates=this.packets.map((count,i)=>(count-this.previous[i])*1000/elapsed)
    this.previous=this.packets.slice()
    this.fps=Math.min(...this.rates)
    const pressure=limited || this.busy>=3 || this.fps<this.target*.68
    this.bad=pressure?this.bad+1:0
    this.good=!pressure && this.fps>=this.target*.88?this.good+1:0
    if (this.bad>=2) this.target=15
    if (this.good>=4) this.target=30
    this.since=now
    this.busy=0
  }
  blocked() {this.skips++;this.busy++}
  report(now) {
    const frames=Math.min(...this.packets)
    return {frames,seconds:(now-this.start)/1000,skips:this.skips,
      fps:frames*1000/Math.max(1,now-this.start)}
  }
}
function replayMonitor(cap) {
  const el=$('replayHealth')
  if (!el) return
  const h=cap?.rec?.health
  if (!h || !cap.clip) {el.textContent=cap?'Preparing encoder…':'';return}
  const queue=Math.max(...cap.rec.videos.map(v=>v.encodeQueueSize))
  const direct=cap.rec.native ? (cap.rec.videos.every(v=>v.direct)?' · Direct copy':' · CPU copy'):''
  const latency=Math.max(...cap.rec.videos.map(v=>v.latency||0))
  el.textContent=(h.fps==null?'Measuring':h.fps.toFixed(1)+' fps')+
    ' · Target '+h.target+' fps · Queue '+queue+' · '+h.skips+' busy skips · '+cap.views.filter(v=>v.direct).length+' direct inputs'+direct+(latency?' · '+Math.round(latency)+' ms last frame':'')
}
