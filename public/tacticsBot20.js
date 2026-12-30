import { classicSkill } from './classicSkill19.js'
import { classicDamageFactor } from './events19.js'
import { physicalHit } from './heroStats19.js'
import { classicHitDelay } from './classicAttack19.js'
import { BASES } from './world.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const life=u=>u.hp/Math.max(1,u.maxHp)
const building=u=>u.kind==='tower'||u.kind==='base'
const immune=(s,u)=>u.immuneUntil>s.time||u.liftUntil>s.time||u.spawnUntil>s.time
const fixedReach=(h,t)=>h.range+(t.kind==='base'?165:65)
const nearFountain=u=>u.team<2 && Math.hypot(u.x-BASES[u.team][0],u.y-BASES[u.team][1])<765
const controls=new Set(['hammer','shard','stomp','impale','net','freeze','hex','sleep','cyclone','trap'])
const lines=new Set(['wave','fork','impale','swarm','breath'])
const cones=new Set(['fork','swarm','breath'])

// Immediate, visible damage only. Never roll passives, credit every pulse of
// an area spell, or count unspent mana twice when evaluating a two-cast kill.
export function burstDamage(s,h,u,a,rank){
  if(immune(s,u)||u.magicUntil>s.time||u.invulnerable)return 0
  const type=a.type
  const n=a.fixedDamage??Math.round((a.power||0)*(1+.45*(rank-1))+(h.level-1)*4+(h.int||0)*.45)
  let damage=0
  switch(type){
    case 'hammer': case 'wave': case 'impale': case 'knives': case 'breath':
    case 'stomp': case 'swarm': case 'clap': case 'wrath': case 'fireline':
    case 'soul': case 'coil': case 'blackarrow': case 'doom': case 'chill':
    case 'ambush': case 'leap': case 'fury': case 'balance': case 'fate':
      damage=n;break
    case 'shard': damage=25*h.level;break
    case 'root': damage=a.damagePerSecond||0;break
    case 'hex': damage=a.fixedDamage||0;break
    case 'flame': damage=n+h.damage*.6;break
    case 'death': damage=a.fixedDamage??(n+225*rank);break
    case 'burnMana': case 'manaBlast': damage=Math.min(u.mp||0,n)+(a.fixedDamage==null?n*.3:0);break
    case 'burn': case 'venom': case 'trap': damage=n*.65;break
    case 'oxidize': damage=n*.65+.12*(u.maxHp-u.hp);break
    case 'frost': case 'nova': case 'radial': case 'chain': case 'fork': damage=n*.8;break
  }
  const hit=damage*classicDamageFactor(h,u,true)*(1+(u.fx25?.taken||0))
  const shieldLimit=s.rules==='classic'?hit:hit*.65
  return Math.max(0,Math.round(hit-(u.shellUntil>s.time?Math.min(shieldLimit,(u.mp||0)*(u.absorption||1)):0)))
}

export function forecast(s,h,def,u,d){
  if(immune(s,u)||u.invulnerable)return false
  const required=u.hp+(u.shield||0)+Math.max(0,u.hpRegen||0)+(nearFountain(u)?u.maxHp*.16:0)
  const hit=d<=h.range && classicHitDelay(s,h,u)<1.05 ? physicalHit(h,u)*classicDamageFactor(h,u) : 0
  let best=hit
  if(h.castAt<=s.time+.4 && !(h.silenceUntil>s.time)){
    const ready=[]
    for(let i=0;i<4;i++){
      const rank=h.skillLevels[i]
      if(!rank || h.cd[i]>0)continue
      const a=classicSkill(s,def.skills[i],rank)
      if(a.cost>h.mp || d>(a.selfCast?a.radius:a.range) || (a.waveDistance!=null && d>a.waveDistance) || a.kind==='dash' && h.root>0)continue
      const damage=burstDamage(s,h,u,a,rank)
      if(!damage)continue
      best=Math.max(best,damage+hit)
      for(const prior of ready)if(prior.cost+a.cost<=h.mp)best=Math.max(best,prior.damage+damage+hit)
      ready.push({damage,cost:a.cost})
    }
  }
  return best>=required
}

function incomingControl(s,h,u){
  return s.bolts?.some(b=>b.target===u.id && b.seconds>0 && b.at>=s.time &&
    (u.deaths||0)===b.deaths && s.units.some(v=>v.team===h.team&&v.id===b.source))
}

