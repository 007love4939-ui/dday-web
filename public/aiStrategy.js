import {wavePlan40,readWave40,prefer40,towerReset40,tactics40} from './wave40.js'
import {concealed36} from './guardPosts36.js'
// Bot decisions are part of the simulation. Persist only IDs, counters and timestamps.
// All damage, movement and purchases pass through the human command validators.
import { footwork, combatRisk, opening } from './footwork31.js'
import { HEROES } from './data.js'
import { inHeroHome } from './heroSpawn27.js'
import { atFountain, recoveryPoint } from './fountains28.js'
import { BASES, LANES, BOUNDS, walkable } from './world.js'
import { shopBot } from './equipment.js'
import { learning } from './learningRules.js'
import { physicalHit } from './heroStats19.js'
import { classicPlan, classicFarm, shouldRestock, classicSupply, canFightJudge } from './classicBot19.js'
import { forecast, burstDamage, combatPriority, covers, planSiege } from './tacticsBot20.js'
import { classicSkill } from './classicSkill19.js'
import { summonBlocked46 } from './abilities.js'

const heroes = new Map(HEROES.map(h => [h.id,h]))
const bases = BASES.map(([x,y]) => ({x,y}))
const lanes = LANES.map(lane => lane.map(([x,y]) => ({x,y})))
const dist2 = (a,b) => (a.x-b.x)**2 + (a.y-b.y)**2
const dist = (a,b) => Math.sqrt(dist2(a,b))
const life = u => u.hp / Math.max(1,u.maxHp)
const building = u => u.kind==='tower' || u.kind==='base'
const role = u => heroes.get(u.code)?.role
const front = u => role(u)==='tank' || role(u)==='fighter'
const skillWeight = {stun:7,heal:6,aoe:5,summon:5,slow:4,bolt:4,dash:4,shield:3,buff:3,aura:2,passive:2,blink:1}
// Keep early access to both halves of a combo, then spend extra ranks on
// the wave clear or heal used most by that specific kit. Every point still
// goes through learning() and the shared upgrade command.
const openers={
  Npbm:['breath','haze','brawler'], H00A:['impale','knives','rage'],
  O00K:['manaBlast','root','serenity'], Otch:['wave','stomp','speedAura'],
  Nbrn:['blackarrow','silence','command'], E000:['fork','root','storm'],
  H00S:['chainHeal','swarm','portal'], E005:['chainHeal','hammer','cloak'],
  Nfir:['shard','cloak','burst'], O004:['knives','cloak','evasion'],
  Hblm:['firefield','hex','siphon'], Nalc:['balance','net','plunder']
}
const withdrawal = [.1,.18,.21,.24,.26]
const count = (s,name) => {const stats=s.botStats??={};stats[name]=(stats[name]||0)+1}
function closestLane(s,p){
  let found=s.lanes[0], best=Infinity
  for(const i of s.lanes) for(const v of lanes[i]) {
    const d=dist2(p,v)
    if(d<best){found=i;best=d}
  }
  return found
}
function mark(s,h,tactic) {
  if(h.tactic===tactic)return
  h.tactic=tactic
  count(s,tactic)
}
function stop(h,issue){
  if(h.mode!=='stop')issue({type:'stop'})
}
function canStand(x,y){
  return x>=BOUNDS[0] && y>=BOUNDS[1] && x<=BOUNDS[2] && y<=BOUNDS[3] && walkable(x,y)
}
function move(h,p,issue,distance=Infinity) {
  const d=Math.min(distance,dist(h,p))
  if(d<32)return false
  const a=Math.atan2(p.y-h.y,p.x-h.x)
  for(const offset of [0,.45,-.45,.9,-.9,1.35,-1.35]){
    const len=offset ? Math.min(310,d) : d
    const x=h.x+len*Math.cos(a+offset), y=h.y+len*Math.sin(a+offset)
    if(!canStand(x,y))continue
    // Reissuing a move resets the nav route; retain it for stable destinations.
    if(h.mode==='move' && h.goal && (h.goal.x-x)**2+(h.goal.y-y)**2<65**2)return true
    if(!issue({type:'move',x,y}))return true
  }
  return false
}

// Auto mode and disconnect substitutes must not spend the player's scroll.
function useScroll(h,issue){
  if(!h.bot || h.temporaryBot || h.root>0 || h.gearCD?.return>0)return false
  const index=h.items.indexOf('stwp')
  return index>=0 && !issue({type:'use',index,item:'stwp'})
}

function startRestock(s,h,plan,issue){
  if(!useScroll(h,issue)){
    if(!move(h,bases[h.team],issue))return false
    // Keep walking across decisions, but give up if trapped or redirected.
    h.restockUntil=s.time+45
  }
  plan.returnAt=s.time+12
  h.aiReturnAt=s.time+75
  mark(s,h,'restock')
  return true
}

export function learnBotSkills(h,def,issue){
  // Auto combat and a temporary disconnect must preserve the player's choices.
  if(!h.bot || h.temporaryBot || !h.points || h.aiUpgradeLevel===h.level)return
  const kit=h.difficulty>=3 && openers[h.code]
  const weight=i=>{
    const a=def.skills[i], position=kit?kit.indexOf(a.type):-1
    return position<0?skillWeight[a.kind]||1:10-position
  }
  const order=[0,1,2].sort((a,b)=>weight(b)-weight(a))
  for(const index of [3,...order,4]){
    while(h.points>0){
      const {rank,can}=learning(h,index), points=h.points
      if(!can || issue({type:'upgrade',index,expectedRank:rank}) || h.points===points)break
    }
  }
  h.aiUpgradeLevel=h.level
}

function prepare(s,h,def,issue,plan){
  learnBotSkills(h,def,issue)
  if(h.aiShopAt>s.time)return
  const build=plan.builds[h.id]
  h.aiShopAt=s.time+(h.difficulty>=3 ? .6 : 1.2)
  if(build && h.aiBuild!==build){h.aiBuild=build;if(build!==def.role)count(s,'counterBuild')}
  if(s.rules==='classic'){
    if(!h.bot || h.temporaryBot)return
    classicSupply(s,h,plan,a=>{
      const error=issue(a)
      if(!error)count(s,a.op==='transfer'?'transfer':'classicBuy')
      return error
    })
  }
  shopBot(s,h,a=>{
    const error=issue(a)
    if(!error)count(s,a.type)
    return error
  },build,laning(s,h))
}

