// Bot decisions are part of the simulation. Persist only IDs, counters and timestamps.
// All damage, movement and purchases pass through the human command validators.
import { HEROES } from './data.js'
import { BASES, LANES, BOUNDS, walkable } from './world.js'
import { shopBot } from './equipment.js'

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

function prepare(s,h,def,issue,build){
  if(h.points>0 && h.aiUpgradeLevel!==h.level){
    const order=[0,1,2].sort((a,b)=>(skillWeight[def.skills[b].kind]||1)-(skillWeight[def.skills[a].kind]||1))
    for(const index of [3,...order]){
      while(h.points>0){
        const rank=h.skillLevels[index]
        if(index===3 ? rank>=3 || h.level<6+rank*5 : rank>=4 || h.level<1+rank*2)break
        if(issue({type:'upgrade',index}) || h.skillLevels[index]===rank)break
      }
    }
    h.aiUpgradeLevel=h.level
  }
  if(h.aiShopAt>s.time)return
  h.aiShopAt=s.time+(h.difficulty>=3 ? .6 : 1.2)
  if(build && h.aiBuild!==build){h.aiBuild=build;if(build!==def.role)count(s,'counterBuild')}
  shopBot(s,h,a=>{
    const error=issue(a)
    if(!error)count(s,a.type)
    return error
  },build)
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
        if(u.bot||u.auto)mine.push(u)
      } else if(u.kind==='creep' && u.hp>0)creeps[u.lane]++
      continue
    }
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
    if(!h.resting && !(h.recall>0) && (h.difficulty>=2 || s.rules==='survival'))idle.push(h)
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
        if(h.difficulty<3 || life(h)<.6 || h.homeLane===lane || h.lane===lane ||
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
    plan.jobs[h.id]={type:'rotate',lane:exposed}
  }
  for(const h of available){
    if(plan.jobs[h.id] || h.difficulty<3)continue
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
  if(h.difficulty>0){
    for(const t of threats){
      if(t.hp<=h.damage*1.25 && h.hp>t.damage*1.5)continue
      const d=dist(h,t)
      const locked=t.target===h.id && d<=t.range+30
      const cover=!locked && allies.some(a=>a!==h && !building(a) &&
        (a.kind==='creep'||(a.id===t.target && life(a)>.5)) && dist2(a,t)<(t.range-10)**2)
      const canTank=h.hp>t.damage*4 && (t.hp/h.damage<.41*h.hp/t.damage || (backup>1.7 && strength<1))
      if(cover || canTank || (s.time>=2355 && life(h)>.45))continue
      unsafe.push(t)
      if(d-t.range<near){hazard=t;near=d-t.range;inside=d<=t.range+38}
    }
  }
  return {allies,enemies,unsafe,near,inside,hazard,melee,closest:Math.sqrt(closest),strength,backup,dest,leader,protect}
}
function risky(p,ctx,clearance=0){
  return ctx.unsafe.some(t=>dist2(p,t)<Math.max(1,t.range+44-clearance)**2)
}

