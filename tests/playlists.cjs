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
    await run(`P.scenes.forEach((s,i)=>Object.assign(s,{manual:i===4,duration:12,effect:'Cut'}))
      playlist();choosePlaylist(false);startSchedule()`)
    assert.ok(await run("!show&&$('panel').open"))
    await run(`$('include1').checked=$('include3').checked=$('include4').checked=true
      updatePlaylist()
      Object.defineProperty(media[P.scenes[1].src],'duration',{value:6.2,configurable:true})
      matchMediaTimes()`)
    assert.equal(await p.inputValue('#duration1'),'7')
    assert.equal(await p.inputValue('#fromCue'),'1')
    assert.equal(await p.innerText('#listTotal'),'3 selected · 00:00:19 timed · 1 hold')
    await run("$('toast').textContent=''")
    await p.locator('#panel').screenshot({path:'/tmp/playlist36.png'})
    await run('savePlaylist()')
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await run(`window.localStamp=ms=>{
      const d=new Date(Date.now()+ms)
      return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,19)
    }
    playlist();$('at').value=localStamp(10000);$('until').value=localStamp(5000);startSchedule()`)
    assert.ok(await run("!show&&$('panel').open"))
    assert.deepEqual(await run('playlistOrder()'),[1,3,4])
    await run(`$('at').value='';$('until').value='';$('repeat').checked=true;startSchedule()`)
    await p.waitForFunction("show?.phase==='running'")
    assert.deepEqual(await run('[P.program,nextIndex(),nextIndex(-1)]'),[1,3,4])
    await run('runCue(2,false)')
    assert.equal(await run('P.program'),1)
    await run('stepCue(1);stepCue(1)')
    assert.deepEqual(await run('[P.program,show.phase,nextIndex()]'),[4,'hold',1])
    await run(`stopSchedule();playlist();$('until').value=localStamp(2500);startSchedule()`)
    await p.waitForFunction("show?.phase==='running'")
    await run('pauseSchedule()')
    await p.waitForFunction('!show')
    assert.equal(await run('P.program'),1)
    await run(`playlist();$('fromCue').value='4';$('until').value=localStamp(2300);startSchedule()`)
    await p.waitForFunction("show?.phase==='hold'")
    await p.waitForFunction('!show')
    assert.equal(await run('P.program'),4)
    await run(`changeService(['Welcome','Opening song','Reading'].map((text,i)=>({
      text,title:'Cue '+(i+1),note:'',kind:'Slide',design:{effect:0,seconds:i?0:2,
        audience:defaultTheme({kind:'Slide'}),broadcast:defaultTheme({kind:'Slide'})}
    })),0);playTimed()`)
    await p.check('#previewClicker')
    await p.check('#clicker')
    await p.keyboard.press('PageDown')
    assert.deepEqual(await run('[presentation.index,presentation.live.text,presentation.pausedAt!=null]'),[1,'Welcome',true])
    await p.locator('#panel').screenshot({path:'/tmp/present36.png'})
    await p.waitForTimeout(2200)
    assert.equal(await run('presentation.live.text'),'Welcome')
    await p.click('#pauseSlides')
    await p.waitForFunction("presentation.live.text==='Opening song'&&!presentation.timer")
    await run('clearSlide()')
    assert.ok(await run('!presentation.remote&&!presentation.live'))
    assert.deepEqual(errors,[])
    console.log('Playlist persistence, media timing, looping, cutoff, preview clicker and timed resume passed')
  } finally {
    await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
