// Only moving ground units change course. Keep the original path in
// tight doorways. A stationary target is never pushed off its position.
import { timing } from './attackTiming19.js'
import { clearLine } from './nav.js'
import { summonUnits42 } from './summonData42.js'

const radius=u=>u.worker?16:timing[u.mapCode||u.code]?.[9]??summonUnits42[u.mapCode]?.timing[9]??(u.kind==='hero'?32:24)
function ground(s,u){
  return u.hp>0 && !u.dummy && !u.flying &&
    !(u.windSpeed!=null&&u.cloakUntil>s.time) && !(u.liftUntil>s.time)
}
export function steerClassic(s,u,next,length,d){
  const r=radius(u)
  if(!r || !ground(s,u) || d<=length || length<=0)return false
  const fx=(next.x-u.x)/d,fy=(next.y-u.y)/d
  let best=Infinity,sign=0
  for(const v of s.units){
    if(v===u || (v.kind!=='hero' && v.kind!=='creep'))continue
    const dx=v.x-u.x,dy=v.y-u.y
    if(dx>160||dx< -160||dy>160||dy< -160 || !ground(s,v))continue
    const rr=radius(v)
    if(!rr)continue
    const ahead=dx*fx+dy*fy
    if(ahead<=0 || ahead>r+rr+length || ahead>=best)continue
    const side=dy*fx-dx*fy
    if(Math.abs(side)>=r+rr || (ahead-length)**2+side*side>=(r+rr)**2)continue
    // Both head-on movers keep to their own right.
    sign=side<0?1:-1
    best=ahead
  }
  if(!sign)return false
  // At roughly one step from a crowded corner the usual sidestep can
  // orbit the waypoint. Keep the same stride, with enough forward travel
  // to reduce distance even when other units occupy the goal.
  const forward=length*Math.max(.42,.5*length/d+.15)
  const lateral=Math.sqrt(length*length-forward*forward)
  for(const turn of [sign,-sign]){
    const x=u.x+fx*forward-fy*turn*lateral,y=u.y+fy*forward+fx*turn*lateral
    if(!clearLine(u.x,u.y,x,y)||!clearLine(x,y,next.x,next.y))continue
    u.x=x
    u.y=y
    return true
  }
  return false
}
