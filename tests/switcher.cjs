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
    await p.click('#liveTools')
    await click('Cameras')
    await p.click('[data-angle="2"]')
    assert(await run('P.preview===2&&P.program!==2'))
    await p.locator('#panel').screenshot({ path: '/tmp/switch11.png' })
    await click('Cut')
    assert.equal(await run('P.program'), 2)
    await click('Headphones')
    await p.locator('.listenStrip button').nth(1).click()
    assert.deepEqual(
      await run('mixes[3].stems.map(s=>s.listen.gain.value)'),
      [0, 1, 0],
    )
    assert.deepEqual(
      await run('mixes.slice(0,3).map(m=>m.stems[0].gain.value)'),
      [1, 1, 1],
    )
    assert(
      await run(
        "$('listenPan1').value=50;adjustMonitor(1);mixes[3].stems[1].pan.pan.value===.5",
      ),
    )
    await click('Reset mix')
    assert(
      await run(
        'mixes[3].stems.every(s=>s.listen.gain.value===1&&s.pan.pan.value===0)',
      ),
    )
    await run('home()')
    // Sample the midpoint against solid source/target colors.
    assert.deepEqual(
      await run(() => {
        const original = paint,
          canvas = surface(160, 90),
          c = canvas.getContext('2d')
        try {
          paint = (ctx, scene, w, h) => {
            ctx.fillStyle = scene === P.scenes[P.program] ? 'red' : 'blue'
            ctx.fillRect(0, 0, w, h)
          }
          return ['Iris', 'Barn doors', 'Slide left', 'Diagonal', 'Blinds'].map((effect) => {
            transition = {
              effect,
              target: P.preview,
              start: performance.now() - 50000,
              duration: 100000,
            }
            draw(canvas, P.scenes[P.program], true)
            return [5, 74, 155].map((x) => c.getImageData(x, 45, 1, 1).data[2])
          })
        } finally {
          paint = original
          transition = null
        }
      }),
      [
        [0, 255, 0],
        [0, 255, 0],
        [0, 0, 255],
        [255, 255, 0],
        [255, 0, 0],
      ],
    )
    for (const effect of ['Iris', 'Barn doors', 'Slide left', 'Diagonal', 'Blinds']) {
      await p.selectOption('#effect', { label: effect })
      const target = await run('P.preview')
      await run('take()')
      await p.waitForFunction('!transition')
      assert.equal(await run('P.program'), target)
    }
    assert.deepEqual(
      await run(() => {
        const render = createKeyer(),
          input = surface(4, 2),
          c = input.getContext('2d'),
          result = surface(4, 2).getContext('2d')
        c.fillStyle = 'lime'
        c.fillRect(0, 0, 2, 2)
        c.fillStyle = 'blue'
        c.fillRect(2, 0, 2, 2)
        function alpha(blueKey) {
          result.clearRect(0, 0, 4, 2)
          result.drawImage(render(input, 4, 2, { blueKey }), 0, 0)
          const data = result.getImageData(0, 0, 4, 1).data
          return [data[3], data[15]]
        }
        const green = alpha(false),
          blue = alpha(true)
        input.width = 8
        c.fillStyle = 'red'
        c.fillRect(0, 0, 8, 2)
        result.clearRect(0, 0, 4, 2)
        result.drawImage(render(input, 8, 2), 0, 0, 4, 2)
        return [green, blue, Array.from(result.getImageData(2, 1, 1, 1).data)]
      }),
      [
        [0, 255],
        [255, 0],
        [255, 0, 0, 255],
      ],
    )
    assert(
      await run(() => {
        const original = drawWall,
          header = new Int32Array(12)
        const dims = [P.width, P.height]
        P.width = 3840
        P.height = 2160
        let count = 0
        drawWall = () => count++
        outputBuffer = { header }
        wallWindow = { native: true }
        header[0] = 1
        try {
          drawOutputs()
          header[9] = 1
          drawOutputs()
          return (
            count === 0 &&
            header[4] === 2 &&
            wallMode === 'Blackout' &&
            header[3] === 1
          )
        } finally {
          outputBuffer = null
          wallWindow = null
          wallMode = 'Live'
          P.width = dims[0]
          P.height = dims[1]
          drawWall = original
        }
      }),
    )
    await run(async () => {
      const devices = navigator.mediaDevices
      const original = devices.getUserMedia.bind(devices)
      devices.enumerateDevices = async () => [
        { kind: 'videoinput', deviceId: 'wrong', label: 'Local' },
        { kind: 'videoinput', deviceId: 'net', label: 'NDI Webcam 1' },
        { kind: 'audioinput', deviceId: 'sound', label: 'NDI Audio 1' },
      ]
      devices.getUserMedia = async (constraints) => {
        window.received = constraints
        return original({ video: true, audio: true })
      }
      await ndiPanel()
    })
    assert.equal(await p.locator('#ndiVideo option').count(), 1)
    await p.selectOption('#ndiAudio', 'sound')
    await click('Connect input')
    await p.waitForFunction('P.sources.at(-1).ndi&&media.at(-1).readyState>=2')
    assert(
      await run(
        "received.video.deviceId.exact==='net'&&received.audio.deviceId.exact==='sound'&&media.at(-1).node.gain.value===0",
      ),
    )
    assert.deepEqual(errors, [])
    console.log('Switcher tests passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
