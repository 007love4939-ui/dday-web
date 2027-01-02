// Shared by the Classic match, the room server and the touch panel.
// A seat owns a hero. Only the hero's ID, never its slot or team alone,
// authorizes an order. Embarked units live exclusively in cargo39.
import { spells39 } from './creepData39.js'
import { cancelAttack } from './classicAttack19.js'
import { canRepair44 } from './classicRepair19.js'
import { unload39, detonate39, cargoSize44 } from './creepSkills39.js'
import { seenBy } from './vision22.js'
import { concealed36 } from './guardPosts36.js'

export const capacity44=spells39.Sch3.A
export const maxGroup44=24
const id=n=>Number.isSafeInteger(n)&&n>0
const distance=(u,v)=>(u.x-v.x)**2+(u.y-v.y)**2
const ship=u=>u?.mapCode==='nC09'&&u.scout30
const validEnemy=(s,u,v)=>v&&u.team!==v.team&&v.hp>0&&!v.invulnerable&&
  !concealed36(s,u.team,v)&&seenBy(s,u.team,v)

export function canControl44(h,u){
  return !!(h&&h.kind==='hero'&&id(h.id)&&u?.kind==='creep'&&u.owner===h.id&&u.team===h.team&&
    u.hp>0&&u.speed>0&&!u.commander&&!u.vendor&&!u.dummy&&!u.spawner&&!u.judge&&!u.boss)
}
export function cargoCost44(u){
  // Sch3 excludes sappers. An unlisted mobile summon takes one space.
  if(!u||u.kind!=='creep'||u.flying||u.sapper30||u.scout30||u.commander||u.boss||u.judge||
     u.full39||u.doom39||u.dots39||u.channel39||u.hp<=0||!(u.speed>0))return 0
  return cargoSize44(u)
}
export function used44(carrier){
  return carrier?.cargo39?.reduce((n,u)=>n+cargoSize44(u),0)||0
}

// Keep only the fields for the requested operation. Validate again on local
// play and replay, which do not pass through the WebSocket parser.
export function parseSquad44(a){
  const {op,ids,x,y,target,lane}=a
  if(!Array.isArray(ids)||!ids.length||ids.length>maxGroup44||
     !ids.every(id)||new Set(ids).size!==ids.length)return
  const out={type:'squad44',op,ids}
  switch(op){
    case 'stop':case 'follow':return out
    case 'lane':if([0,1,2].includes(lane))return {...out,lane};break
    case 'load':case 'attack':case 'repair':
      if(op==='repair'&&target==null)return out
      if(id(target))return {...out,target}
      break
    case 'move':case 'unload':
      if(op==='unload'&&x==null&&y==null)return out
      if(Number.isFinite(x)&&Number.isFinite(y))return {...out,x,y}
  }
}
function begin(u,mode,reset){
  cancelAttack(u)
  reset(u,mode)
  delete u.channel39
  delete u.order39
  delete u.repair44
  delete u.outOfFunds
  u.anim='stand'
  u.animUntil=0
}
function canAct(s,u){
  return u.hp>0&&!(u.stun>0||u.hexUntil>s.time||u.liftUntil>s.time||u.sleepUntil>s.time||
    u.bind39>s.time||u.castAt>s.time||u.stopUntil41>s.time)
}
export function order44(s,h,raw,api,valid,reset){
  if(s.rules!=='classic')return 'Chỉ điều quân trong Cổ điển'
  const a=parseSquad44(raw)
  if(!a)return 'Lệnh điều quân không hợp lệ'
  const all=new Map(s.units.map(u=>[u.id,u]))
  const group=a.ids.map(k=>all.get(k)),v=all.get(a.target)
  if(!group.every(u=>canControl44(h,u)))return 'Chỉ chọn quân của bạn đang ở trên bản đồ'
  if(group.some(u=>u.stopUntil41>s.time))return 'Quân đang bị ngưng thời gian'
  let point
  if(a.x!=null){
    if(!valid(a))return 'Ngoài bản đồ'
    point=api.snap(a.x,a.y)
    if(!point)return 'Vị trí không thể đến'
  }
  // Validate the entire group before changing even one order.
  switch(a.op){
    case 'attack':
      if(!validEnemy(s,h,v))return 'Hãy chọn một kẻ địch trong tầm nhìn'
      if(group.some(u=>u.worker||u.scout30||(u.sapper30?v.flying:!(u.damage>0))))
        return 'Có quân không thể đánh mục tiêu này'
      break
    case 'lane':
      if(!s.lanes.includes(a.lane))return 'Đường không hợp lệ'
      break
    case 'repair':
      if(!group.every(u=>u.worker))return 'Chỉ chọn thợ sửa nhà'
      if(s.noRepair)return 'Trận này cấm sửa nhà'
      if(h.pauseRepairs)return 'Hãy bật lại sửa nhà trong cửa hàng'
      if(a.target!=null&&(!canRepair44(group[0],v)))return 'Chọn công trình phe mình đang hư hại'
      break
    case 'load':{
      if(!canControl44(h,v)||!ship(v))return 'Chọn Zeppelin của bạn'
      if(v.stopUntil41>s.time)return 'Tàu đang bị ngưng thời gian'
      if(group.some(u=>!cargoCost44(u)))return 'Có quân không thể lên tàu'
      let n=used44(v)
      for(const u of s.units)if(group.includes(u)||(u.mode==='load'&&u.target===v.id))n+=cargoCost44(u)
      if(n>capacity44)return 'Zeppelin không đủ chỗ'
      // Wait for passengers, including slower units still crossing a bridge.
      begin(v,'stop',reset)
      break
    }
    case 'unload':
      if(group.some(u=>!ship(u)||!u.cargo39?.length))return 'Chọn Zeppelin đang chở quân'
      break
  }
  for(const [i,u] of group.entries()){
    if(ship(u)){
      // Changing the destination cancels outstanding pickup reservations.
      for(const t of s.units)if(t.mode==='load'&&t.target===u.id)begin(t,'stop',reset)
    }
    begin(u,a.op,reset)
    switch(a.op){
      case 'move':{
        // The first unit reaches the tap. The others fan out around it.
        const r=Math.ceil(i/8)*106,angle=i*Math.PI/4
        u.goal=i?api.snap(point.x+r*Math.cos(angle),point.y+r*Math.sin(angle),72)||point:point
        break
      }
      case 'lane':
        u.mode='stop' // advance recalculates waypoints even on the same lane
        api.advance(u,a.lane)
        if(ship(u)&&u.cargo39?.length)u.drop39=s.time+8
        break
      case 'attack':u.target=v.id;u.attackOnly='squad44';break
      case 'repair':if(v){u.repair44=v.id;u.target=v.id}break
      case 'load':u.target=v.id;break
      case 'unload':u.goal=point||{x:u.x,y:u.y};break
    }
  }
}

