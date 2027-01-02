// JDay199b w3u over Custom_V1 UnitBalance. goldRep, lumberRep and reptm
// are distinct from the price and time to build the structure.
const repair = {
  e00I:[135,80,60],
  h017:[200,120,75],
  h018:[200,120,75],
  hbar:[160,60,60],
  hcas:[1085,645,120],
  hctw:[200,120,75],
  hgtw:[110,80,50],
  n00L:[120,60,45],
  n00P:[120,60,45],
  n00T:[0,0,20],
  n00V:[120,60,45],
  ndgt:[120,60,45],
  negf:[120,60,45],
  nntg:[130,80,50],
  owtw:[110,80,55],
  unp2:[920,460,120],
  usep:[200,50,60],
  uzg1:[295,90,35]
}
const dist2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const eligible=(u,v)=>v&&u.team===v.team&&(v.kind==='base'||v.kind==='tower')&&
  v.hp>0&&v.hp<v.maxHp&&!v.invulnerable&&repair[v.mapCode||v.code]?.[2]>0
const reach=v=>(v.kind==='base'?165:65)+50
export const canRepair44=(u,v)=>eligible(u,v)&&!(v.approach>reach(v))

export function hireWorker(s,h,d,api){
  const base=s.units.find(u=>u.team===h.team&&u.kind==='base')
  const p=api.snap(base.x+(h.team?-1:1)*190,base.y+(h.slot%5-2)*28)||base
  const u=api.create('creep',h.team,h.team?'ugho':'hfoo',p,1,1000,0,0,190,10)
  Object.assign(u,{mapCode:d.id,owner:h.id,hired:true,worker:true,mode:'repair',
    name:'Thợ sửa nhà',armorType:'medium',hpRegen:.25,level:1})
  api.emit('msg',h,'Thợ đã nhận lệnh sửa công trình')
}

// The mobile worker travels to its own team's living structures. Re-check
// targets after destruction or loading a save. Pausing stops future bills.
export function workerTurn(s,u,dt,units,walk){
  const h=units.get(u.owner)
  if(!h || h.team!==u.team || s.noRepair || h.pauseRepairs){
    u.target=0;u.anim='stand';u.scanAt=0;delete u.route
    return
  }
  let v=units.get(u.target)
  if(u.repair44){
    v=units.get(u.repair44)
    if(!canRepair44(u,v)){
      delete u.repair44
      delete u.route
      delete u.outOfFunds
      u.mode='stop';u.target=0;u.anim='stand'
      return
    }
    u.target=v.id
  }else if(u.scanAt<=s.time || (u.target&&!eligible(u,v))){
    let best=Infinity
    v=null
    for(const t of s.units){
      if(!eligible(u,t) || t.approach>reach(t) || (t.id===u.unreachable && u.retry>s.time))continue
      const score=t.kind==='base'?-1:dist2(u,t)
      if(score<best){best=score;v=t}
    }
    u.scanAt=s.time+1
    if(u.target!==(v?.id||0))delete u.route
    u.target=v?.id||0
  }
  if(!v){u.anim='stand';delete u.outOfFunds;return}
  const radius=reach(v)
  if(dist2(u,v)>radius**2){
    if(walk(s,u,v,dt) && dist2(u,v)>radius**2){
      u.unreachable=v.id;u.retry=s.time+12;u.scanAt=0;u.target=0
      if(u.repair44){delete u.repair44;u.mode='stop'}
    }
    return
  }
  u.facing=Math.atan2(v.y-u.y,v.x-u.x)
  if(u.workAt>s.time)return
  u.workAt=s.time+1
  // Ahrp DataA1 and DataB1. Carry fractional bills between workers and
  // targets. Spend only integer resources and never bill for excess HP.
  const [gold,wood,seconds]=repair[v.mapCode||v.code]
  const n=Math.min(v.maxHp-v.hp,v.maxHp/(1.5*seconds))
  const cost=n*.35/v.maxHp
  const g=(h.repairGold||0)+gold*cost,l=(h.repairWood||0)+wood*cost
  const payGold=Math.floor(g+1e-8),payWood=Math.floor(l+1e-8)
  if(h.gold<payGold || h.wood<payWood){u.anim='stand';u.outOfFunds=true;return}
  h.gold-=payGold
  h.wood-=payWood
  h.repairGold=Math.max(0,g-payGold)
  h.repairWood=Math.max(0,l-payWood)
  delete u.outOfFunds
  v.hp=Math.min(v.maxHp,Math.round((v.hp+n)*100)/100)
  u.anim='attack'
  u.animUntil=s.time+.55
}
