import {drawRitual50,ritualCamera50} from './ritualView50.js'
import {sourceScale36} from './unitScale36.js'
import {concealed36} from './guardPosts36.js'
import { drawFog } from './vision22.js'
import {light45} from './day45.js'
// The network and simulation never depend on WebGL. Both views use WC3 coordinates.
import * as T from './vendor/three.js'
import { createTerrain } from './terrain.js'
import { createModels } from './models.js'
import { BOUNDS } from './world.js'
import { HEROES } from './data.js'
import { classicSkill } from './classicSkill19.js'
import { allyTarget } from './ui.js'
import { drawFountains } from './fountainUI28.js'
import { fountainsFor } from './fountains28.js'
import { shops30,canReach30 } from './trade30.js'
import { drawShops30,shopHit30 } from './shopSigns30.js'
import { announcements } from './announcements38.js'
import { soundEvent, warmAudio, stopAudio, fountainSound } from './sfx.js'
import { art as spellArt } from './spellArt.js'
import { createSpellLayer, warmSpells, warmLevelUp, levelDuration } from './classicSpells.js'
import { drawEffects, drawBars, drawAura, drawLevelUp, drawTimeFields41 } from './effects.js'
import { drawTarget22 } from './spellCues22.js'
import { createBudget23, resolution23, culled23 } from './renderBudget23.js'

const [L,B,R,U]=BOUNDS, clamp=(v,l,h)=>Math.max(l,Math.min(h,v))
const rad=Math.PI/180, angle=54*rad, fov=31, sin=Math.sin(angle), cos=Math.cos(angle)
const scaleY=2*Math.tan(fov*rad/2), heights={hero:245,creep:133,tower:354,base:446}
const metadata=new Map(HEROES.map(h=>[h.id,h]))
const image=url=>{let i=new Image(); i.src=url;return i}

