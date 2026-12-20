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
    await run(
      'P.scenes.push(...P.scenes.slice(0,4).map(s=>({...s}))); P.simple=true;render();toggleMultiview()',
    )
    assert.equal(await p.locator('.tile').count(), 8)
    await p.click('#forwardPage')
    assert.equal(await p.locator('.tile').count(), 2)
    await p.keyboard.press('2')
    assert.deepEqual(await run('[P.preview,P.program]'), [9, 0])
    await run("P.wall=9;edit();$('sn').value='New name';applyScene()")
    assert.deepEqual(await run('[P.preview,P.wall,P.scenes[9].name]'), [
      10,
      9,
      'Wide Shot',
    ])
    await run('P.scenes[0].bg=99; P.program=1; playlist();startSchedule()')
    await p.waitForTimeout(500)
    assert.deepEqual(await run('[deadline,P.program]'), [0, 1])
    await run("keyPanel();$('shortcut0').value=26;saveKeys()")
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await p.keyboard.press('z')
    assert.equal(await run('multiview'), true)
    for (const width of [1024, 1280, 1440, 1920]) {
      await p.setViewportSize({ width, height: 900 })
      assert.equal(await run('document.body.scrollWidth<=innerWidth'), true)
    }
    assert.equal(errors.length, 0)
    console.log(
      'Multiview paging, safe edit, timed offline cue, persistent shortcuts and layout passed',
    )
  } finally {
    await b.close()
  }
})()
