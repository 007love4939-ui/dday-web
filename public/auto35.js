import {concealed36} from './guardPosts36.js'
// Player orders run on the simulation clock, including LAN, online and replay.
import {LANES,BASES} from './world.js'
import {atFountain,fountainsFor,recoveryPoint} from './fountains28.js'
import {findPath} from './nav.js'
import {seenBy} from './vision22.js'

const point=([x,y])=>({x,y})
const paths=LANES.map(l=>l.map(point))
const bases=BASES.map(point)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function segmentDistance(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y
  const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)))
  return Math.hypot(a.x+t*dx-p.x,a.y+t*dy-p.y)
}
function gap(p,lane){
  const path=paths[lane]
  let best=Infinity
  for(let i=1;i<path.length;i++)best=Math.min(best,segmentDistance(p,path[i-1],path[i]))
  return best
}
function currentLane(s,h){
  if(atFountain(s,h)&&s.lanes.includes(h.lane))return h.lane
  return s.lanes.reduce((best,l)=>gap(h,l)<gap(h,best)?l:best)
}
export function clearAuto(h){
  h.auto=false
  delete h.heal35
  delete h.wait35
  delete h.anchor35
  delete h.lane35
  delete h.rest35
}
export const validLimit=n=>Number.isInteger(n)&&(n===0||n>=10&&n<=80)
export function autoOrder(s,h,a,reset){
  const fountain=fountainsFor(s)[h.team]
  if(a.type==='retreat35'){
    if(!validLimit(a.limit))return 'Ngưỡng máu không hợp lệ'
    if(!fountain&&a.limit)return 'Bản đồ này không có đài hồi máu'
    h.limit35=a.limit
    if(!a.limit&&h.heal35==='return')h.heal35='manual'
    return
  }
  const heal=a.type==='heal35'
  if(heal&&!fountain)return 'Bản đồ này không có đài hồi máu'
  if(heal&&h.hp<=0&&!h.heal35)return 'Chờ hồi sinh'
  const cancel=heal?!!h.heal35:h.auto
  const lane=h.lane35??currentLane(s,h)
  clearAuto(h)
  reset(h,'stop')
  if(cancel)return
  h.lane35=lane
  if(heal)h.heal35='manual'
  else h.auto=true
}

// Prefer a route through a friendly lane when the shortest path cuts through
// an enemy tower or visible pursuers. All segments use the normal terrain graph.
function homePath(s,h,goal){
  const threats=s.units.filter(v=>v.team!==h.team&&v.hp>0&&v.damage>0&&
    (v.kind==='tower'||v.kind==='base'||v.kind==='hero'&&!concealed36(s,h.team,v)&&seenBy(s,h.team,v)))
  function cost(route){
    let p=h,length=0,risk=0
    for(const q of route){
      const d=distance(p,q),steps=Math.ceil(d/160)
      length+=d
      for(let i=1;i<=steps;i++){
        const u={x:p.x+(q.x-p.x)*i/steps,y:p.y+(q.y-p.y)*i/steps}
        for(const v of threats)if(distance(u,v)<v.range+80)risk+=(v.kind==='hero'?1:3)*d/steps
      }
      p=q
    }
    return {score:length+risk,risk}
  }
  let best=findPath(h.x,h.y,goal.x,goal.y)
  const direct=cost(best)
  if(!direct.risk)return best
  let score=direct.score
  for(const l of s.lanes){
    const p=paths[l].reduce((best,v)=>Math.abs(v.x-h.x+(h.team?-1:1)*1300)<Math.abs(best.x-h.x+(h.team?-1:1)*1300)?v:best)
    const a=findPath(h.x,h.y,p.x,p.y),b=findPath(p.x,p.y,goal.x,goal.y)
    if(!a.length||!b.length)continue
    const route=a.concat(b),value=cost(route).score
    if(value<score){best=route;score=value}
  }
  return best
}
export function autoTurn(s,h,reset,advance){
  if(h.portalAt)return
  if(h.auto)h.lane35??=currentLane(s,h)
  if(h.auto&&h.limit35&&h.hp*100<h.maxHp*h.limit35&&fountainsFor(s)[h.team]){
    h.auto=false
    h.heal35='return'
    reset(h,'stop')
    delete h.anchor35
    delete h.wait35
  }
  if(h.heal35){
    if(!atFountain(s,h)){
      delete h.rest35
      if(h.mode!=='move'||!h.goal){
        reset(h,'move')
        h.goal=recoveryPoint(h.team)
        h.route=homePath(s,h,h.goal)
      }
      return
    }
    if(h.mode!=='stop')reset(h,'stop')
    h.rest35=true
    if(h.heal35!=='return'||h.hp*100<h.maxHp*95)return
    delete h.heal35
    delete h.rest35
    h.auto=true
  }
  if(h.auto&&h.mode!=='lane')advance(h,h.lane35)
}

