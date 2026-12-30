// Run on loopback with the shipping menu, simulation, mixer and WAV decoder.
import assert from 'node:assert/strict'
import {chromium,withServer,watch,save} from './fixture.mjs'
import {skills} from '../public/classicAudio.js'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:1280,height:740}})
  const issues=await watch(page)
  page.setDefaultTimeout(60000)
  await page.addInitScript(()=>{
    const audio=window.AudioContext
    const paths=new WeakMap(),buffers=new WeakMap()
    const read=Response.prototype.arrayBuffer
    Response.prototype.arrayBuffer=async function(){
      const raw=await read.call(this)
      paths.set(raw,this.url.split('/').pop())
      return raw
    }
    window.recorded=[]
    window.AudioContext=class extends audio{
      constructor(opts){super(opts);window.context=this}
      async decodeAudioData(raw){
        const track=await super.decodeAudioData(raw)
        buffers.set(track,paths.get(raw))
        return track
      }
      createBufferSource(){
        const node=super.createBufferSource(),start=node.start.bind(node)
        node.start=(t,offset,duration)=>{
          window.recorded.push({clip:buffers.get(node.buffer),at:t,duration,rate:node.playbackRate.value})
          return start(t,offset,duration)
        }
        return node
      }
      createDynamicsCompressor(){
        const comp=super.createDynamicsCompressor()
        // Tap the signal after compression. The monitor output stays silent.
        window.peak=0
        window.blocks=0
        window.meter=this.createScriptProcessor(2048,2,2)
        meter.onaudioprocess=e=>{
          blocks++
          const data=e.inputBuffer.getChannelData(0)
          for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]))
        }
        comp.connect(meter).connect(this.destination)
        return comp
      }
    }
  })
  const wait=prefix=>page.waitForFunction(prefix=>recorded.some(x=>x.clip?.startsWith(prefix+'-')),prefix,{timeout:20000})
  const tap=async sel=>page.locator(sel).click()
  await page.goto(url)
  await page.locator('#solo').waitFor()

  page.on('pageerror',e=>console.error(e.message))
  await tap('#roster')
  await page.locator('#sc-skills button').first().waitFor()
  await wait('muradinwhat')
  await page.locator('#sc-stage[data-status="ready"]').waitFor()
  await tap('[data-sc-skill="1"]')
  await wait('stormboltlaunch')
  await wait('thunderboltmissiledeath')
  const preview=await page.evaluate(()=>recorded.filter(x=>/stormboltlaunch|thunderboltmissiledeath/.test(x.clip)))
  assert.equal(preview.length,2)
  assert.ok(Math.abs(preview.find(x=>x.clip.startsWith('thunderbolt')).at-preview.find(x=>x.clip.startsWith('stormbolt')).at-.55)<.001)
  await page.evaluate(()=>{window.peak=0;window.blocks=0})
  await tap('[data-sc-skill="0"]')
  await wait('thunderclapcaster')
  await page.waitForFunction(()=>peak>.001,null,{timeout:7000}).catch(()=>{})
  const signal=await page.evaluate(()=>window.peak)
  const mute=await page.evaluate(async()=>{
    const s=await import('/sfx.js')
    s.setMuted(true)
    const before=window.recorded.length
    s.spellSound({skillId:'AHtc'},0,true)
    s.voiceLine('Hmkg','move')
    await new Promise(f=>setTimeout(f,180))
    const result=before===recorded.length
    s.setMuted(false)
    return result
  })
  assert.ok(mute)
  await tap('#sc-pick')
  await page.locator('#veil').waitFor({state:'hidden'})
  await tap('[data-size="1"]')
  await tap('[data-rules="training"]')
  await tap('#start')
  await page.locator('#hud #timer').waitFor({timeout:60000})
  await page.locator('#loading').waitFor({state:'hidden',timeout:90000})
  await page.waitForFunction(()=>document.querySelector('#timer')?.textContent!=='00:00',null,{timeout:60000})
  await tap('#learnOpen')
  await tap('[data-learn="0"]')
  await tap('#learnConfirm')
  await page.evaluate(()=>recorded.length=0)
  await tap('#skill0')
  if(await page.locator('#aim').isVisible())await tap('#skill0')
  await wait('thunderclapcaster')
  const battle=await page.evaluate(()=>recorded.slice())
  assert.equal(battle.filter(x=>x.clip?.startsWith('thunderclapcaster-')).length,1)
  await page.mouse.click(740,326)
  await page.evaluate(async()=>{
    const s=await import('/sfx.js')
    s.soundEvent({kind:'skill',itemId:'I012'})
  })
  await wait('nuke')
  await wait('muradinyes')

  const commands=await page.evaluate(()=>recorded.filter(r=>r.clip?.startsWith('muradinyes-')||r.clip?.startsWith('nuke-')))
  const result={skills:Object.keys(skills).length,preview,signal,mute,battle,commands,issues}
  console.log(JSON.stringify(result))
  await save('audio19',result)
  assert.deepEqual(issues,[])
  assert.ok(signal>0)
  await page.close()
 })
}finally{await browser.close()}
