// Terrain and cover use the same 64-unit sample grid as the ground mesh.
import { elevations, groves } from './terrainData.js'
const clamp=(v,n)=>Math.max(0,Math.min(n,v))
const cell=(x,y)=>clamp(Math.round((x+8192)/64),256)+257*clamp(Math.round((y+6144)/64),144)
const cover=new Uint8Array(257*145)
for(const [x,y] of groves){
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)
    if(!i||!j)cover[cell(x+64*i,y+64*j)]=1
}
const building=u=>u.kind==='base'||u.kind==='tower'
export const sight=u=>u.kind==='hero'?1500:u.kind==='base'?1550:u.kind==='tower'?Math.max(950,u.range||0):u.flying?1150:800
export function lineOfSight(u,v){
  const dx=v.x-u.x,dy=v.y-u.y,dist=dx*dx+dy*dy
  if(dist>sight(u)**2)return false
  if(dist<=315**2 || u.flying || v.flying || building(u))return true
  const from=elevations[cell(u.x,u.y)],dest=cell(v.x,v.y)
  if(elevations[dest]>from+86 || (cover[dest]&&dist>510**2))return false
  const steps=Math.ceil(Math.sqrt(dist)/96)
  for(let n=1;n<steps;n++){
    const k=cell(u.x+dx*n/steps,u.y+dy*n/steps)
    if(elevations[k]>from+100 || (cover[k]&&dist>620**2))return false
  }
  return true
}
export function seenBy(s,team,v){
  if(!s.fog || v.team===team || team>1 || building(v) || s.winner!=null)return true
  if(v.cloakUntil>s.time)return false
  for(const u of s.units){
    if(u.team!==team||u.hp<=0||Math.abs(u.x-v.x)>2000||Math.abs(u.y-v.y)>2000)continue
    if(lineOfSight(u,v))return true
  }
  return false
}
function visibleEvents(s,team,ids){
  const events=[]
  for(const e of s.events){
    if(e.kind==='announce'||e.kind==='kill'){
      events.push({kind:e.kind,id:e.id,t:e.t,text:e.text,team:e.team,x:0,y:0})
      continue
    }
    if((e.source&&!ids.has(e.source))||(e.target&&!ids.has(e.target)))continue
    if(e.team!==team && !seenBy(s,team,e))continue
    if(Number.isFinite(e.fromX)&&!seenBy(s,team,{x:e.fromX,y:e.fromY}))continue
    events.push(e)
  }
  return events
}
// Plans and counters must remain on the authoritative game even as units are filtered.
export function botView(s,team){
  if(!s.fog)return s
  s.aiTeams??=[{},{}]
  s.botStats??={}
  const units=s.units.filter(v=>seenBy(s,team,v))
  return {...s,units,events:visibleEvents(s,team,new Set(units.map(u=>u.id)))}
}
export function teamView(s,team){
  if(!s.fog||s.winner!=null||team==null||s.viewTeam===team)return s
  const units=s.units.filter(v=>seenBy(s,team,v))
  const ids=new Set(units.map(v=>v.id))
  const roster=s.units.filter(u=>u.kind==='hero').map(u=>({
    slot:u.slot,team:u.team,code:u.code,name:u.name,level:u.level,kills:u.kills,deaths:u.deaths,assists:u.assists
  }))
  const visible=units.map(u=>{
    if(u.team===team)return u
    const {goal,route,mines,portalGoal,aim,bolts,windup,step31,stepAttack31,lureAfter31,...view}=u
    if(!ids.has(u.target))view.target=0
    return view
  })
  const orders=[null,null]
  orders[team]=s.orders[team]
  return {rules:s.rules,settings:s.settings,size:s.size,seed:s.seed,time:s.time,winner:s.winner,
    score:s.score,wave:s.wave,nextWave:s.nextWave,lanes:s.lanes,eventId:s.eventId,
    classicStock:s.classicStock,flagCount:s.flagCount,noRepair:s.noRepair,
    judgeId:s.judgeId,bounty:s.bounty,survival:s.survival,orders,
    units:visible,events:visibleEvents(s,team,ids),fog:true,viewTeam:team,roster}
}

// Soft team visibility mask in canvas coordinates. Occlusion itself is decided by lineOfSight.
const layers=new WeakMap()
export function drawFog(ctx,s,project,width,height,scale,mini=false){
  if(!s.fog||s.viewTeam==null||s.winner!=null)return
  let layer=layers.get(ctx)
  if(!layer){
    const c=document.createElement('canvas')
    layer={c,g:c.getContext('2d')}
    layers.set(ctx,layer)
  }
  const {c,g}=layer,ratio=mini?.55:.20
  const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio))
  if(w!==c.width||h!==c.height){c.width=w;c.height=h}
  g.globalCompositeOperation='source-over'
  g.fillStyle='#05101d'
  g.fillRect(0,0,w,h)
  g.globalCompositeOperation='destination-out'
  for(const u of s.units){
    if(u.team!==s.viewTeam||u.hp<=0)continue
    const p=project(u.x,u.y),r=sight(u)*scale*ratio
    const x=p.x*ratio,y=p.y*ratio
    if(x< -r||y< -r||x>w+r||y>h+r||r<=0)continue
    const glow=g.createRadialGradient(x,y,r*.53,x,y,r)
    glow.addColorStop(0,'#000')
    glow.addColorStop(1,'transparent')
    g.fillStyle=glow
    g.fillRect(x-r,y-r,2*r,2*r)
  }
  ctx.save()
  ctx.globalAlpha=mini?.69:.41
  ctx.drawImage(c,0,0,width,height)
  ctx.restore()
}
