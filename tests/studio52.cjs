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
    const context = await b.newContext({
      viewport: { width: 1440, height: 960 },
      acceptDownloads: true,
    })
    const p = await context.newPage()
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
    await p.click('#posterButton')
    await p.setInputFiles('#posterFile', {
      name:'custom.png',mimeType:'image/png',
      buffer:Buffer.from(await run(`(()=>{const c=document.createElement('canvas');const ctx=c.getContext('2d');ctx.fillStyle='#ff0000';ctx.fillRect(0,0,300,150);return c.toDataURL().split(',')[1]})()`),'base64')
    })
    await p.waitForSelector('[data-poster]')
    await run('localStorage.removeItem("castRunning")')
    await p.reload()
    await p.waitForSelector('#src1[data-poster]')
    assert.ok(await run("$('src1').getContext('2d').getImageData(5,5,1,1).data[0]>245"))
    await p.click('#posterButton')
    await p.click('#clearPoster')
    assert.equal(await run('JSON.parse(localStorage.cast).sources[1].poster'),undefined)
    const openPanel = async (kind) => {
      await p.click('#floatTools')
      await p.getByText(kind==='mixer'?'Detach mixer':'Detach scene cues',{exact:true}).click()
      const msg = await run("calls.filter(x=>x.action==='studioPanel').at(-1)")
      assert.equal(msg.id,kind)
      const win = await p.context().newPage()
      win.on('pageerror',e=>errors.push(e))
      await win.setViewportSize({width:440,height:485})
      await win.goto('https://cast.local/panel.html?'+kind+'/'+msg.session)
      await win.waitForSelector('fieldset:enabled button')
      return win
    }
    const m = await openPanel('mixer'), s = await openPanel('scenes')
    await m.locator('button').first().click()
    await p.waitForFunction('channels[0].muted')
    await m.locator('input').first().fill('57')
    await p.waitForFunction('channels[0].value===.57')
    await run('P.simple=true;render()')
    await s.waitForFunction("version===" + await run("revision"))
    await s.locator('button').nth(3).click()
    await p.waitForFunction('P.preview===3')
    assert.equal(await run('P.program'),0)
    await s.waitForSelector('button.pvw:nth-child(4)')
    await s.evaluate(() => link.postMessage({action:"cue",i:2,revision:-1}))
    await s.waitForTimeout(250)
    assert.equal(await run("P.preview"),3)
    assert.ok(await m.evaluate(()=>[...document.querySelectorAll("button")].every(b=>b.scrollWidth<=b.clientWidth)))
    if(process.env.SHOTS) for (const [win,name] of [[s,'cues52'],[m,'mixer52']])
      await win.screenshot({path:path.join(process.env.SHOTS,name+'.png')})
    await run('P.simple=false;render();snapshotDesk()')
    await m.waitForSelector('fieldset:disabled')
    await p.getByText('Save A',{exact:true}).click()
    await run('mixes[4].stems[1].trim.gain.value=.3;mixes[4].stems[1].pan.pan.value=-.7')
    await p.getByText('Save B',{exact:true}).click()
    await p.getByText('Recall A',{exact:true}).click()
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmCancel')
    await p.waitForFunction("!$('confirmDialog').open")
    assert.equal(await run('previousMix'),null)
    await p.getByText('Recall A',{exact:true}).click()
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction('mixes[4].stems[1].trim.gain.value===1')
    assert.equal(await run('channels[0].muted'),true)
    await p.getByText('Undo recall',{exact:true}).click()
    await p.waitForFunction('mixes[4].stems[1].pan.pan.value<-.69')
    await run('audioDesk();showBus(4)')
    await p.fill('#send1','44')
    assert.ok(await run('Math.abs(mixes[4].stems[1].trim.gain.value-.44)<.001'))
    assert.equal(await run('usableMix(JSON.parse(localStorage.cast).mixB)'),true)
    assert.equal(await run('usableMix([[[999,0]]])'),false)
    assert.deepEqual(errors,[])
    console.log('RC52 panels, persistent thumbnail and mix recall passed')
  } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
