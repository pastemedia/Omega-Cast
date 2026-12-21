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
    await p.addInitScript(() => {
      const bridge = window.chrome.webview = new EventTarget()
      bridge.postMessage = () => {}
    })
    await p.goto('https://cast.local/index.html')
    const run = s => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await run(`P.scenes.push(...P.scenes.slice(0,2).map(s=>({...s})))
      P.wall=P.wallB=P.vertical=P.program=0
      P.preview=1
      targets[0].status='Sending'
      targets[1].status='Failed'
      render();toggleMultiview();boardFrames()`)
    assert.match(await p.innerText('#state0'), /PGM · A · B · 9:16/)
    assert.equal(await p.locator('#miniLevels .meter').count(),4)
    assert.match(await p.innerText('#boardSignals'), /1 sending · 1 failed/)
    for (const [width,height] of [[1920,1080],[1440,900],[1280,720],[1024,768]]) {
      await p.setViewportSize({width,height})
      assert.ok(await run("document.body.scrollWidth<=innerWidth && $('forwardPage').getBoundingClientRect().right<=innerWidth"), String(width))
      assert.ok(await run("document.querySelector('.boardTools').getBoundingClientRect().bottom <= innerHeight"), 'Wall controls clipped at ' + width)
      if (width===1280) await p.screenshot({path:'/tmp/board32.png'})
    }
    await run(`P.scenes[1].wallB=7;P.scenes[7].bg=99
      targets[1].url=targets[0].url
      targets[0].key=targets[1].key='secret-example'
      roomLocks[0]=true
      preflight()`)
    const checks = () => p.innerText('#checkRows')
    assert.match(await checks(), /Waiting for Windows/)
    assert.match(await checks(), /On take · Wall B\s+Offline/)
    assert.match(await checks(), /Duplicate route/)
    assert.match(await checks(), /Locked/)
    assert.doesNotMatch(await checks(), /secret-example/)
    const reply = free => run(`native.dispatchEvent(new MessageEvent('message',{data:{type:'info',screens:[{}],encoder:true,engine:true,free:${free}}}))`)
    await p.getByRole('button',{name:'Refresh',exact:true}).focus()
    await reply(1024**2)
    assert.match(await checks(), /GiB · low/)
    assert.equal(await run('document.activeElement.textContent'),'Refresh')
    await p.screenshot({path:'/tmp/preflight32.png'})
    await reply(1024**3)
    await run("P.scenes[7].bg=-1;targets[1].key='';roomLocks[0]=false")
    await p.waitForFunction("!/(Duplicate route|Locked|Offline ·|GiB · low)/.test($('checkRows').textContent)")
    assert.deepEqual(errors,[])
    console.log('Live preflight and full multiview passed')
  } finally {
    await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
