// Short movements between attacks. Only visible units and effects from this
// bot's team view are inputs. No access to an opponent's orders or skill timers.
import { clearLine } from './nav.js'
import { physicalHit } from './heroStats19.js'
import { rules } from './heroData19.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const health=u=>u.hp/Math.max(1,u.maxHp)
const hero=u=>u.kind==='hero'
const tower=u=>(u.kind==='tower'||u.kind==='base') && u.damage>0 && u.range>0
const mobile=(s,h)=>!(h.root>0 || h.stun>0 || h.portalAt || h.hexUntil>s.time ||
  h.boltUntil>s.time || h.liftUntil>s.time || h.windup || h.speed<=0)
const speed=h=>Math.min(rules.MaxUnitSpeed,h.speed*(1+(h.fx25?.speed||0))*
  (h.slow>0?1-(h.moveSlow??.45):1)*(h.buff>0?1.17:1)*(1+(h.windSpeed||0)))

// Distance to the entire segment, including its ends. Reject even a short
// backwards step if it cuts through a cliff, a second tower or a marked area.
function clearance(a,b,c){
  const dx=b.x-a.x,dy=b.y-a.y
  const t=Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/(dx*dx+dy*dy||1)))
  return Math.hypot(a.x+dx*t-c.x,a.y+dy*t-c.y)
}
export function safeStep(s,h,p,ctx){
  if(!clearLine(h.x,h.y,p.x,p.y))return false
  for(const t of ctx.enemies){
    if(!tower(t))continue
    const r=t.range+45, start=distance(h,t)
    if(clearance(h,p,t)<Math.min(start,r)-.01 || start<r && distance(p,t)<=start)return false
  }
  return !(s.events||[]).some(e=>e.team!==h.team && e.radius>0 && e.impactAt>s.time &&
    clearance(h,p,e)<e.radius+30)
}

// Estimate only the next volley. Gear, health, shields and nearby allies
// already affect pressure, physicalHit, backup and strength in the planner.
export function combatRisk(s,h,ctx,base){
  if(!h.bot || h.difficulty<1 || !ctx.contested || ctx.siege)return base
  const low=h.difficulty===1
  let risk=0
  for(const v of ctx.enemies){
    if(!hero(v)||v.invulnerable||v.stun>.5||distance(h,v)>v.range+160)continue
    const hit=physicalHit(v,h)
    if(v.target!==h.id)risk+=hit*.5
    if(h.difficulty===4 && h.range<v.range && hit>physicalHit(h,v))risk+=hit*.4
  }
  const margin=(ctx.pressure+Math.max(0,risk-(h.shield||0)))/h.maxHp
  const support=ctx.backup>=ctx.strength+.6 && !ctx.outnumbered
  const defense=h.shield>0 || h.immuneUntil>s.time || h.cloakUntil>s.time
  return Math.max(base,Math.min(.53,(low ? .18:.26)+Math.min(.22,margin)+
    (ctx.outnumbered ? .06:0)-(support||defense ? .05:0)))
}

// Use a visible cast as a brief opportunity, never read the enemy cooldown.
export function opening(s,h,ctx,plan){
  if(plan.trap && (plan.trap.until<=s.time || !ctx.enemies.some(u=>u.id===plan.trap.foe) &&
      !s.units.some(u=>u.id===plan.trap.foe && u.hp>0 && !(u.cloakUntil>s.time))))delete plan.trap
  if(!h.bot || h.difficulty<3 || !ctx.contested || ctx.outnumbered ||
      ctx.order || ctx.defend || ctx.siege || ctx.exposed || health(h)<.48)return
  const available=u=>hero(u) && !u.invulnerable && !(u.immuneUntil>s.time || u.liftUntil>s.time) &&
    distance(h,u)<=h.range+210 && !ctx.enemies.some(t=>tower(t) && distance(t,u)<t.range+55)
  const trap=plan.trap
  if(trap && h.difficulty>=4 && (trap.ally===h.id || trap.bait===h.id)){
    const v=ctx.enemies.find(u=>u.id===trap.foe && available(u))
    const mate=ctx.allies.find(a=>a.id===(h.id===trap.ally?trap.bait:trap.ally) && !a.resting && health(a)>.36)
    if(v && mate && distance(mate,v)<mate.range+270 && distance(v,trap)<trap.start-50){
      ctx.counter=v
      ctx.ambush=true
      return
    }
  }
  for(const e of s.events||[]){
    if(e.team===h.team || e.kind!=='skill' || !(s.time>=e.t && s.time-e.t<1.45) ||
        !(e.index===3 || ['stun','slow','dash','aoe','blink'].includes(e.skill)))continue
    const v=ctx.enemies.find(u=>u.id===e.source && available(u))
    if(v && (!ctx.farm || ctx.cover) && (ctx.backup+.5>=ctx.strength || health(h)>health(v)+.12)){
      ctx.counter=v
      return
    }
  }
}

