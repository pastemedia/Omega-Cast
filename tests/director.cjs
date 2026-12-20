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
    await p.click('#liveTools')
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    await click('Arm buffer')
    await p.waitForFunction('replay.frames.length>=5')
    // Mark every buffered frame. A redraw must show the stored pixels
    // even though the currently selected scene has no such marker.
    await run(`replay.frames.forEach(({image})=>{
      const c=image.getContext('2d')
      c.fillStyle='#00ff00'
      c.fillRect(280,140,80,80)
    })`)
    await click('Play on Program')
    assert.deepEqual(
      await run(`(()=>{
      const canvas=$('program')
      draw(canvas,P.scenes[P.program],true)
      return Array.from(canvas.getContext('2d').getImageData(canvas.width/2,canvas.height/2,1,1).data)
    })()`),
      [0, 255, 0, 255],
    )
    assert(await run('!!replay.play'))
    await p.waitForFunction('!replay.play')
    await p.waitForFunction('replay.frames.length>=3')
    assert(
      await run('playReplay();black();!replay.play&&!replay.frames.length'),
    )
    await run('black()')
    await click('Disarm')
    await click('Score')
    await p.locator('#content button').filter({ hasText: '+3' }).first().click()
    await click('Take to Program')
    assert(await run('score.live&&score.points[0]===3'))
    await p.locator('#panel').screenshot({ path: '/tmp/director9.png' })
    await click('Start')
    await p.waitForFunction('gameSeconds()<599')
    await click('Pause')
    await click('Titles')
    assert.deepEqual(
      await run(`titleRows('title,subtitle\\r\\n"Smith, Ann","A ""B"""')`),
      [['Smith, Ann', 'A "B"']],
    )
    await run(
      `window.file=new File(['One,Two'],'a.csv');importTitles(file,{getFile:async()=>file})`,
    )
    await p.check('#watchTitles')
    await click('Take lower third')
    assert.equal(await run('onAir.get(0).text'), 'One')
    await run(`file=new File(['Three,Four'],'a.csv');refreshTitles()`)
    assert.equal(await run('onAir.get(0).text'), 'Three')
    await run(`file=new File(['"broken'],'a.csv');refreshTitles()`)
    assert(await run("!csvTitles.watch&&onAir.get(0).text==='Three'"))
    await run('csvTitles.watch=true;clearLayer(0);refreshTitles()')
    assert(await run('!onAir.has(0)'))
    await click('Guest')
    await click('Create invitation')
    assert.match(
      await p.inputValue('#guestLink'),
      /^https:\/\/vdo\.ninja\/\?push=[a-f0-9]{32}$/,
    )
    assert(await run('!JSON.stringify(P).includes(guestId)'))
    await run(
      `window.pos=1;media.push({srcObject:{getVideoTracks:()=>[window.track]}});window.track={label:'Test',getCapabilities:()=>({zoom:{min:1,max:5}}),getSettings:()=>({zoom:pos}),applyConstraints:async v=>pos=v.advanced[0].zoom}`,
    )
    await click('PTZ')
    await click('Set 1')
    await run('pos=4')
    await click('Go 1')
    assert.equal(await run('pos'), 1)
    await run('media.pop()')
    await click('Controls')
    await p.keyboard.press('Control+Shift+Digit5')
    assert.equal(await run('score.points[0]'), 4)
    assert.equal(
      await run(
        'midiAction({data:[144,41,100]});midiAction({data:[144,41,0]});score.points[1]',
      ),
      1,
    )
    await click('Voice')
    await p.fill('#voiceTool0', '4')
    await p.keyboard.press('Tab')
    assert.equal(await run('bass.gain.value'), 4)
    await click('Reset these controls')
    assert.equal(await run('bass.gain.value'), 0)
    assert(
      await run('resetDirector();!guestId&&!score.live&&!csvTitles.handle'),
    )
    assert.deepEqual(errors, [])
    console.log('Director tests passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