// Change membership only before the initiative list is built. No duplicate
// actor, vision source, spell target or moving blocker survives boarding.
export function boarding44(s,api,reset){
  let removed
  for(const u of s.units){
    if(!u.scout30)continue
    if(u.cargo39?.some(v=>v.expires<=s.time)){
      u.cargo39=u.cargo39.filter(v=>!(v.expires<=s.time))
      if(!u.cargo39.length)delete u.cargo39
    }
    if(u.mode!=='unload'||!canAct(s,u))continue
    if(!u.cargo39?.length){begin(u,'stop',reset);continue}
    if(distance(u,u.goal)>spells39.Adro.range**2)continue
    unload39(s,u,u.goal,api)
    begin(u,'stop',reset)
  }
  for(const u of s.units){
    if(u.mode!=='load'||u.hp<=0)continue
    const v=s.units.find(t=>t.id===u.target)
    const cost=cargoCost44(u)
    if(!ship(v)||v.hp<=0||v.team!==u.team||v.owner!==u.owner||!cost||used44(v)+cost>capacity44){
      begin(u,'stop',reset)
      continue
    }
    if(distance(u,v)>spells39.Aloa.range**2||!canAct(s,u)||!canAct(s,v)||u.root>0)continue
    begin(u,'stop',reset)
    ;(v.cargo39??=[]).push(u)
    ;(removed??=new Set()).add(u)
    api.emit('skill',v,'Chở quân',v,{skillId:'Aloa',source:v.id,target:v.id,element:'nature'})
  }
  if(removed)s.units=s.units.filter(u=>!removed.has(u))
}

// Return false when the regular attack, repair or lane logic should take over.
export function turn44(s,u,dt,units,walk,reset,api){
  if(u.mode==='move'||u.mode==='unload'){
    if(walk(s,u,u.goal,dt)&&u.mode==='move')reset(u,'stop')
    return true
  }
  if(u.mode==='load'){
    const v=units.get(u.target)
    if(v&&distance(u,v)>spells39.Aloa.range**2)walk(s,u,v,dt)
    return true
  }
  if(u.mode==='follow'){
    const h=units.get(u.owner)
    if(!h||h.hp<=0){cancelAttack(u);u.target=0;return true}
    if(distance(u,h)>155**2){
      cancelAttack(u)
      u.target=0
      walk(s,u,h,dt)
      return true
    }
    delete u.route
    return !!(u.scout30||u.sapper30||u.worker||!u.damage)
  }
  if(u.mode==='attack'&&u.sapper30){
    const v=units.get(u.target)
    if(!validEnemy(s,u,v)||v.flying)reset(u,'stop')
    else if(distance(u,v)>(v.kind==='base'||v.kind==='tower'?190:90)**2)walk(s,u,v,dt)
    else detonate39(s,u,api)
    return true
  }
  return false
}
