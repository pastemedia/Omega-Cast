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
    await p.click('#layers')
    await p
      .getByRole('button', { name: 'Graphics Studio', exact: true })
      .click()
    await p.fill('#gfx_title', 'Avery Morgan')
    await p.fill('#gfx_sub', 'Festival Director  •  Main Stage')
    await p.fill('#gfxName', 'Festival lower third')
    await p.getByText('Save template', { exact: true }).click()
    if (process.env.GRAPHICS_IMAGE)
      await p.locator('#panel').screenshot({ path: process.env.GRAPHICS_IMAGE })
    const box = await p.locator('#graphicPreview').boundingBox()
    await p.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.78)
    await p.mouse.down()
    await p.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.55)
    await p.mouse.up()
    assert(await run('currentGraphic().x>6&&currentGraphic().y<82'))
    await run('recallGraphic()')
    await p.waitForSelector('#confirmDialog[open]')
    await p.click('#confirmOk')
    await p.waitForFunction("!$('confirmDialog').open")
    assert.equal(await run('currentGraphic().x'), 6)
    await run(`window.hashCanvas=(cv)=>{
      const c=cv.getContext('2d')
      const a=c.getImageData(0,0,cv.width,cv.height).data
      let sum=0
      for(let n=0;n<a.length;n+=28)sum=(Math.imul(sum,31)+a[n]+a[n+1]*3+a[n+2]*7)|0
      return sum
    }
    window.walls=[surface(320,180),surface(320,180)]
    window.feeds=()=>{draw($('program'),P.scenes[P.program],true);draw(portrait,P.scenes[P.program],true);walls.forEach((w,i)=>drawWall(w,i));return [$('program'),portrait,...walls].map(hashCanvas)}
    window.clean=feeds()`)
    assert.equal(await run('graphicsLive()'), false)
    assert(
      await run(`[1,2,3,4].every(motion=>{
      const cv=surface(640,360),c=cv.getContext('2d')
      const g={...currentGraphic(),motion,start:0}
      const frame=t=>{
        c.clearRect(0,0,640,360)
        paintGraphic(c,g,640,360,t)
        return hashCanvas(cv)
      }
      const start=frame(0),mid=frame(130),end=frame(500)
      return start===0&&mid!==start&&mid!==end&&end!==start
    })`),
    )
    await p.getByText('Take to Program', { exact: true }).click()
    await p.waitForTimeout(520)
    assert.deepEqual(await run('feeds().map((v,i)=>v!==clean[i])'), [
      true,
      false,
      false,
      false,
    ])
    assert(
      await run(`(()=>{
      fade=1
      const canvas=$('program')
      draw(canvas,P.scenes[P.program],true)
      const pixel=canvas.getContext('2d').getImageData(200,800,1,1).data
      fade=0
      return pixel[0]+pixel[1]+pixel[2]===0
    })()`),
    )
    await p.fill('#gfx_title', 'A different draft')
    assert.equal(await run('gfxSlots[0][0].title'), 'Avery Morgan')
    await run('graphicsDesk(3,0);currentGraphic().motion=0;takeGraphic()')
    assert.deepEqual(await run('feeds().map((v,i)=>v!==clean[i])'), [
      true,
      false,
      false,
      true,
    ])
    await run('P.maps.forEach(m=>m.enabled=true);revision++;feeds()')
    assert.equal(await run('walls[0].raw.wallIndex'), 0)
    assert.equal(await run('walls[1].raw.wallIndex'), 1)
    assert(await run('hashCanvas(walls[0])!==hashCanvas(walls[1])'))
    await run('clearGraphics(3);feeds()')
    assert(await run('hashCanvas(walls[0])===hashCanvas(walls[1])'))
    await run(
      'P.maps.forEach(m=>m.enabled=false);revision++;graphicsDesk(1,1);currentGraphic().motion=0;takeGraphic()',
    )
    assert.deepEqual(await run('feeds().map((v,i)=>v!==clean[i])'), [
      true,
      true,
      false,
      false,
    ])
    assert(
      await run(`(()=>{const t=gfxSlots[1][1],cv=surface(320,180),c=cv.getContext('2d')
      paintGraphic(c,t,320,180,t.start);const x=hashCanvas(cv)
      paintGraphic(c,t,320,180,t.start+1000);return x!==hashCanvas(cv)})()`),
    )
    await run('graphicsDesk(2,2);currentGraphic().motion=0')
    await p.selectOption('#gfx_image', '1')
    await run(
      'takeGraphic();window.taken=feeds();window.src1=media[1];media[1]=media[2];revision++',
    )
    assert(await run('taken[2]!==clean[2]&&feeds()[2]===taken[2]'))
    assert(await run('gfxSlots[2][2].bitmap.width>0'))
    await run('media[1]=src1;clearGraphics();revision++')
    assert.deepEqual(await run('feeds()'), await run('clean'))
    await run('graphicsDesk(0,0);currentGraphic().seconds=1;takeGraphic()')
    await p.waitForFunction(() => !graphicsLive())
    await run('takeGraphic();save()')
    await p.reload()
    await p.waitForFunction(() => media.every((m) => m.naturalWidth))
    assert.deepEqual(
      await run('[graphicsLive(),graphicPresets()[0].design.title]'),
      [false, 'Avery Morgan'],
    )
    assert.deepEqual(errors, [])
    console.log(
      'Graphics draft, drag, template, four routes, mapped walls, ticker, logo snapshot, timed clear and reload passed',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
