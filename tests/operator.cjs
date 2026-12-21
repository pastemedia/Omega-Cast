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
    await run("localStorage.castShortcuts=JSON.stringify(['Z','N','P','H','L','A','B','F'])")
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    assert.ok(await run("shortcuts[0]==='Z'&&shortcuts.slice(8).every(k=>k==='Off')"))
    await run(`keyPanel();$('shortcut8').value=26;saveKeys()`)
    assert.ok(await run("$('panel').open&&shortcuts[8]==='Off'"))
    await run(`['C','U','J','X','T','R','V','Y','G','K','O','Q'].forEach((key,i)=>{
      $('shortcut'+(i+8)).value=letters.indexOf(key)
    });saveKeys();keyPanel()`)
    await p.locator('#panel').screenshot({path:'/tmp/keys35.png'})
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await run(`P.simple=true;P.preview=1;P.program=0;P.scenes[2].bg=99
      for(const i of [0,1,2,4]) P.scenes[i].cameraGroup='Field'
      replay.group='Field'`)
    await p.keyboard.press('c')
    await p.check('#bankDirect')
    await p.keyboard.press('j')
    assert.deepEqual(await run('[P.preview,P.program]'),[4,0])
    await p.keyboard.press('2')
    assert.deepEqual(await run('[P.preview,P.program]'),[1,0])
    await p.keyboard.press('u')
    assert.deepEqual(await run('[P.preview,P.program]'),[4,0])
    await p.keyboard.press('x')
    assert.equal(await run('P.program'),4)
    await p.keyboard.press('3')
    await p.keyboard.press('x')
    assert.deepEqual(await run('[P.preview,P.program]'),[2,4])
    await p.keyboard.press('2')
    await p.keyboard.press('t')
    await p.waitForFunction('!transition&&P.program===1')
    await run(`P.scenes[2].bg=-1;replay.group=''
      P.scenes.push({...P.scenes[1],name:'Extra camera'});P.preview=5;cameraBank();stepBank(1)`)
    assert.ok(await run("P.preview===6&&!!document.querySelector('[data-angle=\"6\"]')"))
    await run("cameraBank();bankCue(4,true)")
    await p.locator('#panel').screenshot({path:'/tmp/bank35.png'})
    await run("home();replay.angles=[P.scenes[1],P.scenes[3]];replay.armed=true")
    await p.waitForFunction('replay.frames.length>=10')
    await p.keyboard.press('r')
    await run(`playReplay();seekReplay(5);replay.play.frames[5].available[1]=false`)
    await p.keyboard.press('o')
    assert.equal(await run('replay.play.angle'),2)
    await p.keyboard.press('g')
    assert.equal(await run('replay.play.index'),4)
    await p.keyboard.press('k')
    assert.ok(await run('replay.play.index===5&&replay.play.paused!=null'))
    await p.locator('#panel').screenshot({path:'/tmp/replay35.png'})
    await run(`$('replaySeek').value=2;$('replaySeek').dispatchEvent(new Event('input'))`)
    assert.ok(await run('replay.play.index===2&&replay.play.start===replay.play.frames[2].time'))
    await run("seekReplay(999);stepReplay(1)")
    assert.ok(await run('replay.play.index===replay.play.frames.length-1'))
    await run("seekReplay(-5);stepReplay(-1)")
    assert.equal(await run('replay.play.index'),0)
    await p.focus('#clipRate')
    await p.keyboard.press('q')
    assert.ok(await run('!!replay.play'))
    await run("$('replayPause').focus();changeReplaySpeed(.25)")
    await p.keyboard.press('y')
    await p.waitForFunction('replay.play.index>0')
    await p.keyboard.press('q')
    assert.ok(await run('!replay.play'))
    await run('home();replay.armed=false;replay.frames=[{}]')
    await p.keyboard.press('q')
    assert.equal(await run('replay.frames.length'),1)
    assert.deepEqual(errors,[])
    console.log('Shortcut migration, group preview, cut, paging, angle skip, seek, resume and return passed')
  } finally {
    await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
