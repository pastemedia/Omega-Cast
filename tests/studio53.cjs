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
    await run('graphicsDesk(0,0)')
    await p.getByText('Signal',{exact:true}).click()
    const upload = (name,data) => p.setInputFiles('#titleFile',{
      name,mimeType:name.endsWith('json')?'application/json':'text/csv',buffer:Buffer.from(data)
    })
    await upload('guest.json',JSON.stringify([{name:'Nora Patel',role:'Festival Director'},{name:'Max Li',role:'Composer'}]))
    await p.click('#bindRow')
    await p.waitForTimeout(1650)
    if (process.env.SHOTS) await p.screenshot({path:path.join(process.env.SHOTS,'graphics53.png')})
    await run('takeGraphic()')
    assert.deepEqual(await run('[gfxSlots[0][0].layout,gfxSlots[0][0].title,gfxSlots[0][0].sub]'),[2,'Nora Patel','Festival Director'])
    await p.selectOption('#titleRow','1')
    assert.equal(await run('gfxSlots[0][0].title'),'Nora Patel')
    await p.fill('#gfx_title','{{missing}}')
    await run('takeGraphic()')
    assert.equal(await run('gfxSlots[0][0].title'),'Nora Patel')
    await p.fill('#gfx_title','{{name}} · {{clock}}')
    await p.fill('#gfxName','Guest')
    await run('saveGraphic();takeGraphic()')
    assert.equal(await run('gfxSlots[0][0].clock'),true)
    // A static scene must refresh clock text across seconds without forcing every frame.
    await p.waitForFunction('!movingGraphics(0)')
    assert.equal(await run(`(()=>{
      const original=Date.now
      try {
        const program=$('program')
        const drawKey=()=>{draw(program,P.scenes[P.program],true);return program.cached}
        Date.now=()=>1234000
        const first=drawKey()
        Date.now=()=>1234500
        if (!first || first!==drawKey()) return false
        Date.now=()=>1235000
        return first!==drawKey()
      } finally {Date.now=original}
    })()`),true)
    assert.equal(await run('localStorage.cast.includes("Nora Patel")'),false)
    await upload('names.csv','title,subtitle\n"Green, Julia",Presenter')
    await p.click('#bindRow')
    assert.equal(await run('resolveTitle(currentGraphic()).title'),'Green, Julia')
    assert.equal(await run(`new Set(titleLooks.map((_,i)=>{
      chooseLook(i)
      const canvas=surface(480,270)
      paintGraphic(canvas.getContext('2d'),{...currentGraphic(),start:0},480,270,800)
      return canvas.toDataURL()
    })).size`),4)
    await run(`clearGraphics();P.service=['Opening','Interlude','Closing'].map((title,i)=>({
      kind:'Slide',title,text:'Sample '+i,note:i===1?'Music':'Speaker'
    }));takeSlide(0);presentPanel(0)`)
    await p.fill('#cueSearch','Absent')
    assert.ok(await p.isVisible('#cueEmpty'))
    await p.fill('#cueSearch','Speaker')
    assert.equal(await p.locator('.serviceList button:visible').count(),2)
    await p.getByText('Preview ›',{exact:true}).click()
    assert.deepEqual(await run('[presentation.index,presentation.live.title]'),[2,'Opening'])
    if (process.env.SHOTS) await p.screenshot({path:path.join(process.env.SHOTS,'playlist53.png')})
    await p.getByText('Find live',{exact:true}).click()
    assert.equal(await run('presentation.index'),0)
    await run("graphicsDesk(0,0)")
    await upload("bad.json","{}")
    await p.waitForTimeout(150)
    assert.equal(await run("titleData.length"),1)
    await run('resetGraphics();graphicsDesk();$("gfxPreset").value="1";recallGraphic()')
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    await run('takeGraphic()')
    assert.equal(await run('graphicsLive()'),false)
    assert.deepEqual(errors,[])
    console.log('RC53 layouts, bindings, isolation and filtered cue browsing passed')
  } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
