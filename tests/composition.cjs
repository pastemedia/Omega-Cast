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
    await run('edit()')
    await p.selectOption('#pip','3')
    await p.selectOption('#composition','1')
    assert.ok(await p.isHidden('#insetScale'))
    await run("$('mainShare').value=60;$('divider').checked=true;$('color').value='#00ff00'")
    await p.waitForTimeout(300)
    await p.locator('#inspect').screenshot({path:'/tmp/split34.png'})
    assert.ok(await run(`(()=>{
      const f=draft()
      if(f.mainShare!==60||!f.divider||f.composition!==1)return false
      for(const [w,h] of [[320,180],[180,320],[521,119]]) {
        for(const composition of [1,2]) {
          const cv=surface(w,h),c=cv.getContext('2d')
          const image=color=>{
            const canvas=surface(2,2)
            Object.assign(canvas,{naturalWidth:2,naturalHeight:2})
            const b=canvas.getContext('2d')
            b.fillStyle=color;b.fillRect(0,0,2,2);return canvas
          }
          const src=media.push(image('red'),image('blue'))-2
          try {
            paint(c,{src,pip:src+1,composition,mainShare:60,divider:true,color:'#00ff00'},w,h)
            const sample=(x,y,k)=>c.getImageData(x,y,1,1).data[k]===255
            if(!sample(1,1,0)||!sample(w-2,h-2,2))return false
            if(!sample(composition===1?Math.round(w*.6):10,composition===2?Math.round(h*.6):10,1))return false
          } finally {media.splice(src,2)}
        }
      }
      return true
    })()`))
    await run('applyScene();save()')
    await p.reload()
    await p.waitForFunction('media.length===6&&media.every(m=>m.naturalWidth)')
    assert.equal(await run('P.scenes.some(s=>s.composition===1&&s.mainShare===60&&s.divider)'),true)
    await run('graphicsDesk(0,0)')
    await p.selectOption('#gfx_exit','4')
    await run('takeGraphic()')
    await p.waitForTimeout(480)
    await p.locator('#panel').screenshot({path:'/tmp/graphics34.png'})
    assert.ok(await run(`[1,2,3,4].every(exit=>{
      const g={...currentGraphic(),motion:0,start:0,leaving:500,exit}
      const cv=surface(320,180), c=cv.getContext('2d')
      const alpha=t=>{
        c.clearRect(0,0,320,180);paintGraphic(c,g,320,180,t)
        return c.getImageData(0,0,320,180).data.reduce((a,b,i)=>a+(i%4===3?b:0),0)
      }
      return alpha(500)>alpha(800)&&alpha(800)>0&&alpha(920)===0
    })`))
    await run(`retireGraphic(0,0);currentGraphic().title='Replacement';takeGraphic()`)
    await p.waitForTimeout(550)
    assert.equal(await run('gfxSlots[0][0]?.title'),'Replacement')
    await p.click('#gfxOut')
    await p.waitForFunction('!graphicsLive()')
    await run("currentGraphic().seconds=1;takeGraphic()")
    await p.waitForFunction('gfxSlots[0][0]?.leaving != null')
    await p.waitForFunction('!graphicsLive()')
    await run('home()')
    for (const effect of ['Diagonal','Blinds']) {
      const index = await run('(P.program+1)%P.scenes.length')
      const result = await p.evaluate(({index,effect}) => {
        Object.assign(P.scenes[index], {effect, transitionMs: 350})
        runCue(index,false)
        return [transition.effect, transition.duration]
      }, {index,effect})
      assert.deepEqual(result,[effect,350])
      await p.waitForFunction(i=>!transition && P.program===i,index)
    }
    assert.deepEqual(errors,[])
    console.log('Split layout pixels, persistence, four exit motions, replacement timed removal and scheduled transitions passed')
  } finally {
    await b.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
