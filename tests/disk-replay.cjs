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
    await p.click('#liveTools')
    await click('Full HD library')
    await p.selectOption('#diskLength','0')
    await click('Arm Full HD')
    await p.waitForFunction('hd.capture?.pictures>=3')
    await run(`window.origPaint=paint
      window.beep=ctx.createOscillator()
      window.beepGain=ctx.createGain()
      beepGain.gain.value=0
      beep.connect(beepGain).connect(mixes[0].compressor)
      beep.start()
      window.flash=false
      paint=(c,...args)=>{
        origPaint(c,...args)
        if(flash && c.canvas===$('program')) {
          c.fillStyle='#00ff00';c.fillRect(0,0,1920,1080)
        }
      }`)
    await p.waitForTimeout(850)
    await run('flash=true;beepGain.gain.value=.25')
    await p.waitForTimeout(600)
    await run('flash=false;beepGain.gain.value=0;beep.stop();paint=origPaint')
    await p.waitForTimeout(850)
    await click('Save & cue')
    await p.waitForFunction('hd.clips.some(q=>q.keep)')
    console.log(await run("hd.clips.find(q=>q.keep).coverage"))
    const id=await run('hd.clips.find(q=>q.keep).id')
    const file=p.waitForEvent('download')
    await run('exportDisk("'+id+'")')
    await (await file).saveAs('/tmp/hd42.webm')
    assert.equal(await run("hd.clips.find(q=>q.keep).coverage.issue"),"")
    await p.waitForFunction('hd.player?.clip.keep')
    await p.waitForFunction('hd.player?.video.readyState>=2')
    assert.deepEqual(await run('[hd.player.video.videoWidth,hd.player.video.videoHeight]'),[1920,1080])
    await p.locator('#panel').screenshot({path:'/tmp/disk42.png'})
    await click('Take replay')
    await p.waitForFunction('hd.player?.air')
    assert.deepEqual(await run('mixes.map(m=>m.liveGate.gain.value)'),[0,0,1,1,0])
    await run('mute(3)')
    assert.equal(await run('hd.player.gain.gain.value'),0)
    await run('mute(3)')
    await p.waitForFunction('!hd.player')
    assert(await run('mixes.every(m=>m.liveGate.gain.value===1)'))
    await p.waitForFunction('hd.clips.some(q=>!q.keep)')
    assert.equal(await run('diskMessages.at(-1)'),'busy')
    await run("chrome.webview.dispatchEvent(new MessageEvent('message',{data:{type:'finishDiskReplay'}}))")
    await p.waitForFunction('!hd.capture && !hd.pending')
    assert.equal(await run('diskMessages.at(-1)'),'idle')
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await p.click('#liveTools')
    await click('Full HD library')
    await p.waitForFunction('hd.clips.some(q=>q.keep)')
    assert.equal(await run("hd.clips.find(q=>q.keep).coverage.issue"),"")
    await run('cueDisk("'+id+'")')
    await p.waitForFunction('hd.player?.video.readyState>=2')
    await click('Recorded audio')
    await click('Take replay')
    await p.waitForFunction('hd.player?.air')
    assert(await run('mixes.every(m=>m.liveGate.gain.value===1)'))
    await run('black()')
    assert(await run('!hd.player && fadeTarget===1'))
    await run(`(async()=>{
      hd.recent=2
      for (let i=0;i<4;i++) await diskUpdate({add:{id:'dummy'+i,created:Date.now()+i,size:3},file:new Blob(['abc'])})
    })()`)
    assert.deepEqual(await run('hd.clips.map(q=>q.id)'),['dummy3','dummy2',id])
    assert(await run(`(async()=>{
      hd.limit=1
      try {await diskUpdate({add:{id:'fail',created:Date.now()+10,size:3},file:new Blob(['abc'])})}
      catch {await diskUpdate();return hd.clips.length===3 && (await diskFile('dummy2')).size===3}
      return false
    })()`))
    assert.deepEqual(errors,[])
    console.log('Full HD recording, storage, playback, audio routing, blackout and quota rollback passed')
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