function pick(s,h,ctx,lane,order,plan){
  let target, priority=-Infinity
  const tier=h.difficulty, push=order==='push'
  for(const u of ctx.enemies){
    const fixed=building(u), d=dist(h,u)
    if(d>(fixed?910:810+tier*40))continue
    if(u.invulnerable)continue
    if(fixed && u.kind!=='base' && u.lane!==lane && d>510)continue
    if(ctx.unsafe.length && risky(u,ctx,Math.max(0,h.range-55)))continue
    let score=38-d/18+(u.id===h.target?8:0)
    if(u.kind==='hero'){
      score+=(push?0:25)+tier*(1-life(u))*14
      if(u.hp+(u.shield||0)<h.damage*1.65)score+=38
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
      if(u.hp<h.damage*3)score+=42
    }else{
      if(tier>0 && d<=h.range+90 && u.hp<=h.damage*.95)score+=30
      if(u.boss || u.siege && s.rules==='survival')score+=32
    }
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
  if(h.castAt>s.time || h.stun>0 || h.recall>0 || h.silenceUntil>s.time)return
  const tier=h.difficulty, hp=life(h), home=bases[h.team]
  const foe=focus && !building(focus) && dist2(h,focus)<=795**2 ? focus :
    ctx.enemies.find(v=>!v.invulnerable && v.kind==='hero' && dist2(h,v)<785**2) ||
    ctx.enemies.find(v=>!v.invulnerable && v.kind==='creep' && dist2(h,v)<735**2)
  const hostile=foe?.kind==='hero', fighting=focus && dist2(h,focus)<800**2
  const danger=ctx.inside || (ctx.melee && ctx.closest<ctx.melee.range+95)
  let best=0, choice, purpose
  function offer(score,index,p,lock=false,reason='spell'){
    if(score<=best || !p)return
    choice={type:'cast',index,x:p.x,y:p.y}
    if(lock)choice.target=p.id
    best=score;purpose=reason
  }
  for(let i=0;i<4;i++){
    const a=def.skills[i], kind=a.kind, ult=i===3
    if(!h.skillLevels[i] || h.cd[i]>0 || h.mp<a.cost || kind==='passive')continue
    const power=a.power*(1+.36*(h.skillLevels[i]-1))+h.level*6
    const lethal=foe && foe.hp+(foe.shield||0)<=power*.8
    if(ult && tier>=2 && hostile && plan.ultTarget===foe.id && plan.ultUntil>s.time &&
        kind!=='heal' && kind!=='shield' && !lethal)continue
    if(ult && tier>=2 && !hostile && !foe?.boss && !building(focus||{}) &&
        kind!=='heal' && kind!=='shield' && kind!=='aoe')continue
    switch(kind){
      case 'heal':
        for(const v of ctx.allies){
          if(v.kind!=='hero' || life(v)>.77 || dist2(h,v)>785**2 || (v!==h && tier===0))continue
          if(ult && life(v)>.6)continue
          offer((1-life(v))*162+(v===h?15:tier>=2?25:0)+(life(v)<.35?55:0),i,v,true,v===h?'heal':'save')
        }
        break
      case 'shield':
        if(!(h.shield>0) && (danger || hostile || (fighting && hp<.68)))
          offer(retreat?134:46+(1-hp)*54,i,h)
        break
      case 'buff': case 'aura':
        if(fighting && !retreat && !(h[kind]>0))offer(hostile?64:41,i,h)
        break
      case 'summon':
        if(fighting && !retreat)offer(63,i,h)
        break
      case 'blink': case 'dash':
        if(retreat && tier>=1 && danger){
          const a=Math.atan2(home.y-h.y,home.x-h.x)
          const p={x:h.x+545*Math.cos(a),y:h.y+545*Math.sin(a)}
          if(canStand(p.x,p.y) && !risky(p,ctx))offer(126,i,p,false,'escape')
        }else if(!retreat && foe && !ctx.inside && dist2(h,foe)<600**2 &&
            (kind==='dash'||(hostile && h.range<300 && dist2(h,foe)>330**2)) &&
            canStand(foe.x,foe.y) && !risky(foe,ctx) && (tier<2 || ctx.strength<ctx.backup+1.6 || lethal)){
          offer(hostile?62:21,i,foe)
        }
        break
      case 'aoe':
        if(retreat)break
        for(const v of ctx.enemies){
          if(building(v) || v.invulnerable || dist2(h,v)>780**2)continue
          let n=0, heroesHit=0
          for(const u of ctx.enemies)if(!building(u) && dist2(v,u)<325**2){n++;if(u.kind==='hero')heroesHit++}
          if(ult && !v.boss && !heroesHit && n<4)continue
          if(!heroesHit && n<2 && h.mp<h.maxMp*.43 && tier>=1)continue
          offer(12*n+38*heroesHit+(v===foe?11:0)+(v.stun>0?24:0)+(ult?13:0),i,v)
          if(tier<2)break
        }
        break
      default:{
        const control=kind==='stun'||kind==='slow'
        if(!foe || (ult && !hostile && !foe.boss) || (retreat && !control))break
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

export function think(s,h,issue,advance){
  const def=heroes.get(h.code)
  if(!def || h.hp<=0 || h.dummy)return
  const tier=h.difficulty, hp=life(h), home=bases[h.team]
  h.homeLane??=s.lanes.includes(h.lane)?h.lane:s.lanes[0]
  const plan=strategy(s,h.team), job=plan.jobs[h.id]
  prepare(s,h,def,issue,plan.builds[h.id])
  if(h.stun>0 || h.recall>0 || h.mode==='recall')return
  const directive=s.orders?.[h.team]
  const order=directive?.until>s.time?directive.order:''
  const ctx=scan(s,h,job,order?directive.slot:-1)
  const {leader,melee,closest,dest,hazard}=ctx
  const lane=order?(leader && order!=='defend'?closestLane(s,leader):h.homeLane):job?.lane??h.homeLane
  const homeDistance=dist(h,home), atHome=homeDistance<675
  const danger=ctx.inside || (melee && closest<melee.range+90)
  const threshold=withdrawal[tier]+(tier>=2 && ctx.strength>ctx.backup+1.4 ? .13 : 0)
  if(hp<threshold || order==='back')h.resting=true
  if(hp>.81 && order!=='back')h.resting=false
  if(h.resting){
    mark(s,h,'retreat')
    cast(s,h,def,issue,ctx,melee,true,plan)
    if(atHome){
      if(melee && closest<h.range && order!=='back'){
        if(h.target!==melee.id || h.mode!=='attack')issue({type:'attack',target:melee.id})
      }else stop(h,issue)
    }
    else if(homeDistance>1500 && !danger && closest>765)issue({type:'recall'})
    else if(!move(h,home,issue))issue({type:'recall'})
    return
  }
  if(ctx.inside){
    mark(s,h,'disengage')
    cast(s,h,def,issue,ctx,melee,true,plan)
    if(move(h,home,issue,480))return
  }
  if(order==='defend' && homeDistance>1350){
    mark(s,h,'defend')
    if(move(h,home,issue))return
  }
  if(leader && (order==='follow'||order==='group') && dist2(h,leader)>(order==='follow'?435:760)**2){
    mark(s,h,order)
    if(move(h,leader,issue))return
  }
  if(!order && job?.type==='defend' && dest && dist2(h,dest)>855**2){
    mark(s,h,'defend')
    // A safe three-second recall beats a long walk to an exposed castle.
    if(!danger && homeDistance>2700 && dist2(dest,home)<1200**2 && closest>765) {
      if(!issue({type:'recall'}))return
    }
    if(move(h,dest,issue))return
  }
  if((h.dodgeUntil>s.time && h.mode==='move') || dodge(s,h,ctx,issue))return
  if(!order && job?.type==='gank' && dest && !hazard && dist2(h,dest)>790**2 && ctx.strength<1.25){
    mark(s,h,'gank')
    const side=h.team?-1:1
    // Cut off the path toward the enemy castle instead of following the wave.
    if(move(h,{x:dest.x+side*250,y:dest.y+(h.y>dest.y?165:-165)},issue))return
  }
  const focus=pick(s,h,ctx,lane,order,plan)
  if(focus){
    const peeling=ctx.protect && focus.kind==='hero' && focus.target===ctx.protect.id
    mark(s,h,peeling?'protect':building(focus)?'siege':focus.kind==='hero'?'duel':'farm')
    cast(s,h,def,issue,ctx,focus,false,plan)
    if(focus.hp<=0)return
    if(tier>=2 && h.range>=425 && melee && melee.range<285 && closest<245 &&
       h.attackAt>s.time+.24 && !(melee.stun>.1) && !atHome && !ctx.inside &&
       (life(h)<.7 || tier>=3)){
      const away={x:h.x+(h.x-melee.x)*2,y:h.y+(h.y-melee.y)*2}
      if(!risky(away,ctx) && move(h,away,issue,205)){mark(s,h,'kite');return}
    }
    if(h.mode==='attack' && h.target===focus.id)return
    if(!issue({type:'attack',target:focus.id}))return
  }else cast(s,h,def,issue,ctx,null,false,plan)
  if((leader && order==='follow') || (order==='defend' && homeDistance<=1350)){
    mark(s,h,order);stop(h,issue);return
  }
  if(hazard && ctx.near<=188){
    // Let allied creeps take aggro. If a wave never arrives, rotate instead
    // of walking into tower range repeatedly.
    h.holdSince??=s.time
    if(s.time-h.holdSince<22 || s.lanes.length===1 || order){
      mark(s,h,'hold');stop(h,issue);return
    }
    h.homeLane=s.lanes[(s.lanes.indexOf(lane)+1)%s.lanes.length]
    delete h.holdSince
    mark(s,h,'rotate');advance(h.homeLane);return
  }
  delete h.holdSince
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