// When the lanes are open, late waves arrive too often to pull back every
// attacker. Keep one defender against light pressure and allow a committed
// attacker to finish their approach while their own keep remains safe.
function pushOpenKeep(s,team,mine,plan,intruders) {
  if(s.size!==2 || s.judgeId || !mine.length)return
  const own=s.units.find(u=>u.kind==='base' && u.team===team)
  const keep=s.units.find(u=>u.kind==='base' && u.team===1-team && u.hp>0 && !u.invulnerable)
  if(!keep || !own || life(own)<.45)return
  const guards=s.units.filter(u=>u.team===1-team && u.kind==='tower' && u.hp>0 && !u.spawner && !u.invulnerable)
  if(guards.length>32)return
  const important=intruders.filter(u=>u.kind==='hero' || u.boss || u.siege)
  if(important.length>1 || intruders.length>9 || important.some(u=>dist2(u,own)<850**2))return
  const ready=mine.filter(h=>h.bot && !h.temporaryBot && !h.resting && !h.portalAt && h.difficulty>=3 && h.level>=12 && life(h)>.52)
  if(!ready.length)return
  let guard
  if(intruders.length){
    // If there is no one to defend, keep the original defensive assignment.
    guard=mine.filter(h=>!h.resting && life(h)>.48 && !h.portalAt)
      .sort((a,b)=>dist2(a,own)-dist2(b,own)||a.id-b.id)[0]
    if(!guard || dist2(guard,own)>2600**2 && important.length)return
    const threat=important[0]||intruders[0]
    plan.jobs[guard.id]={type:'defend',lane:closestLane(s,threat),to:threat.id}
  }
  // Clear the near side of the perimeter together. Reachability and risk
  // are rechecked by planSiege before committing to the actual attack.
  const attackers=ready.filter(h=>h!==guard)
  if(!attackers.length)return
  const side=team?-1:1
  const screen=guards.filter(t=>t.damage>0 && (keep.x-t.x)*side>0 &&
    dist2(t,keep)<1480**2 && attackers.every(h=>!(t.approach>h.range+65)))
  const cost=t=>life(t)*325 + (t.x-keep.x)*side + Math.abs(t.y-keep.y)*.55
  // Once past the outer line, aim for the castle. The danger estimate
  // still counts every tower, including those inside the last 750 units.
  const target=screen.filter(t=>dist2(t,keep)>750**2)
    .sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep
  for(const h of attackers)plan.jobs[h.id]={type:'push',lane:target.lane??1,to:target.id,finish:true}
}

// Refresh one team plan, not ten global scans per frame. Commitment timers
// prevent repeatedly abandoning a lane when two equally good targets move.
function strategy(s,team) {
  const teams=s.aiTeams??=[{},{}], plan=teams[team]
  if(plan.until>s.time)return plan
  plan.until=s.time+1.25
  const home=bases[team], mine=[], partners=[], foes=[], intruders=[], danger=[0,0,0]
  const enemyTowers=[0,0,0], creeps=[0,0,0]
  let mages=0, marksmen=0, tanks=0, frontline=0, maximumArmor=0
  for(const u of s.units){
    if(u.team===team){
      if(u.kind==='hero' && u.hp>0){
        if(front(u))frontline++
        partners.push(u)
        if(u.bot||u.auto&&!s.autoVersion35)mine.push(u)
      } else if(u.kind==='creep' && u.hp>0)creeps[u.lane]++
      continue
    }
    if(s.rules==='classic' && concealed36(s,team,u))continue
    if(u.kind==='hero'){
      const r=role(u)
      if(r==='mage'||r==='support')mages++
      if(r==='archer'||r==='assassin')marksmen++
      if(front(u))tanks++
      maximumArmor=Math.max(maximumArmor,u.armor)
    }
    if(u.hp<=0 || u.vendor)continue
    if(building(u)){
      if(u.kind==='tower' && !u.spawner)enemyTowers[u.lane]++
      continue
    }
    if(u.kind==='hero')foes.push(u)
    const d=dist2(u,home)
    // A hero's lane number may be stale after a manual move.
    const lane=u.kind==='hero'?closestLane(s,u):u.lane
    if(s.lanes.includes(lane) && (d<2900**2 || s.rules==='survival')){
      danger[lane]+=(u.kind==='hero'?3:u.boss?5:u.siege?2:1)*(d<1550**2?2:1)
    }
    if(d<1430**2 || s.rules==='survival')intruders.push(u)
  }
  plan.jobs={}
  plan.builds={}
  const idle=[]
  for(const h of mine){
    const r=role(h)
    // Counter-builds use the opposing composition, current armour, and team
    // coverage. The store decides what can actually be bought or crafted.
    if(h.difficulty>=4){
      let build=r
      if(!frontline && h===mine[0] && mine.length>1)build='tank'
      else if(marksmen>mages+tanks && front(h))build='tank'
      else if(maximumArmor>=16 && h.range>=400 && r!=='support')build='mage'
      else if(tanks>=marksmen+mages && tanks>0 && h.range>=400 && r!=='support')build='archer'
      else if(mages>tanks+marksmen && r==='fighter')build='assassin'
      else if(h.deaths>h.kills+2 && r==='assassin')build='fighter'
      plan.builds[h.id]=build
    }
    if(!h.resting && !h.portalAt && (h.difficulty>=2 || s.rules==='survival'))idle.push(h)
  }
  // Distribute defenders between threats instead of pulling every bot back.
  const survival=s.rules==='survival'
  if(intruders.length){
    intruders.sort((a,b)=>dist2(a,home)-dist2(b,home)||(a.id-b.id))
    const need=survival?idle.length:Math.min(idle.length,Math.ceil(intruders.length/3)+Number(intruders.some(v=>v.kind==='hero')))
    const assigned=[0,0,0]
    for(let i=0;i<need;i++){
      let target, best=-Infinity
      for(const u of intruders){
        const lane=s.lanes.includes(u.lane)?u.lane:closestLane(s,u)
        const score=(1+Math.sqrt(danger[lane]||0)+(u.boss?2:0)+(u.kind==='hero'?1.5:0)+4000/(300+dist(u,home)))/(1+assigned[lane])
        if(score>best){target=u;best=score}
      }
      const lane=closestLane(s,target)
      assigned[lane]++
      idle.sort((a,b)=>dist2(a,target)-dist2(b,target)||a.id-b.id)
      const h=idle.shift()
      plan.jobs[h.id]={type:'defend',lane,to:target.id}
    }
  }
  if(s.rules==='classic') {
    classicPlan(s,plan,team,partners,idle,role)
    pushOpenKeep(s,team,mine,plan,intruders)
    if(!intruders.length)wavePlan40(s,team,idle,plan)
    for(let i=idle.length-1;i>=0;i--)if(plan.jobs[idle[i].id])idle.splice(i,1)
  }
  if(survival || !idle.length || s.lanes.length===1)return plan
  // One roaming assassin/fighter may flank an isolated overextended enemy.
  const now=s.time, sign=team?-1:1
  let hunt=plan.hunt
  if(hunt && (hunt.until<=now || !idle.some(h=>h.id===hunt.hunter) ||
    !foes.some(u=>u.id===hunt.to && life(u)<.82 && u.x*sign<1550)))hunt=null
  if(!hunt && !(plan.huntAfter>now) && now>=9 && s.size>1){
    let best=0
    for(const v of foes){
      if(v.spawnUntil>now || v.x*sign>1050 || life(v)>.67)continue
      if(foes.some(u=>u!==v && dist2(u,v)<950**2))continue
      const lane=closestLane(s,v)
      for(const h of idle){
        if(laning(s,h) || h.difficulty<3 || life(h)<.6 || h.homeLane===lane || h.lane===lane ||
          role(h)==='support' || dist2(h,v)>3800**2)continue
        const score=(role(h)==='assassin'?4:front(h)?2:1)+3*(1-life(v))-dist(h,v)/1850
        if(score>best){
          best=score
          hunt={hunter:h.id,to:v.id,lane,until:now+13}
        }
      }
    }
    if(hunt)plan.huntAfter=now+23
  }
  plan.hunt=hunt||null
  if(hunt)plan.jobs[hunt.hunter]={type:'gank',lane:hunt.lane,to:hunt.to}
  let weak=s.lanes[0], exposed=weak
  for(const i of s.lanes){
    if(danger[i]>danger[exposed])exposed=i
    if(enemyTowers[i]<enemyTowers[weak] || (enemyTowers[i]===enemyTowers[weak] && creeps[i]>creeps[weak]))weak=i
  }
  // A reserve covers a lane without a defender, important in classic 1v1/2v2.
  const available=idle.filter(h=>!plan.jobs[h.id])
  if(danger[exposed]>=3 && available.length){
    const h=available.find(u=>u.homeLane===exposed) || available[0]
    if(!laning(s,h) || danger[exposed]>=6 || h.homeLane===exposed)
      plan.jobs[h.id]={type:'rotate',lane:exposed}
  }
  for(const h of available){
    if(plan.jobs[h.id] || h.difficulty<3 || laning(s,h))continue
    if(role(h)==='support'){
      const carry=partners.find(u=>u!==h && (role(u)==='archer'||role(u)==='mage') && life(u)>.35)
      if(carry && !plan.jobs[carry.id])plan.jobs[h.id]={type:'escort',lane:carry.homeLane??carry.lane,to:carry.id}
    }
    if(!plan.jobs[h.id] && h.difficulty===4 && now>55 && enemyTowers[weak]<enemyTowers[h.homeLane??h.lane] &&
        (s.size<=2 || h.slot%5>=3))plan.jobs[h.id]={type:'split',lane:weak}
  }
  return plan
}

