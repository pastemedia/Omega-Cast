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
    await p.click('#layers')
    await p.fill('#layerText', 'The Northern Lights')
    await p.fill('#layerSub', 'Main stage · Live session')
    await p.uncheck('#layerVertical')
    await p.screenshot({ path: '/tmp/overlays.png' })
    await p.getByText('Take overlay', { exact: true }).click()
    assert.equal(await run('onAir.size'), 1)
    await run('home();outputs();drawOutputs()')
    const pixels = () =>
      run(`(() => {
      const found = []
      const original = paintLayer
      paintLayer = (c,...args) => {found.push(c.canvas===led?'led':c.canvas===portrait?'portrait':c.canvas.id);original(c,...args)}
      revision++
      draw($('program'),P.scenes[P.program],true)
      draw($('preview'),P.scenes[P.preview])
      drawOutputs()
      paintLayer = original
      return found
    })()`)
    assert.deepEqual(await pixels(), ['program'])
    await run(
      "home();stepCue(1);layerPanel(1);$('layerText').value='LIVE';$('layerWall').checked=true;$('layerTime').value=1;sendLayer(1,true);outputs()",
    )
    assert.deepEqual(await pixels(), ['program', 'program', 'portrait', 'led'])
    await p.waitForFunction('onAir.size===1')
    assert.deepEqual(await pixels(), ['program'])
    await run("setMode('Stage');stageMessage='Wrap in 2 minutes';drawOutputs()")
    assert.equal(await run("wallMode==='Stage' && modes.Stage===0"), true)
    await p.screenshot({ path: '/tmp/stage.png' })
    assert.equal(
      await run(`(() => {
      const strings=[]
      P.scenes[P.program].note='secret'
      stageView({save(){},restore(){},fillRect(){},fillText(t){strings.push(t)}},1280,720)
      return strings.includes(stageMessage)&&strings.includes(P.scenes[P.program].name)&&!strings.join('').includes('secret')
    })()`),
      true,
    )
    await run("setMode('Blackout'); drawOutputs()")
    assert.equal(
      await run(
        "led.getContext('2d').getImageData(0,0,led.width,led.height).data.every((x,i)=>i%4===3||x===0)",
      ),
      true,
    )
    await run('clearLayer(0);home();audioSettings()')
    await p.fill('#lowCut', '85')
    await p.fill('#voiceRatio', '3')
    await p.getByText('Apply', { exact: true }).click()
    assert.deepEqual(
      await run(
        '[highPass.frequency.value,voiceCompressor.ratio.value,onAir.size]',
      ),
      [85, 3, 0],
    )
    assert.equal(errors.length, 0)
    console.log('Live overlays, stage and voice settings passed')
  } finally {
    await b.close()
  }
})()
