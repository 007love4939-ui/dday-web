// Classic-specific tactical decisions. Only copy unit IDs into saved plans.
import { physicalHit } from './heroStats19.js'
import { classicHitDelay } from './classicAttack19.js'
import { classicDamageFactor } from './events19.js'
import { classicAtShop, classicItems, classicBuyError } from './classicShop19.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const life=u=>u.hp/Math.max(1,u.maxHp)
const durability=u=>u.hp+(u.shield||0)
const hitOn=(u,v)=>physicalHit({
  damage:u.damage*classicDamageFactor(u,v,false),buff:u.buff,bonus:u.bonus,aura:u.aura,boost:u.boost
},v)
const articles=new Map(classicItems.map(d=>[d.id,d]))

// The shop validator is authoritative, including shared stock and unlocks.
// Never give away resources belonging to a disconnected or auto-play user.
export function classicSupply(s,h,plan,issue){
  if(!h.bot || h.temporaryBot || h.difficulty<2 || s.time<60 || h.hp<=0)return
  if(h.difficulty>=3 && h.id!==plan.carry && !(h.aiGiftAt>s.time) && h.items.length>=2){
    const ally=s.units.find(u=>u.id===plan.carry && u.kind==='hero' && u.team===h.team &&
      u.hp>0 && !u.temporaryBot && classicAtShop(u))
    if(ally && ally.items.length<6){
      const gold=Math.max(0,Math.min(350,Math.floor(h.gold-900),800-ally.gold))
      const wood=Math.max(0,Math.min(3,h.wood-8,5-ally.wood))
      if((gold>=100 || wood>0) && !issue({type:'classicShop',op:'transfer',target:ally.slot,gold,wood}))
        h.aiGiftAt=s.time+90
    }
  }
  if(!classicAtShop(h) || h.items.length<2 || h.aiTomeAt>s.time)return
  const buy=id=>{
    const d=articles.get(id)
    return !classicBuyError(s,h,d) && !issue({type:'classicShop',op:'buy',item:id})
  }
  // Field the army-wide flag before spending surplus money on stat books.
  if(h.wood>=20 && h.gold>=1000 && buy(h.team?'oflg':'flag')){
    h.aiTomeAt=s.time+30
    return
  }
  if(h.items.length<6 && h.gold<1950)return
  const books=h.primary==='int'?['tin2','tint']:h.primary==='agi'?['tdx2','tdex']:['tst2','tstr']
  if(buy('I00W') || buy('I013') || books.some(buy) || buy('manh'))h.aiTomeAt=s.time+2
}

// Keep the supporting heroes from spending a ready attack on the carry's
// next last hit. Farm other creeps in the meantime, even on a shared lane.
export function classicPlan(s,plan,team,partners,idle,role){
  const healthy=partners.filter(h=>!h.resting && !h.recall && life(h)>.45)
  const carryPriority=h=>({archer:6,assassin:5,fighter:4,mage:3,tank:2,support:1}[role(h)]||0)+
    (h.bot?0:2)+Math.min(2,(h.farm||0)/50)
  const carry=healthy.sort((a,b)=>carryPriority(b)-carryPriority(a)||a.slot-b.slot)[0]
  plan.carry=carry?.id||0
  const reserves=idle.filter(h=>h.bot && h.difficulty>=2 && life(h)>.58 && !plan.jobs[h.id])
  if(!reserves.length)return
  const judge=s.judgeId && s.units.find(u=>u.id===s.judgeId && u.hp>0 && u.judge)
  if(judge){
    const ready=reserves.filter(h=>life(h)>.68)
    const help=healthy.filter(h=>!ready.includes(h) && !plan.jobs[h.id] && distance(h,judge)<1100)
    if(ready.length+help.length>=2 || life(judge)<.12){
      ready.sort((a,b)=>distance(a,judge)-distance(b,judge)||a.id-b.id)
      for(const h of ready.slice(0,3))plan.jobs[h.id]={type:'judge',lane:1,to:judge.id}
      return
    }
  }
  if(s.time<240)return
  // Pick a structure already under pressure. Do not cross the map for
  // straggling minions or abandon a threatened lane to join the siege.
  const available=reserves.filter(h=>h.level>=6 && h.difficulty>=3)
  if(!available.length)return
  const wave=s.units.filter(u=>u.team===team && u.kind==='creep' && u.hp>0 && !u.vendor)
  let target,best=0
  for(const t of s.units){
    if(t.team!==1-team || t.hp<=0 || t.invulnerable || (t.kind!=='tower' && t.kind!=='base'))continue
    if(t.approach && !available.some(h=>h.range+65>=t.approach))continue
    let n=0
    for(const u of wave)if(distance(u,t)<1050 && (t.kind==='base'||u.lane===t.lane))n+=u.siege?2:1
    if(n<2)continue
    const score=n+2*(1-life(t))+(t.kind==='base'?4:0)+(t.id===plan.pushTarget?1:0)
    if(score>best){best=score;target=t}
  }
  plan.pushTarget=target?.id||0
  if(!target)return
  const nearby=healthy.filter(h=>!available.includes(h) && !plan.jobs[h.id] && distance(h,target)<1350)
  available.sort((a,b)=>distance(a,target)-distance(b,target)||a.id-b.id)
  const pushers=available.slice(0,Math.max(0,2-nearby.length))
  if(pushers.length+nearby.length<2 && (s.size!==1 || !pushers.length))return
  for(const h of pushers)plan.jobs[h.id]={type:'push',lane:target.lane,to:target.id}
}

