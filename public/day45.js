// map.j: start at 10. Warcraft MiscData: DayLength=480, Dawn=6, Dusk=18.
// Only the sun freezes when Garan invokes Time Freeze. Match timers keep ticking.
import {ranges45,cliffs45} from './fields45.js'
export const hour45=s=>(10+Math.max(0,s.time-(s.dayDelay41||0))/20)%24
export const night45=s=>{const t=hour45(s);return t>=18||t<6}
export function sight45(s,u){
  if(s?.rules==='classic'){
    const row=ranges45[u.mapCode]||ranges45[u.code]
    if(row&&!(u.kind==='creep'&&u.sight39!=null))return row[night45(s)?1:0]
  }
  return u.sight39??(u.commander?1000:u.kind==='hero'?1500:u.kind==='base'?1550:u.kind==='tower'?Math.max(950,u.range||0):u.flying?1150:800)
}
export function light45(s){
  if(s.rules!=='classic')return 1
  const t=hour45(s)
  const f=Math.min(1,Math.max(0,Math.min(t-5,19-t)/2))
  return f*f*(3-2*f)
}
export function cliff45(x,y){
  const i=Math.round((x+8192)/128),j=Math.round((y+6144)/128)
  return parseInt(cliffs45[j]?.[i],16)||0
}
export function uphill45(s,u,v){
  if(s.rules!=='classic'||u.flying||v.flying||u.liftUntil>s.time||v.liftUntil>s.time||u.range<=200)return false
  if(cliff45(u.x,u.y)>=cliff45(v.x,v.y))return false
  // A separate deterministic roll at release. No extra consumption of damage dice.
  const count=u.shotsUp45=(u.shotsUp45||0)+1
  let x=(s.seed|0)^Math.imul(u.id,0x85ebca6b)^Math.imul(count,0x9e3779b1)
  x=Math.imul(x^(x>>>16),0x7feb352d)
  x=Math.imul(x^(x>>>15),0x846ca68b)
  return ((x^(x>>>16))>>>0)<0x40000000
}
