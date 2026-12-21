const fs=require('fs'),assert=require('assert/strict'),vm=require('vm')
const samples=Array.from({length:800},(_,i)=>({ms:i*12,track:i%3?2:1,key:!(i%60),data:new Uint8Array(i%3?140:8192).fill(i)}))
async function measure(path) {
  let count=0
  const mux=vm.runInNewContext(fs.readFileSync(path+'/studio/replay-encoder.js','utf8')+';replayWebM',{TextEncoder,Blob:class extends Blob{constructor(...args){super(...args);count++}}})
  const once=()=>mux(samples,10000,new Uint8Array(19))
  const result=Buffer.from(await once().arrayBuffer())
  const handles=count, times=[]
  for(let i=0;i<13;i++){
    const start=performance.now()
    once()
    times.push(performance.now()-start)
  }
  const varied=samples.slice(0,9).map((v,i)=>({...v,ms:i*19999}))
  const av1=await mux(varied,180000,new Uint8Array(19),'V_AV1',new Uint8Array(8)).arrayBuffer()
  console.log(handles,'Blobs per segment',times.sort((a,b)=>a-b)[6].toFixed(2),'ms median',result.length,'bytes')
  return Buffer.concat([result,Buffer.from(av1)])
}
;(async()=>{assert.deepEqual(await measure(process.argv[2]),await measure('.'));console.log('Byte-identical VP8 and multi-cluster AV1')})()