// The bot can see its allies' targets and attack recovery. Predict only
// their next ordinary hits, never the actual random roll or procs.
export function classicFarm(s,h,ctx,plan){
  if(!h.bot || h.difficulty<2 || ctx.defend || ctx.order || ctx.exposed || ctx.inside)return
  const carry=h.id!==plan.carry && ctx.allies.find(a=>a.id===plan.carry && !a.stun && !a.recall &&
    !a.resting && a.attackAt<=s.time+.3)
  const mayWait=h.attackAt<=s.time+.2 && h.castAt<=s.time+.2
  for(const v of ctx.enemies){
    if(v.kind!=='creep' || v.boss || v.invulnerable || distance(h,v)>h.range)continue
    const health=durability(v)
    const hit=hitOn(h,v)
    if(carry && distance(carry,v)<=carry.range && health<=hitOn(carry,v) &&
        (carry.target===v.id || (carry.bot && carry.mode!=='move'))){
      const atRisk=ctx.allies.some(a=>a!==carry && a!==h && a.target===v.id &&
        a.attackAt<=s.time+.25 && distance(a,v)<=a.range && hitOn(a,v)>=health)
      if(!atRisk){
        ctx.leaveForCarry??=new Set()
        ctx.leaveForCarry.add(v.id)
        continue
      }
    }
    if(!mayWait)continue
    const contact=classicHitDelay(s,h,v)
    const margin=h.difficulty>=3 ? .52 : .35
    const next=[]
    for(const shot of s.projectiles||[]){
      if(shot.target!==v.id || !(shot.speed>0))continue
      const eta=distance(shot,v)/shot.speed
      if(eta<=contact+margin){
        const source=ctx.allies.find(a=>a.id===shot.source) || shot.origin
        next.push({eta,amount:hitOn({attackType:source?.attackType,kind:source?.kind,damage:shot.amount},v)})
      }
    }
    for(const a of ctx.allies){
      if(a===h || a.target!==v.id || a.stun>.25 || a.mode==='stop' || a.recall>0 ||
        distance(a,v)>a.range)continue
      const eta=classicHitDelay(s,a,v)
      if(eta<=contact+margin)next.push({eta,amount:hitOn(a,v)})
    }
    next.sort((a,b)=>a.eta-b.eta)
    let left=health
    for(const {eta,amount} of next){
      if(eta<=contact)left-=amount
      else if(left>hit && !h.windup && (!ctx.contested || ctx.cover)){
        left-=amount
        if(left>hit)continue
        if(left>0)(ctx.waitForHit??=new Set()).add(v.id)
        break
      }
    }
    if(left>0 && left<=hit && !ctx.waitForHit?.has(v.id))(ctx.lastHit??=new Set()).add(v.id)
  }
}

export function canFightJudge(h,judge,ctx){
  if(life(judge)<.12 && life(h)>.6)return true
  const partners=ctx.allies.filter(u=>u!==h && u.kind==='hero' && !u.resting && !u.recall &&
    life(u)>.5 && distance(u,judge)<1250)
  const foes=ctx.enemies.filter(u=>u.kind==='hero' && distance(u,judge)<950)
  return partners.length>0 && partners.length>=foes.length && life(h)>.47
}

// Recall only during a lull. Stagger the shopping runs so one allied hero
// stays on the field. Items and gold are always handled by the normal shop.
export function classicRestock(s,h,ctx,plan,job,homeDistance,issue){
  if(!h.bot || h.temporaryBot || h.resting || h.recall || ctx.order || ctx.inside || ctx.defend ||
      homeDistance<1800 || h.aiReturnAt>s.time || plan.returnAt>s.time || s.time<60 ||
      (job && ['judge','push','gank'].includes(job.type)))return false
  const gear=h.gold>=(h.items.length<6?1200:2200)
  const mana=h.mp<h.maxMp*.15 && life(h)<.72
  if(!gear && !mana)return false
  if(ctx.enemies.some(u=>!u.invulnerable && distance(h,u)<(u.kind==='hero'?1250:940)))return false
  if(issue({type:'recall'}))return false
  plan.returnAt=s.time+12
  h.aiReturnAt=s.time+75
  return true
}
