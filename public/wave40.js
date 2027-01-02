// Tactical layer for Classic bots. The caller supplies a team-filtered view.
// Only serializable event observations persist, separate from network unit data.
import {spells39 as spells} from './creepData39.js'
import {classicSkill} from './classicSkill19.js'
import {physicalHit} from './heroStats19.js'
import {safeStep} from './footwork31.js'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const hp=u=>u.hp/Math.max(1,u.maxHp)
const code=u=>u.mapCode||u.code
const soldier=u=>u.kind==='creep'&&!u.worker&&!u.vendor&&!u.scout30&&!u.invulnerable
const siege=u=>soldier(u)&&(u.siege||u.boss||u.commander)
const hero=u=>u.kind==='hero'
const controls=new Set(['ACtb','ACtc','Awrg','A044','A042','AEer','Aslo','ACen','Awrs','Awrh','ANrf','AChv'])
const key=(id,skill)=>id+'/'+skill

export function observe40(s,plan,heroes,team){
  const seen=plan.observed40??={}
  if(plan.observedAt40===s.time)return seen
  plan.observedAt40=s.time
  for(const k of Object.keys(seen))if(seen[k]<=s.time)delete seen[k]
  for(const e of s.events||[]){
    if(e.kind!=='skill'||e.team===team||!e.source||e.passive||e.pulse||e.t>s.time)continue
    const id=key(e.source,e.skillId)
    if(seen[id])continue
    let cd=controls.has(e.skillId)?spells[e.skillId]?.cd:0
    if(Number.isInteger(e.index)&&['stun','slow','dash','blink','aoe'].includes(e.skill)){
      const u=s.units.find(a=>a.id===e.source&&hero(a)&&a.team!==team)
      const spell=u&&heroes.get(u.code)?.skills[e.index]
      if(spell?.id===e.skillId)cd=classicSkill(s,spell,e.rank||1).cd
    }
    // Old events in a quiet lane do not extend the estimate.
    if(cd>0&&e.t+cd>s.time)seen[id]=e.t+cd
  }
  return seen
}

export function wavePlan40(s,team,idle,plan){
  // Reserve a single escort for a real push. Castle defence and Judge take precedence.
  let best,score=0
  if(s.time<125||s.judgeId)return
  const guards=idle.filter(h=>h.difficulty>=3&&h.bot&&!h.temporaryBot&&!plan.jobs[h.id]&&hp(h)>.56)
  if(!guards.length)return
  for(const a of s.units){
    if(a.team!==team||a.hp<=0||!siege(a)||a.owner||a.mode==='stop')continue
    const active=a.target&&s.units.some(u=>u.id===a.target&&u.hp>0&&dist(a,u)<1450)
    if(!active&&a.x*(team?-1:1)<-1300)continue
    for(const h of guards){
      const d=dist(h,a)
      if(d>2400||h.level<5)continue
      const value=(active?3:1)+(a.boss?1:0)+(a.id===plan.escort40?.to&&plan.escort40.until>s.time?1:0)-d/1500
      if(value>score){score=value;best={h,a}}
    }
  }
  if(!best)return
  const {h,a}=best
  plan.escort40={to:a.id,until:s.time+4}
  plan.jobs[h.id]={type:'convoy',lane:a.lane,to:a.id}
}

