// JDay199b, gg_rct_GoodPlace and gg_rct_BadPlace. The start camera uses
// separate selection areas. Castle positions and lane endpoints stay fixed.
import { walkable } from './world.js'

const homes = [
  {x:-5280, y:-1792, halfWidth:160, halfHeight:192},
  {x: 6128, y:-2176, halfWidth:208, halfHeight:288}
]

export function inHeroHome(u) {
  const p=homes[u.team]
  return !!p && Math.abs(u.x-p.x)<=p.halfWidth && Math.abs(u.y-p.y)<=p.halfHeight
}

// First hero at the JASS center, then opposite corners in pairs. Leave
// space between the largest heroes (48 radius) even on a shared revive tick.
const seats=[[0,0],[-128,144],[128,-144],[128,144],[-128,-144]]
const spare=[[0,144],[0,-144],[-128,0],[128,0]]
export function heroSpawn(s,team,index) {
  const p=homes[team]
  const point=([dx,dy])=>({x:p.x+(team?-dx:dx),y:p.y+dy})
  const nearby=s.units.filter(u=>u.hp>0 && Math.abs(u.x-p.x)<p.halfWidth+112 &&
    Math.abs(u.y-p.y)<p.halfHeight+112)
  let best, clearance=-1
  for(const offset of [seats[index],...seats,...spare]){
    const q=point(offset)
    if(!walkable(q.x,q.y))continue
    const space=nearby.reduce((d,u)=>Math.min(d,(u.x-q.x)**2+(u.y-q.y)**2),Infinity)
    if(space>=112**2)return q
    if(space>clearance){best=q;clearance=space}
  }
  // If a crowd occupies all nine anchors, use the clearest tile inside the rect.
  for(let dx=32-p.halfWidth;dx<p.halfWidth;dx+=32){
    for(let dy=32-p.halfHeight;dy<p.halfHeight;dy+=32){
      const q=point([dx,dy])
      if(!walkable(q.x,q.y))continue
      const space=nearby.reduce((d,u)=>Math.min(d,(u.x-q.x)**2+(u.y-q.y)**2),Infinity)
      if(space>clearance){best=q;clearance=space}
    }
  }
  return best || point(seats[0])
}
