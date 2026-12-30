import assert from 'node:assert/strict'
import {chromium,withServer,watch,save} from './fixture.mjs'
import {clips,skills} from '../public/classicAudio.js'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
try{
 await withServer(async({url})=>{
  const page=await browser.newPage()
  const issues=await watch(page)
  await page.goto(url)
  const total=Object.values(clips).flat()
  const decoded=await page.evaluate(async keys=>{
    const failures=[]
    let count=0
    const ac=new OfflineAudioContext(1,1024,22050)
    async function worker(){
      while(keys.length){
        const name=keys.pop()
        try{
          const r=await fetch('/assets/sfx/classic/'+name+'.wav')
          if(!r.ok||!r.headers.get('Content-Type')?.startsWith('audio/wav'))throw Error('mime or HTTP')
          const b=await ac.decodeAudioData(await r.arrayBuffer())
          if(!b.getChannelData(0).some(x=>Math.abs(x)>.001))throw Error('silence')
          count++
        }catch(e){failures.push(name+' '+e.message)}
      }
    }
    await Promise.all(Array.from({length:5},worker))
    return {count,failures}
  },total)
  const result={skills:Object.keys(skills).length,decoded,issues}
  await save('audio-library19',result)
  console.log(JSON.stringify(result).slice(0,1000))
  assert.equal(decoded.count,total.length)
  assert.deepEqual(issues,[])
  await page.close()
 })
}finally{await browser.close()}
