// Exercise the asynchronous WebView slot protocol with a simulated host.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const messages=[],released=[]
const native=new EventTarget()
native.releaseBuffer=b=>released.push(b)
const host={native,performance,atob,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
  post:(...args)=>messages.push(args),hd:{},ctx:{currentTime:1},Blob,Uint8Array,
  VideoEncoder:{isConfigSupported:async opt=>({supported:opt.codec.startsWith('vp09')})}}
vm.createContext(host)
for(const file of ['replay-health','replay-native','replay-encoder'])
  vm.runInContext(fs.readFileSync('studio/'+file+'.js','utf8'),host)
const run=s=>vm.runInContext(s,host)
function message(data) {native.dispatchEvent(new MessageEvent('message',{data}))}
;(async()=>{
  assert.equal((await run('replayVideoConfig()')).codec,'vp09.00.40.08')
  const original=host.VideoEncoder
  host.VideoEncoder={isConfigSupported:async()=>({supported:true})}
  host.navigator={mediaCapabilities:{encodingInfo:async({video})=>({
    supported:true,smooth:true,powerEfficient:video.contentType==='video/VP9'})}}
  assert.equal((await run('replayVideoConfig()')).codec,'vp09.00.40.08')
  host.navigator.mediaCapabilities.encodingInfo=async()=>{throw Error('no profile')}
  assert.equal((await run('replayVideoConfig()')).codec,'vp8')
  host.VideoEncoder=original
  message({type:'info',replayNative:true})
  assert.equal((await run('hd.nativeMode=true;replayVideoConfig()')).native,true)
  run('let chunks=[],errors=[],slot=new NativeReplayVideo({output:c=>chunks.push(c),error:e=>errors.push(e)})')
  const [,id]=messages.shift()
  const buffer=new ArrayBuffer(1920*1080*4)
  host.replayMapping(buffer,id)
  await run('slot.ready')
  const pixels=new Uint8Array(buffer.byteLength)
  pixels[123]=91
  const canvas={getContext:()=>({getImageData:()=>({data:pixels})})}
  const slot=run('slot')
  slot.submit(canvas,125000,true)
  assert.equal(new Uint8Array(buffer)[123],91)
  assert.equal(messages.shift()[2].key,true)
  assert.throws(()=>slot.submit(canvas,130000,false),/busy/)
  const drained=slot.flush()
  new Uint8Array(buffer).set([1,2,3])
  message({type:'replayPacket',id,bytes:3})
  await drained
  const chunk=run('chunks[0]')
  const result=new Uint8Array(3)
  chunk.copyTo(result)
  assert.deepEqual([...result],[1,2,3])
  assert.equal(chunk.type,'key')
  assert.equal(chunk.timestamp,125000)
  slot.submit(canvas,165000,true)
  message({type:'replayPacket',id,bytes:-50})
  assert.equal(run('errors.length'),1)
  assert.equal(released.length,1)
  assert.equal(run('replaySlots.size'),0)
  host.replayMapping(buffer,id)
  assert.equal(released.length,2)
  const health=run('new ReplayHealth(2,0)')
  health.packets=[30,12]
  health.tick(1000,false)
  assert.equal(health.fps,12)
  assert.deepEqual([...health.rates],[30,12])
  const switched=run('new ReplayHealth(2,0)')
  switched.packets=[30,10]
  switched.tick(1000,false)
  switched.packets=[30,40]
  switched.tick(2000,false)
  assert.equal(switched.fps,0)
  assert.equal(health.target,30)
  for(let i=0;i<3;i++) health.blocked()
  health.packets=[60,42]
  health.tick(2000,false)
  assert.equal(health.target,15)
  for(let i=3;i<=6;i++) {
    health.packets=health.packets.map(n=>n+15)
    health.tick(i*1000,false)
  }
  assert.equal(health.target,30)
  assert.equal(health.report(6000).skips,3)
  assert.equal((await run('hd.nativeMode=2;replayVideoConfig()')).gpu,true)
  for (const [mode,name] of [[3,'nvenc'],[4,'amf']]) {
    const config=await run('hd.nativeMode='+mode+';replayVideoConfig()')
    assert.equal(config.backend,name)
    assert.match(config.codec,/^av01/)
  }
  console.log('Slowest view, pressure, recovery and QSV mode passed')
  console.log('VP9 preference, native selection, slot ownership, drain, keyframe guard and cleanup passed')
})().catch(e=>{console.error(e);process.exitCode=1})
