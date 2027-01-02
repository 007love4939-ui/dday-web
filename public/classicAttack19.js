import {attackRate25} from './status25.js'
// Primary weapons in JDay Classic. Persist pending attacks as IDs and plain
// numbers so a saved game or host transfer can resume on the next tick.
import { timing } from './attackTiming19.js'
import { summonUnits42 } from './summonData42.js'
import {uphill45} from './day45.js'

const fallback = [.35, .45, .5, 60, 0, 0, 1.19, 0]
const profile = u => timing[u.mapCode] || summonUnits42[u.mapCode]?.timing || timing[u.code] || fallback
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y)
const clock = t => Math.round(t*1e6)/1e6
const radians = Math.PI/180
const turnFrame = .03 // approximate WC3 turn-rate step, independent of render FPS
const ready = (s,u) => u.hp>0 && !(u.stun>0 || u.hexUntil>s.time || u.disarmedUntil>s.time || u.portalAt>s.time || u.castAt>s.time)
const valid = (u,v) => v && v.hp>0 && v.team!==u.team && !v.invulnerable

function angleTo(u,v) {
  const a = Math.atan2(v.y-u.y,v.x-u.x) - (u.facing || 0)
  return Math.atan2(Math.sin(a), Math.cos(a))
}

// Move only once the target direction falls inside the propulsion window.
// A fixed building can attack in all directions without turning.
export function turnClassic(u,v,dt) {
  const row = profile(u)
  if (!row[2] || (u.x===v.x && u.y===v.y)) return true
  const angle = angleTo(u,v)
  const step = row[2]*dt/turnFrame
  if (Math.abs(angle)<=step) {
    u.facing = Math.atan2(v.y-u.y,v.x-u.x)
    return true
  }
  const facing = (u.facing || 0) + Math.sign(angle)*step
  u.facing = Math.atan2(Math.sin(facing),Math.cos(facing))
  return Math.abs(angle)-step <= row[3]*radians
}

export function cancelAttack(u) {
  if (!u.windup) return
  delete u.windup
  if (u.anim==='attack') {
    u.anim='stand'
    u.animUntil=0
  }
}

// RngBuff1 lets the victim move a short distance during the swing. It never
// allows the attacker to begin a new swing from beyond ordinary weapon range.
export function classicReach(u,v) {
  const extra = v.kind==='base' ? 165 : v.kind==='tower' ? 65 : 0
  return u.range + extra + (u.windup?.target===v.id ? profile(u)[4] : 0)
}

function missileSpeed(u,row) {
  // A few summons and temporary ranged forms lack a matching weapon record.
  if (u.range>300 && (row===fallback || u.form?.range>0 && !row[5])) return 900
  return row[5]
}

// Estimate first contact for the bot's last-hit decision. The caller separately
// budgets any walking time needed to get inside range.
export function classicHitDelay(s,u,v) {
  const row = profile(u)
  const speed = missileSpeed(u,row)
  const travel = speed ? distance(u,v)/speed : 0
  if (u.windup?.target===v.id) return Math.max(0,u.windup.releaseAt-s.time)+travel
  const turn = row[2] ? Math.max(0,Math.abs(angleTo(u,v))-row[3]*radians)*turnFrame/row[2] : 0
  const wait = Math.max(turn,(u.attackAt||0)-s.time,(u.castAt||0)-s.time,u.stun||0)
  const scale = u.kind==='hero' ? Math.max(.2,(u.attackFactor||1)*(u.buff>0 ? .64/.87 : 1))
    : (u.cooldown||row[6])/row[6]
  const rate = attackRate25(u)
  return wait + row[0]*scale*(u.form?.period??1)/rate + travel
}

export function classicAttack(s,u,v,dt,delay,roll,impact,emit,arrowFor) {
  if (!ready(s,u) || !valid(u,v) || distance(u,v)>classicReach(u,v)) return cancelAttack(u)
  if (u.windup && u.windup.target!==v.id) cancelAttack(u)
  const aligned = turnClassic(u,v,dt)
  if (!u.windup) {
    if (!aligned || u.attackAt>s.time) return
    const row = profile(u)
    const period = delay || row[6]
    const scale = period/row[6]
    u.windup = {
      target:v.id, releaseAt:clock(s.time + Math.min(period,row[0]*scale)),
      nextAt:clock(s.time+period)
    }
    u.anim='attack'
    u.animUntil=clock(s.time+Math.min(period,(row[0]+row[1])*scale))
  }
  if (s.time<u.windup.releaseAt) return

  // Only the damage point commits an attack. Cancelling backswing by moving
  // after this instant cannot reset cooldown or retract a launched missile.
  u.attackAt = u.windup.nextAt
  delete u.windup
  const amount = roll(s,u,v),arrow=arrowFor?.(s,u,v)
  const row = profile(u)
  const speed = missileSpeed(u,row)
  const missed=uphill45(s,u,v)
  if (!speed || (u.x===v.x && u.y===v.y)) {
    if(missed)return emit(s,'miss',v,'Trượt',u,{reason45:'cliff'})
    return impact(s,u,v,amount,arrow)
  }

  const flight = distance(u,v)/speed
  const shot = {source:u.id,target:v.id,amount,speed,x:u.x,y:u.y,expires:clock(s.time+6)}
  if(arrow)shot.arrow39=arrow
  if(missed)shot.miss45=true
  // Straight shots travel to the launch-time aim point. Homing missiles
  // follow their victim even if the attacker moves away or dies.
  if (row[7]) {
    shot.aimX=v.x
    shot.aimY=v.y
  }
  // A minion can expire or be removed from the unit table before contact.
  if (u.kind==='creep') {
    shot.origin={id:u.id,kind:u.kind,team:u.team,code:u.code,range:u.range,x:u.x,y:u.y,hp:0}
    if(u.troop39)Object.assign(shot.origin,{troop39:u.troop39,mapCode:u.mapCode})
    if (u.owner) shot.origin.owner=u.owner
    if (u.attackType) shot.origin.attackType=u.attackType
  }
  if (!s.projectiles) s.projectiles=[]
  s.projectiles.push(shot)
  emit(s,'shot',v,'',u,{team:u.team,source:u.id,target:v.id,flight})
}

export function classicProjectiles(s,dt,units,impact,emit) {
  const shots=s.projectiles
  if (!shots?.length) return
  let kept=0
  for (const shot of shots) {
    if (s.winner!=null) break
    const u=units.get(shot.source) || shot.origin
    const v=units.get(shot.target)
    if (!u || !valid(u,v) || s.time>shot.expires) continue
    const dx=(shot.aimX??v.x)-shot.x, dy=(shot.aimY??v.y)-shot.y
    const d=Math.hypot(dx,dy), step=shot.speed*dt
    if (d<=step+1e-6) {
      if (!(v.spawnUntil>s.time)) {
        // The launch-time point is fixed for non-homing arrows. Permit the
        // collision radius plus one simulation step at top speed.
        const escaped=shot.aimX!=null&&Math.hypot(v.x-shot.aimX,v.y-shot.aimY)>Math.max(16,profile(v)[9]||0)+24
        if(shot.miss45||escaped)emit?.(s,'miss',v,'Trượt',u,{reason45:shot.miss45?'cliff':'dodge'})
        else impact(s,u,v,shot.amount,shot.arrow39)
      }
      continue
    }
    shot.x+=dx*step/d
    shot.y+=dy*step/d
    shots[kept++]=shot
  }
  shots.length=kept
}
