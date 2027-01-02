import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {announcements,calls,callFor} from '../public/announcements38.js'
import {createGame,command,step} from '../public/sim.js'
import {teamView} from '../public/vision22.js'
import {drawEffects} from '../public/effects.js'
import {streakOf} from '../public/fx19.js'

const titles=['First Blood','Double Kill','Triple Kill','Hủy diệt']
const events=titles.map((text,i)=>({kind:'announce',text:text+' · Muradin',id:i+1,streak:i+1,team:0,t:0}))

test('V38 gameplay and fogged clients agree on the four spoken calls',()=>{
  for(let i=0;i<4;i++){
    const s=createGame({rules:'training',size:1,seed:11,slots:[{id:0,hero:'Hmkg',team:0,name:'Muradin'},{id:5,hero:'Uear',team:1,name:'Arthas'}]})
    const [a,b]=s.units.filter(u=>u.kind==='hero')
    s.firstBlood=i>0
    Object.assign(a,{x:-4300,y:-1950,damage:9999,killUntil:10,streak:i})
    Object.assign(b,{x:-4200,y:-1950,hp:1,stun:9,hpRegen:0})
    command(s,a.slot,{type:'attack',target:b.id})
    for(let t=0;t<40&&!s.events.some(e=>e.kind==='announce');t++)step(s,.05)
    assert.equal(s.events.filter(e=>e.kind==='kill').length,1)
    const events=s.events.filter(e=>e.kind==='announce')
    assert.equal(events.length,1)
    assert.equal(events[0].text,titles[i]+' · Muradin')
    assert.equal(callFor(events[0]),calls[i])
    s.fog=true
    for(const team of [0,1]){
      const global=teamView(s,team).events.find(e=>e.kind==='announce')
      assert.equal(callFor(global),calls[i])
      assert.equal(global.x,0)
      assert.equal(streakOf(global),Math.min(3,i+1))
    }
  }
})

test('V38 only streaks are announced by the narrator',()=>{
  for(const text of ['Đã cấm sửa nhà cho cả hai phe','Double Kill dùng phép hồi sinh cho cả hai phe','Hồi sinh · First Blood','']){
    assert.equal(callFor({kind:'announce',text}),undefined)
  }
  assert.equal(callFor({kind:'kill',text:'First Blood'}),undefined)
  assert.equal(callFor({kind:'announce',streak:7,text:'Hủy diệt · Double Kill'}),'rampage')
})

test('V38 one ribbon and one reading per milestone across successive frames, reset clears both',()=>{
  const q=announcements(), heard=[], painted=[]
  const ctx=new Proxy({canvas:{width:1000,height:600},measureText:()=>({width:240}),createLinearGradient:()=>({addColorStop(){}}),fillText:t=>painted.push(t)},{get:(o,k)=>o[k]??(()=>{})})
  for(const e of events)q.add(e)
  for(let i=0;i<=100;i++){
    const t=i/10,notice=q.frame(t,e=>heard.push(e.id))
    painted.length=0
    drawEffects(ctx,notice?[notice]:[],null,()=>({x:0,y:0}),()=>0,t,.5,false)
    if(notice)assert.deepEqual(painted,[notice.text])
    else assert.equal(painted.length,0)
  }
  assert.deepEqual(heard,[1,2,3,4])
  q.add(events[0]);q.add(events[1]);q.frame(12,()=>{})
  q.clear()
  assert.equal(q.frame(12.1,()=>assert.fail('replayed')),null)
})

test('V38 voice files are distinct audible PCM clips with headroom and quiet ends',()=>{
  const durations=[]
  for(const name of calls){
    const data=readFileSync(new URL('../public/assets/sfx/announcer38/'+name+'.wav',import.meta.url))
    assert.equal(data.toString('ascii',0,4),'RIFF')
    assert.equal(data.readUInt16LE(22),1)
    assert.equal(data.readUInt32LE(24),24000)
    const duration=(data.length-44)/48000
    durations.push(duration)
    assert.ok(duration>.55&&duration<2,name+' '+duration)
    let peak=0
    for(let i=44;i<data.length;i+=2){
      const amp=Math.abs(data.readInt16LE(i))
      peak=Math.max(amp,peak)
      if(i>data.length-480)assert.ok(amp<400)
    }
    assert.ok(peak>7000&&peak<32000)
  }
  assert.equal(new Set(durations).size,4)
})
