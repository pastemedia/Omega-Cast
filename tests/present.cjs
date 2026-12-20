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
    await p.click('#presentTools')
    await click('Add text')
    await p.fill('#slideTitle', 'Morning light')
    await p.fill(
      '#slideText',
      'A new day rises\nOver the hills\n\nWe lift our voices\nIn the morning light',
    )
    await p.fill('#slideNote', 'Private cue')
    await click('Add to playlist')
    assert.equal(await run('service().length'), 2)
    assert(await run('!presentation.live'))
    await click('Scripture')
    await p.setInputFiles('#verseFile', {
      name: 'readings.tsv',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'Psalm 23:1\tThe Lord is my shepherd.\nJohn 11:35\tJesus wept.',
      ),
    })
    await p.fill('#verseSearch', '23:1')
    await p.click('#verseResults button')
    assert.equal(await run('service()[2].title'), 'Psalm 23:1')
    await run(async () => {
      const zip = new JSZip()
      zip.file(
        'ppt/presentation.xml',
        '<presentation xmlns:r="urn:rels"><sldIdLst>' +
          [3, 1, 2].map((i) => '<sldId r:id="r' + i + '"/>').join('') +
          '</sldIdLst></presentation>',
      )
      zip.file(
        'ppt/_rels/presentation.xml.rels',
        '<Relationships>' +
          [1, 2, 3]
            .map(
              (i) =>
                '<Relationship Id="r' +
                i +
                '" Target="slides/slide' +
                i +
                '.xml"/>',
            )
            .join('') +
          '</Relationships>',
      )
      for (const i of [1, 2, 3])
        zip.file(
          'ppt/slides/slide' + i + '.xml',
          '<sld show="' +
            (i === 1 ? 0 : 1) +
            '"><p><t>Session ' +
            i +
            '</t></p><p><t>Welcome</t></p></sld>',
        )
      await readService(
        new File(
          [await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' })],
          'show.pptx',
        ),
        true,
      )
    })
    assert.deepEqual(await run('service().slice(3).map(s=>s.title)'), [
      'Session 3',
      'Session 2',
    ])
    await click('Move up')
    assert.equal(await run('service()[2].title'), 'Session 3')
    await click('Move down')
    // Verify the full-screen cue, Program blackout and animated title pixels.
    assert.deepEqual(
      await run(() => {
        takeSlide(3)
        const canvas = surface(640, 360),
          c = canvas.getContext('2d')
        const pixel = () => Array.from(c.getImageData(1, 1, 1, 1).data)
        draw(canvas, P.scenes[P.program], true)
        const slide = pixel()
        fade = 1
        draw(canvas, P.scenes[P.program], true)
        const black = pixel()
        fade = 0
        clearSlide()
        const alpha = (ms) => {
          c.clearRect(0, 0, 640, 360)
          paintLayer(
            c,
            0,
            {
              text: 'Title',
              color: '#45aaff',
              entered: performance.now() - ms,
            },
            640,
            360,
          )
          return c.getImageData(80, 312, 1, 1).data[3]
        }
        return [slide, black, alpha(-100), alpha(500) > 200]
      }),
      [[16, 26, 49, 255], [0, 0, 0, 255], 0, true],
    )
    await run('presentPanel(0)')
    await click('Take to Program')
    await p.check('#clicker')
    await p.keyboard.press('PageDown')
    assert.equal(
      await run('presentation.live.text'),
      'We lift our voices\nIn the morning light',
    )
    await p.locator('#panel').screenshot({ path: '/tmp/desk10.png' })
    assert(
      await run(`(()=>{
 const canvas=surface(1280,720),c=canvas.getContext('2d'),texts=[]
 c.fillText=t=>texts.push(t)
 paintSlide(c,1280,720,presentation.live)
 if(texts.includes('Private cue'))return false
 speakerView(c,'Time')
 return texts.includes('Private cue')&&texts.includes('The Lord is my shepherd.')&&texts.includes('Time')
})()`),
    )
    await click('Edit')
    await p.fill('#slideText', 'Edited')
    await click('Save cue')
    assert(
      await run(
        "presentation.live.text!=='Edited'&&service()[1].text==='Edited'",
      ),
    )
    await click('Take to Program')
    await click('Clear')
    assert(await run('!presentation.live&&!presentation.remote'))
    const saved = await run('JSON.stringify(P.service)')
    await run('changeService([],0)')
    await p.setInputFiles('#listFile', {
      name: 'service.json',
      mimeType: 'application/json',
      buffer: Buffer.from(saved),
    })
    await p.waitForFunction('service().length===5')
    assert(
      await run(
        'valid(JSON.parse(localStorage.cast))&&!validService([{text:4}])',
      ),
    )
    if (process.env.PPTX_FIXTURE) {
      await p.setInputFiles('#pptFile', process.env.PPTX_FIXTURE)
      await p.waitForFunction('service().length===7')
      assert.deepEqual(await run('service().slice(5).map(s=>s.title)'), [
        'Opening',
        'Closing',
      ])
    }
    assert.deepEqual(errors, [])
    console.log('Presentation tests passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