const building=v=>v.kind==='tower'||v.kind==='base'
function exposed(s,h,v){
  if(v.team===h.team||!building(v)||v.hp<=0||!(v.damage>0))return false
  return !s.units.some(c=>c.kind==='creep'&&c.team===h.team&&c.hp>0&&!c.invulnerable&&
    distance(c,v)<v.range-20&&distance(c,v)+35<distance(h,v))
}
function allowed(s,h,u){
  if(!u||u.hp<=0||u.team===h.team||u.invulnerable||concealed36(s,h.team,u))return false
  if(u.kind==='tower'&&h.range+65<u.approach)return false
  const d=distance(h,u)
  if(d>Math.max(750,h.range+165)||!seenBy(s,h.team,u))return false
  if(building(u))return true
  if(d<=h.range)return true
  if(gap(u,h.lane)>650&&distance(u,bases[0])>1250&&distance(u,bases[1])>1250)return false
  if(u.kind==='hero'&&h.anchor35&&distance(h.anchor35,u)>780)return false
  return true
}

// Suppress ordinary guard acquisition while auto is active. Recheck the
// direction towards the next waypoint before entering an uncovered tower.
export function laneTurn(s,h,units,next,reset,advance,walk,dt){
  let v=units.get(h.target)
  if(!allowed(s,h,v)){
    if(h.target||h.windup){
      reset(h)
      advance(h,h.lane35)
    }
    delete h.anchor35
    v=null
    if(h.scanAt<=s.time){
      let best=Infinity
      for(const u of s.units){
        if(!allowed(s,h,u)||h.wait35&&distance(h,u)>h.range+(u.kind==='base'?165:u.kind==='tower'?65:0))continue
        const score=distance(h,u)+(building(u)?130:0)
        if(score<best){v=u;best=score}
      }
      h.target=v?.id||0
      if(v){
        if(v.kind==='hero')h.anchor35={x:h.x,y:h.y}
        delete h.route
      }
      h.scanAt=s.time+.2
    }
  }
  const dest=v||next()
  const inRange=v&&distance(h,v)<=h.range+(v.kind==='base'?165:v.kind==='tower'?65:0)
  let danger
  for(const u of s.units){
    if(!building(u)||u.team===h.team||u.hp<=0||!(u.damage>0))continue
    const d=distance(h,u)
    if(d>u.range+65||!exposed(s,h,u))continue
    if(d<=u.range+15||!inRange&&distance(dest,u)<d){danger=u;break}
  }
  if(!danger){
    if(h.wait35)delete h.route
    delete h.wait35
    return false
  }
  if(h.windup||h.target){
    reset(h)
    advance(h,h.lane35)
  }
  h.wait35=true
  if(distance(h,danger)<=danger.range+15){
    const path=paths[h.lane],sign=h.team?-1:1
    const behind=path.filter(p=>(h.x-p.x)*sign>160).sort((a,b)=>distance(a,h)-distance(b,h))
    walk(s,h,behind[0]||bases[h.team],dt)
  }
  return true
}
