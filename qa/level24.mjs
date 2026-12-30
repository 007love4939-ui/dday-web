import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
const report={shots:[]}
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:1120,height:670}})
  const errors=await watch(page)
  page.setDefaultTimeout(60000)
  page.on('console',msg=>{if(msg.type()==='warning'&&msg.text().includes('MDX'))errors.push(msg.text())})
  await page.addInitScript(()=>{
    const tags=new WeakMap(),files=new WeakMap(),raw=Response.prototype.arrayBuffer,AC=window.AudioContext
    window.bells=[]
    Response.prototype.arrayBuffer=async function(...args){const r=await raw.apply(this,args);tags.set(r,this.url.split('/').pop());return r}
    window.AudioContext=class extends AC{
      async decodeAudioData(b){const clip=await super.decodeAudioData(b);files.set(clip,tags.get(b));return clip}
      createBufferSource(){
        const node=super.createBufferSource(),go=node.start.bind(node)
        node.start=(...args)=>{
          const name=files.get(node.buffer)
          if(name?.startsWith('levelupcaster-')){
            const rec={name,peak:0}
            window.bells.push(rec)
            const meter=this.createAnalyser()
            node.connect(meter)
            const data=new Float32Array(meter.fftSize)
            const check=setInterval(()=>{
              meter.getFloatTimeDomainData(data)
              for(const v of data)rec.peak=Math.max(Math.abs(v),rec.peak)
              if(rec.peak>.001)clearInterval(check)
            },35)
            node.addEventListener('ended',()=>{clearInterval(check);meter.disconnect()})
          }
          return go(...args)
        }
        return node
      }
    }
  })
  try{
    await page.goto(url)
    const tap=async s=>page.locator(s).filter({visible:true}).first().click()
    await tap('[data-rules="training"]')
    await tap('#start')
    await page.waitForFunction(()=>document.querySelector('#timer')?.textContent>='00:01'&&document.querySelector('#loading')?.hidden)
    assert.equal(await page.locator('#lv').innerText(),'1')
    assert.equal(await page.evaluate(()=>bells.length),0)
    await tap('#practice19')
    await tap('[data-practice="level"]')
    await page.waitForFunction(()=>document.querySelector('#lv').innerText==='6')
    await page.waitForTimeout(180)
    report.shots.push(await shot(page,'level24-training'))
    await page.waitForFunction(()=>bells[0]?.peak>.001,null,{timeout:7000})
    await page.waitForTimeout(1850)
    report.training=await page.evaluate(()=>bells)
    console.log('level 1 -> 6',report.training)
    assert.equal(report.training.length,1)
    await tap('#menu')
    await tap('#mute')
    await tap('#resume')
    await tap('#practice19')
    await tap('[data-practice="level"]')
    await page.waitForFunction(()=>document.querySelector('#lv').innerText==='11')
    await page.waitForTimeout(600)
    assert.equal(await page.evaluate(()=>bells.length),1)
    report.muted=true
    await tap('#menu')
    await tap('#mute')
    await tap('#quit')
    await tap('#exit')
    await page.waitForSelector('#start')
    report.errors=errors
    assert.deepEqual(errors,[])
    await save('level24-check',report)
  }catch(err){
    console.error(errors,await page.evaluate(()=>window.bells))
    await page.screenshot({path:'qa/results/level24-fail.png'})
    throw err
  }finally{await page.close()}
 })
}finally{await browser.close()}