export function createRenderer(canvas,{onPick,onPan,noticeClearance}={}) {
  let renderer,models,terrain,active=true,low=false,lastRatio=0
  let w=0,h=0,ratio=1,hw=0,hh=0,worldW,worldH,now=0,current=null
  let cx=0,cy=-1970,cz=0,follow=true,focusSet=false,dist=3100,desired=3100,frameIndex=0,culled=0
  let cursor=null,aim=null,ping=null,fx=[],lastSeen=-1,me,lastTime=0
  const small=matchMedia('(pointer:coarse)').matches, actors=new Map(),pointers=new Map()
  const budget=createBudget23(small,navigator.deviceMemory)
  let level=null,sun,sky,rim,selection=null,locked=null
  let squad=null
  const camera=new T.PerspectiveCamera(fov,1,30,16000),scene=new T.Scene()
  const buffer=document.createElement('canvas')
  Object.assign(buffer.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:getComputedStyle(canvas).zIndex})
  buffer.setAttribute('aria-hidden','true')
  canvas.after(buffer)
  const ctx=buffer.getContext('2d')
  canvas.style.touchAction='none'
  canvas.style.cursor='crosshair'
  const map=image('assets/minimap.jpg'), portraits=new Map()
  let spells,firstHero,spellReady
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:!small,powerPreference:'high-performance',alpha:false})
    renderer.outputColorSpace=T.SRGBColorSpace
    scene.background=new T.Color(0x1a2c35)
    sky=new T.HemisphereLight(0xfff5ee,0xb7c4e2,1.55)
    sun=new T.DirectionalLight(0xffebc0,2.0)
    rim=new T.DirectionalLight(0xb6eaff,0.75)
    sun.position.set(-2900,4900,2100)
    rim.position.set(520,810,-1360)
    scene.add(sky,sun,rim)
    terrain=createTerrain(scene)
    scene.getObjectByName('Dalaran')?.traverse(o=>{if(o.isMesh)o.receiveShadow=true})
    scene.add(sun.target)
    sun.shadow.bias=-.00035
    sun.shadow.normalBias=2.3
    sun.shadow.camera.near=400
    sun.shadow.camera.far=12500
    renderer.shadowMap.type=T.PCFSoftShadowMap
    models=createModels({compact:renderer.capabilities.isWebGL2})
    scene.add(camera)
    spells=createSpellLayer(renderer)
  } catch(err) {
    console.warn('Chuyển sang bản đồ chiến thuật',err)
    renderer?.dispose()
    renderer=null
  }
  function applyQuality(next){
    if(level===next)return
    level=next
    low=next==='low'
    models?.quality?.(next)
    terrain?.quality?.(next)
    if(!renderer)return
    const size=resolution23(1,1,1,next,1).shadow
    if(sun.shadow.map&&sun.shadow.map.width!==size){
      sun.shadow.map.dispose()
      sun.shadow.map=null
    }
    renderer.shadowMap.enabled=sun.castShadow=!!size
    if(size)sun.shadow.mapSize.setScalar(size)
  }
  function qualityMode(q){
    budget.set(q)
    applyQuality(budget.level)
  }
  qualityMode('auto')
  const elev=(x,y)=>terrain?.height(x,y)||0
  // Ensure the first view contains the actual models and terrain. Resource reuse
  // also avoids flashes on the first pan between bases or first meeting in lane.
  let primed=false
  function ready(){
    const pending=visible.map(a=>actors.get(a.u.id)?.group?.userData.ready)
    pending.push(terrain?.ready,models?.preload?.(visible.map(a=>a.u)),spellReady,spells?.ready())
    scene.traverse(obj=>{
      const map=obj.material?.map
      if(map&&!map.image&&!map.isDataTexture&&map.source?.data==null){
        pending.push(new Promise(resolve=>{
          const started=performance.now()
          function check(){
            if(map.image||!active||performance.now()-started>8000)return resolve()
            requestAnimationFrame(check)
          }
          check()
        }))
      }
    })
    return Promise.race([Promise.allSettled(pending),new Promise(r=>setTimeout(r,9000))])
  }
  let visible=[],lastRender=0,shopSpots=[],shopHud=[]
  const vector=new T.Vector3(), intersection=new T.Vector3(), ray=new T.Raycaster()
  function project(x,y,z=elev(x,y)){
    if(!renderer)return {x:hw+(x-cx)*w/worldW,y:hh-(y-cy)*h/worldH-z*h/worldH*.7}
    vector.set(x,z,-y).project(camera)
    return {x:hw*(1+vector.x),y:hh*(1-vector.y)}
  }
  function unproject(x,y){
    if(!renderer){
      const wx=cx+(x-hw)*worldW/w
      let wy=cy-(y-hh)*worldH/h
      for(let i=0;i<4;i++)wy=cy-(y-hh)*worldH/h-.7*elev(wx,wy)
      return {x:wx,y:wy}
    }
    ray.setFromCamera({x:x/hw-1,y:1-y/hh},camera)
    let z=cz
    for(let i=0;i<4;i++){
      let d=(z-ray.ray.origin.y)/ray.ray.direction.y
      ray.ray.at(d,intersection)
      const t=elev(intersection.x,-intersection.z)
      if(Math.abs(z-t)<1)break
      z=t
    }
    return {x:intersection.x,y:-intersection.z}
  }
  function aimedSkill(){
    const raw=aim!=null&&me&&metadata.get(me.code)?.skills[aim]
    return raw&&classicSkill(current,raw,me.skillLevels[aim]||1)
  }
  function select(x,y,touch){
    const p=unproject(x,y)
    const skill=aimedSkill()
    let best=Infinity
    for(const a of visible){
      const u=a.u
      if(skill?.allyTarget ? !allyTarget(me,u,skill) : u.hp<=0||u.id===me?.id)continue
      if(squad){
        if(squad.op==='attack'&&u.team===me?.team)continue
        if(squad.op==='repair'&&(u.team!==me?.team||!['base','tower'].includes(u.kind)))continue
        if(!squad.op&&!squad.owned.has(u.id))continue
      }
      const r=Math.max(touch?23:12,a.radius,u.giant50?a.tall*.38:0)
      const d=Math.hypot(a.x-x,(a.y-a.tall*.42-y)*.82)/r
      const bias=!squad&&u.team===me?.team ? 0.29 : 0
      if(d<1.1&&d+bias<best){best=d+bias;p.target=u.id}
    }
    p.x=clamp(Math.round(p.x),L,R)
    p.y=clamp(Math.round(p.y),B,U)
    if(!squad&&aim==null&&!selection&&me){
      const a=shopHit30(shopSpots,x,y,touch)
      // Keep hostile units targetable even in the middle of a marketplace.
      if(a&&(p.target==null||visible.find(v=>v.u.id===p.target)?.u.team===me.team)){
        p.site=a.site.id;p.x=a.site.x;p.y=a.site.y
        delete p.target
      }
    }
    return p
  }
  function relative(e){
    const rect=canvas.getBoundingClientRect()
    return {x:e.clientX-rect.left,y:e.clientY-rect.top}
  }
  function zoom(factor){
    if(factor>0)desired=clamp(desired/factor,1350,6500)
  }
  const ritualCam=ritualCamera50()
  function pan(dx,dy){
    ritualCam.cancel()
    if(!Number.isFinite(dx+dy))return
    cx=clamp(cx+dx,L+100,R-100)
    cy=clamp(cy+dy,B+100,U-100)
    follow=false;focusSet=true
  }
  const signal=new AbortController()
  const listen=(name,fn)=>canvas.addEventListener(name,fn,{signal:signal.signal,passive:false})
  const span=()=>{const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  listen('pointerdown',e=>{
    if(!active)return
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    const p=relative(e)
    cursor=p
    pointers.set(e.pointerId,{...p,start:p,dragged:e.button===1})
    if(pointers.size>1)for(const a of pointers.values())a.pinched=a.dragged=true
  })
  listen('pointermove',e=>{
    cursor=relative(e)
    let a=pointers.get(e.pointerId)
    if(!a)return
    const old=pointers.size===2?span():0
    const dx=a.x-cursor.x,dy=a.y-cursor.y
    a.x=cursor.x;a.y=cursor.y
    if(old>0){zoom(span()/old);return}
    // Lifting one finger at the end of a pinch must not detach the camera.
    if(a.pinched)return
    if(!a.dragged&&Math.hypot(a.x-a.start.x,a.y-a.start.y)>(e.pointerType==='touch'?10:5))a.dragged=true
    if(a.dragged&&worldW){pan(dx*worldW/w,-dy*worldH/h);onPan?.()}
  })
  listen('pointercancel',e=>pointers.delete(e.pointerId))
  listen('lostpointercapture',e=>pointers.delete(e.pointerId))
  listen('pointerleave',()=>cursor=null)
  listen('pointerup',e=>{
    const a=pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if(!active||!a||a.dragged||!current||!worldW)return
    const {x,y}=relative(e), p=select(x,y,e.pointerType==='touch')
    if(typeof onPick==='function'&&onPick(p)!==false)
      ping={...p,t:now,kind:'ping',team:me?.team}
    if(e.pointerType==='touch')cursor=null
  })
  listen('wheel',e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-200,200)*.0015))})
  listen('contextmenu',e=>e.preventDefault())
  function measure(dt){
    budget.sample(primed&&!document.hidden?dt:0)
    applyQuality(budget.level)
    const W=canvas.clientWidth,H=canvas.clientHeight
    if(!W||!H)return false
    const {hud:next,world:renderRatio}=resolution23(W,H,devicePixelRatio||1,level,budget.scale)
    const resized=w!==W||h!==H
    if(resized||lastRatio!==renderRatio){
      lastRatio=renderRatio
      renderer?.setDrawingBufferSize(W,H,renderRatio)
    }
    if(resized||ratio!==next){
      w=W;h=H;hw=w/2;hh=h/2;ratio=next
      buffer.width=Math.round(w*ratio);buffer.height=Math.round(h*ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)
      camera.aspect=w/h
      camera.updateProjectionMatrix()
    }
    if(resized||frameIndex%60===0){
      const rect=canvas.getBoundingClientRect()
      shopHud=[]
      for(const el of document.querySelectorAll('#hud .topbar>*,#hud .character,#hud .mapBox')){
        const b=el.getBoundingClientRect()
        if(b.width&&b.height)shopHud.push({x:b.left-rect.left+b.width/2,y:b.top-rect.top+b.height/2,w:b.width/2,h:b.height/2})
      }
    }
    return true
  }
  let vx=0,vy=0,vz=0,zoomSpeed=0,previousSlot
  // Critically damped spring. The solution is independent of display frame rate,
  // including when the simulation runs at 2x or the player is paused.
  function spring(position,velocity,target,rate,dt){
    const delta=position-target,term=velocity+rate*delta,e=Math.exp(-rate*dt)
    return [target+(delta+term*dt)*e,(velocity-rate*term*dt)*e]
  }
  function track(dt){
    ;[dist,zoomSpeed]=spring(dist,zoomSpeed,desired,19,dt)
    worldW=dist*scaleY*w/h
    worldH=dist*scaleY/sin
    const cut=ritualCam.frame(current,me,cx,cy)
    if(cut){
      cx=cut.x;cy=cut.y;vx=vy=0
    }else if(follow&&me&&me.hp>0){
      const x=me.x+(me.team?-1:1)*Math.min(180,worldW*.042),y=me.y-worldH*.073
      if(!focusSet||me.slot!==previousSlot||Math.abs(cx-x)>worldW||Math.abs(cy-y)>worldH){
        cx=x;cy=y;cz=elev(x,y);vx=vy=vz=0;focusSet=true
      }else{
        ;[cx,vx]=spring(cx,vx,x,22,dt)
        ;[cy,vy]=spring(cy,vy,y,22,dt)
      }
      previousSlot=me.slot
    }
    ;[cz,vz]=spring(cz,vz,elev(cx,cy),15,dt)
    if(sun?.castShadow){
      // Snap the light to its shadow-map texel. This avoids shimmering on pans.
      const radius=Math.ceil(Math.min(4950,Math.hypot(worldW,worldH)*.59+200)/64)*64
      const texel=2*radius/sun.shadow.mapSize.x
      const x=Math.round(cx/texel)*texel,z=-Math.round(cy/texel)*texel
      sun.target.position.set(x,0,z)
      sun.position.set(x-2900,4900,z+2100)
      const c=sun.shadow.camera
      if(c.right!==radius){
        c.left=c.bottom=-radius
        c.right=c.top=radius
        c.updateProjectionMatrix()
      }
    }
    camera.position.set(cx,cz+dist*sin,-cy+dist*cos)
    camera.lookAt(cx,cz,-cy)
    camera.updateMatrixWorld()
  }
  function cleanupActor(a){
    if(!a.group)return
    a.group.removeFromParent()
    a.group.userData.release?.()
    a.group=null
  }
  function process(s,dt){
    visible.length=0
    frameIndex++;culled=0
    const px=w/worldW,lerp=1-Math.exp(-dt*18),turn=1-Math.exp(-dt*19)
    for(const u of s.units){
      let a=actors.get(u.id)
      const modelScale=sourceScale36(u)
      if(a&&(modelScale!==a.modelScale||u.code!==a.code||u.team!==a.team||u.kind!==a.kind)){
        cleanupActor(a);a=null
      }
      if(!a){
        a={x:u.x,y:u.y,angle:u.facing||0,u,id:u.id,group:null,appeared:now,
          code:u.code,kind:u.kind,team:u.team,modelScale}
        actors.set(u.id,a)
      }
      a.u=u;a.tick=frameIndex
      // Solo mutates units in place. Keep the previous number on the actor so
      // snapshots, shared XP and a five-level training command use the same path.
      const gained=u.kind==='hero'&&u.level>a.level
      if(u.kind==='hero')a.level=u.level
      if(a.levelFx&&now-a.levelFx.t>=levelDuration)a.levelFx=null
      if(u.hp<=0){
        a.levelFx=null
        if(a.group){
          if(!a.down)a.down=s.time
          if(u.kind==='base'||u.kind==='tower'||s.time-a.down>.84)cleanupActor(a)
          else {
            a.group.userData.animate?.('death',(s.time-a.down)*2.6,dt)
            a.group.position.y=elev(a.x,a.y)-Math.max(0,s.time-a.down-.54)*220
          }
        }
        continue
      }
      a.down=0
      // Keep an unseen enemy out of both the scene and the hit-test list.
      if(s.rules==='classic'&&me&&u.team!==me.team&&concealed36(s,me.team,u)){
        a.levelFx=null
        cleanupActor(a)
        a.x=u.x;a.y=u.y
        continue
      }
      const k=(u.x-a.x)**2+(u.y-a.y)**2>160000?1:lerp
      a.x+=(u.x-a.x)*k;a.y+=(u.y-a.y)*k
      const z=elev(a.x,a.y)
      const p=project(a.x,a.y,z)
      if(culled23(p,w,h,px,u)){
        if(gained&&u.id===me?.id)soundEvent({kind:'levelup',own:true})
        a.levelFx=null
        culled++
        a.angle=u.facing||0
        if(a.group){
          a.group.visible=false
          if(now-a.drawn>(low?.9:2.8))cleanupActor(a)
        }
        continue
      }
      if(gained){
        const e={kind:'levelup',source:u.id,own:u.id===me?.id,x:a.x,y:a.y,team:u.team,t:now}
        a.levelFx=e
        e.classic=spells?.cast(e,s.units,now)
        soundEvent(e,e.own?0:clamp(p.x/w*2-1,-1,1))
      }
      const da=(u.facing||0)-a.angle
      if(da)a.angle+=Math.atan2(Math.sin(da),Math.cos(da))*turn
      a.drawn=now
      if(renderer&&!a.group&&!a.failed){
        try{
          a.group=models.make(u)
          if(a.group)scene.add(a.group)
          else a.failed=true
        }catch(e){a.failed=true; console.warn(u.code,e)}
      }
      if(a.group){
        a.group.visible=true
        a.group.position.set(a.x,z+(u.liftUntil>s.time?105:0),-a.y)
        a.group.scale.setScalar(u.hexUntil>s.time ? .52 : u.formScale||1)
        if(u.kind==='hero'||u.kind==='creep'||u.commander)a.group.rotation.y=a.angle
        const detail=u.kind==='hero'||u.commander||u.boss||u.id===locked?1:clamp(px*2*(low?.63:1),.23,1)
        a.group.userData.animate?.(u.anim||'stand',u.stoppedAt41??s.time,u.stopUntil41?0:dt,detail,u.id===locked,u.guardSpeed??u.speed)
      }
      const body=a.group?.userData
      const bodyFactor=u.hexUntil>s.time ? .52 : u.formScale||1
      const size=body?.bodyHeight!=null?body.bodyHeight+6:
        u.commander?225:u.code==='N010'?365:u.boss?287:u.spawner?249:(heights[u.kind]||160)*(modelScale||1)
      const tall=p.y-project(a.x,a.y,z+size*bodyFactor+(u.liftUntil>s.time?105:0)).y
      const radius=clamp(px*((u.kind==='hero'||u.illusion)?bodyFactor:1)*(body?.hitRadius??(u.boss?137:({hero:100*(modelScale||1),creep:60*(modelScale||1),commander:105,tower:110,base:192}[u.kind]||80))),4,200)
      visible.push({x:p.x,y:p.y,z,tall,radius,u,own:u.id===me?.id,group:!!a.group})
    }
    for(const [id,a] of actors)if(a.tick!==frameIndex){cleanupActor(a);actors.delete(id)}
    visible.sort((a,b)=>a.y-b.y)
  }
  function tactical(){
    ctx.fillStyle='#162325';ctx.fillRect(0,0,w,h)
    if(map.naturalWidth)ctx.drawImage(map,hw+(L-cx)*w/worldW,hh-(U-cy)*h/worldH,(R-L)*w/worldW,(U-B)*h/worldH)
  }
  function token(a){
    const u=a.u,r=clamp(a.radius,9,58)
    if(!portraits.has(u.code)&&metadata.get(u.code)?.icon)portraits.set(u.code,image(metadata.get(u.code).icon))
    const img=portraits.get(u.code)
    ctx.save()
    ctx.translate(a.x,a.y-a.tall*.46)
    ctx.beginPath()
    if(u.kind==='tower'||u.kind==='base')ctx.rect(-r*.77,-r*.77,1.54*r,1.54*r)
    else ctx.arc(0,0,r,0,2*Math.PI)
    ctx.fillStyle=u.team?'#993f3e':'#20569d';ctx.fill()
    ctx.strokeStyle=a.own?'#fff198':u.team?'#ff8a85':'#82caff';ctx.lineWidth=3;ctx.stroke()
    if(img?.naturalWidth){ctx.clip();ctx.drawImage(img,-r,-r,r*2,r*2)}
    else {ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold '+Math.round(r)+'px Georgia';ctx.fillText(u.kind==='base'?'♛':u.kind==='tower'?'♜':'◆',0,r*.34)}
    ctx.restore()
  }
  const notices=announcements()
  function eventEffects(s){
    lastTime=s.time
    spells?.syncFountains(s,visible,now,project,w,h,low,me)
    spells?.syncAuras(visible,metadata,now)
    for(const e of s.events){
      if(e.id<=lastSeen)continue
      lastSeen=e.id
      if(s.time-e.t>1.2||e.kind==='msg')continue
      if(e.kind==='announce'){notices.add(e);continue}
      const p=project(e.x,e.y)
      if(p.x<-90||p.y<-90||p.x>w+90||p.y>h+90){
        // Global spells can land inside the camera when the caster is offscreen.
        if(e.skill==='aoe'&&e.victims?.some(id=>visible.some(a=>a.u.id===id))){
          spells?.cast({...e,corridorRank:s.rules==='classic'?e.rank||1:undefined},s.units,now)
          soundEvent(e)
        }else if(e.kind==='skill'&&e.source===me?.id)soundEvent(e)
        continue
      }
      const entry={...e,t:now}
      if(s.rules==='classic'&&e.skillId)entry.corridorRank=e.rank||1
      if(spells&&e.skillId)entry.classic=spells.cast(entry,s.units,now)
      fx.push(entry)
      const art=e.skillId&&spellArt[e.skillId]
      const distance=Math.hypot(e.x-e.fromX,e.y-e.fromY)
      const flight=art?.m&&Number.isFinite(distance)
        ?clamp((art.type==='swarm'||art.type==='wave'?880:distance)/clamp(art.speed||1100,300,3200),.26,1.9):undefined
      soundEvent(e,clamp(p.x/w*2-1,-1,1),e.flight??flight)
    }
    fx=fx.filter(e=>now-e.t<Math.max(1.4,(e.flight||0)+.32)).slice(low?-42:-96)
    if(ping&&now-ping.t>.52)ping=null
    spells?.frame(camera,ctx,s.units,now,elev,project,w/worldW,low,actors)
    const notice=notices.frame(now,soundEvent)
    drawEffects(ctx,notice?fx.concat(notice):fx,ping,project,elev,now,w/worldW,low,notice?noticeClearance?.():0)
  }
  function drawLock(a){
    const r=clamp(a.radius+5,15,94)
    ctx.save()
    ctx.translate(a.x,a.y)
    ctx.scale(1,.79)
    ctx.shadowColor='#ff1a13';ctx.shadowBlur=6
    ctx.strokeStyle='#f42b2c';ctx.lineWidth=3
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()
    ctx.strokeStyle='#ffb399';ctx.lineWidth=1.6
    ctx.fillStyle='#ff4c35'
    for(let i=0;i<4;i++){
      ctx.rotate(Math.PI/2)
      ctx.beginPath();ctx.arc(0,0,r,-.5,.5);ctx.stroke()
      ctx.beginPath();ctx.moveTo(r+2,0);ctx.lineTo(r+10,-4);ctx.lineTo(r+10,4);ctx.closePath();ctx.fill()
    }
    ctx.restore()
  }
  function drawRange(p){
    if(current?.rules==='classic'&&me&&p?.skillId){
      const index=metadata.get(me.code)?.skills.findIndex(d=>d.id===p.skillId)
      const rank=me.skillLevels?.[index]||1
      const d=index>=0&&classicSkill(current,metadata.get(me.code).skills[index],rank)
      p={...p,corridorRank:rank,allyTarget:d?.allyTarget}
    }
    drawTarget22(ctx,p,me,project,now,low)
  }
  function resetTimeline(eventId=-1){
    for(const a of actors.values())cleanupActor(a)
    actors.clear()
    ritualCam.reset()
    notices.clear();lastSeen=eventId;lastTime=0;fx=[];ping=null;spells?.clear();stopAudio('battle')
    focusSet=false;vx=vy=vz=0;shopSpots=[]
  }
  function render(s,slotId,dt=1/60){
    const timestamp=performance.now(),elapsed=(timestamp-lastRender)/1000
    if(!active||!s||!measure(dt>0?elapsed:0))return
    const camTime=lastRender?clamp(elapsed,.001,.15):1/60
    lastRender=timestamp
    if(s.time<lastTime-.001)resetTimeline(s.eventId)
    dt=clamp(dt||0,0,.3);now+=dt;current=s
    me=s.units.find(u=>u.kind==='hero'&&u.slot===slotId)
    if(me&&firstHero!==me.code){
      firstHero=me.code
      const ids=metadata.get(me.code)?.skills.map(d=>d.id)||[]
      warmAudio(me.code,ids)
      if(spells)spellReady=Promise.all([warmSpells(ids),warmLevelUp()])
    }
    terrain?.deform(s)
    track(camTime)
    process(s,dt)
    ctx.clearRect(0,0,w,h)
    if(renderer){
      terrain.update?.(s.time,dt,s)
      const daylight=light45(s)
      if(sun&&sun.userData.daylight!==daylight){
        sun.userData.daylight=daylight
        sun.color.setHex(0x9cbeff).lerp(new T.Color(0xffebc0),daylight)
        sun.intensity=1.04+.96*daylight
        sky.color.setHex(0xabcaff).lerp(new T.Color(0xfff5ee),daylight)
        sky.intensity=1.32+.23*daylight
        rim.intensity=1.05-.3*daylight
      }
      renderer.render(scene,camera)
    } else tactical()
    const near=fountainsFor(s).find(f=>Math.hypot(cx-f.x,cy-f.y)<2000)
    const vol=near&&dt>0 ? .15*clamp((2000-Math.hypot(cx-near.x,cy-near.y))/1400,0,1):0
    fountainSound(vol,near?clamp((near.x-cx)/worldW*2,-1,1):0)
    drawFountains(ctx,s,me,project,elev,w/worldW,cursor,spells?.canShow)
    drawFog(ctx,s,project,w,h,w/worldW)
    drawRitual50(ctx,s,project,elev)
    if(s.fields41)drawTimeFields41(ctx,s,project)
    if(selection)drawRange(selection)
    else if(aim!=null&&cursor&&me){
      const d=aimedSkill()
      drawRange({...unproject(cursor.x,cursor.y),skillId:d?.id,range:d?.range||(['blink','dash'].includes(d?.kind)?620:800),radius:d?.radius||175})
    }
    const hovered=cursor?select(cursor.x,cursor.y,false).target:null
    for(const a of visible){
      const selected=a.u.id===hovered||a.u.id===me?.target||a.u.id===locked
      drawAura(ctx,a,selected,now)
      if(squad?.ids.has(a.u.id)){
        const r=clamp(a.radius+5,11,83)
        ctx.save()
        ctx.beginPath();ctx.ellipse(a.x,a.y,r,r*.69,0,0,Math.PI*2)
        ctx.strokeStyle='#031d25';ctx.lineWidth=4;ctx.stroke()
        ctx.strokeStyle='#82ffe6';ctx.lineWidth=2;ctx.stroke();ctx.restore()
      }
      if(!a.group)token(a)
      if(a.u.kind==='hero'){
        const effect=actors.get(a.u.id).levelFx
        if(effect&&!effect.classic)drawLevelUp(ctx,a,(now-effect.t)/levelDuration)
      }
      if(a.u.id===locked)drawLock(a)
    }
    // Keep nearby health bars apart, giving the player's bar first choice.
    const heads=[]
    for(const a of visible.filter(a=>a.u.kind==='hero'||a.u.commander||a.u.giant50).sort((a,b)=>Number(b.own)-Number(a.own))){
      let top=a.y-a.tall-10
      for(let n=0;n<6;n++){
        const other=heads.find(o=>Math.abs(o.x-a.x)<109&&Math.abs(o.top-top)<32)
        if(!other)break
        top=other.top-33
      }
      a.bar=top
      heads.push({x:a.x,top})
    }
    const shops=shops30(s).filter(a=>!me||a.team===me.team)
    shopSpots=drawShops30(ctx,shops,project,elev,w,h,visible,small,cursor,!renderer||!terrain?.shopsLoaded,site=>!!me&&canReach30(me,site),shopHud)
    for(const a of visible)drawBars(ctx,a,me,small,now)
    primed=true
    eventEffects(s)
  }
  return {
    render,zoom,pan,ready,resetTimeline,
    // The MOBA movement zone covers the left side of the canvas. Capture
    // a possible tap before following the hero changes the camera position.
    shopTap(e){
      if(!active||!current||!worldW||!shopSpots.length)return
      const {x,y}=relative(e),p=select(x,y,true)
      if(p.site)return ()=>{
        if(active&&aim==null&&!selection&&shops30(current).some(a=>a.team===me?.team&&a.id===p.site))onPick?.(p)
      }
    },
    project(x,y){
      const rect=canvas.getBoundingClientRect(),p=project(x,y)
      return {x:p.x+rect.left,y:p.y+rect.top}
    },
    world(x,y){
      const rect=canvas.getBoundingClientRect()
      return unproject(x-rect.left,y-rect.top)
    },
    aimPoint(point){selection=point||null},
    squad44(info){squad=info},
    lock(id){locked=id??null},
    stats(){
      return {quality:budget.mode,level,avgFps:budget.fps,renderScale:lastRatio,spells:spells?.stats(),
        resolutionScale:budget.scale,adjustments:budget.shifts,hudScale:ratio,
        visible:visible.length,culled,tracked:actors.size,
        textures:renderer?.info.memory.textures,geometries:renderer?.info.memory.geometries,
        shadows:!!sun?.castShadow,shadowResolution:sun?.shadow?.map?.width||0,
        models:models?.stats(),calls:renderer?.info.render.calls,triangles:renderer?.info.render.triangles}
    },
    focus(x,y){if(Number.isFinite(x+y)){cx=x;cy=y;pan(0,0)}},
    follow(){ritualCam.cancel();follow=true;focusSet=false},
    target(i){aim=i},
    quality:qualityMode,
    camera(){return {x:cx,y:cy,w:worldW||3000,h:worldH||1900,follow}},
    dispose(){
      if(!active)return
      active=false;signal.abort();stopAudio('battle');stopAudio('voice')
      pointers.clear();portraits.clear()
      sun?.shadow?.dispose()
      for(const a of actors.values())cleanupActor(a)
      actors.clear();visible.length=fx.length=0;current=me=selection=ping=null
      spells?.dispose();terrain?.dispose?.();models?.dispose?.()
      scene.clear();renderer?.dispose();buffer.remove()
      buffer.width=buffer.height=1
    }
  }
}