function scan(s,h,job,leaderSlot){
  const team=h.team, allies=[], enemies=[], threats=[]
  let strength=0, backup=0, melee, closest=Infinity, leader, dest, protect
  for(const u of s.units){
    if(u.hp<=0 || u.vendor)continue
    if(s.rules==='classic' && u.team!==team && concealed36(s,team,u))continue
    if(u.id===job?.to)dest=u
    if(u.team===team && u.kind==='hero' && u.slot===leaderSlot)leader=u
    const d=dist2(h,u)
    if(d>1680**2)continue
    const hero=u.kind==='hero', fixed=building(u)
    if(u.team===team){
      allies.push(u)
      if(u!==h && d<895**2)backup+=hero ? .45+.55*life(u):fixed?1.2:.24
      if(u!==h && hero && life(u)<.48 && d<920**2 && (!protect || life(u)<life(protect)))protect=u
    } else {
      if(u.spawnUntil>s.time)continue
      enemies.push(u)
      if(fixed){
        if(u.range>0 && u.damage>0 && d<(u.range+610)**2)threats.push(u)
      } else if(d<=900**2){
        if(d<closest){closest=d;melee=u}
        strength+=hero ? .55+.65*life(u):u.boss?1.4:.23
      }
    }
  }
  // A tower already locked onto this hero will continue to fire even when
  // friendly creeps move into range. Step out to reset its target first.
  let hazard, near=Infinity, inside=false
  const unsafe=[]
  if(h.difficulty>0 || laning(s,h)){
    for(const t of threats){
      if(t.hp<=h.damage*1.25 && h.hp>t.damage*1.5)continue
      const d=dist(h,t)
      const locked=t.target===h.id && d<=t.range+30
      const cover=!locked && allies.some(a=>a!==h && !building(a) &&
        (a.kind==='creep'||(a.id===t.target && life(a)>.5)) && dist2(a,t)<(t.range-10)**2)
      const canTank=h.hp>t.damage*4 && (t.hp/h.damage<.41*h.hp/t.damage || (backup>1.7 && strength<1))
      const safeDive=s.rules==='classic' ? canTank && life(h)>.65 && strength<.65 &&
        (!locked || (backup>=1 && threats.filter(u=>u.target===h.id).length===1)) :
        canTank || (s.time>=2355 && life(h)>.45)
      if(cover || (!laning(s,h) && safeDive))continue
      unsafe.push(t)
      if(d-t.range<near){hazard=t;near=d-t.range;inside=d<=t.range+38}
    }
  }
  return {allies,enemies,unsafe,near,inside,hazard,melee,closest:Math.sqrt(closest),strength,backup,dest,leader,protect}
}
function risky(p,ctx,clearance=0){
  return ctx.unsafe.some(t=>dist2(p,t)<Math.max(1,t.range+44-clearance)**2)
}

// Stop farming conservatively once ultimates come online. Bound the opening
// even if the lane is starved of XP or uses a custom wave interval.
function laning(s,h){
  return h.bot && h.level<6 && s.time<(s.rules==='fast'?120:240) &&
    s.rules!=='survival' && s.rules!=='training'
}
function laneCover(h,ctx,lane){
  const dir=h.team?-1:1
  return ctx.allies.some(a=>a.kind==='creep' && a.lane===lane &&
    (a.x-h.x)*dir>=-165 && dist2(a,h)<720**2)
}

// Walk behind this lane's leading soldier. Between waves, regroup slightly
// ahead of the outermost friendly tower instead of crossing the empty lane.
function screenWave(s,h,lane,issue,fallBack=false){
  const dir=h.team?-1:1
  let soldier, tower
  for(const u of s.units){
    if(u.team!==h.team || u.lane!==lane || u.hp<=0 || u.spawner)continue
    if(u.kind==='creep' && !u.owner && (!soldier || dir*(u.x-soldier.x)>0))soldier=u
    if(u.kind==='tower' && (!tower || dir*(u.x-tower.x)>0)){
      if(s.rules==='classic' && (u.approach || !lanes[lane].some(p=>dist2(p,u)<725**2)))continue
      tower=u
    }
  }
  const path=lanes[lane]
  const anchor=tower || path[h.team?path.length-1:0]
  const rally={x:anchor.x+dir*270,y:anchor.y}
  const offset=h.range>=400?255:95
  const march=soldier && (soldier.x-rally.x)*dir>offset
  // A short step behind the line keeps the next last hit and shared XP in reach.
  const p=fallBack ? {x:h.x-dir*380,y:h.y}
    : march ? {x:soldier.x-dir*offset,y:soldier.y} : rally
  mark(s,h,fallBack?'yield':march?'screen':'rally')
  if(dist2(h,p)<115**2 || !move(h,p,issue))stop(h,issue)
}

