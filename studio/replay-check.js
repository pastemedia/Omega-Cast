'use strict'

// Inspect WebM produced by our Chromium recorder only. Skip encoded payloads
// by EBML size, including BlockGroup and SimpleBlock, without decoding frames.
async function replayCoverage(file) {
  if (file.size>64*1024*1024) return {issue:'Segment exceeds inspection limit'}
  const bytes=new Uint8Array(await file.arrayBuffer())
  const tracks=new Map(), ends=new Map()
  let pos=0, base=0, scale=1, track=0
  function number(length) {
    if (length>8 || pos+length>bytes.length) throw Error('Incomplete element')
    let n=0
    while (length--) n=n*256+bytes[pos++]
    return n
  }
  function vint(id=false) {
    const first=bytes[pos++]
    if (!first) throw Error('Missing element')
    const count=Math.clz32(first)-24
    return (id?first:first & (127>>count))*256**count+number(count)
  }
  try {
    while (pos<bytes.length) {
      const id=vint(true), size=vint()
      // Segment and Cluster can have unknown size. Descend into their children.
      if ([0x18538067,0x1549a966,0x1654ae6b,0xae,0x1f43b675,0xa0].includes(id)) continue
      const end=pos+size
      if (end>bytes.length) throw Error('Incomplete recording')
      if (id===0x2ad7b1) scale=number(size)/1e6
      if (id===0xd7) track=number(size)
      if (id===0x83) tracks.set(track,number(size))
      if (id===0xe7) base=number(size)
      if (id===0xa1 || id===0xa3) {
        const type=tracks.get(vint())
        const delta=(number(2)<<16)>>16
        ends.set(type,Math.max(ends.get(type)||0,(base+delta)*scale))
      }
      pos=end
    }
  } catch { return {issue:'Incomplete WebM'} }
  const video=ends.get(1), audio=ends.get(2)
  if (!video || !audio) return {issue:'Missing audio or video'}
  return {video,audio,issue:Math.abs(video-audio)>250?'Audio and picture end apart':''}
}
