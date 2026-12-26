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
    await p.waitForTimeout(1250)
    console.log(
      await p.evaluate(() => [
        document.body.offsetHeight,
        innerHeight,
        document.querySelector('#fps').textContent,
      ]),
    )
    await p.screenshot({ path: '/tmp/studio.png', fullPage: true })
    const run = (s) => p.evaluate(s)
    assert.equal(await run('media.filter(m=>m.naturalWidth).length'), 6)
    await p.click('#multiToggle')
    await p.waitForTimeout(700)
    await p.screenshot({ path: '/tmp/multi.png', fullPage: true })
    await p.keyboard.press('3')
    assert.deepEqual(await run('[P.preview,P.program]'), [2, 0])
    await p.click('.tile:first-child')
    await run('graphics()')
    await p.fill('#title', 'Private preview')
    await p.click('text=Apply to preview')
    assert.deepEqual(
      await run('[P.preview,P.program,!!P.scenes[0].title,P.scenes[6].title]'),
      [6, 0, false, 'Private preview'],
    )
    await run('P.scenes[6].pip=20;take("Cut")')
    assert.equal(await run('P.program'), 0)
    await run('P.scenes[6].pip=-1;P.scenes[6].wall=20;runCue(6,false)')
    assert.equal(await run('P.program'), 0)
    await p.click('#ledBlack')
    assert.equal(await run('wallMode'), 'Blackout')
    await p.click('#ledResume')
    await run('keyPanel()')
    await p.selectOption('#shortcut0', '14')
    await run('saveKeys()')
    assert.equal(await run("$('panel').open"), true)
    await p.selectOption('#shortcut0', '26')
    await run('saveKeys()')
    await p.keyboard.press('z')
    assert.equal(await run('multiview'), false)
    await run('load(demo())')
    await p.waitForFunction('media.every(m=>m.naturalWidth)')
    await p.click('.card:nth-child(3)')
    await p.click('text=Cut')
    assert.equal(await run('P.program'), 2)
    await p.click('text=Auto')
    await p.waitForTimeout(800)
    assert.equal(await run('P.program'), 0)
    await p.click('text=Graphics')
    await p.fill('#title', 'Guest')
    await p.click('text=Apply to preview')
    await p.click('nav button:last-child')
    await p.selectOption('#wall', '2')
    await p.click('text=Bars')
    await p.waitForFunction(
      "wallMode === 'Bars' && led.getContext('2d').getImageData(1,1,1,1).data[0] === 255",
    )
    assert.equal(
      await run("led.getContext('2d').getImageData(1,1,1,1).data[0]"),
      255,
    )
    await run("setMode('Live')")
    await run('home()')
    for (let fn of [
      'settings',
      'project',
      'runner',
      'library',
      'edit',
      'audioSettings',
      'preflight',
      'broadcast',
      'addSource',
    ]) {
      await run(fn + '()')
      await run('home()')
    }
    await run('audioRoutes()')
    await p.uncheck('#bus10')
    await p.check('#duck')
    await run('applyRoutes()')
    assert.equal(await run('mixes[1].stems[0].gain.value'), 0)
    assert.equal(await run('mixes[0].stems[0].gain.value'), 1)
    await run('mute(3)')
    assert.equal(await run('mixes.every(m=>m.fader.gain.value===0)'), true)
    await run('mute(3)')
    await run('edit()')
    await p.check('#green')
    await p.selectOption('#bg', '2')
    await p.waitForTimeout(300)
    await run('home()')
    await run("playlist();$('duration0').value=1;startSchedule()")
    await p.waitForTimeout(1400)
    assert.equal(await run('P.program'), 1)
    await run('stopSchedule()')
    await p.click('#rec')
    await p.waitForFunction("active.get('record')?.bytes > 0")
    await p.waitForTimeout(1300)
    let download = p.waitForEvent('download')
    await p.click('#rec')
    await (await download).saveAs('/tmp/record.webm')
    assert.ok(fs.statSync('/tmp/record.webm').size > 0)
    // A recorder stopped before its first chunk must not report a saved file.
    assert.equal(
      await run(`(() => {
      const real = window.MediaRecorder
      try {
        window.MediaRecorder = class {
          start() { this.state = 'recording' }
          stop() { this.state = 'inactive'; this.onstop() }
        }
        start('record')
        stop('record')
        return !active.has('record') && $('toast').textContent.includes('Recording failed')
      } finally { window.MediaRecorder = real }
    })()`),
      true,
    )
    await p.setInputFiles('#files', 'studio/assets/cast.png')
    await p.waitForFunction('P.sources.length===7')
    await p.reload()
    await p.waitForFunction('media[6]?.naturalWidth')
    assert.equal(await run('P.wall'), 1)
    await run('capture(false)')
    await p.waitForFunction('media[7]?.videoWidth')
    await run('mic()')
    assert.equal(await run('microphone.active'), true)
    await p.setInputFiles('#files', {
      name: 'Slides.pdf',
      mimeType: 'application/pdf',
      buffer: await p.pdf(),
    })
    await p.waitForFunction('P.sources[8]?.name.includes("Slides")')
    await p.click('nav button:last-child')
    let popup = p.waitForEvent('popup')
    await p.getByText('Connect LED').click()
    let wall = await popup
    await wall.waitForFunction('document.querySelector("canvas").width===1920')
    await run("setMode('Blackout')")
    await p.waitForTimeout(300)
    assert.equal(
      await wall.evaluate(
        "document.querySelector('canvas').getContext('2d').getImageData(42,42,1,1).data[0]",
      ),
      0,
    )
    await run('disconnect()')
    await p.addInitScript(() => {
      const bridge = (window.chrome.webview = new EventTarget())
      bridge.releaseBuffer = () => {}
      window.sent = []
      bridge.postMessage = ({ action, id, data }) => {
        const reply = (type, x = {}) =>
          setTimeout(
            () =>
              bridge.dispatchEvent(
                new MessageEvent('message', { data: { id, type, ...x } }),
              ),
            2,
          )
        if (action === 'info') reply('info', { encoder: true, screens: [] })
        if (action === 'start') reply('ready')
        if (action === 'chunk') {
          sent.push([id, data.length])
          reply('ack')
          if (id !== 'record') reply('sending')
        }
        if (action === 'stop') reply('stopped')
      }
    })
    await p.reload()
    await p.waitForFunction('media[6]?.naturalWidth')
    await run(`connecting=true
      const sharedTest=new ArrayBuffer(64+4096*4096*4)
      native.dispatchEvent(Object.assign(new Event('sharedbufferreceived'),{
        additionalData:{backend:'GPU',hotkey:1},getBuffer:()=>sharedTest}))
      setMode('Live');drawOutputs()`)
    assert.equal(await run('outputBuffer.header[0]'), 1)
    assert.equal(await run('outputBuffer.header[1]'), 1920)
    assert.equal(await run('outputBuffer.header[2]'), 1080)
    await run("setMode('Grid');drawOutputs()")
    assert.equal(await run('outputBuffer.header[3]'), 3)
    await run('outputBuffer.header[9]=1;drawOutputs()')
    assert.equal(await run('wallMode'), 'Blackout')
    await run("setMode('Live');disconnect()")
    await run(
      "targets[2].url='rtmps://example.invalid/live';targets[2].key=targets[0].key='test';go([0,2])",
    )
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("active.has('0')&&active.has('2')")
    await run('record()')
    await p.waitForFunction(
      "sent.length>=3&&targets[2].status==='Sending'&&targets[0].status==='Sending'",
      null,
      { timeout: 30000 },
    )
    await run('stopLive(-1)')
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    await run('record()')
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction('active.size===0')
    assert.equal(await run('new Set(sent.map(x=>x[0])).size'), 3)
    assert.equal(errors.length, 0)
    console.log('Studio smoke tests passed')
  } finally {
    await b.close()
  }
})()
