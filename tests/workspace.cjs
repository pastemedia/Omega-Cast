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
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    const click = (name) =>
      p.locator('#content').getByRole('button', { name, exact: true }).click()
    await p.waitForFunction("$('scene0').cached")
    await p.screenshot({ path: '/tmp/studio12.png', fullPage: true })
    await p.click('#deskButton')
    await click('Compact')
    await p.selectOption('#panelOrder', '1')
    await p.selectOption('#cardScale', '2')
    await click('Save layout')
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    assert(await run('desk.panels===1&&desk.mode===2&&desk.density===2'))
    await p.click('#deskButton')
    await click('Recovery')
    await click('Save checkpoint')
    await run('home();P.preview=P.program;render()')
    assert(
      await run(() => {
        const c = surface(320, 180).getContext('2d')
        c.globalAlpha = 0.2
        paintDesign(c, { title: 'Fade', design: { theme: 0 } }, 320, 180)
        const image = c.getImageData(0, 0, 320, 180).data
        let max = 0
        for (let i = 3; i < image.length; i += 4) max = Math.max(max, image[i])
        return max > 0 && max < 120
      }),
    )
    const live = await run('JSON.stringify(P.scenes[P.program])')
    await p.locator('#cards .card').nth(2).dragTo(p.locator('#preview'))
    await click('Inset')
    assert(await run('P.scenes[P.preview].pip===2&&P.preview!==P.program'))
    async function drag(selector, x, y, tx, ty) {
      const b = await p.locator(selector).boundingBox()
      await p.mouse.move(b.x + b.width * x, b.y + b.height * y)
      await p.mouse.down()
      await p.mouse.move(b.x + b.width * tx, b.y + b.height * ty, { steps: 5 })
      await p.mouse.up()
    }
    await drag('#preview', 0.5, 0.5, 0.77, 0.26)
    assert(
      await run(
        'P.scenes[P.preview].insetX>.54&&P.scenes[P.preview].insetY<.2',
      ),
    )
    await p.click('button:has-text("Graphics")')
    await click('Title designer')
    await p.fill('#designTitle', 'Mira Chen')
    await p.fill('#designSub', 'Live at the Summer Festival')
    await p.selectOption('#designFont', '1')
    await drag('#designView', 0.2, 0.8, 0.28, 0.72)
    await p.locator('#panel').screenshot({ path: '/tmp/title12.png' })
    await click('Apply design')
    assert(
      await run(
        "P.scenes[P.preview].design.x>.08&&P.scenes[P.preview].title==='Mira Chen'",
      ),
    )
    assert.equal(await run('JSON.stringify(P.scenes[P.program])'), live)
    await run(
      "P.name='Private show';targets[0].key='secret123';save();diagnosticPanel()",
    )
    const pending = p.waitForEvent('download')
    await click('Export diagnostics')
    const report = fs.readFileSync(await (await pending).path(), 'utf8')
    assert(!report.includes('secret123') && !report.includes('Private show'))
    assert.equal(JSON.parse(report).release, '1.0.1')
    await run("home();localStorage.cast='corrupt'")
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    assert(
      await run(
        "P.scenes[P.preview].title==='Mira Chen'&&$('deskButton').classList.contains('attention')",
      ),
    )
    await run("recoveryPanel();restoreShow('castCheckpoint')")
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction('P.scenes.length===6')
    assert(await run("!P.scenes.some(s=>s.title==='Mira Chen')"))
    assert.deepEqual(errors, [])
    console.log('Workspace tests passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
