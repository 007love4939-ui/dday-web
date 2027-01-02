// Classic spell effects share the world depth buffer with the Three.js view.
// This module owns visual state only. Nothing here changes simulation damage or RNG.
import * as T from './vendor/three.js'
import {art,specs as spellSpecs,beams} from './spellArt.js'
import {fountainArt} from './fountainArt28.js'
import {fountainsFor,atFountain} from './fountains28.js'
const specs={...spellSpecs,...fountainArt}
import war from './vendor/war3-fx.js'
import { corridor22 } from './spellCues22.js'

const root=new URL('./assets/spells/',import.meta.url)
const levelModel='levelupcaster'
export const levelDuration=specs[levelModel].seq[0][1]/1000
export const warmLevelUp=()=>load(levelModel).promise
const cache=new Map(), images=new Map(), bolts=new Map()
const channels=['c','t','m','f','h','a','b']
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const names=d=>channels.flatMap(k=>d[k]||[])
const groundTypes=new Set(['clap','stomp','wrath','sacrifice','terror','balance','knives','stars','immolate','whirl','intervene','tranquil','locust','starsphere'])
const centerTypes=new Set(['summon','aura','buff','shield'])
function image(id){
  if(!images.has(id)){
    const img=new Image()
    img.src=new URL(id+'.png',root).href
    images.set(id,img.decode().then(()=>img).catch(err=>{images.delete(id);throw err}))
  }
  return images.get(id)
}
function load(name){
  if(!cache.has(name)){
    const entry={}
    entry.promise=Promise.all([
      fetch(new URL(name+'.mdx',root)).then(r=>{
        if(!r.ok)throw Error('MDX '+name+' '+r.status)
        return r.arrayBuffer()
      }).then(b=>war.parseMDX(b)),
      Promise.all(Object.entries(specs[name].tex).map(async ([path,id])=>[path,await image(id)]))
    ]).then(([model,tex])=>Object.assign(entry,{model,tex})).catch(err=>{
      entry.error=true
      console.warn('MDX',name,err)
      return entry
    })
    cache.set(name,entry)
  }
  return cache.get(name)
}
// Classic lightning strips assume additive blending on an opaque framebuffer.
// Convert brightness to coverage before compositing the HUD over the world.
function glow(img){
  const surface=document.createElement('canvas')
  surface.width=img.width;surface.height=img.height
  const c=surface.getContext('2d')
  c.drawImage(img,0,0)
  const pixels=c.getImageData(0,0,img.width,img.height),p=pixels.data
  for(let i=0;i<p.length;i+=4){
    const peak=Math.max(p[i],p[i+1],p[i+2])
    if(!peak){p[i+3]=0;continue}
    const gain=255/peak
    p[i+3]=p[i+3]*peak/255
    p[i]*=gain;p[i+1]*=gain;p[i+2]*=gain
  }
  c.putImageData(pixels,0,0)
  return surface
}
export function warmSpells(ids){
  const work=new Set()
  for(const id of ids){
    const d=art[id]
    if(!d)continue
    for(const name of names(d))work.add(load(name).promise)
    if(d.l&&!bolts.has(d.l))work.add(image(beams[d.l]).then(img=>bolts.set(d.l,glow(img))).catch(()=>{}))
  }
  return Promise.all(work)
}

// The map's large hero models cover small stock impact meshes in the overhead camera.
const artSize={thunderclapcaster:2.15,thunderclaptarget:1.25,frostnovatarget:1.88,
  stormboltmissile:1.68,stormbolttarget:1.22,fireballmissile:1.58,frostwyrmmissile:1.6,
  blizzardtarget:1.22,boltimpact:1.42,blinkcaster:1.3,blinktarget:1.32,
  infernalmeteor3:1.1,monsoonbolttarget:1.4,warstompcaster:1.5}