// Choose a refuge behind the bot, within striking distance of the pursuer.
// An ally must be able to turn and fight, not already be recalling or fleeing.
function refuge(h,v,ctx){
  let best,score=-Infinity
  for(const a of ctx.allies){
    if(a===h || a.vendor || a.worker || a.resting || a.portalAt || a.stun>.4 ||
        health(a)<.42 || (!tower(a)&&!hero(a)&&a.kind!=='creep'))continue
    const d=distance(a,h)
    if(d<95 || d>680 || distance(v,a)<distance(v,h)+55)continue
    if(a.kind==='creep' && !ctx.allies.some(b=>b!==a && b.kind==='creep' && distance(a,b)<265))continue
    const value=(tower(a)?850:hero(a)?690:390)-d*.5
    if(value>score){best=a;score=value}
  }
  return best
}

function choosePoint(s,h,ctx,v,focus,kind,len,radial,anchor){
  const d=distance(h,v),angle=d?Math.atan2(v.y-h.y,v.x-h.x):(h.team?Math.PI:0)
  const side=h.id%2?1:-1
  const start=angle+side*Math.acos(radial)
  const choices=[0,.39,-.39,.78,-.78,1.18,-1.18]
  let best,score=-Infinity
  for(const sign of [1,-1])for(const offset of choices){
    const direction=angle+sign*(start-angle+offset)
    const p={x:h.x+Math.cos(direction)*len,y:h.y+Math.sin(direction)*len}
    const separation=distance(p,v),change=separation-d
    if(radial<-.4 && change<len*.34 || radial>.4 && change> -len*.25)continue
    if(kind==='strafe' && (change< -25 || separation>h.range-8))continue
    if(kind==='orbit' && (separation<75 || separation>h.range+12))continue
    if(!hero(focus) && distance(p,focus)>h.range+24)continue
    if(!safeStep(s,h,p,ctx))continue
    let weight=-Math.abs(offset)*55
    if(anchor)weight+=(distance(h,anchor)-distance(p,anchor))*(kind==='lure'?1.7:.45)
    if(kind==='lure' && distance(p,anchor)>=distance(h,anchor)-30)continue
    for(const u of ctx.enemies){
      if(u===v || !hero(u) || u.stun>.4)continue
      weight-=Math.max(0,Math.min(distance(h,u),u.range+155)-distance(p,u))*1.6
    }
    for(const a of ctx.allies)if(a!==h && hero(a))weight-=Math.max(0,135-distance(p,a))
    if(weight>score){score=weight;best=p}
  }
  return best
}