export function readWave40(s,h,ctx,plan,lane,heroes){
  const time=s.time,dir=h.team?-1:1
  const seen=observe40(s,plan,heroes,h.team)
  const wave=ctx.allies.filter(a=>soldier(a)&&a.lane===lane&&dist(h,a)<1150)
  const enemies=ctx.enemies.filter(a=>soldier(a)&&dist(h,a)<1050)
  const golems=[],seers=[]
  let judge,guard,harrier,pursuer
  let best=Infinity
  for(const a of wave)if(siege(a)&&(!guard||dist(h,a)<dist(h,guard)))guard=a
  for(const v of ctx.enemies){
    if(v.invulnerable||dist(h,v)>1150)continue
    if(code(v)==='n00U'&&v.stun<=.25&&!(v.silenceUntil>time)&&
        !(seen[key(v.id,'ACtb')]>time)&&!(v.mp<spells.ACtb.cost))golems.push(v)
    if(code(v)==='n00W'&&dist(h,v)<920)seers.push(v)
    if(v.judge)judge=v
    if(guard&&v.target===guard.id&&dist(guard,v)<v.range+120&&dist(h,v)<880&&
        (!harrier||hero(v)&&!hero(harrier)||hero(v)===hero(harrier)&&dist(h,v)<dist(h,harrier)))harrier=v
    if(hero(v)&&h.difficulty>=3&&dist(h,v)<840){
      const abilities=heroes.get(v.code)?.skills||[]
      if(abilities.some(a=>a.kind==='stun'&&seen[key(v.id,a.id)]>time+1.1)&&
          dist(h,v)<best){best=dist(h,v);pursuer=v}
    }
  }
  const front=wave.filter(a=>!siege(a)&&!a.owner&&(a.x-h.x)*dir>=-105)
    .sort((a,b)=>dir*(b.x-a.x)||a.id-b.id)
  const tank=front.find(a=>{
    const fire=ctx.enemies.filter(v=>v.target===a.id&&dist(a,v)<=v.range+80)
    return !fire.length||a.hp+(a.shield||0)>fire.reduce((sum,v)=>sum+physicalHit(v,a),0)
  })
  const focused=plan.seer40
  let seer=seers.find(v=>v.id===focused?.id&&focused.until>time)
  if(!seer&&seers.length){
    const cost=v=>hp(v)*530+dist(h,v)*.5-(seen[key(v.id,'AChv')]>time?0:80)
    seer=seers.sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0]
    plan.seer40={id:seer.id,until:time+2.8}
  }
  const storm=s.skyTear&&s.skyTear.expires>time&&s.skyTear.castAt-time<=4&&
    s.skyTear.castAt<s.skyTear.expires&&dist(h,s.skyTear)<=spells.A030.area
  return {wave,enemies,front,tank,dir,guard,harrier,pursuer,seen,seer,golems,judge,storm}
}

export function prefer40(s,h,ctx,u,d){
  const w=ctx.wave40
  if(!w)return 0
  if(ctx.defend)return u===ctx.dest?68:0
  if(u.kind==='base'&&d<=h.range+165&&!ctx.outnumbered&&hp(h)>.48)return 210
  if(u.spawner&&s.time>=2355&&w.wave.length&&d<=h.range+225)return 85
  if(u===w.harrier&&hp(h)>.48&&!ctx.outnumbered)return 80
  if(u===w.seer)return 89
  if(u===w.pursuer&&!ctx.farm&&!ctx.outnumbered&&hp(h)>.55&&d<h.range+170)return 34
  if(code(u)==='n00U'&&!w.golems.includes(u)&&d<h.range+125)return 32
  if(ctx.farm&&soldier(u)&&u.lane===h.homeLane&&d<=h.range+215&&
      u.hp+(u.shield||0)<=physicalHit(h,u)*1.65)return 36
  return 0
}

// Take only a short, traversable step. Refuse a path through other towers or marked impacts.
function stepAway(s,h,ctx,v,amount,issue,side=0){
  const rad=Math.atan2(h.y-v.y,h.x-v.x)
  const sign=h.slot%2?1:-1
  for(const offset of [side,-side,0,.42*sign,-.42*sign,.85*sign,-.85*sign]){
    const x=h.x+Math.cos(rad+offset)*amount,y=h.y+Math.sin(rad+offset)*amount
    if(!safeStep(s,h,{x,y},ctx))continue
    if(h.mode==='move'&&h.goal&&dist(h.goal,{x,y})<65)return true
    if(!issue({type:'move',x,y}))return true
  }
  return false
}

// A tower's current target matters more than a fresh wave entering its circle.
export function towerReset40(h,ctx){
  if(ctx.defend||ctx.finish&&ctx.dest?.kind==='base'&&hp(h)>.7)return
  return ctx.enemies.find(t=>t.kind==='tower'&&t.damage>0&&t.target===h.id&&
    t.hp>h.damage*2&&dist(h,t)<=t.range+20&&
    (hp(h)<.66||h.hp<t.damage*6||ctx.contested||ctx.wave40.wave.some(a=>dist(a,t)<t.range)))
}

