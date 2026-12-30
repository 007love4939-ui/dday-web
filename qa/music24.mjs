// Real element playback, a post-gain signal tap, and the actual V24 menus.
import {chromium,withServer,watch,shot,save} from './fixture.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
process.env.JUDGEMENT_MDNS='0'
const browser=await chromium()
const report={media:[],playback:[],screens:[],errors:[]}
try{
 await withServer(async({url})=>{
  const page=await browser.newPage({viewport:{width:1280,height:740},hasTouch:true})
  page.setDefaultTimeout(26000)
  const errors=await watch(page)
  await page.addInitScript(()=>{
    const A=window.AudioContext
    window.AudioContext=class extends A{
      createMediaElementSource(el){
        const src=super.createMediaElementSource(el)
        const original=src.connect.bind(src)
        window.stream=el
        src.connect=(node,...args)=>{
          window.musicGain=node
          window.musicMeter=this.createAnalyser()
          node.connect(window.musicMeter)
          return original(node,...args)
        }
        return src
      }
      createDynamicsCompressor(){
        const comp=super.createDynamicsCompressor()
        window.comp=comp
        return comp
      }
      createGain(){
        const g=super.createGain()
        window.fxGain??=g
        return g
      }
    }
  })
  const tap=selector=>page.locator(selector).filter({visible:true}).first().tap({timeout:13000})
  const snap=async(name,selector)=>report.screens.push(await shot(page,'music24-'+name,selector?page.locator(selector):null))
  async function hear(name,volume){
    await page.waitForFunction(({name,volume})=>{
      const a=window.stream,g=window.musicGain
      if(!a||!g||a.paused||!a.currentSrc.endsWith('/'+name+'.mp3')||a.currentTime<.13||g.context.state!=='running'||Math.abs(g.gain.value-volume)>.01)return false
      const samples=new Float32Array(musicMeter.fftSize)
      musicMeter.getFloatTimeDomainData(samples)
      return samples.some(x=>Math.abs(x)>.0001)
    },{name,volume},{timeout:23000})
    const result=await page.evaluate(()=>{
      const a=window.stream
      return {name:a.currentSrc.split('/').pop(),position:a.currentTime,loop:a.loop,gain:musicGain.gain.value,fx:fxGain.gain.value}
    })
    console.log('signal',JSON.stringify(result))
    report.playback.push(result)
  }
  async function adjust(id,value){
    await page.locator('#'+id).evaluate((node,v)=>{
     node.value=String(v)
     node.dispatchEvent(new Event('input',{bubbles:true}))
     node.dispatchEvent(new Event('change',{bubbles:true}))
    },value)
  }
  const battleReady=()=>page.waitForFunction(()=>document.querySelector('#timer')&&document.querySelector('#loading').hidden,null,{timeout:100000})
  try{
    await page.goto(url)
    await page.locator('#audio24').waitFor()
    await snap('home')
    await tap('#audio24')
    await hear('War3XMainScreen',.35)
    assert.ok(report.playback[0].loop)
    await adjust('musicVolume',42)
    await adjust('effectsVolume',67)
    await hear('War3XMainScreen',.42)
    assert.ok(Math.abs(report.playback.at(-1).fx-.67)<.001)
    await snap('mix','#modal')
    await adjust('musicVolume',0)
    assert.ok(await page.evaluate(()=>stream.paused&&fxGain.gain.value>.66))
    await adjust('musicVolume',42)
    await adjust('effectsVolume',0)
    await hear('War3XMainScreen',.42)
    assert.equal(report.playback.at(-1).fx,0)
    await adjust('effectsVolume',67)
    await tap('#silence24')
    assert.ok(await page.evaluate(()=>stream.paused&&fxGain.gain.value===0))
    await tap('#silence24')
    await hear('War3XMainScreen',.42)
    await tap('#close')
    await tap('#mute')
    assert.ok(await page.evaluate(()=>stream.paused))
    await tap('#mute')
    await page.reload()
    await tap('#audio24')
    await hear('War3XMainScreen',.42)
    assert.equal(await page.inputValue('#effectsVolume'),'67')
    await tap('#close')
    for(const [width,height] of [[360,800],[568,320],[844,390]]){
      await page.setViewportSize({width,height})
      await tap('#audio24')
      const ok=await page.locator('#modal').evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.getBoundingClientRect().bottom<=innerHeight+1)
      assert.ok(ok)
      if(width===844)await snap('mobile')
      await tap('#close')
    }
    await tap('[data-rules=classic]')
    await tap('[data-size="1"]')
    await tap('#start')
    await battleReady()
    await hear('HumanX1',.42)
    assert.equal(report.playback.at(-1).loop,false)
    await tap('#menu')
    await tap('#audio24')
    await hear('HumanX1',.42)
    await snap('pause','#modal')
    for(const track of ['NightElfX1','OrcX1','UndeadX1','HumanX1']){
      await page.evaluate(()=>{stream.currentTime=stream.duration-.4})
      await hear(track,.42)
    }
    await tap('#close')
    await tap('#quit')
    await tap('#exit')
    await hear('War3XMainScreen',.42)
    // Resume right on each real event deadline rather than waiting 32 minutes.
    for(const [time,name] of [[860,'PursuitTheme'],[1800,'IllidansTheme'],[1923,'PH1']]){
      await page.evaluate(async time=>{
        const {createGame}=await import('./sim.js')
        const slots=[{team:0,id:0,name:'Test',bot:false},{team:1,id:5,bot:true}]
        const state=createGame({rules:'classic',size:1,slots,seed:189})
        state.time=time
        state.nextRegular=state.nextWave=time+20
        state.nextPulse=time+1
        localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
      },time)
      await page.reload()
      await tap('#resume')
      await battleReady()
      await hear(name,.42)
      await tap('#menu')
      await tap('#quit')
      await tap('#exit')
      await hear('War3XMainScreen',.42)
    }
    for(const name of ['War3XMainScreen','HumanX1','NightElfX1','OrcX1','UndeadX1','PursuitTheme','IllidansTheme','PH1']){
     const file='assets/music/'+name+'.mp3'
     const bytes=await readFile('public/'+file)
     const path=url+'/'+file
     for(const [range,status,expected] of [['0-1',206,bytes.subarray(0,2)],['-11',206,bytes.subarray(-11)],[(bytes.length-16)+'-',206,bytes.subarray(-16)],[bytes.length+'-',416,Buffer.alloc(0)]]){
       const response=await fetch(path,{headers:{Range:'bytes='+range}})
       assert.equal(response.status,status)
       assert.equal(response.headers.get('content-type'),'audio/mpeg')
       assert.deepEqual(Buffer.from(await response.arrayBuffer()),expected)
     }
     const duration=await page.evaluate(async file=>{
       const a=document.createElement('audio')
       try{await new Promise((ok,fail)=>{a.onloadedmetadata=ok;a.onerror=()=>fail(Error(file+' unavailable'));a.preload='metadata';a.src=file});return a.duration}
       finally{a.removeAttribute('src');a.load()}
     },file)
     assert.ok(duration>70&&duration<350)
     report.media.push({name,duration})
    }
    report.errors=errors
    assert.deepEqual(errors,[])
    await save('music24-check',report)
    console.log('MUSIC OK',report.media.length,report.playback.length)
  }catch(e){
    console.error('FAILED',errors.slice(0,4),await page.evaluate(()=>[window.stream?.currentSrc,window.stream?.currentTime,window.stream?.paused,window.stream?.error?.message,window.musicGain?.context.state,window.musicGain?.gain.value,document.querySelector('#song24')?.innerText]))
    await page.screenshot({path:'qa/results/music24-fail.png'})
    throw e
  }finally{await page.close()}
 })
}finally{await browser.close()}
