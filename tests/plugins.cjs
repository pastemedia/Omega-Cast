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
    await run('settings()')
    await p.getByText('Graphics plugins', { exact: true }).click()
    await p.getByText('Try sample', { exact: true }).click()
    await p.waitForFunction('pluginDraft?.ready')
    await p.screenshot({ path: '/tmp/plugin.png' })
    assert.equal(await run('pluginDraft.commands.length'), 5)
    await p.click('#pluginTake')
    await p.waitForFunction('!!pluginLive')
    const routes = () =>
      run(`(()=>{
      const observed=[],original=paintPlugin
      paintPlugin=(c,...args)=>{observed.push(c.canvas===portrait?'portrait':c.canvas===led?'wall':c.canvas.id);original(c,...args)}
      revision++
      draw($('program'),P.scenes[P.program],true)
      draw($('preview'),P.scenes[P.preview])
      draw(portrait,P.scenes[P.program],true)
      draw(led,P.scenes[P.program],true)
      paintPlugin=original
      return observed
    })()`)
    assert.deepEqual(await routes(), ['program'])
    await run("$('pluginValue').value='39'")
    assert.equal(await run('pluginLive.value'), 68)
    await p.click('#pluginTake')
    assert.equal(await run('pluginLive.value'), 39)
    const file = p.locator('input[accept=".wasm"]')
    await file.setInputFiles('studio/assets/poll.wasm')
    await p.waitForFunction('pluginDraft?.ready')
    await p.uncheck('#pluginMain')
    await p.check('#pluginPortrait')
    await p.check('#pluginWall')
    assert.deepEqual(await routes(), ['program'])
    await p.click('#pluginTake')
    assert.deepEqual(await routes(), ['portrait', 'wall'])
    await file.setInputFiles({
      name: 'invalid.wasm',
      mimeType: 'application/wasm',
      buffer: Buffer.from('bad'),
    })
    await p.waitForFunction(
      "!pluginDraft && $('toast').textContent.includes('Plugin stopped')",
    )
    assert.deepEqual(await routes(), ['portrait', 'wall'])
    await file.setInputFiles({
      name: 'spin.wasm',
      mimeType: 'application/wasm',
      buffer: Buffer.from(
        'AGFzbQEAAAABBgFgAn9/AAMCAQAHCgEGcmVuZGVyAAAKCQEHAANADAALCw==',
        'base64',
      ),
    })
    await p.waitForFunction("pluginDraft?.name==='spin.wasm'")
    await p.waitForFunction('!pluginDraft')
    assert.deepEqual(await routes(), ['portrait', 'wall'])
    await p.click('#pluginClear')
    assert.deepEqual(await routes(), [])
    await run('loadPlugin()')
    await p.waitForFunction('pluginDraft?.ready')
    await run('load(demo())')
    assert.equal(await run('!pluginDraft&&!pluginLive'), true)
    assert.equal(errors.length, 0)
    console.log(
      'Plugin preview, import, routes, isolation, timeout and cleanup passed',
    )
  } finally {
    await b.close()
  }
})()
