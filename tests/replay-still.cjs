// Feed real AV1 keyframes from tests/qsv-pipe.sh to a simulated native bridge.
// The first angle changes every frame. The second changes once at frame six.
const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict')
const {execFileSync}=require('node:child_process')
const dir=process.env.REPLAY_FIXTURES
const ivf=fs.readFileSync(dir+'/av1.ivf'), frames=[]
for(let i=32;i<ivf.length;){
  const size=ivf.readUInt32LE(i)
  frames.push(ivf.subarray(i+12,i+12+size))
  i+=12+size
}
assert.equal(frames.length,12)
const native=new EventTarget()
native.releaseBuffer=()=>{}
const slots=new Map(), output=[[],[]], counts=[0,0]
const env=vm.createContext({native,crypto:require('node:crypto').webcrypto,atob,performance,
  setTimeout,clearTimeout,output,post(action,id,request){
    if (!['replayBatch','replayEncode'].includes(action)) return
    for (const key of request.ids||[id]) {
      const {v,i}=slots.get(key)
      const bytes=new Uint8Array(v.memory), packet=frames[bytes[0]]
      counts[i]++
      bytes.set(packet)
      v.packet(packet.length)
    }
  }})
vm.runInContext(fs.readFileSync('studio/replay-native.js','utf8'),env)
;(async()=>{
  const videos=env.videos=vm.runInContext(`[0,1].map(i=>new NativeReplayVideo({
    backend:'nvenc',gpu:true,error:e=>{throw e},output:c=>{
      const data=new Uint8Array(c.byteLength)
      c.copyTo(data)
      output[i].push({data,timestamp:c.timestamp})
    }}))`,env)
  videos.forEach((v,i)=>{
    slots.set(v.id,{v,i})
    env.replayMapping(new ArrayBuffer(1920*1080*4),v.id,
      fs.readFileSync(dir+'/config.bin').toString('base64'))
  })
  await Promise.all(videos.map(v=>v.ready))
  const input=n=>({getContext:()=>({getImageData:()=>({data:Uint8Array.of(n)})})})
  const views=[{},{}]
  for(let n=0;n<12;n++) {
    if(n%6===0) views[1].cacheKey={}
    env.submitReplayBatch(videos,[input(n),input(n<6?0:11)],Math.round(n*1e6/30),n%4===0,views)
    await new Promise(resolve=>setImmediate(resolve))
    await Promise.all(videos.map(v=>v.flush()))
  }
  assert.deepEqual(counts,[12,2])
  assert.equal(videos[1].reused,10)
  for(const v of videos)v.close()
  for(const [i,packets] of output.entries()){
    assert.equal(packets.length,12)
    const chunks=[ivf.subarray(0,32)]
    packets.forEach(({timestamp,data},n)=>{
      assert.equal(timestamp,Math.round(n*1e6/30))
      assert.deepEqual(Buffer.from(data),frames[i?(n<6?0:11):n])
      const header=Buffer.alloc(12)
      header.writeUInt32LE(data.length)
      header.writeBigUInt64LE(BigInt(n),4)
      chunks.push(header,Buffer.from(data))
    })
    const path=dir+'/angle-'+i+'.ivf'
    fs.writeFileSync(path,Buffer.concat(chunks))
    execFileSync('ffmpeg',['-v','error','-xerror','-threads','2','-f','ivf','-i',path,'-f','null','-'],
      {timeout:15000,killSignal:'SIGKILL'})
  }
  console.log('24 AV1 frames decoded, 14 encoder submissions, 10 unchanged keyframes reused')
})().catch(e=>{console.error(e);process.exitCode=1})
