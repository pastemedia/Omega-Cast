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
    await run(`
      const notes=['Open on the wide shot','Wait for the solo','Audience reaction','Switch to the rear camera','Introduce the acoustic set','Fade into closing titles']
      P.scenes.forEach((s,i)=>Object.assign(s,{note:notes[i],manual:i===1,effect:['Cut','Fade','Cut','Wipe','Fade','Fade'][i],duration:[20,40,8,15,60,30][i]}))
      runner()
    `)
    await p.waitForTimeout(500)
    await p.screenshot({ path: '/tmp/runner.png' })
    await p.locator('.cueRow').nth(1).getByTitle('Edit cue').click()
    await p.fill('#cueNote', 'Hold for applause')
    await p.fill('#cueMs', '350')
    await p.selectOption('#wallCue', '5')
    await p.getByText('Save cue', { exact: true }).click()
    assert.equal(await run('P.scenes[1].note'), 'Hold for applause')
    await p.getByText('Timed playback', { exact: true }).click()
    await p.selectOption('#fromCue', '1')
    await p.getByText('Start playback', { exact: true }).click()
    await p.waitForFunction("show?.phase==='hold'")
    assert.deepEqual(await run('[P.program,P.wall,deadline]'), [1, 3, 0])
    await run('runner()')
    await p.keyboard.press('ArrowRight')
    assert.deepEqual(await run('[P.program,show.phase]'), [2, 'running'])
    await p.getByText('Pause timer', { exact: true }).click()
    const remaining = await run('show.remaining')
    await p.waitForTimeout(500)
    assert.equal(await run('show.remaining'), remaining)
    await p.getByText('Resume timer', { exact: true }).click()
    assert.equal(await run('show.phase'), 'running')
    await run('home();cue(0);take("Cut")')
    assert.equal(await run('show'), null)
    await run('P.scenes[3].transitionMs=200;runCue(3,false)')
    await p.waitForFunction('P.program===3')
    await run(
      "playlist();$('fromCue').value=5;$('duration5').value=1;$('repeat').checked=true;startSchedule()",
    )
    await p.waitForFunction("P.program===5&&show.phase==='running'")
    await p.waitForFunction('P.program===0')
    await run('P.scenes[1].pip=99;stepCue(1)')
    assert.deepEqual(await run('[show,P.program]'), [null, 0])
    const wave = Buffer.alloc(44 + 160000)
    wave.write('RIFF')
    wave.writeUInt32LE(wave.length - 8, 4)
    wave.write('WAVEfmt ', 8)
    wave.writeUInt32LE(16, 16)
    wave.writeUInt16LE(1, 20)
    wave.writeUInt16LE(1, 22)
    wave.writeUInt32LE(8000, 24)
    wave.writeUInt32LE(16000, 28)
    wave.writeUInt16LE(2, 32)
    wave.writeUInt16LE(16, 34)
    wave.write('data', 36)
    wave.writeUInt32LE(wave.length - 44, 40)
    await p.setInputFiles('#files', {
      name: 'test.wav',
      mimeType: 'audio/wav',
      buffer: wave,
    })
    await p.waitForFunction('sourceReady(6)')
    await run("player(6);$('restart').checked=true")
    await p.getByText('Apply', { exact: true }).click()
    await run('media[6].currentTime=5')
    await p.waitForFunction('sourceReady(6)&&media[6].currentTime>=5')
    assert.deepEqual(
      await run("take('Cut');[P.program,media[6].currentTime<1]"),
      [6, true],
    )
    await run("cue(0);take('Fade')")
    await p.waitForFunction('P.program===0&&!transition')
    assert.equal(await run('media[6].node.gain.value<0.05'), true)
    assert.deepEqual(errors, [])
    console.log('Show runner tests passed')
  } finally {
    await b.close()
  }
})()