// Hold one destination per swing. A new order, loss of sight, tower lock,
// imminent attack, or a threatened ally takes precedence at the next decision.
export function footwork(s,h,ctx,focus,role,plan,issue){
  const tier=h.difficulty, hp=health(h), now=s.time, left=h.attackAt-now
  const skip=!h.bot || !tier || !focus || focus.kind==='base' ||
    focus.kind==='tower' || ctx.order || ctx.inside || ctx.siege || ctx.judge || ctx.finish ||
    ctx.lastHit?.has(focus.id) || !mobile(s,h) || h.castAt>now || h.cloakUntil>now ||
    ctx.protect && focus.target===ctx.protect.id && (role==='tank'||role==='fighter')
  const lock=h.step31
  if(lock && (skip || lock.until<=now || lock.target!==focus.id ||
      !ctx.enemies.some(u=>u.id===lock.threat) || ctx.counter || h.mode!=='move' ||
      !h.goal || !safeStep(s,h,h.goal,ctx)))delete h.step31
  if(skip)return
  if(h.step31)return h.step31.kind
  // The accelerated modes do not run Classic's last-hit planner.
  if(s.rules!=='classic' && ctx.enemies.some(u=>u.kind==='creep' &&
      !u.invulnerable && u.hp<=physicalHit(h,u)*2 && distance(h,u)<h.range+130))return
  const ranged=h.range>=375
  const foe=hero(focus)?focus:ctx.enemies.find(u=>hero(u) && !u.invulnerable &&
    distance(h,u)<Math.min(585,h.range+130) && (u.target===h.id || u.range<300))
  const v=foe||ctx.melee
  if(!v || v.stun>.4 || v.root>.45 && v.range<300)return
  const d=distance(h,v)
  if(!foe && (!ranged || v.range>=300 || d>260 || v.judge || tier<2))return
  if(!hero(focus) && (focus.hp+(focus.shield||0)<=physicalHit(h,focus)*1.5 || tier<2))return
  if(ctx.counter && d>h.range*.72 || h.stepAttack31===h.attackAt)return
  const reserve=tier===1 ? .38:tier===2 ? .29:.21
  const budget=Math.min(tier<3?145:225,speed(h)*(left-reserve))
  if(budget<55)return
  const close=d<v.range+125, underFire=ctx.pressure>0 || v.target===h.id && close
  const exposed=ctx.outnumbered || ctx.pressure>h.hp*.11 || hp<.5
  const weak=health(v)<.32 || v.hp+(v.shield||0)<=physicalHit(h,v)*2
  const ally=tier>=3 && foe && refuge(h,v,ctx)
  const bait=ally && v.target===h.id && !weak && !ctx.counter && !ctx.defend && !ctx.outnumbered &&
    hp>.46 && hp<.86 && d<Math.max(325,h.range*.86) && !(h.lureAfter31>now) &&
    !(plan.trap?.until>now) && !ctx.protect && role!=='tank'
  let kind,radial,length=budget
  if(tier===1){
    if(hp>=.53 || !underFire || weak)return
    kind='kite';radial=-1;length=Math.min(110,budget)
  }else if(bait){
    kind='lure';radial=-.93
  }else if(ranged){
    const mage=role==='mage' && h.comboUntil>now
    const keep=h.range*(role==='support' || mage || exposed ? .9:role==='tank' ? .64:.81)
    if(d<keep-30 || v.range<300 && d<h.range*.91 && v.target===h.id){
      kind='kite';radial=-.97
      length=Math.min(budget,Math.max(72,keep-d+(v.target===h.id && v.range<300?85:0)),h.range-d-12)
    }else if(hero(focus) && tier>=2 && d<h.range-15 && (underFire || v.range>=300) && !weak){
      kind='strafe';radial=.08;length=Math.min(budget,125)
    }else if(hero(focus) && tier>=3 && d>h.range*.91 && d<h.range+105 &&
        !ctx.farm && !exposed && (weak || ctx.counter || hp>.75 && v.range>=375)){
      kind='press';radial=.88;length=Math.min(budget,d-h.range*.77)
    }else return
  }else{
    if(!hero(focus) || d>h.range+55 || weak || ctx.protect && role==='tank')return
    if(exposed && underFire && (role!=='tank' || hp<.52 || ctx.outnumbered)){
      kind='kite';radial=-.98;length=Math.min(budget,130,speed(h)*(left-.25)*.52)
    }else if(tier>=3 && hp>.54 && !ctx.outnumbered && !ctx.farm && d>=90 &&
        (role==='assassin'||role==='fighter'||role==='tank' && !underFire)){
      kind='orbit';radial=.38;length=Math.min(budget,h.range*.62)
    }else return
  }
  if(length<54)return
  const p=choosePoint(s,h,ctx,v,focus,kind,length,radial,ally)
  if(!p || issue({type:'move',...p}))return
  h.stepAttack31=h.attackAt
  h.step31={kind,target:focus.id,threat:v.id,until:Math.min(h.attackAt-.13,now+length/speed(h)+.17)}
  if(kind==='lure'){
    h.lureAfter31=now+7
    if(tier===4 && hero(ally) && ally.bot && ally.difficulty===4){
      plan.trap={foe:v.id,bait:h.id,ally:ally.id,x:p.x,y:p.y,start:distance(p,v),until:now+1.9}
    }
  }
  return kind
}