const tempo={thunderclapcaster:.84,frostnovatarget:.68,infernalmeteor3:1.65}
// Build a bounded draw list from the original cast, the actual targets and map overrides.
export function spellPlan(e,units=[],preview=false){
  if(e.kind==='levelup')return [{
    name:levelModel,owner:e.source,x:e.x,y:e.y,z:6,delay:0,life:levelDuration,angle:0,size:1.32
  }]
  const d=art[e.skillId]
  if(!d)return []
  const k=d.type, chain=k==='chain'||k==='chainHeal'
  if(chain&&e.kind==='skill'&&!preview&&e.hops)return []
  const src=units.find(u=>u.id===e.source)
  const x=e.fromX??e.x,y=e.fromY??e.y
  const from={x,y,id:e.source},to={x:e.x,y:e.y,id:e.target}
  const center=groundTypes.has(k)||centerTypes.has(d.kind)
  const p=center?from:to
  const dir=Math.atan2(to.y-y,to.x-x),distance=Math.hypot(to.x-x,to.y-y)
  const result=[],scale=preview?.66:1
  const point=(a,r,angle)=>({x:a.x+Math.cos(angle)*r,y:a.y+Math.sin(angle)*r})
  const enemies=units.filter(u=>u.hp>0&&u.team!==e.team&&u.kind!=='tower'&&u.kind!=='base')
  const near=(a,r,list=enemies)=>list.filter(v=>Math.hypot(v.x-a.x,v.y-a.y)<=r).sort((a1,b)=>Math.hypot(a1.x-a.x,a1.y-a.y)-Math.hypot(b.x-a.x,b.y-a.y))
  const hit=Array.isArray(e.victims)?e.victims.map(id=>units.find(u=>u.id===id)).filter(Boolean):null
  const put=(list,a,opts={})=>{
    for(const name of new Set(list||[])){
      if(!specs[name])continue
      const planes=specs[name].seq
      const len=planes.find(([label,n])=>/^birth/i.test(label)&&n>100)?.[1]||planes.find(([label,n])=>/^stand/i.test(label)&&n>100)?.[1]||1000
      const size=(opts.size||1)*(artSize[name]||1)
      result.push({name,x:a.x,y:a.y,z:8,delay:0,life:clamp(len/1000/(tempo[name]||1),.38,4.9),angle:0,...opts,size:size*scale})
    }
  }
  const strike=(a,delay=0,opts={})=>put(d.h,a,{delay,...opts})
  if(e.stop41){
    if(e.skillId==='A078')strike(from,.5,{owner:e.source,z:185*scale,life:3})
    else{
      put(d.f,to,{life:.3})
      strike(to,.3,{z:65*scale})
    }
    return result
  }
  const beam=(a,b,delay=0)=>result.push({beam:d.l,x:a.x,y:a.y,z:92*scale,end:b,delay,life:k==='siphon'?2.96:.36,owner:a.id,follow:b.id})
  const speed=clamp(d.speed||1100,300,3200)
  const shoot=(a,b,delay=0,options={})=>{
    const length=Math.hypot(b.x-a.x,b.y-a.y)
    const life=preview?.55:clamp(length/speed,.26,1.9)
    const flight={delay,life,angle:Math.atan2(b.y-a.y,b.x-a.x),z:104*scale,end:b,endZ:80*scale,arc:(d.arc??.1)*length,follow:b.id,...options}
    put(d.m,a,flight)
    for(const name of d.m||[]){
      const death=specs[name].seq.find(([label])=>/^death/i.test(label))
      if(death&&death[1]>100)put([name],b,{delay:delay+flight.life,owner:b.id,death:true,z:flight.endZ,angle:flight.angle,life:Math.min(1.6,death[1]/1000),size:flight.size})
    }
    return delay+flight.life
  }
  const linger={divine:1+.65*(e.rank||1),frostArmor:7,manaShield:8,voodoo:5,immolate:8,stars:5.1,tranquil:6,rebirth:3,siphon:3}
  const owner=centerTypes.has(d.kind)||groundTypes.has(k)||['cloak','siphon','rebirth'].includes(k)
  const caster={owner:owner?e.source:0}
  if(linger[k]||d.kind==='aura')caster.life=linger[k]||6
  if(k==='manaShield'||k==='frostArmor')caster.z=82*scale
  if(d.kind==='aura')caster.size=e.ambient?1.46:1.73
  if(k==='clap'||k==='stomp')caster.z=22
  if(e.ambient){
    put(d.c,from,{...caster,life:Infinity})
    return result
  }
  // In Classic the armor and cloak belong to the chosen ally.
  if(!preview&&e.corridorRank&&to.id!=null&&(k==='frostArmor'||e.skillId==='A03L')){
    put(d.c,to,{...caster,owner:to.id})
    put(d.t,to,{owner:to.id,z:52*scale})
    return result
  }
  if(preview||d.kind!=='aura'||!e.passiveAura)put(d.c,from,caster)
  put(d.a,p,{life:1.2})
  if(d.kind==='aura'){
    put([...new Set([...(d.b||[]),...(d.t||[])])].filter(n=>!d.c?.includes(n)),from,{owner:from.id,life:6,z:48*scale})
    return result
  }
  if(e.pulse&&k==='omni'){
    strike(to,0,{owner:to.id,z:74})
    return result
  }
  if(chain||k==='fork'){
    const goals=k==='fork'?(hit||near(to,490).slice(0,3)):null
    for(const t of goals?.length?goals:[to]){
      beam(from,t)
      strike(t,0,{z:68*scale,owner:t.id})
      put(d.t,t,{owner:t.id})
    }
    return result
  }
  if(k==='link'){
    const anchor=e.corridorRank&&units.find(u=>u.id===to.id)
    if(!preview&&anchor?.link25?.source===from.id){
      for(const id of anchor.link25.ids){
        const u=units.find(v=>v.id===id)
        if(!u)continue
        put(d.t,u,{owner:u.id,z:52*scale})
        if(d.l&&id!==anchor.id)beam(anchor,u)
      }
      return result
    }
    put(d.t,from,{owner:from.id,z:52*scale})
    if(preview||to.id&&to.id!==from.id){
      if(d.l)beam(from,to)
      put(d.t,to,{owner:to.id,z:52*scale})
    }
    return result
  }
  // This projectile is a complete falling-star animation. Its landing point
  // is selected by the simulation on each tick, including after a reload.
  if(k==='starsphere'){
    if(!e.pulsed)put(d.m,to,{owner:to.id})
    return result
  }
  if(d.l)beam(from,to)
  if(['wave','breath','swarm','fireline','impale'].includes(k)){
    const length=preview?distance:corridor22(from,e,k).length,end=point(from,length,dir)
    if(d.m)shoot(from,end,0,{z:34*scale,endZ:30*scale,arc:0,size:1.15})
    if(k==='impale'||k==='fireline')for(let i=1;i<=6;i++)
      put(k==='impale'?d.f:d.h,point(from,i*length/6,dir),{angle:dir,delay:.074*i,size:.84})
    const victims=hit||near(p,300)
    for(const v of victims.length?victims.slice(0,6):[to]){
      const delay=clamp(Math.hypot(v.x-x,v.y-y)/speed,.04,.85)
      if(k!=='fireline')strike(v,delay)
      put(d.t,v,{delay,owner:v.id,z:40*scale})
    }
    return result
  }
  if(k==='knives'||k==='radial'){
    const origin=k==='radial'?to:from
    const victims=hit||near(origin,k==='radial'?e.radius||340:535)
    put(d.f,origin)
    for(const t of victims.length?victims.slice(0,8):Array.from({length:6},(_,j)=>point(origin,preview?110:k==='radial'?160:420,j*Math.PI/3))){
      const end=d.m?shoot(from,t,0,{arc:0}):0
      strike(t,end)
    }
    return result
  }
  if(['blizzard','storm','cluster','rockets'].includes(k)){
    const radius=preview?103:Math.min(390,e.radius||310)
    const count=k==='cluster'?18:k==='storm'?12:8
    if(d.f?.includes('monsoonrain'))put(d.f,to,{life:4.1})
    for(let i=0;i<count;i++){
      const a=point(to,i?radius*(.33+.59*((i*7)%11)/10):0,i*2.4+(e.id||0))
      const delay=k==='cluster'?i*.14:Math.floor(i/2)*.8+(i%2)*.14
      if(d.m){
        const impact=shoot(from,a,delay,{arc:radius*.56,endZ:14})
        strike(a,impact);put(d.f,a,{delay:impact})
      }
      else{
        if(!d.f?.includes('monsoonrain'))put(d.f,a,{delay})
        strike(a,delay)
      }
      put(d.t,a,{delay})
      put(d.a,a,{delay})
    }
    return result
  }
  if(k==='firefield'){
    put([...new Set([...(d.f||[]),...(d.h||[])])],p,{life:4.3})
    return result
  }
  if(['stars','locust','whirl','intervene','immolate','tranquil','quake','decay'].includes(k)){
    put(d.f,p,{life:8})
    const allies=k==='tranquil'||k==='intervene'
    const victims=near(p,e.radius||590,allies?units.filter(v=>v.team===e.team&&v.kind==='hero'):enemies).slice(0,4)
    for(let i=0;i<6;i++){
      const a=victims[i%victims.length]||point(p,preview?92:215,i*2.4)
      const delay=i*(k==='quake'||k==='decay'?1:.85)
      if(d.m)shoot(from,a,delay)
      if(k==='whirl')put(d.c,from,{delay,owner:from.id,size:.85})
      else strike(a,delay,{owner:a.id})
    }
    return result
  }
  if(['clap','stomp','terror','wrath','balance','sacrifice','fate'].includes(k)){
    const victims=hit||(k==='fate'?enemies.filter(u=>u.kind==='hero'):near(from,Math.max(370,e.radius||0)))
    for(const t of victims.length?victims.slice(0,7):[from]){
      strike(t,.06,{owner:t.id,z:k==='clap'?164*scale:8})
      put(d.t,t,{owner:t.id})
    }
    return result
  }
  if(d.kind==='summon'){
    const summons=units.filter(u=>u.owner===e.source&&u.hp>0).slice(-5)
    put(d.f,from)
    for(const a of summons.length?summons:[from]){
      put(d.t,a)
      strike(a)
    }
    return result
  }
  const a=k==='portal'&&src?src:p
  const timed=!preview&&e.launch!=null&&e.flight>e.launch
  const delay=d.m?shoot(from,a,timed?e.launch:0,timed?{life:e.flight-e.launch}:{}):0
  const duration={root:2,cyclone:2,sleep:3,net:2,venom:3,siphon:3,doom:4,renew:5,healingWard:5}
  const opt={delay,owner:a.id}
  if(duration[k])opt.life=duration[k]
  if(['sleep','silence','doom'].includes(k))opt.z=155*scale
  put(d.t,a,opt)
  put(d.f,a,{delay})
  put(d.b,a,{...opt,life:duration[k]||2.5})
  strike(a,delay,{owner:a.id,z:['hammer','bash','shard'].includes(k)?150*scale:10,...(['hammer','bash'].includes(k)?{life:1.6}:{})})
  return result
}

