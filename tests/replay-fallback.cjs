const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('path'),
  fs = require('fs')
;(async () => {
  let b = await chromium.launch({
    executablePath: process.env.CHROME || '/usr/bin/chromium',
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  })
  try {
    let p = await b.newPage({
      viewport: { width: 1440, height: 960 },
      acceptDownloads: true,
    })
    p.setDefaultTimeout(30000)
    let errors = []
    p.on('pageerror', (e) => {
      console.log(e.message)
      errors.push(e)
    })
    p.on('dialog', (d) => d.accept())
    await p.context().route('https://cast.local/**', (r) =>
      r.fulfill({
        path: path.join(
          process.cwd(),
          'studio',
          new URL(r.request().url()).pathname,
        ),
      }),
    )
    await p.addInitScript(()=>{
      const bridge=window.chrome.webview=new EventTarget()
      window.diskMessages=[]
      bridge.postMessage=msg=>{ if (msg.action==='diskReplayBusy') diskMessages.push(msg.id) }
    })
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    const click = (name) =>
      p.locator('#content').getByRole('button', { name, exact: true }).click()
    // Simulate device rejection, then return real browser-encoded VP8 packets
    // to check the browser side of the fallback protocol.
    const fixtures=process.env.REPLAY_FIXTURES
    if (fixtures) {
      const ivf=fs.readFileSync(path.join(fixtures,'av1.ivf'))
      const frames=[]
      for(let i=32;i<ivf.length;) {
        const size=ivf.readUInt32LE(i)
        frames.push([...ivf.subarray(i+12,i+12+size)])
        i+=12+size
      }
      await p.evaluate(data=>window.fixture=data,{frames,config:fs.readFileSync(path.join(fixtures,'config.bin')).toString('base64')})
    }
    await p.evaluate(()=>{
      const bridge=window.chrome.webview
      const send=data=>bridge.dispatchEvent(new MessageEvent('message',{data}))
      window.trial={opened:[],released:0,frames:0}
      const host=window.trial
      const orig=bridge.postMessage
      let memory,encoder,adapter
      bridge.releaseBuffer=()=>host.released++
      bridge.postMessage=m=>{
        const {action,id}=m
        if(action==='replayOpen'){
          host.opened.push(m.gpu)
          adapter=m.backend
          if(adapter==='nvenc' && window.fixture) {
            memory=new ArrayBuffer(1920*1080*4)
            const event=new Event('sharedbufferreceived')
            event.getBuffer=()=>memory
            event.additionalData={role:'replay',id,config:fixture.config}
            setTimeout(()=>bridge.dispatchEvent(event),10)
            return
          }
          if(m.gpu) return setTimeout(()=>send({type:'replayPacket',id,bytes:0}),10)
          memory=new ArrayBuffer(1920*1080*4)
          encoder=new VideoEncoder({output:c=>{
            host.frames++
            c.copyTo(new Uint8Array(memory))
            send({type:'replayPacket',id,bytes:c.byteLength*(c.type==='key'?1:-1)})
          },error:e=>{throw e}})
          encoder.configure({codec:'vp8',width:1920,height:1080,latencyMode:'realtime',bitrate:6500000})
          const event=new Event('sharedbufferreceived')
          event.getBuffer=()=>memory
          event.additionalData={role:'replay',id}
          setTimeout(()=>bridge.dispatchEvent(event),10)
        } else if(action==='replayEncode'){
          if(adapter==='nvenc') {
            const packet=fixture.frames[host.frames++%fixture.frames.length]
            new Uint8Array(memory).set(packet)
            setTimeout(()=>send({type:'replayPacket',id,bytes:host.drop?0:packet.length}),5)
            return
          }
          const f=new VideoFrame(memory,{format:'RGBA',codedWidth:1920,codedHeight:1080,timestamp:host.frames*33333})
          encoder.encode(f,{keyFrame:m.key})
          f.close()
        } else if(action==='replayClose') {encoder?.close();encoder=null}
        else orig(m)
      }
      nativeReplayAvailable=true
    })
    await p.click('#liveTools')
    await click('Full HD library')
    await p.selectOption('#replayCodec','2')
    await click('Arm Full HD')
    await p.waitForFunction('trial.frames>=6 || hd.error')
    assert.equal(await run('hd.error'),'')
    assert.deepEqual(await run('trial.opened'),[true,false])
    assert.match(await run('hd.capture.encoderLabel'),/QSV unavailable/)
    assert.equal(await run('hd.capture.rec.videos[0].direct'),true)
    await p.waitForTimeout(1200)
    await run('stopDisk()')
    await p.waitForFunction('!hd.pending && !hd.capture')
    assert.equal(await run('trial.released'),1)
    assert.equal(await run('hd.clips[0].coverage.issue'),'')
    if (fixtures) {
      await p.selectOption('#replayCodec','3')
      await click('Arm Full HD')
      await p.waitForFunction('hd.capture?.pictures>5 && hd.capture.encoderLabel.includes("NVENC")')
      await p.waitForTimeout(1400)
      await run('finishDisk(true)')
      await p.waitForFunction('hd.clips.some(c=>c.keep) && !hd.pending')
      const clip=await run('hd.clips.find(c=>c.keep)')
      assert.equal(clip.coverage.issue,'')
      await run('trial.drop=true')
      await p.waitForFunction('hd.capture?.encoderLabel==="C++ VP8" && hd.capture?.pictures>=3')
      assert.match(await run('hd.notice'),/NVENC lost/)
      await run('stopDisk()')
      await p.waitForFunction('!hd.capture && !hd.pending')
      const download=p.waitForEvent('download')
      await run('exportDisk("'+clip.id+'")')
      await (await download).saveAs(path.join(fixtures,'export.webm'))
      await run('cueDisk("'+clip.id+'")')
      await p.waitForFunction('hd.player?.video.readyState>=2')
      assert.equal(await run('hd.player.video.videoWidth'),1920)
      await run('endDisk()')
      await p.selectOption('#replayCodec','4')
      await click('Arm Full HD')
      await p.waitForFunction('hd.capture?.pictures>=2')
      assert.match(await run('hd.capture.encoderLabel'),/AMF unavailable/)
      await run('stopDisk(true)')
      assert.equal(await run('replaySlots.size'),0)
      console.log('AV1 WebM cue, simulated NVENC device loss, CPU recovery and AMF startup rejection passed')
    }
    assert.deepEqual(errors,[])
    console.log('Simulated QSV rejection, CPU retry, direct RGBA copy and slot release passed')
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
