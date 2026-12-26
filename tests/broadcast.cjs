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
  const soak=process.env.BROADCAST_SOAK==='1'
  let decoder,done,seconds=0,frames=0,failure=null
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
    if (soak) {
      // Keep the live test bounded. Drain the actual Matroska stream into
      // FFmpeg as the bridge receives it, without accumulating the show.
      decoder=require('node:child_process').spawn('ffmpeg',[
        '-v','error','-xerror','-progress','pipe:1','-threads','2','-i','pipe:0',
        '-map','0:v:0','-map','0:a:0','-f','null','-'])
      done=new Promise(resolve=>decoder.once('close',resolve))
      decoder.on('error',e=>{failure=e})
      decoder.stdin.on('error',e=>{failure=e})
      decoder.stderr.on('data',data=>{failure=Error(data.toString())})
      require('node:readline').createInterface({input:decoder.stdout}).on('line',line=>{
        if (line.startsWith('out_time_us=')) seconds=Number(line.slice(12))/1e6
        if (line.startsWith('frame=')) frames=Number(line.slice(6))
      })
      await p.exposeFunction('consumeChunk',data=>{
        if (failure) throw failure
        return new Promise((resolve,reject)=>decoder.stdin.write(Buffer.from(data,'base64'),
          err=>err?reject(err):resolve()))
      })
    }
    await p.addInitScript(() => {
      const bridge = (window.chrome.webview = new EventTarget())
      window.calls = []
      window.reply = (type, extra = {}) =>
        bridge.dispatchEvent(
          new MessageEvent('message', { data: { type, ...extra } }),
        )
      bridge.releaseBuffer = () => {}
      bridge.postMessage = (msg) => calls.push(msg)
      window.bufferFor = (role) =>
        bridge.dispatchEvent(
          Object.assign(new Event('sharedbufferreceived'), {
            additionalData: { role, backend: 'GPU', hotkey: 1 },
            getBuffer: () => new ArrayBuffer(64 + 4096 * 4096 * 4),
          }),
        )
    })
    await p.goto('https://cast.local/index.html')
    const run = (s) => p.evaluate(s)
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    await run(`reply('info',{encoder:true,screens:[],folder:'Test'})
      window.chunks={}
      native.postMessage=msg=>{
        const {id,action,data}=msg
        if(action!=='chunk')calls.push(msg)
        if(action==='start')setTimeout(()=>reply('ready',{id}),5)
        if(action==='chunk' && id==='3' && window.consumeChunk){
          ;(chunks[id]??={length:0}).length++
          window.drain=(window.drain||Promise.resolve()).then(()=>consumeChunk(data)).then(()=>reply('ack',{id}))
        } else if(action==='chunk'){(chunks[id]??=[]).push(data);setTimeout(()=>reply('ack',{id}),5)}
        if(action==='stop')setTimeout(()=>reply('stopped',{id}),5)
      }
      P.codec=5
      srtPanel();$('srtHost').value='bad/path';applySrt(false)`)
    assert.equal(await run('!!targets[3].srt'), false)
    await run(
      "$('srtHost').value='127.0.0.1';$('srtKey').value='temporaryTest';$('streamDelay').value='90';applySrt(false);targets[3].audioBus=4;go([3])",
    )
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("active.has('3')")
    assert.equal(
      await run("calls.find(x=>x.action==='start')?.codec"),
      'direct',
    )
    assert(
      await run(
        "active.get('3').rec.stream.getAudioTracks()[0]===mixes[4].dest.stream.getAudioTracks()[0]",
      ),
    )
    assert.equal(await run("calls.find(x=>x.action==='start').audioDelayMs"),90)
    await p.waitForFunction('chunks[3]?.length>=5')
    await run(
      `reply('sending',{id:'3',fps:29.5,frames:35,kbps:3210,speed:1,dropped:2});monitorPanel()`,
    )
    assert.match(await run("$('outputStats').textContent"), /3210 kbps/)
    assert.equal(
      await run("JSON.stringify(P).includes('temporaryTest')"),
      false,
    )
    await run("reply('systemLoad',{processor:26,peak:49})")
    assert.match(await run("$('machine').textContent"), /26%.*49%/)
    await p.screenshot({ path: '/tmp/monitor7.png' })
    if (soak || process.env.REPLAY_STRESS==='1') {
      // The simulated sender must supply progress like FFmpeg. With no
      // reports the real 30-second watchdog intentionally replaces the job.
      await run(`window.stressJob=active.get('3')
        window.stressTimer=setInterval(()=>{
          reply('sending',{id:'3',fps:30,frames:chunks[3].length*6,kbps:3210,speed:1,dropped:0})
        },2000)
        home();hd.seconds=10;armDisk()`)
      await p.waitForFunction('hd.capture?.pictures>=2')
      let previous=await run('chunks[3].length')
      const intervals=Number(process.env.REPLAY_STRESS_INTERVALS || (soak?720:18))
      assert(Number.isSafeInteger(intervals) && intervals>=9)
      let decoded=0
      for (let i=0;i<intervals;i++) {
        await p.waitForTimeout(10000)
        const state=await run(`({active:active.get('3')===window.stressJob,chunks:chunks[3].length,
          clips:hd.clips.length,health:hd.capture?.rec.health.report(performance.now()),error:hd.error})`)
        if (soak) {
          if (failure) throw failure
          assert(frames>decoded,'No decoded video progress')
          decoded=frames
          Object.assign(state,{frames,seconds})
        }
        console.log(JSON.stringify(state))
        assert(state.active && state.chunks>previous && state.health && !state.error)
        previous=state.chunks
      }
      await run('clearInterval(window.stressTimer);stopDisk()')
      assert.equal(await run("calls.filter(c=>c.action==='start' && c.id==='3').length"),1)
      await p.waitForFunction('!hd.pending && !hd.capture')
      console.log('Clip checks',await run('hd.clips.map(c=>c.coverage.issue||"OK")'))
      assert.equal(await run('hd.clips.length'),6)
    }
    await run("stop('3')")
    await p.waitForFunction("!active.has('3')")
    const save = async (id, file) =>
      fs.writeFileSync(
        file,
        Buffer.concat(
          (await run("chunks['" + id + "']")).map((x) =>
            Buffer.from(x, 'base64'),
          ),
        ),
      )
    if (soak) {
      await run('window.drain')
      decoder.stdin.end()
      assert.equal(await done,0)
      if (failure) throw failure
      assert(seconds>=Number(process.env.REPLAY_STRESS_INTERVALS||720)*10-3)
      assert.equal(errors.length,0)
      console.log('Continuous decode passed',frames,seconds)
      return
    }
    await save(3, '/tmp/direct7.mkv')
    assert.equal(fs.readFileSync('/tmp/direct7.mkv').readUInt32BE(), 0x1a45dfa3)
    await run('home();capture(false)')
    await p.waitForFunction('media[6]?.videoWidth')
    await run('startIso(6);startIso(6)')
    assert.equal(await run('active.size'), 1)
    await p.waitForFunction('chunks.iso1?.length>=3')
    await run("stop('iso1')")
    await p.waitForFunction('active.size===0')
    await save('iso1', '/tmp/iso7.webm')
    assert.equal(fs.readFileSync('/tmp/iso7.webm').readUInt32BE(), 0x1a45dfa3)
    assert.equal(await run('media[6].srcObject.active'), true)
    await run(`srtPanel(true);$('srtHost').value='localhost';applySrt(true)
      const buffer = new ArrayBuffer(64+960*540*4)
      native.dispatchEvent(Object.assign(new Event('sharedbufferreceived'),{additionalData:{role:'srt'},getBuffer:()=>buffer}))
      inputSrt.pixels.fill(255);inputSrt.flag[0]=1;ingestFrame()`)
    assert.equal(
      await run(
        'inputSrt.canvas.getContext("2d").getImageData(0,0,1,1).data[0]',
      ),
      255,
    )
    await run("reply('inputClosed')")
    assert.equal(await run('inputSrt===null && !media[7]'), true)
    assert.equal(errors.length, 0)
    console.log('Direct video, ISO, telemetry and SRT bridge passed')
  } finally {
    if (decoder && decoder.exitCode==null) decoder.kill()
    await b.close()
  }
})()
