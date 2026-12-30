import {readFileSync,writeFileSync} from 'node:fs'
import {createGame,command,step} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {classicSkill} from '../public/classicSkill19.js'
import {learning} from '../public/learningRules.js'
import {abilityTick,passiveHit} from '../public/abilities.js'
const {verified,archive,objects,slk}=JSON.parse(readFileSync('qa/results/audit-status25-input.json','utf8'))
const distinct=new Map()
for(const hero of HEROES)for(const [i,d] of hero.skills.entries())if(!distinct.has(d.id))distinct.set(d.id,{hero,i,d})
const round=n=>Number.isFinite(n)?+n.toFixed(4):null
const field=(id,k,r)=>objects[id]?.[k+(r>1?'.'+r:'')]??null
console.log('Hero and spell count',HEROES.length,distinct.size,'missing',Array.from(distinct.keys()).filter(k=>!objects[k]))

const api={heal:(h,u,n)=>u.hp+=n,damage:(h,u,n)=>u.hp-=n}
function fight(id,r,creep=false,x=100){
 const {hero,i,d}=distinct.get(id)
 const team=hero.team,slot=team*5
 const s=createGame({rules:'classic',size:1,seed:77,slots:[{id:slot,team,hero:hero.id},{id:5-slot,team:1-team,hero:team?'Hmkg':'Otcc'}]})
 s.units=s.units.filter(u=>u.kind==='hero').sort((a,b)=>Number(a.slot!==slot)-Number(b.slot!==slot))
 if(s.units[0].code!==hero.id)throw Error(id+' picked '+s.units[0].code+' for '+team)
 const [a,b]=s.units
 s.nextWave=s.nextIncome=10000
 for(const u of [a,b])Object.assign(u,{x:u===a?0:x,y:-1952,hp:5000,maxHp:10000,mp:1000,maxMp:2000,level:30,mode:'stop',skillLevels:[0,0,0,0],armor:0,bot:false,auto:false,stun:0,spawnUntil:0,immuneUntil:0})
 if(creep)Object.assign(b,{kind:'creep',mapCode:'hfoo'})
 a.skillLevels[i]=r
 const cast=()=>command(s,a.slot,{type:'cast',index:i,target:b.id,x:b.x,y:b.y})
 return {s,a,b,cast,i,d:classicSkill(s,d,r)}
}
function readTime(id,creep,r){
 const data=slk[objects[id]?.base],f=field(id,creep?'adur':'ahdu',r)
 const value=f??Number(data?.[(creep?'Dur':'HeroDur')+r])
 return Number.isFinite(value)?value:null
}
const auras=[],control=[],errors=[],buffs=[]
function state(v){
 const result={fx:v.fx25,link:v.link25,effects:v.mod25}
 for(const k of ['windSpeed','cloakUntil','voodooUntil','gearHaste','boost','auraId','auraDefense','armorCut','weak','slow','attackSlow','moveSlow','buff','bonus','serenityRank','aura','shield','frostUntil','roar','roarUntil','stun','root','silenceUntil','hexUntil','sleepUntil','liftUntil','missChance','hazeUntil','disarmedUntil','magicUntil','immuneUntil','rageUntil','shellUntil','absorption'])if(v[k])result[k]=typeof v[k]==='string'?v[k]:round(v[k])
 if(v.hp!==5000)result.hp=round(v.hp-5000)
 if(v.mp!==1000)result.mp=round(v.mp-1000)
 return result
}
for(const [id,{hero,d}] of distinct){
 const levels=learning({code:hero.id,level:30,points:1,skillLevels:[0,0,0,0]},distinct.get(id).i).max


 for(let r=1;r<=levels;r++)try{
 if(d.kind==='aura'){
  const {s,a,b,cast}=fight(id,r)
  const ally={...b,team:a.team,id:981}
  s.units.push(ally)
  abilityTick(s,a,.05,api)
  const passive={ally:state(ally),enemy:state(b)}
  const error=cast()||null
  const row={id,name:d.name,hero:hero.name,r,passive,error,activeFor:round(a.activeAuraUntil-s.time),radius:classicSkill(s,d,r).radius}
  auras.push(row)

 }
 if(d.type==='bash'){
   for(const creep of [false,true]){
    const {s,a,b}=fight(id,r,creep)
    for(let n=0;n<1000&&!b.stun;n++)passiveHit(s,a,b,100,api)
    const source=readTime(id,creep,r),actual=round(b.stun)
    control.push({id,hero:hero.name,name:d.name,type:d.type,r,creep,key:'stun',source,actual,same:source==null?null:Math.abs(actual-source)<.001,error:actual?null:'no proc',status:state(b)})
   }
  }
 if(['hammer','shard','impale','stomp','root','silence','hex','sleep','cyclone','chill','haze','net','clap','frost','burn','venom','oxidize','trap'].includes(d.type)){
  for(const creep of [false,true]){
   const {s,a,b,cast}=fight(id,r,creep)
   const error=cast()||null
   if(s.bolts?.length)for(let n=0;n<40 && s.bolts?.length;n++)step(s,.05)
   if(s.bolts?.length)throw Error('missile still in flight')
   const key=({trap:'trapUntil',hex:'hexUntil',silence:'silenceUntil',root:'root',net:'root',clap:'slow',frost:'slow',chill:'slow',haze:'slow',burn:'slow',venom:'slow',oxidize:'slow'})[d.type]||'stun'
   const actual=round((b[key]||0)-(key.endsWith('Until')?s.time:0))
   const sourceId=id==='A06K'?'A06E':id==='A07E'?'A07F':id
   const source=readTime(sourceId,creep,sourceId==='A07F'?1:r)
   const same=source==null||error?null:Math.abs(source-actual)<.0001
   control.push({id,hero:hero.name,name:d.name,type:d.type,r,creep,key,sourceId,source,actual,same,error,status:state(b)})
  }
 }
 if(['roar','rage','haste','avatar','frostArmor','manaShield','voodoo','divine','link','morph','cloak','robot','ranged','burrow','whirl'].includes(d.type)){
  const {s,a,b,cast}=fight(id,r)
  const ally={...b,team:a.team,id:982}
  s.units.push(ally)
  const error=command(s,a.slot,{type:'cast',index:distinct.get(id).i,target:ally.id,x:ally.x,y:ally.y})||null
  buffs.push({id,r,hero:hero.name,type:d.type,error,self:state(a),ally:state(ally),armor:a.armor,form:a.form?.until,source:field(id==='A00I'?'A00H':id,'ahdu',id==='A00I'?1:r)})
 }
 }catch(e){errors.push([id,r,e.message])}
}
const mismatch=control.filter(v=>v.same===false)
console.log('auras',auras.length,'active',auras.filter(x=>x.activeFor===6).length,'durations',control.length,'matching',control.filter(v=>v.same).length,'diff',mismatch.length,'errors',errors.slice(0,6),'cast failures',control.filter(v=>v.error).slice(0,3))
for(const id of new Set(mismatch.map(v=>v.id)))console.log(id,mismatch.filter(v=>v.id===id).map(x=>(x.creep?'u':'h')+x.r+'='+x.source+'->'+x.actual).join(' '))
const checks=[]
for(const [id,x] of [['A08M',500],['A08M',580],['A065',530],['TSPA',420],['A08T',800],['A058',800]]){
 const {s,a,b}=fight(id,4,false,x)
 if(id==='A058')b.team=a.team
 abilityTick(s,a,.05,api)
 checks.push({id,x,state:state(b)})
}
for(const ids of [['AUav','A03T'],['A03T','AUav']]){
 const {s,a,b}=fight(ids[0],4)
 b.team=a.team
 const other=fight(ids[1],4).a
 other.id=912;other.team=a.team
 s.units.push(other)
 abilityTick(s,a,.05,api)
 abilityTick(s,other,.05,api)
 checks.push({ids,state:state(b)})
}
const result={verified,archive,heroes:HEROES.length,codes:distinct.size,auras,control,buffs,checks,errors}


