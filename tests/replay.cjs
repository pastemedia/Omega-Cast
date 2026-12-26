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
    await run('cameraBank();bankCue(1)')
    await click('Group preview')
    await p.fill('#bankGroupName', 'Field')
    await click('Save group')
    await p.selectOption('#bankGroup', '1')
    assert.equal(await p.locator('[data-angle]').count(), 1)
    assert.equal(
      await run('JSON.parse(localStorage.cast).scenes[1].cameraGroup'),
      'Field',
    )
    await p.check('#bankDirect')
    await p.click('[data-angle="1"]')
    assert.equal(await run('P.program'), 1)
    await click('Replay')
    await click('Choose angles')
    await p.selectOption('#angle0', '2')
    await p.selectOption('#angle1', '3')
    await click('Apply angles')
    await click('Arm buffer')
    await p.waitForFunction('replay.frames.length>=7')
    await p.locator('#panel').screenshot({ path: '/tmp/replay21.png' })
    assert(
      await run(`(()=>{
 const f=replay.frames.at(-1)
 if(!f.available.every(Boolean)||f.available.length!==3)return false
 const mark=f.image.getContext('2d')
 mark.fillStyle='red';mark.fillRect(0,0,640,360)
 mark.fillStyle='lime';mark.fillRect(0,360,320,180)
 mark.fillStyle='blue';mark.fillRect(320,360,320,180)
 const canvas=surface(320,180),c=canvas.getContext('2d')
 const pixel=()=>{replayFrame(canvas,c,320,180);return Array.from(c.getImageData(160,90,1,1).data).slice(0,3).join()}
 playReplay()
 const play=replay.play
 play.paused=play.at+((f.time-play.start)-.01)/play.speed
 play.index=play.frames.length-1
 selectReplayView(1)
 if(pixel()!=='0,255,0')return false
 selectReplayView(2)
 if(pixel()!=='0,0,255')return false
 f.available[2]=false
 if(pixel()!=='255,0,0')return false
 changeReplaySpeed(.25)
 toggleReplayPause()
 returnLive()
 return true
 })()`),
    )
    await p.waitForFunction('replay.frames.length>=8')
    await click('Save highlight')
    await p.fill('#clipName', 'Opening shot')
    await p.selectOption('#clipAngle', '1')
    await run(
      "$('clipSeek').value=1;markClip(true);$('clipSeek').value=replay.clips[0].last-1;markClip(false)",
    )
    assert(
      await run(
        'replay.clips[0].first===1&&replay.clips[0].last===replay.clips[0].frames.length-2',
      ),
    )
    await p.waitForFunction('replay.frames.length>=3')
    assert(
      await run('!replay.frames.some(f=>replay.clips[0].frames.includes(f))'),
    )
    const file = p.waitForEvent('download')
    await click('Export WebM')
    const downloaded = await file
    assert.equal(downloaded.suggestedFilename(), 'Opening shot.webm')
    await downloaded.saveAs('/tmp/rc21clip.webm')
    assert(
      await run(
        'playHighlight(0);const trimmed=replay.play.frames.length===replay.clips[0].frames.length-2;black();trimmed&&!replay.play&&!replay.frames.length&&replay.clips.length===1',
      ),
    )
    await run('black();directorPanel()')
    await click('Opening shot')
    await click('Remove')
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    assert(
      await run(
        '!replay.clips.length&&!JSON.stringify(P).includes("Opening shot")',
      ),
    )
    assert.deepEqual(errors, [])
    console.log(
      'Replay angle, timing, trim, fallback, isolation, groups, direct cut and highlight export passed',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
