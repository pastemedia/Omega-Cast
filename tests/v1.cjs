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
    assert.equal(await run('valid(demo())'), true)
    assert.equal(await run('valid({...demo(),wallB:99})'), false)
    assert.equal(await run(`(async()=>{
      let read=false
      await importFiles([{name:'large.ocast',type:'',size:packLimit+1,text:()=>{read=true}}])
      return read
    })()`), false)
    assert.equal(await run(`(async()=>{
      const incoming=demo()
      incoming.name='Late'
      let release
      const pending=importFiles([{name:'show.ocast',type:'',size:300,text:()=>new Promise(r=>{release=r})}])
      await load(blank())
      const current=P
      release(JSON.stringify(incoming))
      await pending
      return P===current && P.name!=='Late'
    })()`), true)
    assert.deepEqual(errors, [])
    console.log('Project import guards passed')
  } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