const extraChecks={}
function travel(id,rank,disabled){
 const {s,a,b}=fight(id,rank)
 if(disabled)a.skillLevels.fill(0)
 Object.assign(b,{x:110,y:-1952,speed:300,facing:0,turnRate:1})
 command(s,b.slot,{type:'move',x:510,y:-1952})
 for(let k=0;k<8;k++)step(s,.05)
 return {x:round(b.x-110),y:round(b.y+1952),slow:round(b.slow)}
}
extraChecks.movement=[travel('A08M',1,true),travel('A08M',1,false),travel('A08M',4,false)]
{
 const {s,a,b,cast}=fight('AUsl',1)
 b.stun=7
 cast()
 const before=state(b)
 const {incoming}=await import('../public/abilities.js')
 const dealt=incoming(s,a,b,17,false)
 extraChecks.sleep={before,dealt,after:state(b)}
}
{
 const {s,a,b,cast}=fight('ANdh',1)
 cast()
 const other=fight('AHtc',1).a
 other.id=712
 other.team=a.team
 s.units.push(other)
 const {afterSpell}=await import('../public/abilities.js')
 afterSpell(s,other,distinct.get('AHtc').d,1,b,b,api)
 const before=state(b)
 for(let k=0;k<60;k++)step(s,.05)
 extraChecks.combined={before,after3s:state(b)}
}
const items=['I01B','I018','I015','I016','I017','I019','I01A']
for(const v of control.filter(x=>x.same===null))console.log('n/a',v.id,v.r,v.creep,v.actual)
const eq=await import('../public/equipment.js')
{
 extraChecks.items=items.map(id=>{const {creepAura,creepArmor,creepRegenPct,creepSpeed,creepRate}=eq.ruleItem('classic',{id});return {id,creepAura,creepArmor,creepRegenPct,creepSpeed,creepRate}})
}
console.log('checks',JSON.stringify(extraChecks).slice(0,650))
console.log('non-comparable',control.filter(v=>v.same===null).length, 'exact',control.filter(v=>v.same===true && v.source===v.actual).length)
if(control.length!==354||mismatch.length||control.some(v=>!v.same)||auras.length!==64||buffs.length!==127||errors.length||buffs.some(v=>v.error)||control.some(v=>v.error)||auras.some(v=>v.error!=='Kỹ năng bị động'))throw Error('Incomplete status audit')
if(!Object.values(verified).every(Boolean))throw Error('Map archive verification failed')
writeFileSync('qa/results/audit-status25.json',JSON.stringify({...result,extraChecks},null,2))
