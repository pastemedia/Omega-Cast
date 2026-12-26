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
    await p.selectOption('#captureMode','1')
    await p.selectOption('#clipRate','3')
    await click('Arm buffer')
    await p.waitForFunction('replay.frames.length>=10')
    assert(await run('replay.cadence===30 && replay.speed===.125 && replay.duration===3'))
    await run(`playReplay();seekReplay(0);window.held=replay.play.frames[0]
      window.stamp=held.time;window.lastTick=replay.frames.at(-1).time`)
    await p.waitForFunction('replay.frames.at(-1).time>lastTick+120')
    assert(await run(`(()=>{
      const clean=surface(640,360), c=clean.getContext('2d')
      c.fillStyle='#36aaff'; c.fillRect(0,0,640,360)
      for(let n=1;n<=95;n++) bufferLiveFrame(clean,lastTick+500+n*34)
      return replay.frames.length<=90 && !replay.frames.includes(held) &&
        held.time===stamp && replay.play.frames[0]===held
    })()`))
    await click('0.75×')
    assert(await run('replay.play.speed===.75 && replay.play.paused!=null'))
    await click('0.125×')
    await click('Return live')
    assert(await run('replay.frames.length>=80 && !replay.play'))
    await run('replay.frames=[]')
    for (const title of ['Opening','Goal']) {
      await p.waitForFunction('replay.frames.length>=8')
      await click('Save highlight')
      await p.fill('#clipName',title)
      await run("document.getElementById('clipSeek').value=1;markClip(true)")
      await click('Back')
    }
    await click('Move highlight 2 up')
    assert.equal(await run('replay.clips[0].title'),'Goal')
    await p.locator('#panel').screenshot({path:'/tmp/reel41.png'})
    await click('Play reel on Program')
    assert(await run('replay.play.frames[0]===replay.clips[0].frames[1]'))
    await run('replay.play.at-=(replay.play.end-replay.play.start)/replay.play.speed')
    await p.waitForFunction('replay.play?.part===1')
    assert(await run('replay.play.frames[0]===replay.clips[1].frames[1]'))
    await click('Skip clip')
    assert(await run('!replay.play && replay.frames.length>0'))
    await click('Opening')
    await run('changeReplaySpeed(.5)')
    const file=p.waitForEvent('download')
    await run('exportHighlight(1,.5)')
    const clip=await file
    assert.equal(clip.suggestedFilename(),'Opening-0.5x.webm')
    await clip.saveAs('/tmp/sports41.webm')
    await click('Back')
    await click('Score')
    await click('Home')
    await click('24 s')
    await click('Start')
    await p.waitForFunction('shotSeconds()===23')
    await click('Pause')
    await click('14 s')
    await run('changeScore(0,3);changeScore(1,2)')
    await click('Undo score')
    assert(await run('score.possession===0 && shotSeconds()===14 && score.points.join()==="3,0"'))
    await click('Take to Program')
    await p.waitForFunction("!$('toast').textContent")
    await p.locator('#panel').screenshot({path:'/tmp/score41.png'})
    await run('score.remaining-=15;directorStatus()')
    assert(await run('shotSeconds()===0 && gameSeconds()>0 && score.live'))
    await click('Reset clock')
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    assert(await run('shotSeconds()===null'))
    await run('playReel();black()')
    assert(await run('!replay.play && !replay.frames.length && replay.clips.length===2'))
    assert.deepEqual(errors,[])
    console.log('Sports buffer isolation, reel, slow export, shot clock, undo and blackout passed')
  } finally { await b.close() }
})().catch(e=>{console.error(e);process.exitCode=1})
