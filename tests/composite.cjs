'use strict'
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict')
const source=name=>fs.readFileSync('studio/'+name+'.js','utf8')
class HTMLImageElement {
  constructor(currentSrc) {
    Object.assign(this,{currentSrc,complete:true,naturalWidth:64,naturalHeight:64})
  }
}
class HTMLVideoElement {
  constructor() {this.readyState=3;this.frames=1}
  getVideoPlaybackQuality(){return {totalVideoFrames:this.frames}}
}
let reads=0,now=500
const context={fillRect(){},clearRect(){},getImageData(){
  return {data:new Uint8Array(64*64*4).fill(++reads)}
}}
const env=vm.createContext({
  HTMLVideoElement,HTMLImageElement,native:null,revision:1,splitScene:()=>false,cameraLook:()=>null,
  media:[new HTMLImageElement('a'),new HTMLImageElement('b')],paint(){},
  P:{scenes:[{src:0},{src:1}],sources:[{},{}],program:0,wall:-1,maps:[{}]},
  wallMode:'Live',performance:{now:()=>now},led:{width:64,height:64,getContext:()=>context},
  $:()=>null,multiview:false,fade:0,fadeTarget:0,replay:{},hd:{},presentation:{},
  onAir:new Map(),pluginLive:null,score:{},gfxSlots:[[],[],[]],outputFrameId:1,
  transition:{target:1,effect:'Fade',duration:1000,start:0},routes(){},toast(){},
  blackoutReason:()=>'Emergency'
})
const run=code=>vm.runInContext(code,env)
run(source('native'))
run(source('disk-replay').split('function replayStill')[1].split('function diskFrame')[0].replace(/^/,'function replayStill'))
run('stats.backend="GPU";outputBuffer={header:new Int32Array(16),pixels:new Uint8Array(8+8*64*64)}')
const port=run('outputBuffer'), h=port.header
const send=()=>run('submitFrame(false,wallMix(transition))')
send()
assert.equal(h[1]>>>16,1)
assert.equal(h[2]>>>16,32768)
assert.equal(port.pixels[8],1)
assert.equal(port.pixels[8+64*64*4],2)
now=750
send()
assert.equal(h[2]>>>16,32768) // busy
h[0]=0
send()
assert.equal(h[2]>>>16,49151)
assert.equal(reads,2)
env.revision++
h[0]=0
send()
assert.equal(reads,4)
assert.equal(port.layerId,4)
for (const change of ['multiview=true','P.maps[0].enabled=true','score.live=true',
  'stats.backend="WARP"','led.width=4096','transition.effect="Iris"']) {
  const key=change.split('=')[0], old=run(key)
  run(change)
  assert.equal(run('wallMix(transition)'),null)
  run(key+'='+JSON.stringify(old))
}
env.media[1]=new HTMLVideoElement()
env.media[1].videoWidth=1920
env.media[1].videoHeight=1080
h[0]=0
send()
assert.equal(reads,5)
h[0]=0
send()
assert.equal(reads,5)
const key=()=>run('replayStill(P.scenes[1])')
const before=key()
assert(before && key()===before)
env.media[1].frames++
h[0]=0
send()
assert.equal(reads,6)
assert.equal(port.pixels[8],3)
assert.notEqual(before,key())
env.media[1].seeking=true
assert.equal(run('wallMix(transition)'),null)
assert.equal(key(),null)
h[0]=0
send()
assert.equal(h[1],64)
assert.equal(port.mix,null)
h[0]=0
h[9]=1
send()
assert.equal(h[3],1)
assert.equal(h[0],0)
run(source('performance').slice(source('performance').indexOf('function productionCheck'),source('performance').indexOf('function refreshPerformance')))
const data=env.data=Array.from({length:30},(_,i)=>({time:i*1000,intervalMs:1000,
  fps:30,target:30,outputs:[{slot:1,reporting:true,ageMs:500}]}))
const check=()=>run('productionCheck(data)')
assert.match(check(),/stable/)
data[29].availableMiB=512
assert.match(check(),/RAM/)
data[29].availableMiB=null
for (const row of data.slice(-3)) Object.assign(row,{replayViews:3,replayFps:5,replayTarget:15})
assert.match(check(),/Replay/)
data[29].replayViews=0
data[4].intervalMs=4000
assert.match(check(),/Awaiting/)
data[5].outputs[0].newDrops=1
assert.match(check(),/loss/)
data[29].stalled=1
assert.match(check(),/interrupted/)
data[29].latches=1
assert.match(check(),/Blackout/)
console.log('Transition upload reuse, fallback, frame changes, blackout and readiness passed')
