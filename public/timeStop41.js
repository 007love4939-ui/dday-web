// JDay 19.9b, map.j 4585–4617 and 4716–4758. The game clock, wave
// triggers and projectiles already in flight are independent of PauseUnit.
import { BOUNDS } from './world.js'
import { stun25 } from './status25.js'

const clock=n=>Math.round(n*1e6)/1e6
const [left,bottom,right,top]=BOUNDS

// Keep one deadline per unit. The last ending stop wins, including when
// a Chronosphere catches a unit that Garan has already paused. Never
// include a hidden caster's ID in the recipient's control list.
function pause(s,u,end){
  if(u.hp<=0||u.stopUntil41>=end)return
  const old=u.stopUntil41>s.time?u.stopUntil41:s.time
  const shift=(o,k)=>{if(o?.[k]>s.time)o[k]=clock(o[k]+end-old)}
  if(old===s.time)u.stoppedAt41=s.time
  u.stopUntil41=end
  stun25(s,u,'timeStop41',{id:0},end-s.time)
  // Preserve the remaining wind-up, not just the attack cooldown. A
  // pause is not an interrupt or an instant volley on the release tick.
  for(const key of ['attackAt','animUntil','castAt','portalAt','boltUntil'])shift(u,key)
  shift(u.windup,'releaseAt')
  shift(u.windup,'nextAt')
  shift(u.order39,'at')
  shift(u.channel39,'at')
  shift(u.channel39,'end')
  for(const b of s.bolts||[])if(b.source===u.id&&b.release>s.time){
    shift(b,'release')
    shift(b,'at')
  }
}

export function castTimeStop41(s,h,d,p,event){
  const start=clock(s.time+d.delay),end=clock(start+d.heroDuration)
  if(event){
    event.stop41=true
    event.radius=d.radius
    if(d.delay)event.impactAt=start
  }
  if(d.id==='A078'){
    // The dummy nech is removed immediately. Only the initial group is paused.
    s.sunHold41=Math.max(s.sunHold41||0,end)
    h.freezeAura41=end
    for(const u of s.units)if(u.id!==h.id&&u.x>=left&&u.x<=right&&u.y>=bottom&&u.y<=top)pause(s,u,end)
  }else{
    // A stationary field lives independently of Sobe after the spell fires.
    const fields=s.fields41??=[]
    fields.push({caster:h.id,team:h.team,x:p.x,y:p.y,radius:d.radius,start,end,next:start})
  }
}

export function tickTimeStop41(s,dt){
  if(s.sunHold41!=null){
    const held=Math.max(0,Math.min(dt,s.sunHold41-s.time+dt))
    s.dayDelay41=clock((s.dayDelay41||0)+held)
    if(s.sunHold41<=s.time)delete s.sunHold41
  }
  if(!s.fields41)return
  for(const f of s.fields41){
    if(f.end<=s.time||f.next>s.time)continue
    for(const u of s.units)if(u.id!==f.caster&&(u.x-f.x)**2+(u.y-f.y)**2<=f.radius**2)pause(s,u,f.end)
    f.next=clock(f.next+(clock(f.end-f.next)<.8?.1:.3))
  }
  s.fields41=s.fields41.filter(f=>f.end>s.time)
  if(!s.fields41.length)delete s.fields41
}
