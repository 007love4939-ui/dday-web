import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,command,step} from '../public/sim.js'
import {HEROES} from '../public/data.js'
import {classicSkill} from '../public/classicSkill19.js'
import {abilityTick,passiveHit,incoming,afterSpell} from '../public/abilities.js'
import {put25,stun25,tick25} from '../public/status25.js'
import {playerEffects} from '../public/playerHud.js'
const distinct=new Map()
for(const hero of HEROES)for(const [i,d] of hero.skills.entries())if(!distinct.has(d.id))distinct.set(d.id,{hero,i,d})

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

function addAlly(s,a,x=40){
 const ally={...structuredClone(a),id:902,slot:82,x,skillLevels:[0,0,0,0]}
 s.units.push(ally)
 return ally
}
function use(s,a,i,target){
 return command(s,a.slot,{type:'cast',index:i,target:target.id,x:target.x,y:target.y})
}
function basicHit(s,b,a){
 Object.assign(b,{facing:Math.PI,range:150,attackAt:0,mode:'attack',target:a.id,skillLevels:[0,0,0,0],speed:300})
 const hp=a.hp
 for(let i=0;i<36&&a.hp===hp;i++)step(s,.05)
 return hp-a.hp
}
test('Linked allies share an actual armor-adjusted hit once, including after a JSON round trip',()=>{
 const {s,a,b,i}=fight('A064',4)
 const ally=addAlly(s,a)
 assert.equal(use(s,a,i,b),'Sai mục tiêu')
 assert.equal(a.link25,undefined)
 assert.equal(use(s,a,i,ally),undefined)
 assert.deepEqual(a.link25.ids,[ally.id,a.id])
 const saved=JSON.parse(JSON.stringify(s))
 const plain=structuredClone(s)
 delete plain.units[0].link25
 const total=basicHit(plain,plain.units[1],plain.units[0])
 assert.ok(total>4)
 for(const run of [s,saved]){
   const [target,attacker,peer]=run.units
   assert.equal(basicHit(run,attacker,target),Math.ceil(total/2))
   assert.equal(peer.hp,5000-Math.floor(total/2))
   assert.equal(attacker.damageDone,total)
 }
})
test('Frost Armor changes the real melee hit, protects the selected ally and chills only the attacker',()=>{
 const {s,a,b,i}=fight('AUfa',4)
 const ally=addAlly(s,a)
 const plain=structuredClone(s)
 const total=basicHit(plain,plain.units[1],plain.units[2])
 assert.equal(use(s,a,i,ally),undefined)
 assert.equal(a.fx25,undefined)
 const actual=basicHit(s,b,ally)
 assert.ok(actual>0&&actual<total,actual+' of '+total)
 assert.deepEqual([b.moveSlow,b.attackSlow,b.slow],[.4,.25,5])
 assert.equal(a.slow,0)
})
test('A02U suppresses scrolls, pulls at 2.5 s and never applies a blanket stun',()=>{
 const {s,a,b,cast}=fight('A02U',1,false,360)
 assert.equal(cast(),undefined)
 assert.equal(b.stun,0)
 assert.equal(b.trapUntil,5)
 assert.equal(b.scrollLock25,3.25)
 step(s,2.45)
 assert.equal(b.x,360)
 assert.ok(b.hp<5000)
 step(s,.05)
 assert.ok(Math.hypot(a.x-b.x,a.y-b.y)<100)
 assert.equal(b.stun,0)
 step(s,.25)
 assert.equal(a.target,b.id)
})
test('Hex permits manual movement, suppresses casting and survives waking from sleep',()=>{
 const {s,a,b,cast}=fight('AOhx',4)
 assert.equal(cast(),undefined)
 assert.ok(b.hexUntil>0)
 assert.equal(b.stun,0)
 b.skillLevels[0]=1
 assert.equal(use(s,b,0,a),'Đang bị hóa thú')
 assert.equal(command(s,b.slot,{type:'move',x:460,y:b.y}),undefined)
 b.facing=0
 step(s,.3)
 assert.ok(b.x>100&&b.x<=131)
 stun25(s,b,'sleep',a,3)
 stun25(s,b,'stormBolt',a,6)
 assert.equal(incoming(s,a,b,17,false),17)
 assert.equal(b.stun,6)
 assert.ok(b.hexUntil>s.time)
 assert.deepEqual(playerEffects(b,s.time).map(e=>e.label),['Hóa thú','Choáng'])
})
test('Mana Shield spends only available mana and immediately falls on depletion',()=>{
 for(const id of ['ANms','A08U']){
  const {s,a,b,i}=fight(id,4)
  a.mp=20
  assert.equal(use(s,a,i,a),undefined)
  assert.deepEqual(playerEffects(a,0),[{label:'Khiên MP',seconds:null,bad:false}])
  assert.equal(incoming(s,b,a,30,false),0)
  assert.equal(a.mp,8)
  assert.equal(incoming(s,b,a,70,true),50)
  assert.equal(a.mp,0)
  assert.equal(a.shellUntil,undefined)
 }
})
test('Cloaking speed and invisibility end separately on the chosen teammate',()=>{
 const {s,a,b,i}=fight('A03L',4)
 const ally=addAlly(s,a)
 assert.equal(use(s,a,i,ally),undefined)
 assert.equal(ally.fx25.speed,.8)
 assert.equal(a.cloakUntil,undefined)
 passiveHit(s,ally,b,20,api)
 assert.equal(ally.cloakUntil,30)
 s.time=15;tick25(s,ally)
 assert.equal(ally.fx25,undefined)
 assert.ok(ally.cloakUntil>s.time)
})
test('Only the matching slow expires and no stun is erased by a wake-up hit',()=>{
 const {s,a,b,cast}=fight('ANdh',1)
 assert.equal(cast(),undefined)
 const c=fight('AHtc',1).a
 c.id=1002;c.team=a.team
 afterSpell(s,c,distinct.get('AHtc').d,1,b,b,api)
 assert.deepEqual([b.moveSlow,b.attackSlow],[.5,.5])
 step(s,3)
 assert.deepEqual([b.moveSlow,b.attackSlow,b.slow],[.2,0,2])
 step(s,2)
 assert.equal(b.slow,0)
 const x=fight('AUsl',1)
 x.b.stun=7
 x.cast()
 assert.equal(incoming(x.s,x.a,x.b,10,false),10)
 assert.equal(x.b.stun,7)
 assert.ok(!x.b.sleepUntil)
})
test('The simulation applies Dragon Heart percentage regeneration once each second',()=>{
 const {s,a,b}=fight('A064',1)
 s.nextIncome=1
 const ally=addAlly(s,a)
 Object.assign(ally,{kind:'creep',maxHp:2400,hp:900})
 const baseline=structuredClone(s)
 const healthAfter=(game,seconds)=>{
   step(game,seconds)
   return game.units.find(u=>u.id===ally.id).hp
 }
 put25(s,ally,'dragonHeart',a,2.1,{regen:.01})
 for(const [seconds,extra] of [[.95,0],[.1,24],[1,48],[1,48]]){
   assert.equal(healthAfter(s,seconds)-healthAfter(baseline,seconds),extra)
 }
})