// Estimate one incoming volley. Several attackers warrant yielding ground
// while there is still time to make it to safety.
function assessLane(s,h,ctx,lane,order,job){
  const hp=life(h)
  let foes=0, friends=0, pressure=0, attackers=0, harassed=false
  for(const u of ctx.enemies){
    const d=dist2(h,u)
    if(building(u) || u.invulnerable || d>900**2)continue
    if(u.kind==='hero')foes++
    if(u.target===h.id && d<(u.range+100)**2 && !(u.stun>.3)){
      pressure+=physicalHit(u,h)
      attackers++
      if(u.kind==='hero' && d>(h.range+55)**2)harassed=true
    }
  }
  for(const u of ctx.allies)if(u.kind==='hero' && life(u)>.42 && dist2(h,u)<800**2)friends++
  ctx.order=order
  ctx.defend=order==='defend' || job?.type==='defend'
  ctx.farm=laning(s,h) && !ctx.defend && order!=='attack'
  ctx.cover=laneCover(h,ctx,lane)
  ctx.outnumbered=foes>friends
  ctx.pressure=Math.max(0,pressure-(h.shield||0))
  ctx.exposed=ctx.farm && (attackers>=3 || (ctx.pressure>0 && hp<.55) ||
    (harassed && hp<.76) || (ctx.outnumbered && !ctx.cover && hp<.8))
  ctx.contested=foes>0
  ctx.harassed=harassed
}

function engage(s,h,u,d,ctx,order){
  if(!h.bot || s.rules==='survival' || order==='attack' || ctx.defend)return true
  const hp=life(h), reach=h.range
  const finish=u.hp+(u.shield||0)<=physicalHit(h,u)*2
  const protect=ctx.protect && u.target===ctx.protect.id && dist2(u,ctx.protect)<(u.range+105)**2
  const threatened=u.target===h.id && d<=u.range+70 && !(u.stun>.25)
  const underTower=ctx.allies.some(t=>t.kind==='tower' && !t.spawner && dist2(u,t)<t.range**2)
  // A fleeing hero is no longer a reason to abandon the wave. Recheck on
  // every decision, including focus fire and the middle of a combo.
  if(d>reach && h.breakOffUntil>s.time)return false
  if(ctx.farm){
    if(hp<.43 || ctx.exposed || d>reach+190)return false
    if(ctx.enemies.some(t=>building(t) && t.damage>0 && dist2(u,t)<(t.range+45)**2) && d>reach)return false
    if(ctx.counter===u && (ctx.cover || ctx.ambush))return true
    if(finish && (!ctx.outnumbered || d<=reach))return true
    if(ctx.outnumbered && !underTower)return false
    if(protect || underTower)return true
    if(threatened && d<=reach+55 && (ctx.cover || hp>life(u)+.12))return true
    const trapped=ctx.allies.filter(a=>a.kind==='creep' && a.target===u.id && dist2(a,u)<(a.range+60)**2).length>=2
    return hp>.66 && ctx.cover && d<=reach+85 && (life(u)<.34 || trapped)
  }
  if(ctx.wave40?.harrier===u&&hp>.52&&!ctx.outnumbered&&d<=reach+230)return true
  if(hp<.4 && !finish && !protect)return false
  if(ctx.outnumbered && !finish && !protect && !underTower && d>reach)return false
  if(d>reach+140 && !finish && !protect && !underTower && !threatened && ctx.dest!==u){
    if(hp<.56 || (ctx.strength>ctx.backup+1.35 && life(u)>.55))return false
    if(life(u)>.65 && ctx.enemies.some(v=>v.kind==='creep' && dist2(h,v)<(reach+180)**2))return false
  }
  return true
}

function pick(s,h,ctx,lane,order,plan){
  let target, priority=-Infinity
  const tier=h.difficulty, push=order==='push'||ctx.push
  for(const u of ctx.enemies){
    const fixed=building(u), d=dist(h,u)
    if(d>(fixed?910:810+tier*40) && u!==ctx.siege)continue
    if(u.invulnerable || ctx.leaveForCarry?.has(u.id))continue
    if(s.rules==='classic' && u.kind==='tower' && u.approach>h.range+65)continue
    if(u.judge && s.rules==='classic' && !order && !canFightJudge(h,u,ctx))continue
    if(fixed && u!==ctx.siege && u.kind!=='base' && u.lane!==lane && d>510)continue
    if(u!==ctx.siege && ctx.unsafe.length && risky(u,ctx,Math.max(0,h.range-55)))continue
    let score=38-d/18+(u.id===h.target?8:0)
    if(u.kind==='hero'){
      if(s.rules==='classic' && (u.immuneUntil>s.time || u.liftUntil>s.time))continue
      const finisher=s.rules==='classic' && tier>=3 && !ctx.farm && forecast(s,h,heroes.get(h.code),u,d)
      if(!engage(s,h,u,d,ctx,order) && !(finisher && !ctx.outnumbered &&
          life(h)>.45 && !(h.breakOffUntil>s.time)))continue
      if(finisher)score+=115
      if(ctx.counter===u)score+=ctx.ambush?78:42
      if(h.step31?.target===u.id && h.step31.until>s.time)score+=10
      score+=(push?0:25)+tier*(1-life(u))*14
      if(u.hp+(u.shield||0)<=physicalHit(h,u)*2)score+=ctx.farm?67:38
      if(ctx.farm && u.target===h.id && d<=h.range)score+=31
      if(order==='attack')score+=42
      if(tier>=2){
        if(ctx.protect && u.target===ctx.protect.id)score+=front(h)||role(h)==='support'?92:52
        if(u.stun>.1)score+=13
        if(u.id===ctx.dest?.id)score+=17
        if(u.id===plan.focus && plan.focusUntil>s.time)score+=22
        if(u.id===h.comboTarget && h.comboUntil>s.time)score+=32
      }
    }else if(fixed){
      score+=(u.kind==='base'?50:u.spawner?16:9)+(push?52:0)
      if(ctx.push && u===ctx.dest)score+=55
      if(u===ctx.siege)score+=u.kind==='base'?190:100
      // A healthy defender in fountain range can outheal a sustained duel.
      // With safe access to the keep, hit it instead of chasing that defender.
      if(s.rules==='classic' && h.bot && !order && u.kind==='base' &&
         !ctx.defend && !ctx.judge && life(h)>.5 && h.level>=6 &&
         (d<=h.range+165 || ctx.allies.some(a=>a.kind==='creep' && dist2(a,u)<800**2)))score+=110
      if(u.hp<h.damage*3)score+=42
    }else{
      const hit=physicalHit(h,u)
      const remaining=(u.hp+(u.shield||0))/hit
      if(ctx.farm){
        if(d>h.range+330 && !ctx.cover && u.lane!==lane)continue
        if(ctx.contested && d>h.range+90 && (life(h)<.5 || ctx.harassed || ctx.outnumbered))continue
        if(d>h.range+60 && !ctx.cover && ctx.strength>ctx.backup+1.25)continue
        score+=35+18*(1-life(u))+(d<=h.range?12:0)
      }
      if(ctx.lastHit?.has(u.id))score+=ctx.farm?125:61
      else if(d<=h.range+90 && remaining<=1)score+=ctx.farm?108:36
      else if(ctx.farm && remaining<=2)score+=23
      if(ctx.waitForHit?.has(u.id))score+=52
      if(ctx.judge && u===ctx.dest)score+=80
      if(u.boss || u.siege && s.rules==='survival')score+=32
    }
    score+=prefer40(s,h,ctx,u,d)
    if(order==='attack' && ctx.leader?.target===u.id)score+=85
    if(score>priority){target=u;priority=score}
  }
  if(tier>=3 && target?.kind==='hero' && (!(plan.focusUntil>s.time) || plan.focus===target.id)){
    plan.focus=target.id
    plan.focusUntil=s.time+1.7
  }
  return target
}

