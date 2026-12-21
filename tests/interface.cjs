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
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    const ready = () => p.waitForFunction(() =>
      [...document.querySelectorAll('#cards canvas,.cue canvas')].filter(c => !c.offscreen).every(c =>
        c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data.some((v,i)=>i<3&&v)))
    await ready()
    for(const [width,height] of [[1440,960],[1280,720],[1024,768],[1920,1080],[1366,768]]) {
      await p.setViewportSize({width,height})
      const preview = await p.locator('#preview').boundingBox()
      assert(Math.abs(preview.width/preview.height-16/9)<0.02)
      assert(await run(`document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight &&
        $('routes').scrollHeight <= $('routes').clientHeight &&
        $('sourceFind').getBoundingClientRect().right < $('sourceGroup').getBoundingClientRect().left`),String(width))
      if(width===1440) await p.screenshot({path:'/tmp/ui1440.png'})
    }
    const frames = () => run(`['preview','program'].map(id=>$(id).toDataURL())`)
    await run('P.light=true;render()')
    await ready()
    const before = await frames()
    await p.click('#guideToggle')
    assert(await p.isVisible('.previewFrame #safeAreas'))
    assert.equal(await p.getAttribute('#guideToggle','aria-pressed'),'true')
    assert.deepEqual(await frames(),before,'Guide changed canvas pixels')
    await p.screenshot({path:'/tmp/light38.png'})
    await p.click('#guideToggle')
    assert(await p.isHidden('#safeAreas'))
    await p.fill('#sourceFind',' GUItar ')
    const count = () => p.locator('#cards .card:visible').count()
    assert.equal(await count(),1)
    await p.selectOption('#sourceGroup','live')
    assert(await p.isVisible('#noSources'))
    await p.selectOption('#sourceGroup','image')
    assert.equal(await count(),1)
    await p.locator('#sourceGroup').blur()
    await p.keyboard.press('3')
    assert.deepEqual(await run('[P.preview,P.program]'),[1,0])
    await p.press('#sourceFind','Escape')
    assert.equal(await count(),6)
    await p.fill('#sourceFind','crowd')
    await p.click('#cards .card:visible')
    assert.deepEqual(await run('[P.preview,P.program]'),[2,0])
    assert.equal(await count(),1)
    await p.click('#clearShelf')
    assert.equal(await count(),6)
    for (const mode of [0,1,2]) {
      for (const density of [0,1,2]) {
        await p.evaluate(settings => setDesk(settings), { mode, density })
        assert(await run(`$('preview').getBoundingClientRect().bottom <=
          document.querySelector('.switch').getBoundingClientRect().top &&
          $('cards').getBoundingClientRect().bottom <=
          document.querySelector('footer').getBoundingClientRect().top`),
          'Monitor and source layout for mode '+mode+' and density '+density)
      }
    }
    assert.deepEqual(errors,[])
    console.log('Layout, preview isolation and source filtering passed')
  } finally {await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
