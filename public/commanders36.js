// JDay199b map.j, lines 12523–12526 and 12538–12541. The roster already
// contains the same Uther and Tichondrius meshes under different object IDs.
import {heroStats} from './heroStats19.js'
import {fountainsFor} from './fountains28.js'
import {seenBy} from './vision22.js'
import {cancelAttack,turnClassic} from './classicAttack19.js'
import {posts,concealed36} from './guardPosts36.js'

const level=25, dice=2, sides=6
const statsAt=level=>[1.8,4.5].map(intGain=>heroStats({
  primary:'str',str:120,agi:120,int:40,strGain:3,agiGain:2,intGain,
  baseHp:3000,baseMp:0,baseDamage:110,baseArmor:2,baseSpeed:300,
  baseHpRegen:1,baseMpRegen:.25,dice,sides,range:550
},level))
const byTeam=statsAt(level)
const fieldStats=statsAt(20) // Huth and Utic ulev, separate from the two level 25 preplaced guards.

export function summonCommander50(api,site){
  const {team}=site,p=posts[team],stats=fieldStats[team]
  const u=api.create('creep',team,p.code,site,1,stats.maxHp,stats.damage,stats.range,stats.speed,stats.armor)
  // The ritual removes AInv. Neither the guard's gem nor its immunity is inherited.
  return Object.assign(u,{giant50:true,boss:true,mapCode:p.mapCode,name:p.name,level:20,
    mode:'stop',waypoint:2,formation:0,baseLife50:stats.maxHp,mp:stats.maxMp,maxMp:stats.maxMp,
    hpRegen:stats.hpRegen,mpRegen:stats.mpRegen,weapon:'magic',dice,sides,
    attackType:'chaos',armorType:'hero',acquisition:750,cooldown:1.9*stats.attackFactor})
}

export function placeCommanders36(s,make){
  if(s.commanders36||s.winner!=null)return
  s.commanders36=true
  for(const {team} of fountainsFor(s)){
    const p=posts[team],stats=byTeam[team]
    if(s.units.some(u=>u.commander&&u.team===team))continue
    const u=make(s,'commander',team,p.code,p,1,stats.maxHp,stats.damage,stats.range,0,stats.armor)
    Object.assign(u,{commander:true,level,mapCode:p.mapCode,name:p.name,facing:p.facing,
      // nspi (AImx) and gemt (Adt1) are permanent on each map commander.
      items:['nspi','gemt'],magicUntil:Number.MAX_SAFE_INTEGER,detection36:1100,
      mode:'guard',guardSpeed:stats.speed,mp:stats.maxMp,maxMp:stats.maxMp,
      hpRegen:stats.hpRegen,mpRegen:stats.mpRegen,weapon:'magic',dice,sides,
      attackType:'chaos',armorType:'hero',acquisition:750,cooldown:1.9*stats.attackFactor})
  }
}

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// The original WPM has separate walkable pockets behind the two shops.
// Stay within each pocket instead of joining it to the lane navigation graph.
function towardPost(s,u,p,y,dt){
  if(u.root>0||u.boltUntil>s.time)return
  const x=y===null?p.x:p.front
  const dy=(y??p.y)-u.y,dx=x-u.x,d=Math.hypot(dx,dy)
  if(d<.001){if(y===null)u.facing=p.facing;return}
  if(!turnClassic(u,{x,y:y??p.y},dt))return
  const step=Math.min(1,dt*u.guardSpeed*(u.slow>0?1-(u.moveSlow??.45):1)/d)
  u.x+=dx*step
  u.y+=dy*step
  u.anim='walk'
}
export function defend36(s,u,dt,units,attack){
  const p=posts[u.team]
  const legal=v=>v&&v.hp>0&&v.team!==u.team&&!v.invulnerable&&!v.dummy&&
    (v.kind==='hero'||v.kind==='creep')&&!(v.spawnUntil>s.time||
    v.immuneUntil>s.time||v.liftUntil>s.time)&&distance(p,v)<=u.acquisition&&
    !concealed36(s,u.team,v)&&seenBy(s,u.team,v)
  let v=units.get(u.target)
  if(!legal(v)){
    if(u.windup)cancelAttack(u)
    v=null
    u.target=0
  }
  if(!v||distance(u,v)>u.range){
    if(u.scanAt<=s.time){
      let best=v?distance(u,v):Infinity
      for(const other of s.units){
        if(!legal(other))continue
        const d=distance(u,other)
        if(d<best){best=d;v=other}
      }
      u.scanAt=s.time+.22
      u.target=v?.id||0
    }
  }
  if(v&&distance(u,v)<=u.range)return attack(s,u,v,dt)
  if(u.windup)cancelAttack(u)
  if(!v)return towardPost(s,u,p,null,dt)
  const y=Math.min(p.y+200,Math.max(p.y-200,v.y))
  if(Math.hypot(u.x-p.front,u.y-y)<.01)turnClassic(u,v,dt)
  else towardPost(s,u,p,y,dt)
}
