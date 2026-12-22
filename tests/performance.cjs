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
    const mixResult = await run(() => {
      const original = {scenes:P.scenes,program:P.program,wall:P.wall,width:P.width,height:P.height}
      const previous = {stats,wallMode,outputBuffer,transition}
      const header = new Int32Array(16), pixels = new Uint8Array(8+8*320*180)
      try {
        Object.assign(P,{scenes:[{src:0},{src:1}],program:0,wall:-1,width:320,height:180})
        stats={backend:'GPU',skipped:0}
        wallMode='Live'
        outputBuffer={header,pixels}
        transition={target:1,start:performance.now()-500,duration:1000,effect:'Wipe'}
        drawOutputs(false)
        const first=header[1]>>>16
        const different=pixels.slice(8,8+320*180*4).some((v,i)=>v!==pixels[i+8+320*180*4])
        header[0]=0
        drawOutputs(false)
        const pair=outputBuffer.layerId
        header[0]=0
        transition=null
        drawOutputs(false)
        return [first,different,pair,stats.mixFrames,header[1],header[2]]
      } finally {
        Object.assign(P,original)
        ;({stats,wallMode,outputBuffer,transition}=previous)
        led.cached=null
      }
    })
    assert.deepEqual(mixResult,[2,true,2,2,320,180])
    const cameraResult=await run(async()=>{
      const frame=surface(1920,1080), c=frame.getContext('2d')
      c.fillStyle='red'
      c.fillRect(0,0,1920,1080)
      const m=document.createElement('video')
      m.muted=true
      m.srcObject=frame.captureStream(30)
      await m.play()
      const original=media[1], scene={src:1}, view={scene}
      const cap={rec:{native:false}}
      const read=input=>{
        const small=surface(1,1).getContext('2d')
        small.drawImage(input,0,0,1,1)
        return small.getImageData(0,0,1,1).data[0]
      }
      try {
        media[1]=m
        P.scenes.push(scene)
        const camera=replayInput(cap,view,frame)
        const direct=camera===m && !view.canvas
        const program=replayInput(cap,{},frame)===frame
        const shot=new VideoFrame(camera,{timestamp:1,alpha:'discard'})
        const red=read(shot)
        shot.close()
        const t={target:P.scenes.length-1,start:performance.now(),duration:500,effect:'Wipe'}
        const old={stats,outputBuffer,wallMode}
        let mix
        try {
          stats={backend:'GPU'}
          outputBuffer={pixels:new Uint8Array(8+8*led.width*led.height)}
          wallMode='Live'
          mix=!!wallMix(t)
        } finally { ;({stats,outputBuffer,wallMode}=old) }
        scene.zoom=105
        const transformed=replayInput(cap,view,frame)===view.canvas
        scene.zoom=100
        cap.rec.native=true
        const nativeDirect=replayInput(cap,view,frame)===m && view.direct
        cap.black=true
        const slot={memory:new ArrayBuffer(1920*1080*4),timestamp:1,state:'configured'}
        const pixels=new Uint8Array(slot.memory)
        const transfer=NativeReplayVideo.prototype.transfer.bind(slot)
        await transfer(m,false)
        const copied=slot.direct && pixels[0]>245 && pixels[2]<10
        slot.direct=false
        pixels.fill(0)
        await transfer(m,false)
        const fallback=slot.staging && pixels[0]>245 && pixels[2]<10
        const resized=surface(640,360)
        resized.getContext('2d').fillStyle='blue'
        resized.getContext('2d').fillRect(0,0,640,360)
        slot.direct=true
        await transfer(resized,false)
        const scaled=!slot.direct && pixels.at(-2)>245 && pixels.at(-4)<10
        const black=replayInput(cap,view,frame)
        return [direct,program,red>245,mix,transformed,nativeDirect,copied,fallback,scaled,
          read(black)===0 && replayInput(cap,{},frame)===black]
      } finally {
        media[1]=original
        P.scenes.pop()
        m.srcObject.getTracks().forEach(track=>track.stop())
      }
    })
    assert.deepEqual(cameraResult,Array(10).fill(true))
    const pacing = await run(() => {
      const counts = [24, 25, 30, 50, 60].map((fps) => {
        const clock = new FramePacer()
        let count = 0
        for (let i = 0; i < 600; i++)
          if (clock.due((i * 1000) / 60, fps)) count++
        return count
      })
      const clock = new FramePacer()
      clock.due(0, 30)
      clock.due(200, 30)
      const limited =
        clock.limited &&
        clock.preview(200) &&
        !clock.preview(235) &&
        clock.tiles(200) &&
        !clock.tiles(450)
      const burst = clock.due(201, 30)
      for (let i = 1; i <= 31; i++) clock.due(200 + (i * 1000) / 30, 30)
      return {
        counts,
        limited,
        burst,
        missed: clock.missed,
        recovered: !clock.limited,
      }
    })
    assert.deepEqual(pacing, {
      counts: [240, 250, 300, 500, 600],
      limited: true,
      burst: false,
      missed: 5,
      recovered: true,
    })
    const adaptation = await run(() => {
      choosePreviewMode(0)
      const job = { pipeline:true, stats:{ speed:1, skipped:9, repeats:120, replaced:5, url:'secret' } }
      active.set('record',job)
      const t = Date.now()
      const sample = (i) => recordPerformance(P.fps,t+i*1000)
      systemSample = null
      const first = sample(0)
      for(let i=1;i<=3;i++){job.stats.skipped++;sample(i)}
      const reduced = framePacer.pressure
      const holding = sample(4).reducedPreviews
      for(let i=5;i<=13;i++) sample(i)
      const recovered = !framePacer.pressure
      active.set('record',{pipeline:true,stats:{skipped:45,speed:1}})
      const restarted = sample(14).outputs[0]
      const output = [{newDrops:0,newSkips:0,queued:0,speed:1}]
      for(let i=0;i<2;i++) adaptPreviews(output,{cpu:98})
      const transient = framePacer.pressure
      adaptPreviews(output,{cpu:98})
      const cpu = framePacer.pressure
      choosePreviewMode(2)
      for(let i=0;i<4;i++) adaptPreviews(output,{gpu:100})
      const manual = framePacer.pressure
      active.clear()
      choosePreviewMode(0)
      performanceHistory.length = 0
      return {first,reduced,holding,recovered,restarted,transient,cpu,manual}
    })
    assert.equal(adaptation.first.outputs[0].newSkips,0)
    assert.equal(adaptation.first.outputs[0].repeated,120)
    assert(!JSON.stringify(adaptation).includes('secret'))
    assert.equal(adaptation.reduced,'Output frames missed')
    assert(adaptation.holding && adaptation.recovered)
    assert.equal(adaptation.restarted.newSkips,0)
    assert.equal(adaptation.transient,'')
    assert.equal(adaptation.cpu,'High CPU load')
    assert.equal(adaptation.manual,'')
    const budget = await run(() => {
      const original = draw,
        seen = new Set(),
        n = P.scenes.length + P.sources.length
      const before = deferredThumbnails
      try {
        draw = (tile) => seen.add(tile.id)
        const tiles = [
          ...P.sources.map((_, i) => $('src' + i)),
          ...P.scenes.map((_, i) => $('scene' + i)),
        ].filter((el) => el && !el.offscreen)
        for (let i = 0; i < n; i++) drawThumbnails(0)
        return [seen.size, tiles.length, deferredThumbnails > before]
      } finally {
        draw = original
      }
    })
    assert(budget[0] > 1 && budget[0] === budget[1] && budget[2])
    const result = await run(() => {
      performanceHistory.length = 0
      const end = Date.now()
      const h = new Int32Array(16)
      outputBuffer = { header: h, last: 'old' }
      stats = { backend: 'GPU', skipped: 0, hotkey: true }
      wallMode = 'Live'
      h[9] = 2
      submitFrame(true)
      updateHealth()
      const latch = $('health').textContent
      const blocked =
        wallMode === 'Blackout' && h[3] === 1 && outputBuffer.last === null
      setMode('Live')
      const released = h[9] === 0
      h[9] = 4
      submitFrame(true)
      updateHealth()
      const stalled = $('health').textContent
      setMode('Live')
      h[9] = 5
      submitFrame(true)
      setMode('Live')
      const guarded = h[9] === 5 && wallMode === 'Blackout'
      h[9] = 7
      setMode('Live')
      const restored =
        h[9] === 0 && stats.backend === 'WARP' && outputBuffer.last === null
      active.set('0', {
        policy: { usingBackup: true, key: 'secret' },
        reportTime: end - 7500,
        stats: { speed: 0.7, dropped: 4 },
        bytes: 12345,
      })
      for (let i = 310; i >= 0; i--) {
        const time = end - i * 1000
        systemSample = {
          time,
          cpu: Math.round(34 + 9 * Math.sin(i / 16)),
          gpu: Math.round(51 + 14 * Math.cos(i / 25)),
        }
        recordPerformance(i > 80 && i < 100 ? 12 : P.fps, time)
      }
      const report = diagnosticReport()
      active.clear()
      outputBuffer = null
      stats = { backend: 'Disconnected', skipped: 0 }
      const stale = recordPerformance(P.fps, end + 5000)
      return {
        guarded,
        restored,
        report,
        latch,
        blocked,
        released,
        stale,
        stalled,
      }
    })
    assert(result.guarded && result.restored)
    assert.match(result.stalled, /Renderer stalled/)
    assert(result.blocked && result.released)
    assert.match(result.latch, /Heartbeat lost/)
    const history = result.report.performance
    assert.equal(history.length, 300)
    assert.equal(history.at(-1).slowest, 0.7)
    assert.equal(history.at(-1).queue, 12345)
    assert.equal(history.at(-1).backup, 1)
    assert.equal(history.at(-1).stalled, 1)
    assert.equal(history.at(-1).dropped, 4)
    assert.equal(result.stale.cpu, null)
    assert(!JSON.stringify(result.report).includes('secret'))
    await run('diagnosticPanel()')
    await click('Performance')
    assert.equal(history.filter((s) => s.fps < s.target * 0.9).length, 19)
    assert.match(await p.innerText('#performancePeak'), /below 90% of target/)
    await p.selectOption('#previewMode','1')
    assert.match(await p.innerText('#previewStatus'), /Economy selected/)
    await p.selectOption('#previewMode','0')
    assert.equal(await run('previewMode'),0)
    assert.match(await p.innerText('#replayBoard'), /Arm Full HD/)
    assert.match(await run('sharingText(12)'), /unavailable/)
    assert.match(await run('sharingText(0)'), /Six 1080p/)
    const rates=await run(`replayChannels({clip:{},views:[{direct:true},{}],
      rec:{health:{rates:[29.93,12.04],packets:[310,126]},
      videos:[{encodeQueueSize:0},{encodeQueueSize:1,latency:48.2}]}})`)
    assert.deepEqual(rates.map(v=>v.fps),[29.9,12])
    assert.equal(rates[1].latencyMs,48)
    await p.locator('#panel').screenshot({ path: '/tmp/performance24.png' })
    assert.deepEqual(errors, [])
    console.log('Performance history, latch, release and redaction passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
