const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const native=new EventTarget(), sent=[],released=[],pending=[],packets=[]
native.releaseBuffer=buffer=>released.push(buffer)
const env=vm.createContext({native,crypto:require('node:crypto').webcrypto,performance,
  setTimeout,clearTimeout,post:(...args)=>sent.push(args),packets,
  VideoFrame:class {
    constructor(value){this.value=value}
    copyTo(dest){return new Promise(resolve=>pending.push(()=>{dest[0]=this.value;resolve()}))}
    close(){}
  }})
const run=s=>vm.runInContext(s,env)
run(fs.readFileSync('studio/replay-native.js','utf8'))
const tick=()=>new Promise(resolve=>setImmediate(resolve))
;(async()=>{
  const group=run(`const group=[0,1,2].map(i=>new NativeReplayVideo({
    output:c=>packets.push([i,c.timestamp]),error:e=>{throw e}}));group`)
  const buffers=group.map(v=>{
    const memory=new ArrayBuffer(1920*1080*4)
    env.replayMapping(memory,v.id)
    return memory
  })
  await Promise.all(group.map(v=>v.ready))
  sent.length=0
  run('submitReplayBatch(group,[41,42,43],133000,true)')
  pending[2]()
  pending[0]()
  await tick()
  assert.equal(sent.length,0)
  pending[1]()
  await tick()
  assert.equal(sent.length,1)
  const [action,first,msg]=sent[0]
  assert.equal(action,'replayBatch')
  assert.equal(first,group[0].id)
  assert.deepEqual([...msg.ids],Array.from(group,v=>v.id))
  assert(msg.key)
  assert.deepEqual(Array.from(buffers,m=>new Uint8Array(m)[0]),[41,42,43])
  for (const i of [1,2,0]) group[i].packet(1)
  assert.deepEqual(packets.map(p=>[...p]),[[1,133000],[2,133000],[0,133000]])
  assert(group.every(v=>v.encodeQueueSize===0))
  run('submitReplayBatch(group,[44,45,46],166000,false)')
  group.forEach(v=>v.close())
  assert.equal(released.length,0)
  pending.slice(3).forEach(f=>f())
  await tick()
  assert.equal(released.length,3)
  assert.equal(sent.filter(([name])=>name==='replayBatch').length,1)
  const gpu=run(`const gpu=[0,1].map(i=>new NativeReplayVideo({
    gpu:true,output:c=>packets.push([i,c.timestamp]),error:e=>{throw e}}));gpu`)
  gpu.forEach(v=>env.replayMapping(new ArrayBuffer(1920*1080*4),v.id))
  await Promise.all(gpu.map(v=>v.ready))
  sent.length=pending.length=0
  run('const views=[{},{cacheKey:{}}];submitReplayBatch(gpu,[1,2],1000,true,views)')
  pending.splice(0).forEach(f=>f())
  await tick()
  gpu.forEach(v=>v.packet(10))
  run('submitReplayBatch(gpu,[3,2],2000,true,views)')
  assert.equal(pending.length,1)
  pending.shift()()
  await tick()
  assert.equal(sent.at(-1)[0],'replayEncode')
  assert.equal(gpu[1].reused,1)
  assert.equal(packets.at(-1)[1],2000)
  gpu[0].packet(10)
  run('views[1].cacheKey={};submitReplayBatch(gpu,[4,5],3000,true,views)')
  assert.equal(pending.length,2)
  pending.splice(0).forEach(f=>f())
  await tick()
  assert.equal(sent.at(-1)[0],'replayBatch')
  gpu.forEach(v=>v.close())
  console.log('GPU keyframe reuse, timestamp refresh and changed still invalidation passed')
  console.log('Three-view copy barrier, timestamp alignment, out-of-order packets and close during copy passed')
})().catch(e=>{console.error(e);process.exitCode=1})
