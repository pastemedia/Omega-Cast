// Deterministic workload check. No timing claims about the GPU or actual video.
const fs = require('node:fs')
const vm = require('node:vm')
const assert = require('node:assert/strict')
function measure(root) {
  const read = name => fs.readFileSync(root + '/studio/' + name + '.js','utf8')
  const app = read('studio'), observer = read('reliability')
  const program = app.slice(app.indexOf('let thumbnailCursor'),app.indexOf('// Advance an absolute deadline'))
  const observers = observer.slice(observer.indexOf('const visibleTiles') >= 0 ?
    observer.indexOf('const visibleTiles') : observer.indexOf('const thumbnailObserver'))
  const items = Array.from({length:500},(_,src)=>({src}))
  const tiles = ['src','scene'].flatMap(prefix=>items.map(({src})=>({
    id:prefix+src, isConnected:true, dataset:{},
  })))
  const byId = new Map(tiles.map(t=>[t.id,t]))
  const seen = new Set()
  let notify, lookups = 0
  const env = {
    document:{ querySelectorAll:()=>tiles },
    IntersectionObserver: class {
      constructor(fn) { notify = fn }
      disconnect() {}
      observe() {}
    },
    P:{sources:items,scenes:items},performance:{now:()=>0},
    $(id) { lookups++; return byId.get(id) },
    draw(tile,scene) {
      assert.equal(scene.src,Number(tile.id.match(/\d+/)[0]))
      seen.add(tile.id)
    },
  }
  vm.runInNewContext(program+'\n'+observers+'\nwatchThumbnails()',env)
  const visible = offset=>notify(tiles.map((target,i)=>({target,
    isIntersecting:i%500>=offset && i%500<offset+6})))
  visible(0)
  let ticks = 0
  while (seen.size<12 && ticks<20) {env.drawThumbnails(0);ticks++}
  assert.equal(seen.size,12)
  lookups=0
  env.drawThumbnails(10)
  const sweep=lookups
  seen.clear()
  visible(300)
  env.drawThumbnails(10)
  assert.equal(seen.size,12)
  assert.ok(seen.has('scene305') && !seen.has('src0'))
  return {ticks,sweep}
}
if (process.argv[2]) console.log('Baseline',measure(process.argv[2]))
const after=measure('.')
console.log('Current',after)
assert.deepEqual(after,{ticks:6,sweep:0})