// Follow the actual skill kit. This also covers heroes with the same skill in
// different slots and ranks. The score feeds the normal, validated cast order.
export function combatPriority(s,h,u,a,rank,d,ctx,lethal){
  if(!u || u.kind!=='hero' || ctx.farm || h.difficulty<3)return 0
  const type=a.type
  if(['heal','shield','aura','summon','buff','blink'].includes(a.kind))return 0
  if(immune(s,u)||u.magicUntil>s.time)return -Infinity
  const stun=controls.has(type)
  if(stun&&!lethal&&(u.stun>.32 || incomingControl(s,h,u)))return -Infinity
  if(type==='root'&&u.root>.32 || type==='silence'&&u.silenceUntil>s.time+.35)return -Infinity
  if(type==='burnMana' && !(u.mp>0) && a.fixedDamage!=null)return -Infinity
  if(type==='sacrifice' && life(h)<.6)return -Infinity
  if(lethal)return 114
  // Haze doubles Breath's burn duration. Prevent a fresh stun from landing
  // while an ally's hammer is still in flight. Save single-target damage
  // for the stunned/rooted victim, even beside a larger wave of creeps.
  if(type==='haze' && !(u.hazeUntil>s.time))return 64
  if(type==='breath' && u.hazeUntil>s.time)return 75
  if(type==='silence' && u.mp>50)return 58
  if(type==='root' && d>h.range && !u.stun)return 42
  if(stun && a.kind==='aoe')return 64
  if(type==='coil'||type==='soul')return life(h)<.7?42:0
  if((u.stun>.12||u.root>.12||u.silenceUntil>s.time||h.comboTarget===u.id&&h.comboUntil>s.time) &&
      burstDamage(s,h,u,a,rank)>0)return 36
  return 0
}

// Match the line/cone geometry used by the simulator. Count only enemies in
// this bot's visible view and reject angles which miss the chosen champion.
export function covers(a,h,aim,u){
  if(!lines.has(a.type))return distance(aim,u)<=(a.radius||325)
  const dx=aim.x-h.x,dy=aim.y-h.y,len=Math.hypot(dx,dy)||1
  const x=u.x-h.x,y=u.y-h.y,along=(x*dx+y*dy)/len
  return along>=-35 && along<=(a.waveDistance??880) && Math.abs(x*dy-y*dx)/len<=(cones.has(a.type)?85+along*.45:157)
}

// A small, deterministic siege budget. Estimate the exposure while walking
// into attack range and releasing a few hits. Include overlapping towers,
// not just the closest one's damage. The bot still pays normal tower damage.
export function planSiege(s,h,ctx,order){
  if(h.difficulty<3 || h.level<6 || ctx.farm || ctx.defend || ctx.judge ||
      order && order!=='push' || life(h)<.47 || ctx.outnumbered)return
  const targets=ctx.enemies.filter(t=>building(t)&&!t.invulnerable && !(t.approach>fixedReach(h,t)))
  let best=-Infinity
  for(const t of targets){
    const d=distance(h,t)
    if(d>Math.max(ctx.finish && ctx.dest===t?1500:920,fixedReach(h,t)+160) && t.kind!=='base')continue
    const march=Math.max(0,d-fixedReach(h,t))
    const point={x:h.x+(t.x-h.x)*march/(d||1),y:h.y+(t.y-h.y)*march/(d||1)}
    const ally=ctx.allies.some(u=>u!==h&&!building(u)&&!u.worker&&distance(u,t)<Math.max(705,t.range))
    let exposure=0
    for(const guard of ctx.enemies){
      if(!building(guard)||!guard.damage||guard.stun>1 || distance(point,guard)>guard.range+45 &&
          distance(h,guard)>guard.range+45)continue
      const tank=guard.target && ctx.allies.find(v=>v.id===guard.target && v!==h && distance(v,guard)<=guard.range)
      const hit=physicalHit(guard,h)*classicDamageFactor(guard,h)
      const delay=Math.max(.35,guard.cooldown||1)
      const volleys=Math.ceil((march/Math.max(180,h.speed||300)+(ctx.finish ? 1 : 1.6))/delay)
      exposure+=hit*Math.max(0,volleys-(tank?Math.ceil(tank.hp/Math.max(1,guard.damage)):0))
    }
    const strike=physicalHit(h,t)*classicDamageFactor(h,t)
    const ready=life(h)>.68 && (h.maxHp>=1900 || t.hp<=strike*4)
    if(!ready && exposure>0 && (!ally || t.target===h.id))continue
    if(!Number.isFinite(exposure) || exposure+ctx.pressure*2>h.hp+(h.shield||0)-h.maxHp*(ctx.finish ? .35 : .42))continue
    if(ctx.contested&&!ally && t.kind!=='base' && t.hp>strike*3)continue
    if(ctx.contested&&!ally && t.kind==='base' && !ready)continue
    const score=(t.kind==='base'?(ctx.finish?330:160):0)+(ctx.dest===t?(ctx.finish && t.kind==='tower'?245:24):0)+(t.id===h.target?26:0)+
      (ally?20:0)+Math.min(28,100*strike/t.hp)-march/22-exposure*45/h.hp
    if(score>best){best=score;ctx.siege=t}
  }
  if(ctx.siege){
    ctx.inside=false
    ctx.hazard=null
  }
}