// Reserve a short window for the team's opener. Follow up with area damage,
// and stagger stuns instead of wasting a second disable on a stunned target.
function cast(s,h,def,issue,ctx,focus,retreat,plan) {
  if(h.castAt>s.time || h.stun>0 || h.portalAt || h.silenceUntil>s.time)return
  const tier=h.difficulty, hp=life(h), home=bases[h.team]
  const classic=s.rules==='classic'
  if(classic && h.cloakUntil>s.time)return
  const foe=focus && !building(focus) && dist2(h,focus)<=(classic?1680:795)**2 ? focus :
    !ctx.farm && (ctx.enemies.find(v=>!v.invulnerable && v.kind==='hero' && dist2(h,v)<785**2 &&
      (retreat || engage(s,h,v,dist(h,v),ctx,ctx.order))) ||
    ctx.enemies.find(v=>!v.invulnerable && v.kind==='creep' && dist2(h,v)<735**2 &&
      !ctx.leaveForCarry?.has(v.id) && (!classic || !v.judge || canFightJudge(h,v,ctx))))
  const hostile=foe?.kind==='hero', fighting=focus && dist2(h,focus)<800**2
  const danger=ctx.inside || (ctx.melee && ctx.closest<ctx.melee.range+95)
  let best=0, choice, purpose
  function offer(score,index,p,lock=false,reason='spell'){
    if(!p)return
    if(classic && hostile && !retreat && reason==='spell'){
      const rank=h.skillLevels[index], a=classicSkill(s,def.skills[index],rank)
      const lethal=burstDamage(s,h,foe,a,rank)>=foe.hp+(foe.shield||0)
      score+=combatPriority(s,h,foe,a,rank,dist(h,foe),ctx,lethal)
    }
    if(score<=best)return
    choice={type:'cast',index,x:p.x,y:p.y}
    if(lock)choice.target=p.id
    best=score;purpose=reason
  }
  for(let i=0;i<4;i++){
    if(!h.skillLevels[i] || h.cd[i]>0)continue
    const a=classicSkill(s,def.skills[i],h.skillLevels[i]), kind=a.kind, ult=i===3
    if(h.mp<a.cost || kind==='passive')continue
    if(classic){
      if(a.type==='freeze'){
        // Both spells can lock allies. Save Time Freeze for a nearby duel
        // or escape, and avoid trapping a friendly hero in Sobe's field.
        if(!hostile||foe.stun>.35||foe.spawnUntil>s.time)continue
        if(a.selfCast){
          if(dist2(h,foe)<=(h.range+220)**2&&(retreat||!ctx.farm))
            offer(retreat?150:107,i,h,false,retreat?'escape':'spell')
        }else if(dist2(h,foe)<=a.range**2&&!ctx.allies.some(v=>v!==h&&v.kind==='hero'&&dist2(v,foe)<=a.radius**2)){
          offer(retreat?145:105,i,foe,false,retreat?'escape':'spell')
        }
        continue
      }
      if(a.type==='manaShield' && a.toggle && (h.shellUntil>s.time || h.mp<=0))continue
      if(a.type==='immolate' && a.toggle && h.immolate){
        if(retreat || h.mp<h.maxMp*.12 || !ctx.enemies.some(u=>!building(u) && !u.judge &&
          !u.invulnerable && dist2(h,u)<(a.radius+130)**2))offer(32,i,h)
        continue
      }
      if((foe?.judge||ctx.wave40&&foe?.spellImmune39) && ['bolt','stun','slow','aoe'].includes(kind))continue
      if(a.toggle && h.mp<h.maxMp*.25)continue
      if(a.type==='portal'){
        if(h.resting && !atFountain(s,h) && !(h.root>0) && dist2(h,home)>1050**2)offer(186,i,h,false,'escape')
        continue
      }
      if(a.type==='cloak' && !a.allyTarget){
        if(retreat && (danger || ctx.pressure>0))offer(146,i,h,false,'escape')
        else if(hostile && !retreat && dist2(h,foe)<(h.range+230)**2)offer(62,i,h)
        continue
      }
      if((kind==='blink'||kind==='dash') && h.root>0)continue
      if(a.allyTarget){
        for(const v of ctx.allies){
          if(v.kind!=='hero'||v.invulnerable||dist2(h,v)>a.range**2)continue
          const threatened=ctx.enemies.some(u=>u.target===v.id)
          if(!threatened && !(v===h&&(danger||hostile||fighting&&hp<.68)))continue
          if(a.type==='frostArmor' && v.fx25?.frost || a.type==='cloak' && v.cloakUntil>s.time)continue
          if(a.type==='link' && (v.link25?.until>s.time || v.mechanical ||
            !ctx.allies.some(u=>u!==v&&!building(u)&&!u.invulnerable&&!u.mechanical&&!u.judge&&dist2(v,u)<=a.radius**2)))continue
          const score=retreat&&v===h?134:46+(1-life(v))*54+(threatened?24:0)
          offer(score,i,v,true,v===h?'spell':'save')
        }
        continue
      }
      if(!retreat && !hostile && foe && !foe.boss && !ctx.defend && !ctx.push &&
          (kind==='stun'||kind==='slow') && (!a.power || h.mp-a.cost<h.maxMp*.35))continue
      if(a.pause && (hp<.65 || ctx.outnumbered || ctx.inside || !hostile && !foe?.boss && !ctx.siege))continue
      if(a.targetsStructures && a.selfCast && ctx.siege && !retreat &&
          dist2(h,ctx.siege)<=a.radius**2 && !ctx.contested){
        offer(75,i,h)
        continue
      }
      if(a.targetsStructures && kind==='stun' && focus && building(focus) && !retreat &&
          !ctx.contested && dist2(h,focus)<=a.range**2 && h.mp-a.cost>h.maxMp*.27){
        offer(55,i,focus,true)
        continue
      }
    }
    if(ctx.farm && !retreat && !hostile && kind!=='heal' && kind!=='shield'){
      if(!foe || kind==='dash' || kind==='blink' || ult || h.mp-a.cost<h.maxMp*.27)continue
      if(foe.hp+(foe.shield||0)<=physicalHit(h,foe) && dist2(h,foe)<=h.range**2 && h.attackAt<=s.time+.2)continue
      if(a.type==='sacrifice' || (['stomp','clap','wrath','knives','balance'].includes(a.type) &&
        dist2(h,foe)>Math.max(370,a.radius||0)**2))continue
    }
    const power=a.fixedDamage??(a.power*(1+.36*(h.skillLevels[i]-1))+h.level*6)
    const lethal=foe && foe.hp+(foe.shield||0)<=(classic && hostile
      ?burstDamage(s,h,foe,a,h.skillLevels[i]):power*.8)
    if(ult && tier>=2 && hostile && plan.ultTarget===foe.id && plan.ultUntil>s.time &&
        kind!=='heal' && kind!=='shield' && !lethal)continue
    if(ult && tier>=2 && !hostile && !foe?.boss && !building(focus||{}) &&
        kind!=='heal' && kind!=='shield' && kind!=='aoe')continue
    switch(kind){
      case 'heal':
        for(const v of ctx.allies){
          if(v.kind!=='hero' || life(v)>.77 || dist2(h,v)>(classic && !a.selfCast?a.range:785)**2 || (v!==h && tier===0))continue
          if(ult && life(v)>.6)continue
          if(a.selfCast && dist2(h,v)>(a.radius||480)**2)continue
          if(v!==h && a.selfCast && a.type!=='tranquil')continue
          const emergency=classic && tier>=3 && v!==h && life(v)<.35 && ctx.enemies.some(e=>e.target===v.id)
          offer((1-life(v))*162+(v===h?15:tier>=2?25:0)+(life(v)<.35?55:0)+(emergency?92:0),
            i,a.selfCast?h:v,!a.selfCast,v===h?'heal':'save')
        }
        break
      case 'shield':
        if(!(h.shield>0) && (danger || hostile || (fighting && hp<.68)))
          offer(retreat?134:46+(1-hp)*54,i,h)
        break
      case 'buff': case 'aura':
        if(fighting && !retreat && !(h[kind]>0) && !(classic && h.form?.id===a.id && h.form.until>s.time))
          offer(classic && ctx.siege && kind==='buff'?78:hostile?64:41,i,h)
        break
      case 'summon':
        if(fighting && !retreat && !summonBlocked46(s,h,a))offer(classic && ctx.siege?87:63,i,h)
        break
      case 'blink': case 'dash':
        if(retreat && tier>=1 && danger){
          const angle=Math.atan2(home.y-h.y,home.x-h.x)
          const reach=classic?Math.min(720,a.range-1):545
          const p={x:h.x+reach*Math.cos(angle),y:h.y+reach*Math.sin(angle)}
          if(canStand(p.x,p.y) && !risky(p,ctx))offer(126,i,p,false,'escape')
        }else if(!retreat && foe && !ctx.inside && dist2(h,foe)<(classic?a.range:600)**2 &&
            (kind==='dash'||(hostile && h.range<300 && dist2(h,foe)>330**2)) &&
            canStand(foe.x,foe.y) && !risky(foe,ctx) && (tier<2 || ctx.strength<ctx.backup+1.6 || lethal)){
          offer(hostile?62:21,i,foe)
        }
        break
      case 'aoe':
        if(retreat)break
        if(a.selfCast){
          const radius=a.triggerRadius??a.radius
          const near=ctx.enemies.filter(u=>!building(u) && !u.invulnerable &&
            (!ctx.farm || hostile || u.kind!=='hero') && dist2(h,u)<=radius**2 &&
            (!u.judge || canFightJudge(h,u,ctx)))
          if(!near.length || near.some(u=>ctx.leaveForCarry?.has(u.id)))break
          if(classic && tier>=3 && hostile && !near.includes(foe))break
          const champions=near.filter(u=>u.kind==='hero'||u.boss).length
          if(!champions && (ult || near.length<2 && h.mp<h.maxMp*.43))break
          offer(12*near.length+38*champions+(near.includes(foe)?11:0)+(foe?.stun>0?24:0)+(ult?13:0),i,h)
          break
        }
        for(const v of ctx.enemies){
          const reach=classic?Math.min(a.range,a.waveDistance??a.range):780
          if(building(v) || v.invulnerable || dist2(h,v)>reach**2)continue
          if(classic && ((v.judge && !canFightJudge(h,v,ctx)) || ctx.leaveForCarry?.has(v.id)))continue
          if(ctx.farm && !hostile && v.kind==='hero')continue
          const precision=classic && tier>=3
          if(precision && hostile && !covers(a,h,v,foe))continue
          let n=0, heroesHit=0
          for(const u of ctx.enemies)if(!building(u) && !u.invulnerable &&
              (precision||a.waveDistance?covers(a,h,v,u):dist2(v,u)<325**2)){
            if(ctx.farm && !hostile && u.kind==='hero')continue
            n++;if(u.kind==='hero')heroesHit++
          }
          if(ult && !v.boss && !heroesHit && n<4)continue
          if(!heroesHit && n<2 && h.mp<h.maxMp*.43 && tier>=1)continue
          offer(12*n+38*heroesHit+(v===foe?11:0)+(v.stun>0?24:0)+(ult?13:0),i,v)
          if(tier<2)break
        }
        break
      default:{
        const control=kind==='stun'||kind==='slow'
        if(!foe || (ult && !hostile && !foe.boss) || (retreat && !control))break
        if(classic && (dist2(h,foe)>a.range**2 || a.type==='root' && foe.root>.35))break
        if(tier>=1 && !hostile && !foe.boss && h.mp<h.maxMp*.37)break
        if(tier>=2 && control && !lethal && (foe.stun>.28 || (kind==='slow' && foe.slow>.55)))break
        const opener=tier>=2 && hostile && kind==='stun' && !(foe.stun>0)
        offer((hostile?56:17)+(opener?44:control?12:0)+(lethal?34:0)+(ult?15:0),i,foe,true)
      }
    }
  }
  if(!choice || issue(choice))return
  count(s,purpose)
  if(hostile){
    if(h.comboUntil>s.time && h.comboTarget===foe.id && purpose==='spell')count(s,'combo')
    if(purpose==='spell'){
      h.comboTarget=foe.id;h.comboUntil=s.time+2.5
      if(choice.index===3){plan.ultTarget=foe.id;plan.ultUntil=s.time+.85}
    }
  }
}

