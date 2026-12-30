// Render the actual game modules under Chromium using only local files.
import assert from 'node:assert/strict'
import { chromium, root, watch } from '../qa/fixture.mjs'
import { join } from 'node:path'
const browser = await chromium()
try {
  const page=await browser.newPage({viewport:{width:1160,height:670},deviceScaleFactor:1})
  const issues=await watch(page)
  await page.route('http://127.0.0.1/**', route=>{
    const path=new URL(route.request().url()).pathname.slice(1)
    if(['effects.js','sfx.js','fx19.js','classicAudio.js','assets/sfx/ui.wav','assets/sfx/battle.wav','assets/sfx/cues.js'].includes(path)||/^assets\/sfx\/classic\/[a-z0-9-]+\.wav$/.test(path))
      return route.fulfill({path:join(root,'public',path)})
    return route.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><canvas width="1160" height="670"></canvas>'})
  })
  await page.goto('http://127.0.0.1/')
  await page.evaluate(async()=>{
    const {drawEffects}=await import('/effects.js')
    const context=window.AudioContext
    window.AudioContext=class extends context{
      constructor(o){
        super(o)
        window.ac=this
        window.plays=[]
      }
      createBufferSource(){
        const source=super.createBufferSource()
        const start=source.start.bind(source)
        source.start=(...args)=>{plays.push([source.buffer.sampleRate,source.buffer.length]);return start(...args)}
        return source
      }
    }
    window.sfx=await import('/sfx.js')
    const c=document.querySelector('canvas').getContext('2d')
    c.fillStyle='#0a111c';c.fillRect(0,0,1160,670)
    const draw=(events,t)=>drawEffects(c,events,null,(x,y,z=0)=>({x,y:y-z*.27}),()=>0,t,.67,false)
    const fx=[]
    const kinds=['fire','ice','lightning','nature','holy','shadow','physical','physical']
    const labels=['Lửa','Băng','Sét','Hồi máu','Thánh quang','Bóng tối','Cung','Búa và kiếm']
    for(let i=0;i<8;i++){
      const x=145+i%4*290,y=i<4?247:517
      c.fillStyle='#142431';c.fillRect(x-139,y-148,278,239)
      c.font='bold 17px Segoe UI';c.fillStyle='#eddaae';c.textAlign='center';c.fillText(labels[i],x,y+72)
      c.save();c.beginPath();c.rect(x-139,y-148,278,207);c.clip()
      const spell={kind:i===3?'heal':i===6?'shot':i===7?'hit':'skill',id:i+20,t:0,x,y,element:kinds[i],
        team:i%2,fromX:x-127,fromY:y-42,weapon:i===6?'bow':i===7?'hammer':'magic'}
      if(i===6){spell.x=x+91;spell.fromY=y+5}
      const events=[spell]
      if(i===7)events.push({...spell,id:541,x:x+47,weapon:'blade'})
      if(i===7)spell.x=x-47
      draw(events,[.295,.366,.18,.31,.27,.265,.119,.113][i])
      c.restore()
      fx.push(...events)
    }
    draw([{kind:'announce',text:'Triple Kill · Muradin',t:0,id:119,team:0}],.21)
    window.fx=fx
  })
  await page.mouse.click(300,240)
  await page.waitForFunction(()=>window.ac?.state==='running')
  await page.evaluate(()=>{
    for(let i=0;i<fx.length;i++)sfx.soundEvent(fx[i],i/6-1)
    sfx.soundEvent({kind:'announce',text:'Triple Kill',streak:3})
    sfx.sound('pick')
  })
  await page.waitForFunction(()=>plays.length>=9)
  await page.waitForTimeout(210)
  const summary=await page.evaluate(async()=>{
    const before=plays.length
    sfx.setMuted(true)
    sfx.soundEvent({kind:'announce',text:'First Blood',streak:1})
    await new Promise(resolve=>setTimeout(resolve,20))
    const after=plays.length
    const c=document.querySelector('canvas').getContext('2d')
    const imageData=c.getImageData(0,0,1160,670)
    const count=new Set(new Uint32Array(imageData.data.buffer)).size
    return {before,after,count,plays}
  })
  assert.equal(summary.before,summary.after)
  assert.ok(summary.count>500)
  assert.deepEqual(issues,[])
  await page.screenshot({path:join(root,'tools','fx19-overview.png')})
  console.log('VFX and Web Audio verified in Chromium',summary)
}finally{
  await browser.close()
}
