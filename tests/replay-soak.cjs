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
    await click('Arm Full HD')
    await p.waitForFunction('hd.capture?.pictures>=2')
    await run(`
      window.replaySamples=[]
      window.monitor=setInterval(()=>{
        const h=hd.capture?.rec.health
        if(h && h.fps!=null) window.replaySamples.push([h.target,h.fps])
      },1000)`)
    await p.waitForTimeout(6000)
    await p.locator('#panel').screenshot({path:'/tmp/monitor45.png'})
    await p.waitForTimeout(26500)
    const result=await run(`(()=>{
      clearInterval(monitor)
      const cap=hd.capture
      if(!cap) throw Error(hd.error)
      const now=performance.now(),r=cap.rec.health.report(now)
      return {...r,mode:cap.encoderLabel,samples:window.replaySamples,display:$('replayHealth').textContent}
    })()`)
    console.log(JSON.stringify(result))
    assert(result.seconds>=30 && result.frames>=30 && result.samples.length>=20)
    assert.match(result.display,/fps.*Target.*Queue.*busy skips/)
    await run('stopDisk()')
    await p.waitForFunction('!hd.capture && !hd.pending')
    const clips=await run('hd.clips.map(c=>[c.times.length,c.coverage.issue])')
    console.log('Stored segments',clips)
    assert(clips.length>=3 && clips.every(([n,issue])=>n>=2 && !issue))
    assert.deepEqual(errors,[])
    console.log(result.fps>=29.97?'30 fps average reached':'Below 30 fps target')
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
