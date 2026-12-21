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
    const result = await run(() => {
      performanceHistory.length = 0
      const end = Date.now()
      const h = new Int32Array(16)
      outputBuffer = { header: h, last: 'old' }
      stats = { backend: 'GPU', skipped: 0, hotkey: true }
      wallMode = 'Live'
      h[9] = 2
      submitFrame(true)
      updateHealth()
      const latch = $('health').textContent
      const blocked =
        wallMode === 'Blackout' && h[3] === 1 && outputBuffer.last === null
      setMode('Live')
      const released = h[9] === 0
      active.set('0', {
        policy: { usingBackup: true, key: 'secret' },
        reportTime: end - 7500,
        stats: { speed: 0.7, dropped: 4 },
        bytes: 12345,
      })
      for (let i = 310; i >= 0; i--) {
        const time = end - i * 1000
        systemSample = {
          time,
          cpu: Math.round(34 + 9 * Math.sin(i / 16)),
          gpu: Math.round(51 + 14 * Math.cos(i / 25)),
        }
        recordPerformance(i > 80 && i < 100 ? 12 : P.fps, time)
      }
      const report = diagnosticReport()
      active.clear()
      outputBuffer = null
      stats = { backend: 'Disconnected', skipped: 0 }
      const stale = recordPerformance(P.fps, end + 5000)
      return { report, latch, blocked, released, stale }
    })
    assert(result.blocked && result.released)
    assert.match(result.latch, /Heartbeat lost/)
    const history = result.report.performance
    assert.equal(history.length, 300)
    assert.equal(history.at(-1).slowest, 0.7)
    assert.equal(history.at(-1).queue, 12345)
    assert.equal(history.at(-1).backup, 1)
    assert.equal(history.at(-1).stalled, 1)
    assert.equal(history.at(-1).dropped, 4)
    assert.equal(result.stale.cpu, null)
    assert(!JSON.stringify(result.report).includes('secret'))
    await run('diagnosticPanel()')
    await click('Performance')
    assert.equal(history.filter((s) => s.fps < s.target * 0.9).length, 19)
    assert.match(await p.innerText('#performancePeak'), /below 90% of target/)
    await p.locator('#panel').screenshot({ path: '/tmp/performance20.png' })
    assert.deepEqual(errors, [])
    console.log('Performance history, latch, release and redaction passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
