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
      viewport: { width: 1440, height: 1320 },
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
    await p.waitForFunction(
      'media.length===6 && media.every(m=>m.naturalWidth)',
    )
    await p.click('#rec')
    await p.waitForFunction("active.get('record')?.bytes > 0")
    const start = await run('performance.now()')
    await p.waitForTimeout(12000)
    const duration = (await run('performance.now()')) - start
    const download = p.waitForEvent('download')
    await p.click('#rec')
    const file = await (await download).path()
    const { execFileSync } = require('node:child_process')
    for (const track of ['v', 'a']) {
      const times = execFileSync(
        'ffprobe',
        [
          '-v',
          'error',
          '-select_streams',
          track,
          '-show_entries',
          'packet=pts_time',
          '-of',
          'csv=p=0',
          file,
        ],
        { encoding: 'utf8' },
      )
        .trim()
        .split('\n')
        .map(parseFloat)
      const span = times.at(-1) - times[0]
      const gaps = times.slice(1).map((t, i) => t - times[i])
      console.log(
        track,
        times.length,
        'packets',
        span.toFixed(2),
        'seconds',
        ((times.length - 1) / span).toFixed(2),
        'packets/s',
        Math.max(...gaps).toFixed(3),
        's maximum gap',
      )
      assert(times.length > 10 && gaps.every((d) => d >= 0))
      assert(span > (duration / 1000) * 0.7)
    }
    execFileSync('ffmpeg', [
      '-v',
      'error',
      '-xerror',
      '-i',
      file,
      '-f',
      'null',
      '-',
    ])
    assert.deepEqual(errors, [])
    console.log('Static program capture decoded')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