// Instant skills cannot be dodged after release. Spread out in advance when
// an enemy caster closes on clustered heroes, and sidestep telegraphed areas.
function dodge(s,h,ctx,issue){
  if(h.difficulty<2 || h.dodgeAfter>s.time || ctx.inside)return false
  let from
  for(const e of s.events||[]){
    if(e.team!==h.team && e.impactAt>s.time && e.radius>0 && dist2(e,h)<(e.radius+30)**2){
      from=e;break
    }
  }
  if(!from && h.difficulty>=3 && h.attackAt>s.time+.25){
    const clustered=ctx.allies.find(v=>v!==h && v.kind==='hero' && dist2(h,v)<205**2)
    if(clustered && ctx.enemies.some(v=>v.kind==='hero' && role(v)==='mage' &&
      v.target===clustered.id && dist2(h,v)<775**2))from=clustered
  }
  if(!from)return false
  let dx=h.x-from.x,dy=h.y-from.y
  if(!dx && !dy)dy=h.slot%2?1:-1
  const len=Math.sqrt(dx*dx+dy*dy)
  const p={x:h.x+dx*325/len,y:h.y+dy*325/len}
  if(risky(p,ctx) || !move(h,p,issue))return false
  h.dodgeAfter=s.time+2.7
  h.dodgeUntil=Math.min(s.time+.8,from.impactAt || s.time+.5)
  mark(s,h,'dodge')
  return true
}

