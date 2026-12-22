const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('path')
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
    p.on("dialog", (d) => d.dismiss())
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
      window.calls = []
      window.reply = (type, extra = {}) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, ...extra } }),
        )
      bridge.postMessage = (msg) => calls.push(msg)
    })
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    const shot = async (name) => {
      if (!await run('multiview')) {
        await p.waitForFunction(`[...document.querySelectorAll('#cards canvas,#scenes canvas')].filter(c=>!c.offscreen).every(c =>
          c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data.slice(0,3).some(v=>v>0))`)
      }
      await p.waitForTimeout(400)
      assert.ok(await run(`document.body.scrollWidth <= innerWidth &&
        $('live').getBoundingClientRect().right <= innerWidth &&
        (!multiview || document.querySelector('.boardTools').getBoundingClientRect().bottom <=
        document.querySelector('footer').getBoundingClientRect().top)`),name)
      if (process.env.SHOTS) await p.screenshot({path:path.join(process.env.SHOTS,name+'.png')})
      console.log(name, await run(`[document.body.scrollWidth,document.body.scrollHeight,
        $('live').getBoundingClientRect().right,document.querySelector(multiview?'.boardTools':'.sources').getBoundingClientRect().bottom]`))
    }
    await shot('studio51')
    await p.click('#posterButton')
    await p.setInputFiles('#posterFile', {
      name:'custom.png',mimeType:'image/png',
      buffer:Buffer.from(await run(`(()=>{const c=document.createElement('canvas');const ctx=c.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,300,150);return c.toDataURL().split(',')[1]})()`),'base64')
    })
    await p.waitForSelector('[data-poster]')
    await run('drawThumbnails(100);render()')
    assert.deepEqual(await run(`Array.from($('src1').getContext('2d').getImageData(150,100,1,1).data)`),[255,0,0,255])
    assert.equal(await run('JSON.stringify(P).includes("data:image")'),false)
    await p.click('#posterButton')
    await p.click('#clearPoster')
    assert.equal(await p.locator('[data-poster]').count(),0)
    await p.selectOption('#studioMode','operator')
    await shot('operator51')
    await p.setViewportSize({width:1280,height:720})
    await p.click('#multiToggle')
    await shot('multi51')
    await p.selectOption('#bankSize','4')
    assert.equal(await p.locator('.tile').count(),4)
    await shot('four51')
    await p.click('#forwardPage')
    await p.keyboard.press('2')
    assert.deepEqual(await run('[P.program,P.preview]'),[0,5])
    await p.click('#findProgram')
    await p.keyboard.press('5')
    assert.deepEqual(await run('[scenePage,P.program,P.preview]'),[0,0,5])
    await run('localStorage.removeItem("castRunning")')
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    assert.deepEqual(await run('[isOperator(),bankSize,$("src0").parentNode.draggable]'),[true,4,false])
    await p.selectOption('#studioMode','advanced')
    await shot('compact51')
    await p.setViewportSize({width:1920,height:1080})
    await run('P.light=true;render()')
    await p.click('#multiToggle')
    await p.selectOption('#bankSize','8')
    await shot('wide51')
    await run('P.scenes.push(...P.scenes.slice(0,2));render()')
    await p.setViewportSize({width:1280,height:720})
    assert.equal(await p.locator('.tile').count(),8)
    await shot('fullBank51')
    await p.click('#live')
    assert.equal(await p.locator('#prepareLive').count(),0)
    await run(`info.encoder=true;Object.assign(targets[0],{key:"test-private",audioBus:4,rate:900});Object.assign(targets[2],{key:"test2",url:"rtmps://example.com/live",vertical:false});broadcast()`)
    await p.click('#prepareLive')
    assert.deepEqual(await run('[targets[0].audioBus,targets[0].rate,targets[2].vertical,targets[2].rate,active.size]'),[4,6000,true,3500,0])
    assert.equal(await run('document.body.innerText.includes("test-private")||JSON.stringify(localStorage).includes("test-private")'),false)
    await p.getByText('Review and start').click()
    assert.equal(await run('active.size'),0)
    assert.equal(await run(`targets[0].rate=999;active.set("0",{});prepareLive();active.delete("0");targets[0].rate`),999)
    assert.deepEqual(errors,[])
    console.log('RC51 studio workflow passed')
  } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