// In the original format X points forward and Z points up. Three.js uses Y up.
const basis=new T.Matrix4().makeRotationX(-Math.PI/2)
const forward=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2)
  .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2))
const view=new T.Matrix4(),local=new T.Matrix4(),spin=new T.Matrix4(),pos=new T.Vector3(),q=new T.Quaternion()
const position=new Float32Array(3),orientation=new Float32Array(4)
const blue=new Float32Array([.23,.55,1]),red=new Float32Array([1,.25,.12])
function phases(name,death){
  const seq=specs[name].seq
  const find=pat=>seq.findIndex(([s,len])=>pat.test(s)&&len>0&&len<90000)
  const b=find(/^birth/i),stand=find(/^stand/i),end=find(/^death/i)
  const i=death&&end>=0?end:b>=0?b:stand>=0?stand:find(/./)
  return {i,stand,duration:seq[i]?.[1]||1000}
}
function resources(gl){
  // Capture per-instance allocations, including emitter buffers left by the library.
  const held=[]
  const proxy=new Proxy(gl,{get(target,key){
    const f=target[key]
    if(typeof f!=='function')return f
    if(['createBuffer','createTexture','createProgram','createShader','createVertexArray','createFramebuffer','createRenderbuffer'].includes(key))
      return (...args)=>{const v=f.apply(target,args);if(v)held.push(['delete'+key.slice(6),v]);return v}
    return f.bind(target)
  }})
  return {proxy,release(){for(const [drop,v] of held)gl[drop](v);held.length=0}}
}
function makeActor(gl,name,entry){
  const handle=resources(gl)
  try{
    const actor=new war.ModelRenderer(entry.model)
    actor.initGL(handle.proxy)
    for(const [path,img] of entry.tex)actor.setTextureImage(path,img)
    return {actor,name,release:handle.release}
  }catch(err){handle.release();throw err}
}
function arc(ctx,job,from,to,age,pixelScale){
  const img=bolts.get(job.beam)
  if(!img||!from||!to)return
  const dx=to.x-from.x,dy=to.y-from.y,len=Math.hypot(dx,dy)
  if(len<2)return
  const rnd=n=>Math.sin(23.89*n+job.serial*11+Math.floor(age*16)*2.4)
  const count=clamp(Math.round(len/38),3,15)
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  ctx.globalAlpha=Math.min(1,(job.life-age)*6)
  ctx.translate(from.x,from.y);ctx.rotate(Math.atan2(dy,dx))
  let last=0
  const thick=clamp(46*pixelScale,11,30)
  for(let i=1;i<=count;i++){
    const j=i===count?0:rnd(i)*Math.min(len*.087,thick*.5),x=len/count
    ctx.save()
    ctx.translate((i-1)*x,last);ctx.rotate(Math.atan2(j-last,x))
    ctx.drawImage(img,(i-1)*img.width/count,0,img.width/count,img.height,0,-thick/2,Math.hypot(x,j-last)+1,thick)
    ctx.restore()
    last=j
  }
  ctx.restore()
}
export function createSpellLayer(renderer,{preview=false}={}){
  const gl=renderer.getContext()
  const pool=[],failed=new Set(),pending=new Set()
  let jobs=[],serial=0,draws=0,reused=0,disposed=false,time=0
  const bind=(job,data)=>{
    const i=pool.findIndex(x=>x.name===job.name)
    if(i>=0)reused++
    const item=i<0?makeActor(gl,job.name,data):pool.splice(i,1)[0]
    job.item=item
    const {actor}=item,ph=phases(job.name,job.death)
    job.standing=false
    if(i>=0){
      // Pooled MDX emitter state has its own clocks, independent of the sequence.
      actor.rendererData.globalSequencesFrames.fill(0)
      for(const emitter of actor.particlesController.emitters){
        emitter.particles.length=0;emitter.emission=0;emitter.squirtFrame=-1
      }
      for(const emitter of actor.ribbonsController.emitters){
        emitter.creationTimes.length=0;emitter.emission=0
      }
    }
    actor.setTeamColor(job.team===1?red:blue)
    actor.setSequence(ph.i)
    job.phase=ph
    job.last=0
  }
  const free=job=>{
    if(job.item){
      if(disposed||failed.has(job.name))job.item.release()
      else pool.push(job.item)
      job.item=null
    }
  }
  function clear(){
    jobs.forEach(free);jobs=[]
  }
  // Keep learned auras on their actual owner, including replays and late joins.
  function syncAuras(visible,heroes,at){
    const live=new Set()
    for(const {u} of visible){
      if(u.kind!=='hero'||u.hp<=0||!u.skillLevels)continue
      heroes.get(u.code)?.skills.forEach((skill,i)=>{
        if(!u.skillLevels[i]||art[skill.id]?.kind!=='aura')return
        const key=u.id+'-'+skill.id
        live.add(key)
        if(jobs.some(job=>job.aura===key))return
        const e={kind:'skill',id:u.id,source:u.id,target:u.id,x:u.x,y:u.y,
          skillId:skill.id,team:u.team,ambient:true}
        cast(e,[],at,key)
      })
    }
    jobs=jobs.filter(job=>{
      if(!job.aura||live.has(job.aura))return true
      free(job);return false
    })
  }
  // The structure and the two attached regeneration effects share the same
  // depth buffer and asset cache as spells. Their lifespan follows visibility.
  function syncFountains(s,visible,at,project,w,h,low,me){
    const live=new Set()
    function keep(key,name,f,owner,size,z){
      live.add(key)
      if(failed.has(name)||jobs.some(j=>j.fountain===key))return
      const wait=load(name).promise
      pending.add(wait)
      wait.finally(()=>pending.delete(wait))
      const job={name,x:f.x,y:f.y,angle:owner?0:f.angle,team:f.team,owner,z,size,
        fountain:key,life:Infinity,serial:++serial,start:at,event:{kind:'fountain'}}
      if(owner)jobs.push(job)
      else jobs.unshift(job)
    }
    for(const f of fountainsFor(s)){
      const p=project(f.x,f.y)
      if(p.x>=-250&&p.x<=w+250&&p.y>=-250&&p.y<=h+250)keep(f.code,f.code,f,0,1,0)
    }
    let count=low?2:6
    const allies=visible.filter(a=>atFountain(s,a.u)&&(a.u.hp<a.u.maxHp||a.u.mp<a.u.maxMp))
    allies.sort((a,b)=>Number(b.u===me)-Number(a.u===me)||Number(b.u.kind==='hero')-Number(a.u.kind==='hero'))
    for(const {u} of allies){
      if(count--<=0)break
      const scale=u.kind==='hero'?1.55:1
      if(u.hp<u.maxHp)keep('hp'+u.id,'anrm28',u,u.id,scale,20)
      if(u.mp<u.maxMp)keep('mp'+u.id,'anrl28',u,u.id,scale,20)
    }
    jobs=jobs.filter(j=>{
      if(!j.fountain||live.has(j.fountain))return true
      free(j);return false
    })
  }
  function cast(e,units,at,aura){
    const d=art[e.skillId]
    const level=e.kind==='levelup'
    if(disposed||(!d&&!level))return false
    if(preview)clear()
    if(!preview&&!aura&&d?.kind==='aura'){
      const existing=jobs.filter(j=>j.aura===e.source+'-'+e.skillId)
      if(existing.length){
        e.passiveAura=true
        for(const j of existing)j.boostUntil=at+6
      }
    }
    const plan=spellPlan(e,units,preview)
    if(!plan.length)return !!(e.hops||e.passiveAura||e.pulsed)
    const wait=level?warmLevelUp():warmSpells([e.skillId])
    pending.add(wait)
    wait.finally(()=>pending.delete(wait))
    for(const m of plan){
      if(failed.has(m.name))continue
      const job={...m,aura,serial:++serial,start:at+m.delay,team:e.team,skillId:e.skillId,event:e,spawn:at}
      if(level){
        // One burst per hero. Give it priority even on the low render budget.
        const old=jobs.findIndex(j=>j.event.kind==='levelup'&&j.owner===m.owner)
        if(old>=0)free(jobs.splice(old,1)[0])
        jobs.unshift(job)
      }else jobs.push(job)
    }
    // Under heavy fire keep learned auras alive. Evicting them causes a new
    // effect to be scheduled on every frame for the same owner.
    while(jobs.length>100){
      const i=jobs.findIndex(j=>!j.aura&&!j.fountain&&j.event.kind!=='levelup')
      free(jobs.splice(Math.max(i,0),1)[0])
    }
    return plan.some(m=>!failed.has(m.name))
  }
  function frame(camera,ctx,units,now,elev,project,scale=1,low=false,actors){
    if(disposed)return
    time=now
    if(!jobs.length&&!pool.length)return
    const lookup=jobs.length>5?new Map(units.map(u=>[u.id,u])):null
    const byId=id=>id&&(lookup?lookup.get(id):units.find(v=>v.id===id))
    let budget=preview?16:low?12:34,started=false
    // Reserve room for new casts even when many visible heroes have auras.
    let ambient=low?4:12
    const width=ctx.canvas.clientWidth,height=ctx.canvas.clientHeight
    const active=[]
    try{
      for(const job of jobs){
        const attached=job.event.kind==='levelup'
        const hero=attached&&actors?.get(job.owner)
        if(attached&&(!hero||hero.levelFx!==job.event)){free(job);continue}
        let age=time-job.start
        if(age<0){active.push(job);continue}
        const data=job.name?load(job.name):null
        if(data?.error||failed.has(job.name)){
          job.event.classic=false;free(job);continue
        }
        if((data&&!data.model)||(job.beam&&!bolts.has(job.beam))){
          if(age<2||job.fountain)active.push(job)
          else job.event.classic=false
          job.loading=true
          continue
        }
        if(job.loading){job.loading=false;job.start=now;age=0}
        if(age>=job.life){free(job);continue}
        const a=hero||(job.fountain&&actors?.get(job.owner))||byId(job.owner)||job,b=byId(job.follow)||job.end
        if(job.beam){
          arc(ctx,job,project(a.x,a.y,elev(a.x,a.y)+job.z),project(b.x,b.y,elev(b.x,b.y)+job.z),age,scale)
          active.push(job);draws++;continue
        }
        const f=job.end?clamp(age/job.life,0,1):0
        const x=a.x+((b?.x??a.x)-a.x)*f,y=a.y+((b?.y??a.y)-a.y)*f
        const z=elev(x,y)+job.z+((job.endZ??job.z)-job.z)*f+4*(job.arc||0)*f*(1-f)
        const v=project(x,y,z)
        if(!preview&&(v.x< -250||v.y< -250||v.x>width+250||v.y>height+250)){
          free(job)
          // A missile can start outside the camera but land inside it.
          if(job.end||job.aura)active.push(job)
          continue
        }
        if((!job.fountain&&budget<=0)||(job.aura&&ambient<=0)){
          free(job);active.push(job);continue
        }
        if(!started){
          renderer.resetState()
          gl.bindVertexArray?.(null)
          gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
          gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
          gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
          gl.enable(gl.DEPTH_TEST)
          gl.depthFunc(gl.LEQUAL)
          started=true
        }
        try{
          if(!job.item)bind(job,data)
          const {actor}=job.item
          local.makeTranslation(x,z,-y).multiply(basis).multiply(spin.makeRotationZ(job.angle))
          local.scale(pos.setScalar(job.size*(job.boostUntil>now?1.2:1)))
          view.multiplyMatrices(camera.matrixWorldInverse,local)
          pos.copy(camera.position).applyMatrix4(spin.copy(local).invert()).toArray(position)
          q.setFromRotationMatrix(spin.extractRotation(local)).invert().multiply(camera.quaternion).multiply(forward).toArray(orientation)
          actor.setCamera(position,orientation)
          const phase=job.phase
          let end=age*1000*(tempo[job.name]||1)
          if(!job.death&&phase.stand>=0&&phase.i!==phase.stand&&end>=phase.duration&&!job.standing){
            actor.setSequence(phase.stand)
            job.standing=true
            job.last=phase.duration
          }
          if(!job.standing&&phase.stand<0&&phase.duration>100)end=Math.min(phase.duration-1,end)
          let delta=clamp(end-job.last,0,350)
          job.last=end
          do{
            const step=Math.min(33,delta)
            actor.update(step)
            delta-=step
          }while(delta>.01)
          actor.render(view.elements,camera.projectionMatrix.elements,{})
          draws++;if(!job.fountain)budget--
          if(job.aura)ambient--
          active.push(job)
        }catch(err){
          failed.add(job.name);job.event.classic=false;free(job)
          console.warn('Spell MDX',job.name,err)
        }
      }
    }finally{
      if(started)renderer.resetState()
    }
    jobs=active
    while(pool.length>(preview?5:low?9:25))pool.shift().release()
  }
  const canShow=name=>!failed.has(name)&&!!cache.get(name)?.model
  return {cast,frame,clear,syncAuras,syncFountains,canShow,ready:()=>Promise.all([...pending]),stats:()=>({
    active:jobs.length,draws,reused,slots:pool.length,failed:[...failed],models:[...new Set(jobs.map(v=>v.name||v.beam))]
  }),dispose(){disposed=true;clear();for(const x of pool)x.release();pool.length=0}}
}
