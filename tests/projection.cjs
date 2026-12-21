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
      viewport: { width: 1440, height: 1300 },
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
      window.calls = []
      window.reply = (type, extra = {}) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, ...extra } }),
        )
      bridge.releaseBuffer = () => {}
      bridge.postMessage = (msg) => calls.push(msg)
      window.bufferFor = (role) =>
        bridge.dispatchEvent(
          Object.assign(new Event('sharedbufferreceived'), {
            additionalData: { role, backend: 'GPU', hotkey: 1 },
            getBuffer: () => new ArrayBuffer(64 + 4096 * 4096 * 4),
          }),
        )
    })
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await run('mapPanel(0)')
    await p.selectOption('#mapPattern', '1')
    await p.fill('#grade2', '0')
    await p.fill('#projectionName', 'Neutral alignment')
    await p.click('text=Save draft')
    assert(
      await run(
        '!P.maps[0].enabled && P.projectionLayouts[0].map.grade[2]===0',
      ),
    )
    await p.click('#mapApply')
    assert(await run('P.maps[0].grade[2]===0 && P.maps[1].grade[2]===100'))
    await run('mapPanel(1)')
    await p.selectOption('#mapScene', '2')
    await p.click('text=Load into preview')
    assert(
      await run(
        'mapping.route===1 && mapping.m.grade[2]===0 && P.maps[1].grade[2]===100',
      ),
    )
    await p.fill('#grade2', '110')
    await p.fill('#grade3', '14')
    await p.selectOption('#mapPattern', '1')
    await p.selectOption('#projectionSlot', '1')
    await p.fill('#projectionName', 'Warm house')
    await p.click('text=Save draft')
    await p.evaluate("renderMapPreview();$('panel').scrollTop=0")
    await p.locator('#panel').screenshot({ path: '/tmp/projection14.png' })
    await p.click('#mapApply')
    assert(
      await run('P.wallB===1&&P.maps[1].grade[3]===14&&P.maps[0].grade[3]===0'),
    )
    await p.fill('#grade0', '80')
    await p.click('#mapApply')
    assert(await run('P.maps[1].grade[0]===0'))
    await run('home()')
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    assert(
      await run(
        "layoutsForShow()[1].name==='Warm house'&&P.maps[1].grade[3]===14",
      ),
    )
    const pixels = await run(() => {
      const projectWall = createMapper()
      const src = surface(128, 72),
        out = surface(128, 72),
        c = src.getContext('2d')
      const m = mapDefaults()
      const read = () => {
        projectWall(src, out, m)
        return Array.from(
          out.getContext('2d').getImageData(12, 12, 1, 1).data,
        ).slice(0, 3)
      }
      c.fillStyle = 'red'
      c.fillRect(0, 0, 128, 72)
      m.grade[2] = 0
      const gray = read()
      m.grade = [0, 100, 100, 0]
      const original = read()
      c.fillStyle = '#808080'
      c.fillRect(0, 0, 128, 72)
      m.grade[3] = 25
      const warm = read()
      m.grade = [10, 0, 100, 0]
      const lift = read()
      for (let i = 0; i < 1200; i++) {
        m.order[0] = i % 2 === 0 ? -1 : 0
        projectWall(src, out, m)
        if (i % 100 === 0 && read()[0] !== 0) throw Error('Stale cabinet')
      }
      return { gray, original, warm, lift, last: read() }
    })
    assert.deepEqual(pixels.original, [255, 0, 0])
    assert(pixels.gray.every((v) => Math.abs(v - 54) <= 1))
    assert.deepEqual(pixels.warm, [160, 128, 96])
    assert(pixels.lift.every((v) => Math.abs(v - 153) <= 1))
    assert.deepEqual(pixels.last, pixels.lift)
    assert(
      await run(() => {
        const a = new Int32Array(16),
          b = new Int32Array(16)
        a[15] = 1
        if (timingSample(a) !== null) return false
        a[15] = 2
        for (let i = 1; i <= 100000; i++) {
          a[11] = b[11] = i
          a[12] = i - 100003
          b[12] = a[12] + 6
          collectOutput(a, i)
          collectOutput(b, i)
        }
        const x = outputSamples.get(a),
          y = outputSamples.get(b)
        const m = matchedTiming(x, y, 100000)
        return (
          m.latest === 6 &&
          m.peak === 6 &&
          m.count === 90 &&
          x.frames.size === 90 &&
          !matchedTiming(x, y, 103000)
        )
      }),
    )
    await run('outputs()')
    await p.click('text=Output timing')
    assert.match(await p.innerText('#timingReport'), /Disconnected/)
    assert.deepEqual(errors, [])
    console.log(
      'Projection layouts, calibration pixels, 1200 remaps and 100000 timing pairs passed',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