export function tactics40(s,h,ctx,focus,issue){
  const w=ctx.wave40,time=s.time
  if(!w||h.windup||h.root>0||h.boltUntil>time||h.castAt>time||h.hexUntil>time||
      h.portalAt||h.cloakUntil>time||ctx.defend||ctx.siege||ctx.ambush||ctx.finish)return
  const ranged=h.range>=375,d=focus?dist(h,focus):Infinity
  const peel=ctx.protect&&focus?.target===ctx.protect.id
  if(peel||ctx.lastHit?.has(focus?.id)||focus&&d<=h.range&&
      focus.hp+(focus.shield||0)<=physicalHit(h,focus))return
  const danger=w.golems.filter(v=>dist(h,v)<spells.ACtb.range+115)
    .sort((a,b)=>dist(h,a)-dist(h,b))[0]
  if(danger&&!(h.magicUntil>time)&&!ctx.judge){
    const close=dist(h,danger)
    const cover=w.wave.some(a=>dist(a,danger)<close-40)
    // A bounded pause lets the wave catch a bolt. Do not stall a lone defender forever.
    if(!h.pause40||h.pause40.id!==danger.id||time>=h.pause40.until+5)
      h.pause40={id:danger.id,until:time+1.45}
    if((cover||w.golems.length>1||hp(h)<.65)&&h.pause40.until>time){
      if(close>spells.ACtb.range+45){
        if(h.mode!=='stop')issue({type:'stop'})
        return 'waitBolt'
      }
      if(stepAway(s,h,ctx,danger,Math.min(295,875-close),issue))return 'waitBolt'
    }
  }
  if(!focus)return
  const left=h.attackAt-time
  if(ranged&&w.judge&&dist(h,w.judge)<1000&&left>.5&&
      !(w.seen[key(w.judge.id,'A044')]>time+.45)&&h.stepAttack31!==h.attackAt){
    const mate=ctx.allies.find(a=>a!==h&&(hero(a)||soldier(a))&&dist(a,h)<300&&dist(a,w.judge)<800)
    if(mate&&stepAway(s,h,ctx,mate,Math.min(175,(left-.26)*h.speed),issue)){
      h.stepAttack31=h.attackAt
      return 'spreadJudge'
    }
  }
  if(!soldier(focus)||focus.judge||ctx.push||focus===w.harrier||focus===w.seer)return
  // Wait for contact behind our own vanguard, with an exception for an imminent kill.
  if(ctx.farm&&w.tank&&d>h.range+30&&d<1000&&focus.hp>physicalHit(h,focus)*1.65&&
      !focus.target&&!w.tank.target&&dist(w.tank,focus)>Math.max(w.tank.range,focus.range)+55&&
      dist(h,w.tank)<(ranged?340:215)&&!ctx.pressure){
    if(h.mode!=='stop')issue({type:'stop'})
    return 'waitWave'
  }
  if(!w.tank&&w.front.length&&ctx.contested&&w.enemies.length>=2&&
      !ctx.counter&&!ctx.protect&&dist(h,w.front[0])<415&&hp(h)<.78&&
      stepAway(s,h,ctx,focus,240,issue))return 'saveWave'
  // Step in recovery only, once per swing. Preserve a reserved last hit.
  if(left<=.48||h.stepAttack31===h.attackAt||ctx.waitForHit?.size||ctx.lastHit?.size||
      ctx.protect||h.step31||d>h.range+20||!w.tank||!ctx.contested&&w.enemies.length<2)return
  const keep=ranged?h.range*.91:Math.min(335,h.range+140)
  const budget=Math.min(165,keep-d,(left-.26)*h.speed)
  if(budget<55||!ranged&&(!ctx.contested||hp(h)>.78&&ctx.pressure===0))return
  if(stepAway(s,h,ctx,focus,budget,issue,.28)){
    h.stepAttack31=h.attackAt
    h.step31={target:focus.id,threat:focus.id,kind:'waveStep',until:Math.min(h.attackAt-.12,time+budget/h.speed+.1)}
    return 'waveStep'
  }
}
