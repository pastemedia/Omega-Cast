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
    await run('replay.angles=[P.scenes[1],P.scenes[2]]')
    assert(await run(`(()=>{
      const s={src:1,pip:-1,bg:-1}
      const key=replayStill(s)
      return !!key && key===replayStill(s) && key!==replayStill({...s,zoom:115}) &&
        !replayStill({...s,style:18}) && !replayStill({...s,pip:2})
    })()`))
    await click('Program only')
    await click('Arm Full HD')
    await p.waitForFunction('hd.capture?.pictures>=6 || hd.error')
    assert.equal(await run('hd.error'),'')
    console.log(await run('hd.capture.encoderLabel'))
    await run('window.warm=hd.capture.rec.videos.slice();hd.seconds=20')
    await p.waitForFunction('hd.clips.length>=3 || hd.error')
    console.log(await run('hd.clips.map(c=>[c.title,c.times.length,c.coverage])'))
    assert.equal(await run('hd.error'),'')
    assert(await run('warm.every((v,i)=>v===hd.capture.rec.videos[i])'))
    await p.waitForFunction('hd.capture?.pictures>=6 && hd.capture.rec.time()-hd.capture.rec.current.begin>1800')
    await run("finishDisk(true,true)")
    await p.waitForFunction('!hd.capture && !hd.pending')
    console.log(await run("hd.clips.map(c=>[c.offset,c.ms,c.times.length,c.coverage])"))
    assert.equal(await run('hd.error'),'')
    assert.equal(await run('hd.clips.length'),6)
    const clips=await run('hd.clips')
    assert.equal(new Set(clips.map(c=>c.group)).size,2)
    assert.equal(clips[0].offset,clips[5].ms)
    for(const [i,c] of clips.entries()) {
      assert.equal(c.coverage.issue,'')
      assert.equal(c.times[0],0)
      assert(c.times.every((t,j)=>!j || t>c.times[j-1]))
      const download=p.waitForEvent('download')
      await run('exportDisk("'+c.id+'")')
      await (await download).saveAs('/tmp/view43-'+i+'.webm')
    }
    const q=clips[4]
    await run('cueDisk("'+q.id+'")')
    await p.waitForFunction('hd.player?.video.readyState>=2')
    const last=Math.floor(q.times.length*.6)
    await run("setDiskTrim('first',2)")
    await run("setDiskTrim('last',"+last+")")
    await p.waitForFunction('!hd.player.video.seeking')
    await p.locator('#panel').screenshot({path:'/tmp/disk44.png'})
    await p.reload()
    await p.click('#liveTools')
    await click('Full HD library')
    await p.waitForFunction('hd.clips.length===6')
    await run('cueDisk("'+q.id+'")')
    await p.waitForFunction('hd.player?.video.readyState>=2 && !hd.player.video.seeking')
    assert.deepEqual(await run('[hd.player.clip.first,hd.player.clip.last]'),[2,last])
    assert(Math.abs(await run('hd.player.video.currentTime')-q.times[2]/1000)<.01)
    await p.waitForFunction('hd.player.angles.length===3 && angleReady(hd.player,hd.player.angles[1].video)')
    await run('diskRate(.5)')
    await click('Take replay')
    await p.waitForFunction('hd.player?.air')
    await p.waitForFunction(`(()=>{
      const p=hd.player
      if (!p || !angleReady(p,p.angles[1].video)) return false
      const master=p.video,source=p.source,position=master.currentTime
      switchDiskAngle(1)
      if (!p.air || activeAngle(p)!==p.angles[1].video || !p.angles[1].video.muted ||
        master!==p.video || source!==p.source || master.currentTime<position || master.currentTime-position>.065) throw Error('Switch interrupted playback '+[p.air,p.angle,master.currentTime-position,p.angles[1].video.muted])
      p.angles[1].video.pause()
      if (activeAngle(p)!==master) throw Error('Paused angle still visible')
      switchDiskAngle(0)
      return p.video===master && p.air
    })()`)
    console.log('Mid-play switch, steady master audio and stalled-angle fallback passed')
    await p.waitForFunction('!hd.player')
    assert(await run('mixes.every(m=>m.liveGate.gain.value===1)'))
    assert.deepEqual(errors,[])
    console.log('Warm rotation, three angles, persistent trim and return live passed')
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