// An optional team view constrains every read, including the team planner,
// without changing the authoritative target and command validators.
export function think(s,h,issue,advance,view){
  if(view){
    s.aiTeams??=[{},{}]
    s.botStats??={}
    s={...s,...view,aiTeams:s.aiTeams,botStats:s.botStats}
  }
  const def=heroes.get(h.code)
  if(!def || h.hp<=0 || h.dummy || h.stopUntil41>s.time)return
  const tier=h.difficulty, hp=life(h), home=bases[h.team]
  h.homeLane??=s.lanes.includes(h.lane)?h.lane:s.lanes[0]
  const plan=strategy(s,h.team), job=plan.jobs[h.id]
  prepare(s,h,def,issue,plan)
  if(h.stun>0 || h.portalAt)return
  const directive=s.orders?.[h.team]
  const order=directive?.until>s.time?directive.order:''
  const ctx=scan(s,h,job,order?directive.slot:-1)
  const {leader,melee,closest,dest}=ctx
  const lane=order?(leader && order!=='defend'?closestLane(s,leader):h.homeLane):job?.lane??h.homeLane
  const homeDistance=dist(h,home), healing=atFountain(s,h), atHome=homeDistance<675 || inHeroHome(h)
  assessLane(s,h,ctx,lane,order,job)
  const classic=s.rules==='classic' && h.bot
  ctx.push=classic && !order && job?.type==='push'
  ctx.finish=ctx.push && job.finish
  ctx.judge=classic && !order && job?.type==='judge'
  if(classic)planSiege(s,h,ctx,order)
  if(classic && !order && tier>=2 && !h.temporaryBot){
    ctx.wave40=readWave40(s,h,ctx,plan,lane,heroes)
    const tower=towerReset40(h,ctx)
    if(tower){
      ctx.siege=null
      ctx.inside=true
      ctx.hazard=tower
    }
  }
  const {hazard}=ctx
  const danger=ctx.inside || (melee && closest<melee.range+90)
  let threshold=ctx.farm ? .29+Math.min(.17,ctx.pressure/h.maxHp)+(ctx.outnumbered ? .05 : 0)
    : withdrawal[tier]+(tier>=2 && ctx.strength>ctx.backup+1.4 ? .13 : 0)
  if(classic && tier>=2 && !atHome){
    const reserve=ctx.contested ? .33 : .26
    threshold=Math.max(threshold,Math.min(.56,reserve+ctx.pressure/h.maxHp+(ctx.outnumbered ? .075 : 0)))
    if(ctx.judge && dest && dist2(h,dest)<1050**2)threshold=Math.max(threshold,.48)
  }
  if(!atHome && !order && !ctx.judge)threshold=combatRisk(s,h,ctx,threshold)
  if(h.bot && hp<.15 && !atHome)threshold=Math.max(.15,threshold)
  if(ctx.wave40?.storm && !atHome)
    threshold=Math.max(threshold,Math.min(.8,(500+ctx.pressure-(h.shield||0))/h.maxHp+.14))
  if(hp<threshold || order==='back')h.resting=true
  if(hp>.81 && order!=='back')h.resting=false
  if(h.restockUntil && (atHome || h.restockUntil<=s.time || h.resting || order ||
      ctx.defend || ctx.inside || ctx.contested || !classic || h.temporaryBot))delete h.restockUntil
  if(h.resting || order || ctx.inside || ctx.defend || ctx.exposed)delete h.step31
  if(h.resting){
    mark(s,h,'retreat')
    cast(s,h,def,issue,ctx,melee,true,plan)
    if(healing || (s.rules==='training' && atHome)){
      if(melee && closest<h.range && order!=='back'){
        if(h.target!==melee.id || h.mode!=='attack')issue({type:'attack',target:melee.id})
      }else stop(h,issue)
    }
    else {
      if(homeDistance>1500 && !danger && closest>765 && useScroll(h,issue))return
      move(h,s.rules==='training'?home:recoveryPoint(h.team),issue)
    }
    return
  }
  if(h.restockUntil && move(h,home,issue)){
    mark(s,h,'restock')
    return
  }
  if(ctx.inside){
    if(classic && tier>=3 && !ctx.farm && !order)h.holdSince??=s.time
    mark(s,h,'disengage')
    cast(s,h,def,issue,ctx,melee,true,plan)
    if(move(h,home,issue,480))return
  }
  if(order==='defend' && homeDistance>1350){
    mark(s,h,'defend')
    if(!danger && homeDistance>2700 && closest>765 && useScroll(h,issue))return
    if(move(h,home,issue))return
  }
  if(leader && (order==='follow'||order==='group') && dist2(h,leader)>(order==='follow'?435:760)**2){
    mark(s,h,order)
    if(move(h,leader,issue))return
  }
  if(!order && job?.type==='defend' && dest && dist2(h,dest)>855**2){
    mark(s,h,'defend')
    if(!danger && homeDistance>2700 && dist2(dest,home)<1200**2 && closest>765 && useScroll(h,issue))return
    if(move(h,dest,issue))return
  }
  if(classic && !ctx.siege && shouldRestock(s,h,ctx,plan,job,homeDistance) &&
      startRestock(s,h,plan,issue))return
  if((h.dodgeUntil>s.time && h.mode==='move') ||
      (!h.windup && !(h.root>0 || h.boltUntil>s.time) && dodge(s,h,ctx,issue)))return
  // Never interrupt an ordinary attack to switch targets for a small score change.
  if(classic && h.windup && !order && !ctx.exposed && !ctx.inside &&
      ctx.enemies.some(v=>v.id===h.windup.target && !v.invulnerable))return
  // Close the gap to a retreating teammate before healing. Do not abandon
  // an exposed keep or take a shortcut through an enemy tower.
  if(classic && tier>=3 && !order && !ctx.defend && ctx.protect && !ctx.siege &&
      role(h)==='support' && !h.windup && life(ctx.protect)<.36 && !risky(ctx.protect,ctx)){
    const patient=ctx.protect, d=dist(h,patient)
    const heal=def.skills.find((a,i)=>a.kind==='heal' && !a.selfCast && h.skillLevels[i] && h.cd[i]<=0 &&
      a.type!=='consume' && a.type!=='rest' && classicSkill(s,a,h.skillLevels[i]).cost<=h.mp)
    if(heal){
      const a=classicSkill(s,heal,h.skillLevels[def.skills.indexOf(heal)])
      if(!a.selfCast && d>a.range && d<a.range+365 && move(h,patient,issue)){
        mark(s,h,'rescue')
        return
      }
    }
  }
  if(ctx.judge && dest && !ctx.contested && !hazard){
    const ready=canFightJudge(h,dest,ctx)
    const d=dist(h,dest), side=h.team?1:-1
    if(d>910 || !ready){
      mark(s,h,'judge')
      const rally=ready ? dest : {x:dest.x+side*980,y:dest.y}
      if(dist2(h,rally)<95**2 || !move(h,rally,issue))stop(h,issue)
      return
    }
  }
  if(ctx.push && dest && (!hazard || ctx.finish && ctx.near>205) && !ctx.siege && !ctx.contested &&
      dist2(h,dest)>(ctx.finish?900:1350)**2){
    mark(s,h,'push')
    if((dest.kind==='base' || job.finish) && move(h,dest,issue))return
    advance(lane)
    return
  }
  if(classic && !order && !ctx.defend && !ctx.judge && melee?.judge &&
      closest<950 && !canFightJudge(h,melee,ctx)){
    mark(s,h,'avoidJudge')
    if(!move(h,home,issue,425))stop(h,issue)
    return
  }
  if(ctx.farm && !order && !atHome){
    if(ctx.exposed && !(h.yieldUntil>s.time))h.yieldUntil=s.time+1.35
    if(h.yieldUntil>s.time){
      const pursuer=ctx.enemies.find(u=>u.kind==='hero' && u.target===h.id && dist2(h,u)<780**2)
      if(pursuer || danger)cast(s,h,def,issue,ctx,pursuer||melee,true,plan)
      if(h.tactic!=='yield' || (h.mode!=='move' && ctx.exposed))screenWave(s,h,lane,issue,true)
      else if(h.mode!=='move')stop(h,issue)
      return
    }
  }
  if(!order && job?.type==='gank' && dest && !hazard && dist2(h,dest)>790**2 && ctx.strength<1.25){
    mark(s,h,'gank')
    const side=h.team?-1:1
    // Cut off the path toward the enemy castle instead of following the wave.
    if(move(h,{x:dest.x+side*250,y:dest.y+(h.y>dest.y?165:-165)},issue))return
  }
  if(h.pursuitUntil<=s.time){
    h.breakOffUntil=s.time+3
    delete h.pursuitUntil
  }
  if(classic && !ctx.push && !ctx.judge)classicFarm(s,h,ctx,plan)
  opening(s,h,ctx,plan)
  const focus=pick(s,h,ctx,lane,order,plan)
  if(!atHome&&ctx.wave40){
    const action=tactics40(s,h,ctx,focus,issue)
    if(action){mark(s,h,action);return}
  }
  if(ctx.waitForHit?.has(focus?.id)){
    mark(s,h,'lastHit')
    stop(h,issue)
    return
  }
  if(h.bot && !ctx.defend && order!=='attack' && focus?.kind==='hero' && dist2(h,focus)>h.range**2){
    h.pursuitUntil??=s.time+(ctx.farm ? .95 : 2.6)
  }
  if(!focus || focus.id!==h.step31?.target)delete h.step31
  if(focus){
    const peeling=ctx.protect && focus.kind==='hero' && focus.target===ctx.protect.id
    if((!ctx.lastHit?.has(focus.id) || classic && tier>=3 && ctx.protect && life(ctx.protect)<.3)
        && !(classic && h.windup?.target===focus.id))
      cast(s,h,def,issue,ctx,focus,false,plan)
    if(focus.hp<=0){stop(h,issue);return}
    if(!atHome){
      const motion=footwork(s,h,ctx,focus,def.role,plan,issue)
      if(motion){mark(s,h,motion);return}
    }
    mark(s,h,peeling?'protect':focus===ctx.wave40?.harrier?'protectSiege':
      focus===ctx.wave40?.seer?'focusSeer':focus===ctx.counter?(ctx.ambush?'ambush':'counter'):
      building(focus)?'siege':focus.kind==='hero'?'duel':ctx.judge && focus.judge?'judge':'farm')
    if(ctx.siege===focus)delete h.holdSince
    if(h.mode==='attack' && h.target===focus.id)return
    if(!issue({type:'attack',target:focus.id}))return
  }else if(!ctx.leaveForCarry?.size)cast(s,h,def,issue,ctx,null,false,plan)
  if((leader && order==='follow') || (order==='defend' && homeDistance<=1350)){
    mark(s,h,order);stop(h,issue);return
  }
  if(ctx.farm && !order){
    if(hazard && ctx.near<=188){
      mark(s,h,'hold')
      stop(h,issue)
    }else if(ctx.harassed || (ctx.contested && hp<.5)){
      // Regroup under our own tower instead of repeatedly stepping past it.
      const sheltered=ctx.allies.some(a=>a.kind==='tower' && !a.spawner && dist2(a,h)<430**2)
      if(sheltered && !ctx.harassed){mark(s,h,'hold');stop(h,issue)}
      else screenWave(s,h,lane,issue,true)
    }else screenWave(s,h,lane,issue)
    return
  }
  if(hazard && ctx.near<=188){
    // Let allied creeps take aggro. If a wave never arrives, rotate instead
    // of walking into tower range repeatedly.
    h.holdSince??=s.time
    if(classic && tier>=3 && !order && s.time-h.holdSince>=6 && h.gold>=1500 &&
        homeDistance>1800 && !ctx.contested && closest>900 && !h.temporaryBot &&
        !(plan.returnAt>s.time) && !(h.aiReturnAt>s.time) && startRestock(s,h,plan,issue)){
      delete h.holdSince
      return
    }
    if(s.time-h.holdSince<22 || s.lanes.length===1 || order){
      mark(s,h,'hold');stop(h,issue);return
    }
    h.homeLane=s.lanes[(s.lanes.indexOf(lane)+1)%s.lanes.length]
    delete h.holdSince
    mark(s,h,'rotate');advance(h.homeLane);return
  }
  if(!classic || !hazard)delete h.holdSince
  if(ctx.wave40&&job?.type==='convoy'&&dest&&!ctx.hazard&&!ctx.contested&&!ctx.defend){
    mark(s,h,'convoy')
    if(dist(h,dest)>455&&move(h,dest,issue))return
    if(dest.target){stop(h,issue);return}
  }
  if(!order && job?.type==='escort' && dest && dist2(h,dest)>590**2){
    mark(s,h,'escort')
    if(move(h,dest,issue))return
  }
  if(s.rules==='survival' && !order){
    const anchor=lanes[lane][h.team?lanes[lane].length-2:1]
    mark(s,h,'guard')
    if(dist2(h,anchor)<260**2 || !move(h,anchor,issue))stop(h,issue)
    return
  }
  mark(s,h,order || job?.type || 'lane')
  advance(lane)
}