test('Zagg uses H00N speed, weapon interval and immunity until the exact expiry',()=>{
 const {a,b,s,i}=fight('T00Q',2)
 const before=[a.maxHp,a.speed,a.damage,a.armor]
 assert.equal(use(s,a,i,a),undefined)
 assert.deepEqual([a.maxHp,a.speed,a.damage,a.armor],[before[0]+200,before[1]+300,before[2],before[3]])
 assert.equal(a.form.period,.65)
 assert.equal(incoming(s,b,a,30,true),0)
 s.time=35
 abilityTick(s,a,.05,api)
 assert.deepEqual([a.maxHp,a.speed,a.damage,a.armor],before)
 assert.equal(incoming(s,b,a,30,true),30)
})
test('Drunken Haze rolls use the stronger caster until their own debuff expires',()=>{
 const {s,a,b,cast}=fight('ANdh',4)
 cast()
 const other=addAlly(s,a)
 s.time=2
 afterSpell(s,other,distinct.get('ANdh').d,1,b,b,api)
 assert.equal(b.missChance,55)
 assert.equal(b.moveSlow,.5)
 s.time=5;tick25(s,b)
 assert.equal(b.missChance,25)
 assert.equal(b.moveSlow,.2)
 s.time=7;tick25(s,b)
 assert.equal(b.hazeUntil,0)
 assert.equal(b.slow,0)
})
