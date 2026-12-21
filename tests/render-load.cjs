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
    const result = await run(() => {
      toggleMultiview()
      const originalWall = drawWall, originalDraw = draw, originalSubmit = submitFrame
      const before = { outputBuffer, wallWindow, wallMode }
      let walls, portraits, submits
      drawWall = (...args) => {
        if (args[0] === led) walls++
        return originalWall(...args)
      }
      draw = (...args) => {
        if (args[0] === portrait) portraits++
        return originalDraw(...args)
      }
      submitFrame = () => { submits++ }
      function exercise(connected, economy) {
        walls = portraits = submits = 0
        const clock = new FramePacer()
        if (economy) clock.pressure = 'Economy selected'
        if (connected) {
          outputBuffer = { header: new Int32Array(16) }
          wallWindow = {}
          active.set('2', { canvas: portrait, pipeline: true })
        }
        let ticks = 0
        for (let n = 0; n < 120; n++) {
          const now = n * 1000 / 30
          clock.due(now, 30)
          const due = clock.tiles(now)
          if (due) ticks++
          // Invalidate static sample images to model changing pictures.
          revision++
          drawOutputs(due)
        }
        return { ticks, walls, portraits, submits }
      }
      try {
        wallMode = 'Live'
        return [exercise(false,false), exercise(false,true), exercise(true,true)]
      } finally {
        active.delete('2')
        ;({outputBuffer,wallWindow,wallMode} = before)
        drawWall = originalWall
        draw = originalDraw
        submitFrame = originalSubmit
        toggleMultiview()
      }
    })
    console.log(JSON.stringify(result))
    assert.deepEqual(result,[
      {ticks:30,walls:30,portraits:30,submits:0},
      {ticks:8,walls:8,portraits:8,submits:0},
      {ticks:8,walls:120,portraits:120,submits:120},
    ])
    const metrics = await run(() => {
      const windowStats = new RenderWindow()
      for (let i=1;i<=100;i++) windowStats.add(0,1,1,i,50)
      const stats = windowStats.read()
      const job = {pipeline:true,stats:{dropped:20,skipped:11,repeats:41,replaced:10}}
      const first = sampleEncoder('0',job,1000)
      Object.assign(job.stats,{dropped:23,skipped:12,repeats:46,replaced:12})
      const second = sampleEncoder('0',job,2000)
      const fresh = sampleEncoder('0',{...job},3000)
      job.stats.dropped = 0
      const reset = sampleEncoder('0',job,4000)
      return [measuredRate(45,1500), stats, windowStats.read(),first.reporting,
        second.newDrops,second.newSkips,second.newRepeats,second.newReplaced,
        fresh.newDrops,reset.newDrops]
    })
    assert.deepEqual(metrics,[30,{frames:100,overBudget:80,p95Ms:95,peakMs:100,
      programMs:1,outputsMs:0,previewMs:49.5},null,false,3,1,5,2,0,0])
    const report = await run(() => {
      performanceHistory.length=0
      renderWindow.read()
      const now = Date.now()
      const job = {policy:{key:'stream-secret'},stats:{speed:1,dropped:0},reportTime:now,bytes:150000}
      active.set('0',job)
      const recording = {pipeline:true,stats:{skipped:0,repeats:0,replaced:0}}
      active.set('record',recording)
      for(let i=120;i>=0;i--){
        const t=now-i*1000
        systemSample={time:t,cpu:48+Math.round(10*Math.sin(i/10)),gpu:34+Math.round(8*Math.sin(i/7))}
        for(let n=0;n<30;n++)renderWindow.add(0,5,9,n===29?38:12,30)
        if(i===65||i===0) job.stats.dropped+=2
        if(i===0) Object.assign(recording.stats,{skipped:1,repeats:5,replaced:2})
        recordPerformance(30,t,1000)
      }
      active.clear()
      performancePanel()
      return [JSON.stringify(diagnosticReport()).includes('stream-secret'),
        $('recentLoss').textContent,$('outputLoss').textContent,$('frameCost').textContent]
    })
    assert.equal(report[0],false)
    assert.match(report[1],/2 encoder drops · 1 native skips/)
    assert.match(report[2],/YouTube/)
    assert.match(report[3],/P95 12.0 ms/)
    await p.locator('#panel').screenshot({path:'/tmp/health37.png'})
    await p.waitForFunction('performanceHistory.at(-1)?.intervalMs > 0')
    assert.ok(await run('performanceHistory.at(-1).render?.frames>0'))
    assert.deepEqual(errors,[])
  } finally {
    await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
