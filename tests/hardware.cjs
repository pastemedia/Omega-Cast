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
      const bridge = (window.chrome.webview = new EventTarget())
      window.reply = (type, extra) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, ...extra } }),
        )
      window.requests = []
      window.releases = 0
      bridge.releaseBuffer = () => releases++
      bridge.postMessage = m => requests.push(m)
      window.attachRoute = (id, bytes = 64+1920*1080*4+32768*8) => {
        const slot = new ArrayBuffer(bytes)
        bridge.dispatchEvent(Object.assign(new Event('sharedbufferreceived'), {
          additionalData: { role:'hardware', id }, getBuffer: () => slot,
        }))
      }
    })
    await p.goto('https://cast.local/index.html')
    const run = s => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await run('outputs()')
    await p.click('text=Native NDI & SDI')
    await p.click('text=Scan devices')
    assert(await run("requests.some(m=>m.action==='hardwareScan')"))
    await run(`reply('hardwareList',{lines:['NDI\\tStage <feed>','SDI\\t1 · Test card']})`)
    assert.equal(await p.locator('#ndiInDevice option').textContent(),'Stage <feed>')
    await p.selectOption('#sdiOutRate','4')
    await run("startHardware('sdiOut')")
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open && requests.some(m=>m.action==='hardwareOpen'&&m.id==='sdiOut')")
    await run("attachRoute('sdiOut')")
    assert.equal(await run('requests.at(-1).fps'),59)
    await run("startHardware('ndiOut')")
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open && requests.some(m=>m.action==='hardwareOpen'&&m.id==='ndiOut')")
    await run("attachRoute('ndiOut')")
    await p.waitForFunction("hardwareRoutes.get('ndiOut').flag[0]===1")
    assert(await run(`['ndiOut','sdiOut'].every(id=>hardwareRoutes.get(id).pixels[3]===255)`))
    await run(`window.tone=ctx.createOscillator()
      tone.connect(mixes[0].compressor); tone.start()`)
    await p.waitForFunction("[...hardwareRoutes.values()].every(r=>r.sound.some(x=>Math.abs(x)>0.01))")
    await run("tone.stop();mute(3)")
    assert.deepEqual(await run("[...hardwareRoutes.values()].map(r=>r.flag[15])"),[1,1])
    await run("mute(3);trimEmbedded('ndiOut',{value:-700})")
    assert.equal(await run("hardwareRoutes.get('ndiOut').flag[11]"),-100)
    await run("hardwareBlack('sdiOut')")
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    assert.deepEqual(await run("[...hardwareRoutes.values()].map(r=>r.flag[5])"),[1,0])
    await run(`startHardware('ndiIn');attachRoute('ndiIn')
      const route=hardwareRoutes.get('ndiIn')
      route.pixels.fill(255);route.flag[0]=1`)
    await p.waitForFunction('sourceReady(6)')
    assert.equal(await run('P.program'),0)
    assert(await run(`(()=>{
      const r=hardwareRoutes.get('ndiIn')
      trimEmbedded('ndiIn',{value:500})
      r.last=performance.now()
      r.sound.fill(.25);r.flag[6]=1440
      receiveEmbedded(r)
      return r.nextAudio>ctx.currentTime+.3 && r.flag[7]===1440 &&
        r.flag[11]===300 && r.sources.size===1
    })()`))
    await run("toggleEmbedded('ndiIn')")
    assert.equal(await run("hardwareRoutes.get('ndiIn').sources.size"),0)
    await run("hardwareRoutes.get('ndiIn').flag[4]=1")
    assert.equal(await run('sourceReady(6)'),false)
    await run("startHardware('sdiIn');attachRoute('sdiIn',8)")
    assert(await run("requests.some(m=>m.action==='hardwareStop'&&m.id==='sdiIn')"))
    await run("for(const id of hardwareRoutes.keys()) reply('hardwareClosed',{id})")
    assert.deepEqual(await run('[hardwareRoutes.size,releases,media[6]]'),[0,4,null])
    await run("startHardware('sdiIn');attachRoute('sdiIn');reply('hardwareClosed',{id:'sdiIn'})")
    assert.equal(await run('releases'),5)
    assert.deepEqual(errors,[])
    console.log('Discovery, dual output, blackout, ingest, signal loss and cleanup passed')
  } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
