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
    await run(
      `changeService(['Light across the mountains\\nHope across the sea','Together we sing','A new beginning'].map((text,i)=>({text,title:'Morning light',kind:i===2?'Slide':'Lyrics',note:'Stage only'})),0)`,
    )
    await click('Design')
    await p.selectOption('#audienceplacement', '0')
    await p.selectOption('#audiencefont', '1')
    await p.selectOption('#broadcastalign', '1')
    await p.selectOption('#slideEffect', '2')
    await p.fill('#slideSeconds', '5')
    await p.selectOption('#slideScope', '1')
    await p.evaluate(() => {
      for (const [k, v] of Object.entries({
        audiencebackground: '#182858',
        audienceopacity: '100',
        audiencesize: '102',
        broadcastbackground: '#132033',
        broadcastopacity: '88',
        broadcastsize: '70',
      })) {
        const el = document.getElementById(k)
        el.value = v
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
    await p.locator('#panel').screenshot({ path: '/tmp/presentation19.png' })
    await p.fill('#slideSeconds', '1')
    await click('Save design')
    assert.deepEqual(
      await run('service().map(s=>s.design?.seconds||0)'),
      [1, 1, 0],
    )
    const saved = await run('JSON.stringify(service())')
    await run('changeService([],0)')
    await p.setInputFiles('#listFile', {
      name: 'themes.json',
      mimeType: 'application/json',
      buffer: Buffer.from(saved),
    })
    await p.waitForFunction('service().length===3')
    assert(
      await run(`(()=>{
 const q=structuredClone(service()[0])
 q.design.audience.background='transparent'
 return !validService([q]) && validService(service()) && valid(JSON.parse(localStorage.cast))
 })()`),
    )
    assert.deepEqual(
      await run(`(()=>{
 takeSlide(0)
 const a=surface(320,180),b=surface(320,180)
 a.isWall=true
 presentation.live.started-=500
 draw(a,P.scenes[P.program],true)
 draw(b,P.scenes[P.program],true)
 const px=t=>Array.from(t.getContext('2d').getImageData(5,5,1,1).data).slice(0,3)
 return [px(a),px(b).join()!==px(a).join()]
 })()`),
      [[24, 40, 88], true],
    )
    assert(
      await run(`(()=>{
 const canvas=surface(320,180),c=canvas.getContext('2d'),s=presentation.live
 const alpha=(x,y)=>c.getImageData(x,y,1,1).data[3]
 for(const effect of [1,2,3]){
 c.clearRect(0,0,320,180)
 s.design={...s.design,effect}
 s.started=performance.now()-225
 renderLiveSlide(c,320,180,'audience')
 if(effect===1&&Math.abs(alpha(5,5)-128)>10)return false
 if(effect===2&&(!alpha(5,5)||alpha(315,5)))return false
 if(effect===3&&(alpha(5,5)||!alpha(5,175)))return false
 }
 const words=[]
 c.fillText=t=>words.push(t)
 speakerView(c,'')
 return words.some(t=>t.includes('A new beginning'))
 })()`),
    )
    await run('playTimed(); black()')
    assert(await run('!presentation.timer'))
    await run('black();playTimed();stepSlide(1)')
    assert(await run('!presentation.timer&&presentation.index===1'))
    await run('presentPanel(0)')
    await click('Play timed')
    await p.waitForFunction('presentation.index===2 && !presentation.timer')
    await run('clearSlide();versePanel()')
    await p.setInputFiles('#verseFile', {
      name: 'verses.tsv',
      mimeType: 'text/plain',
      buffer: Buffer.from('One\tFirst\nTwo\tSecond'),
    })
    await p.fill('#verseCount', '2')
    await p.locator('#verseResults button').first().click()
    assert.equal(await run('service().length'), 5)
    await run(async () => {
      const z = new JSZip()
      z.file(
        'ppt/presentation.xml',
        '<presentation xmlns:r="urn:r"><sldIdLst><sldId r:id="a"/></sldIdLst></presentation>',
      )
      z.file(
        'ppt/_rels/presentation.xml.rels',
        '<Relationships><Relationship Id="a" Target="slides/slide1.xml"/></Relationships>',
      )
      z.file('ppt/slides/slide1.xml', '<sld><p><t>Public</t></p></sld>')
      z.file(
        'ppt/slides/_rels/slide1.xml.rels',
        '<Relationships><Relationship Type="urn:test/notesSlide" Target="../notesSlides/notesSlide1.xml"/></Relationships>',
      )
      z.file(
        'ppt/notesSlides/notesSlide1.xml',
        '<notes><sp><ph type="body"/><t>Private</t></sp></notes>',
      )
      await readService(await z.generateAsync({ type: 'blob' }), true)
    })
    assert.equal(await run('service()[5].note'), 'Private')
    assert(
      await run(
        "validService(deckCues(['x'.repeat(1250),...Array(13).fill('word')],'',''))",
      ),
    )
    const pdf = require('child_process').execFileSync('python', [
      '-c',
      `import sys
from reportlab.pdfgen.canvas import Canvas
c=Canvas(sys.stdout.buffer)
for word in ['Welcome','Closing']:
 c.drawString(50,700,word)
 c.showPage()
c.save()`,
    ])
    await p.setInputFiles('#pdfText', {
      name: 'reading.pdf',
      mimeType: 'application/pdf',
      buffer: pdf,
    })
    await p.waitForFunction('service().length===8')
    assert.deepEqual(await run('service().slice(-2).map(q=>q.text)'), [
      'Welcome',
      'Closing',
    ])
    assert.deepEqual(errors, [])
    console.log('Presentation Studio tests passed')
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
