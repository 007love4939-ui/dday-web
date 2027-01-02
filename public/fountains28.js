// Fixed JDay199b landmarks, placed by JASS for players 5 and 11. Keeping these
// outside the combat roster prevents attack orders, AoE, XP, repairs and bounties.
export const fountains=Object.freeze([
  Object.freeze({team:0,code:'nbfl',name:'Đài Máu',x:-5760,y:-1728,angle:-Math.PI/2,invulnerable:true}),
  Object.freeze({team:1,code:'ndfl',name:'Đài Sự Sống Ô Uế',x:6528,y:-2112,angle:-Math.PI/2,invulnerable:true})
])
export const fountainRadius=700
export const fountainRate=.02
const onlyLight=Object.freeze(fountains.slice(0,1))
const none=Object.freeze([])
export const fountainsFor=s=>s.rules==='training'?none:s.rules==='survival'?onlyLight:fountains
// The red channel of PathTextures/12x12Simple.tga blocks the central 8x8 WPM cells.
export function fountainFootprint(x,y){
  if(x>=-5632 && x<6400)return false
  const f=fountains[x<0?0:1]
  return x>=f.x-128 && x<f.x+128 && y>=f.y-128 && y<f.y+128
}
export function atFountain(s,u){
  if(!(u.hp>0)||(u.kind!=='hero'&&u.kind!=='creep'&&!u.commander))return false
  const f=fountainsFor(s)[u.team]
  return !!f && (u.x-f.x)**2+(u.y-f.y)**2<=fountainRadius**2
}
export function recoveryPoint(team){
  const f=fountains[team]
  return {x:f.x+(team?-384:384),y:f.y}
}
const add=(value,max,base)=>Math.min(max,Math.round((value+base+max*fountainRate)*1000)/1000)
export function recoverAtFountain(s,u){
  if(!atFountain(s,u))return false
  const hero=u.kind==='hero'||u.commander
  u.hp=add(u.hp,u.maxHp,hero?u.hpRegen||0:0)
  if(u.maxMp>0)u.mp=add(u.mp||0,u.maxMp,hero?u.mpRegen||0:0)
  return true
}
