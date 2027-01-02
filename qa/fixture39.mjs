import {createGame,step} from '../public/sim.js'
import {troops39 as t,spells39 as d,waveCodes39} from '../public/creepData39.js'
import {initTroop39,troopTick39,unlocked39,hit39,arrow39,power39,defend39,onDeath39,judgeCast39} from '../public/creepSkills39.js'
import {unitRows} from '../public/classicUnits19.js'
import {groves} from '../public/terrainData.js'
import {strict as assert} from 'node:assert'
export function fixture(code,team=0,x=0,y=-1952) {
 const s=createGame({rules:'classic',size:1,seed:123,slots:[{id:0,team:0,hero:'Hmkg'},{id:5,team:1,hero:'Ulic'}]})
 s.units=s.units.filter(u=>u.kind==='hero')
 s.time=1;s.nextIncome=2;s.nextWave=s.nextRegular=1000;s.fog=false
 for(const h of s.units)Object.assign(h,{x:h.team?5000:-5000,y,mode:'stop',bot:false,auto:false,spawnUntil:0})
 function add(id,side,offset=0,values={}){
   const a={kind:'creep',mapCode:id,code:t[id]?.base||id,team:side,x:x+offset,y,hp:5000,maxHp:5000,damage:10,range:150,speed:0,armor:0,id:++s.uid,mode:'guard',facing:0,anim:'stand',lane:1,waypoint:1,attackAt:0,scanAt:0,target:0,stun:0,level:t[id]?.level||1,...values}
   s.units.push(a);initTroop39(s,a)
   return a
 }
 const caster=add(code,team)
 const enemy=add('hfoo',1-team,65,{mode:'stop'})
 const ally=add('hfoo',team,-65,{mode:'stop',hp:1500})
 return {s,caster,enemy,ally,add}
}
export function force(s,caster,k){
 caster.mp=Math.max(caster.maxMp||0,d[k].cost)
 caster.ready39=Object.fromEntries(Object.keys(d).filter(x=>x!==k).map(x=>[x,1e5]))
}
export function simulateAll(){
 const seen=new Set(),err=[]
 for(const [id,row] of Object.entries(t)){
  for(const k of [...row.skills,...row.learn||[]]){
   try{
    const {s,caster:u,enemy:v,ally:a,add}=fixture(id,0,...(k==='AEfn'?groves[0].slice(0,2):[]))
    if(!unlocked39(u,k))continue
    if(k==='A030')continue
    if(id==='N010'){u.judge=true;u.boss=true;u.expires=1e5;u.powerAt=0;s.judgeId=u.id;s.nextPulse=1}
    if(k==='Amfl')v.maxMp=100
    if(['ACdm','ACde','Adsm','Adis'].includes(k)){v.spawn39=true;v.buff=3;a.slow=3}
    if(k==='ACdv')v.level=1
    force(s,u,k)
    step(s,(row.castPoint||0)+.1)
    if(u.last39===k)seen.add(k)
    step(s,2)
    for (const f of s.units)for(const [field,value] of Object.entries(f))if(typeof value==='number')assert.ok(Number.isFinite(value),id+' '+k+' '+field+' '+value)
   }catch(e){err.push([id,k,e.stack.split('\n').slice(0,3).join(' ')])}
  }
 }
 console.log('cast',seen.size,[...seen].sort().join(' '),'err',err.length,err.slice(0,16))
 if(err.length)process.exitCode=1
 return {seen,err}
}
