import {concealed36} from './guardPosts36.js'
import { physicalHit } from './heroStats19.js'
import { HEROES } from './data.js'
import { classicSkill } from './classicSkill19.js'
import { allyTarget, selfCast, toggleActive } from './ui.js'
import { attackControls } from './attackIcons19.js'
import { BOUNDS, walkable } from './world.js'

const defs = new Map(HEROES.map(h => [h.id,h]))
const key = 'judgement.touch.v24'
const priorities = {nearest:'Tướng gần nhất',hp:'Tướng ít máu nhất',percent:'Tướng có % máu thấp nhất',any:'Gần nhất, kể cả lính và trụ'}
const clamp = (n,min,max) => Math.min(max,Math.max(min,n))
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const building = u => u.kind==='tower'||u.kind==='base'
const validEnemy = (s,h,u) => u && u.team!==h.team && u.hp>0 && !u.invulnerable &&
  !(s.rules==='classic'&&concealed36(s,h.team,u))
const targetNames = {hero:'Tướng',creep:'Lính',tower:'Trụ'}
const defaults = () => ({
  mode: matchMedia('(pointer:coarse)').matches?'moba':'rts',
  priority:'nearest', portraits:true,
  size:100, right:1, rise:1, opacity:100,
  stickSize:100,stickOpacity:100,faceSize:100,faceOpacity:100,sensitivity:100
})
const sliders = [
  ['stickSize','Cỡ cần di chuyển',80,120,5],
  ['stickOpacity','Độ rõ cần di chuyển',40,100,5],
  ['size','Cỡ nút đánh và chiêu',80,120,5],
  ['right','Cụm chiêu · lề phải',0,8,1],
  ['rise','Cụm chiêu · lề dưới',0,10,1],
  ['opacity','Độ rõ cụm phím',40,100,5],
  ['faceSize','Cỡ chân dung địch',80,120,5],
  ['faceOpacity','Độ rõ chân dung',40,100,5],
  ['sensitivity','Độ nhạy kéo chiêu',65,150,5]
]
export function mobilePreferences(data,initial=defaults()){
  const p={...initial}
  if(data && ['rts','moba'].includes(data.mode)){
    p.mode=data.mode
    if(Object.hasOwn(priorities,data.priority))p.priority=data.priority
    if(typeof data.portraits==='boolean')p.portraits=data.portraits
    for(const [k,,lo,hi] of sliders)if(Number.isFinite(data[k]))p[k]=clamp(data[k],lo,hi)
    if(!Number.isFinite(data.stickSize))p.stickSize=p.size
  }
  return p
}
function preferences(){
  try{
    return mobilePreferences(JSON.parse(localStorage.getItem(key)??localStorage.getItem('judgement.touch.v19')))
  }catch{return defaults()}
}

// Short goals prevent a held joystick from ordering a long detour around a cliff.
export function stickGoal(h,dx,dy){
  const length=Math.hypot(dx,dy)
  if(!Number.isFinite(length)||length<.15)return null
  const stride=clamp((h.speed||320)*.46,112,270)*clamp(length,.45,1)
  let goal=null
  for(let n=1;n<=Math.ceil(stride/12);n++){
    const dist=Math.min(stride,n*12)/length
    const x=h.x+dx*dist, y=h.y+dy*dist
    if(!walkable(x,y))break
    goal={x,y}
  }
  return goal
}

// The type buttons acquire enemies in the same radius as a manual lock.
// The simulation still decides when the hero is close enough to hit.
const acquireRange=1450
const targetKind=u=>building(u)?'tower':u.kind
const available=(s,h,u)=>validEnemy(s,h,u)&&!(u.spawnUntil>s.time)&&distance(h,u)<=acquireRange

export function targets(s,h,kind){
  return s.units.filter(u=>available(s,h,u)&&(!kind||targetKind(u)===kind))
    .sort((a,b)=>distance(h,a)-distance(h,b)||a.id-b.id)
}

// Estimate one ordinary hit, excluding random criticals and triggered effects.
export function lastHit(h,u){
  return physicalHit(h,u)>=u.hp+(u.shield||0)
}

function preferredTarget(list,h,priority,lock){
  const score=u=>priority==='hp'?u.hp:priority==='percent'?u.hp/Math.max(1,u.maxHp||u.hp):distance(h,u)
  // Portrait and sword locks always override automatic focus. Keeping type
  // priority separate ensures a low-health creep cannot steal a hero tap.
  const focus=list.find(u=>u.id===lock)
  if(focus)return focus
  const heroes=list.filter(u=>u.kind==='hero')
  const pool=priority==='any'?list:heroes.length?heroes:list.some(u=>u.kind==='creep')?list.filter(u=>u.kind==='creep'):list
  return pool.sort((a,b)=>score(a)-score(b)||distance(h,a)-distance(h,b)||a.id-b.id)[0]
}

export function attackTarget(s,h,kind,lock=null,priority='nearest'){
  const list=targets(s,h,kind)
  if(!kind||kind==='hero')return preferredTarget(list,h,priority,lock)
  if(kind==='creep'){
    const killable=list.filter(u=>lastHit(h,u))
    return killable.find(u=>distance(h,u)<=h.range)||killable[0]||list[0]
  }
  return list[0]
}

export function portraitTargets(s,h){
  // Slot order stays stable when two opponents cross one another.
  return s.units.filter(u=>u.kind==='hero'&&available(s,h,u))
    .sort((a,b)=>(a.slot??a.id)-(b.slot??b.id)||a.id-b.id)
}

const targeted=kind=>['bolt','stun','slow','heal'].includes(kind)
const skillRange=(s,d)=>s.rules==='classic'&&Number.isFinite(d.range)?d.range:
  d.kind==='dash'||d.kind==='blink'?620:800
function canAim(s,h,d,u){
  if(d.allyTarget)return allyTarget(h,u,d)
  if(!(u.hp>0)||u.invulnerable||u.spawnUntil>s.time||(!d.targetsStructures&&building(u)))return false
  return d.kind==='heal'?u.team===h.team&&u.kind==='hero':validEnemy(s,h,u)
}

// Explicit targeting keeps taps on the same visible units as the preview.
// Healing always uses allied health and ignores an offensive portrait lock.
export function tapSkillTarget(s,h,d,lock,priority){
  if(d.allyTarget)return {target:h.id}
  if(selfCast(d)||['dash','blink','passive'].includes(d.kind))return {}
  const range=Math.min(skillRange(s,d),d.waveDistance??Infinity)
  const list=s.units.filter(u=>canAim(s,h,d,u))
  const near=list.filter(u=>distance(h,u)<=range)
  if(lock!=null&&list.some(u=>u.id===lock)&&!near.some(u=>u.id===lock))
    return {invalid:'Mục tiêu đang khóa ở ngoài tầm chiêu'}
  const u=preferredTarget(near,h,d.kind==='heal'?'percent':priority,lock)
  if(u)return {target:u.id}
  return targeted(d.kind)||d.waveDistance?{invalid:'Không có mục tiêu trong tầm'}:{x:h.x,y:h.y}
}

// A short thumb drag selects by direction and distance from the hero. A long
// drag directly onto a visible unit can also select it, even behind the hero.
export function dragTarget(s,h,view,start,point,travel){
  const dx=point.x-start.x,dy=point.y-start.y,len=Math.hypot(dx,dy)
  if(len<12)return
  const list=targets(s,h)
  const project=u=>view.project?.(u.x,u.y)??{x:u.x,y:-u.y}
  const origin=project(h)
  let best,score=Infinity
  for(const u of list){
    const p=project(u)
    const x=p.x-origin.x,y=p.y-origin.y
    const dot=(dx*x+dy*y)/(len*(Math.hypot(x,y)||1))
    const finger=distance(p,point)
    const direct=len>travel&&finger<28
    if(!direct&&dot<.5)continue
    const cost=direct?finger-30:2*(1-dot)+.33*Math.abs(distance(h,u)/acquireRange-Math.min(1,len/travel))
    if(cost<score){best=u;score=cost}
  }
  return best
}

export function skillPoint(s,h,d,dx,dy,strength,lock){
  const jump=d.kind==='blink'||d.kind==='dash'
  const range=skillRange(s,d)
  const area=d.kind==='aoe'||['AHtc','AOws','A03R','A01X'].includes(d.id)
  const radius=s.rules==='classic'&&d.radius>0?d.radius:area?335:d.kind==='dash'?245:75
  if(d.selfCast&&!d.allyTarget)return {x:h.x,y:h.y,range:0,radius}
  const vector=Math.hypot(dx,dy)
  const r=Math.max(0,range-1)*clamp(strength,0,1)/(vector||1)
  const [l,b,right,top]=BOUNDS
  const p={x:clamp(h.x+dx*r,l,right-1),y:clamp(h.y+dy*r,b,top-1),range,radius}
  if(d.allyTarget||targeted(d.kind)){
    let best=Infinity
    for(const u of s.units){
      if(!canAim(s,h,d,u)||distance(h,u)>range)continue
      const score=distance(p,u)-(u.id===lock?40:0)
      if(score<best){best=score;p.target=u.id}
    }
    const target=s.units.find(u=>u.id===p.target)
    if(target){p.x=target.x;p.y=target.y}
    else p.invalid='Không có mục tiêu trong tầm'
  }
  if(jump&&!walkable(p.x,p.y))p.invalid='Không thể đáp tại đây'
  return p
}

export function initMobile({getState,getHero,view,issue,skill,aim,toast,modal,close,paused}){
  const hud=document.getElementById('hud')
  // The left surface sits below HUD controls. Its pointer never enters camera gestures.
  const zone=document.createElement('div')
  zone.id='m19MoveZone'
  zone.setAttribute('aria-label','Giữ và kéo trên nửa trái để di chuyển')
  hud.prepend(zone)
  const root=document.createElement('div')
  root.id='m19Pad'
  root.innerHTML=`<div id="m19Stick" aria-hidden="true" hidden>
    <svg viewBox="0 0 100 100"><path d="M44 13 50 7 56 13 M13 44 7 50 13 56 M44 87 50 93 56 87 M87 44 93 50 87 56"/></svg><i></i></div>
    <div id="m19Cluster" role="group" aria-label="Tấn công">${attackControls}</div>
    <div id="m22Portraits" role="group" aria-label="Khóa tướng địch" hidden></div>
    <div id="m22Guide" aria-hidden="true" hidden><i></i><b></b></div>
    <div id="m19Cancel" hidden>Kéo vào đây để hủy</div><div id="m19Hint" hidden></div>`
  hud.append(root)
  const $=sel=>root.querySelector(sel)
  const stick=$('#m19Stick'),thumb=stick.querySelector('i'),attack=$('#m19Attack')
  const cancel=$('#m19Cancel'),hint=$('#m19Hint'),cluster=$('#m19Cluster'),creepButton=$('#m19Creep')
  const faces=$('#m22Portraits'),guide=$('#m22Guide')
  const controller=new AbortController()
  const on=(el,event,fn,capture=false)=>el.addEventListener(event,fn,{signal:controller.signal,capture})
  let cfg=preferences(),joy=null,drag=null,held=null,queuedStop=false,locked=null,disposed=false
  let lastMove=-Infinity,lastAttack=-Infinity
  const enabled=()=>cfg.mode==='moba'&&!disposed
  const blocked=()=>!enabled()||paused?.()||!getState()||getState().winner!=null||!(getHero()?.hp>0)||getHero().bot
  function apply(){
    zone.hidden=root.hidden=!enabled()
    hud.classList.toggle('m19',enabled())
    for(const [k] of sliders){
      const v=cfg[k]
      hud.style.setProperty('--m19-'+k,k==='right'?v+'vw':k==='rise'?v+'vh':v/100)
    }
    lastScan=-Infinity
    if(!cfg.portraits||!enabled())faces.hidden=true
  }
  const attacks=[...cluster.querySelectorAll('[data-strike]')]
  let lastScan=-Infinity,marked=null
  function mark(id=null){
    if(marked===id)return
    marked=id
    view.lock?.(id)
  }
  function setLock(id=null){
    locked=id
    attack.setAttribute('aria-pressed',String(id!=null))
    for(const el of faces.children)el.setAttribute('aria-pressed',String(+el.dataset.lock===locked))
    mark(id)
  }
  const currentLock=()=>locked==null?null:getState()?.units.find(u=>u.id===locked)
  const unitName=u=>defs.get(u.code)?.name||targetNames[targetKind(u)]||'Mục tiêu'
  function refreshPortraits(s,h){
    if(!cfg.portraits)return
    const list=portraitTargets(s,h)
    faces.hidden=!list.length
    const ids=list.map(u=>u.id).join(',')
    // Do not replace or reorder a button during a press. A disappearing
    // opponent cannot transfer a pointer release to the adjacent portrait.
    if(faces.dataset.ids!==ids){
      faces.dataset.ids=ids
      for(const b of [...faces.children])if(!list.some(u=>u.id===+b.dataset.lock))b.remove()
      for(const [i,u] of list.entries()){
        if(+faces.children[i]?.dataset.lock===u.id)continue
        const el=document.createElement('button')
        el.dataset.lock=u.id
        el.setAttribute('aria-pressed',String(u.id===locked))
        const icon=defs.get(u.code)?.icon
        if(icon){
          const img=document.createElement('img')
          img.src=icon;img.alt='';img.draggable=false;el.append(img)
        }else el.textContent='?'
        el.append(document.createElement('i'),document.createElement('b'))
        faces.insertBefore(el,faces.children[i]??null)
      }
    }
    for(const [i,u] of list.entries()){
      const el=faces.children[i],pct=clamp(Math.ceil(100*u.hp/(u.maxHp||u.hp)),1,100)
      const label=unitName(u)+' · '+Math.ceil(u.hp)+' HP'
      if(el.title!==label){
        el.title=label
        el.setAttribute('aria-label','Khóa '+label)
      }
      if(+el.dataset.health!==pct){
        el.dataset.health=pct
        el.style.setProperty('--hp',pct+'%')
        el.classList.toggle('weak',pct<=25)
      }
      el.classList.toggle('reachable',distance(h,u)<=h.range)
    }
  }
  function togglePortrait(el){
    if(blocked()||drag||held||!cfg.portraits||!el?.isConnected)return
    const u=getState().units.find(u=>u.id===+el.dataset.lock)
    if(!available(getState(),getHero(),u))return
    setLock(u.id===locked?null:u.id)
    toast(locked==null?'Đã bỏ khóa':'Đã khóa '+unitName(u),850)
  }
  let portraitPress=null
  on(faces,'pointerdown',e=>{
    const el=e.target.closest('button')
    if(!el||e.button!==0||blocked()||portraitPress)return
    e.preventDefault()
    faces.setPointerCapture(e.pointerId)
    portraitPress={el,id:e.pointerId,x:e.clientX,y:e.clientY}
  })
  for(const event of ['pointerup','pointercancel','lostpointercapture'])on(faces,event,e=>{
    if(e.pointerId!==portraitPress?.id)return
    const {el,x,y}=portraitPress
    portraitPress=null
    if(event==='pointerup'&&Math.hypot(e.clientX-x,e.clientY-y)<14)togglePortrait(el)
  })
  on(faces,'click',e=>{if(!e.detail)togglePortrait(e.target.closest('button'))})
  on(faces,'contextmenu',e=>e.preventDefault())
  function refreshAttacks(now){
    const h=getHero(),s=getState()
    if(locked!=null&&!available(s,h,currentLock()))setLock()
    if(held?.moved)return
    if(now-lastScan<120)return
    lastScan=now
    refreshPortraits(s,h)
    let creep=false,tower=false,finish=false,focus=null
    for(const u of s.units){
      if(!available(s,h,u))continue
      if(u.id===h.target&&h.mode==='attack')focus=u
      if(building(u))tower=true
      if(u.kind==='creep'){creep=true;if(lastHit(h,u))finish=true}
    }
    for(const button of attacks){
      const type=button.dataset.strike
      button.classList.toggle('empty',type==='creep'?!creep:type==='tower'&&!tower)
      button.classList.toggle('engaged',!!focus&&type===targetKind(focus))
    }
    creepButton.classList.toggle('finish',finish)
    mark(locked??focus?.id??null)
  }

  function stopMotion(){
    if(!queuedStop)return
    queuedStop=false
    if(getHero()?.hp>0&&!getHero().bot&&getState()?.winner==null)issue({type:'stop'})
  }
  function resetStick(){
    const id=joy?.id
    joy=null
    stick.hidden=true
    thumb.style.transform=''
    stick.classList.remove('active')
    if(id!=null&&zone.hasPointerCapture(id))zone.releasePointerCapture(id)
    stopMotion()
  }
  function move(now){
    if(!joy||blocked()||now-lastMove<95)return
    const dest=stickGoal(getHero(),joy.dx,joy.dy)
    if(!dest){stopMotion();return}
    lastMove=now
    queuedStop=true
    issue({type:'move',...dest})
  }
  function steer(e){
    if(e.pointerId!==joy?.id)return
    if(joy.tap){
      if(Math.hypot(e.clientX-joy.x,e.clientY-joy.y)<9)return
      joy.tap=null
      view.follow?.()
    }
    const x=(e.clientX-joy.x)/joy.r,y=(joy.y-e.clientY)/joy.r
    const len=Math.max(1,Math.hypot(x,y))
    joy.dx=x/len;joy.dy=y/len
    thumb.style.transform='translate('+joy.dx*joy.r+'px,'+(-joy.dy*joy.r)+'px)'
    if(len===1&&Math.hypot(x,y)<.15)stopMotion()
    else move(performance.now())
  }
  on(zone,'pointerdown',e=>{
    e.preventDefault()
    if(blocked()||joy||e.button!==0)return
    zone.setPointerCapture(e.pointerId)
    const b=zone.getBoundingClientRect()
    stick.style.left=(e.clientX-b.left)+'px'
    stick.style.top=(e.clientY-b.top)+'px'
    stick.hidden=false
    const tap=!drag&&!held&&view.shopTap?.(e)
    joy={id:e.pointerId,x:e.clientX,y:e.clientY,r:stick.offsetWidth*.32,dx:0,dy:0,tap}
    stick.classList.add('active')
    if(!drag)aim(null)
    if(!tap)view.follow?.()
    lastMove=-Infinity
    steer(e)
  })
  on(zone,'contextmenu',e=>e.preventDefault())
  on(zone,'pointermove',steer)
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    on(zone,event,e=>{
      if(e.pointerId!==joy?.id)return
      const tap=event==='pointerup'&&joy.tap&&!drag&&!held&&!blocked()&&
        Math.hypot(e.clientX-joy.x,e.clientY-joy.y)<9&&joy.tap
      resetStick()
      if(tap)tap()
    })
  }
  const strikeType=button=>button===attack?null:button.dataset.strike
  function strike(button,now,press=false,chosen){
    if(blocked()||drag||(!press&&now-lastAttack<210))return
    lastAttack=now
    const h=getHero(),s=getState(),group=strikeType(button)
    const u=chosen||attackTarget(s,h,group,locked,cfg.priority)
    if(!u){
      if(press)toast('Không có '+(targetNames[group]?.toLowerCase()||'mục tiêu')+' địch gần đây.',900)
      return
    }
    if(group)setLock()
    mark(u.id)
    if(!press&&h.mode==='attack'&&h.target===u.id)return
    queuedStop=false
    aim(null)
    issue({type:'attack',target:u.id,...(group?{only:group}:{})})
  }
  function previewStrike(e){
    if(!held||held.button!==attack||e.pointerId!==held.id||blocked())return
    const point={x:e.clientX,y:e.clientY}
    const length=distance(held,point)
    if(length<12&&!held.moved)return
    held.moved=true
    root.classList.add('m22Aiming')
    const u=dragTarget(getState(),getHero(),view,held,point,held.travel)
    const scale=Math.min(1,held.travel*.3/(length||1))
    attack.style.setProperty('--aimX',(point.x-held.x)*scale+'px')
    attack.style.setProperty('--aimY',(point.y-held.y)*scale+'px')
    held.target=u
    mark(u?.id)
    hint.hidden=false
    hint.textContent=u?(defs.get(u.code)?.name||targetNames[targetKind(u)])+' · '+Math.ceil(u.hp)+' HP':
      length<12?'Thả để bỏ khóa':'Kéo về phía mục tiêu'
  }
  function releaseAttack(e){
    if(!held||(e&&held.id!==e.pointerId))return
    const commit=e?.type==='pointerup'&&!blocked()&&!drag
    if(commit)previewStrike(e)
    const {button,moved,target,started}=held
    held=null
    button.classList.remove('active')
    attack.style.removeProperty('--aimX')
    attack.style.removeProperty('--aimY')
    if(moved){
      hint.hidden=true
      root.classList.remove('m22Aiming')
      if(commit){
        setLock(target?.id)
        if(target)strike(button,performance.now(),true,target)
      }else mark(locked)
    }else if(commit&&!started)strike(button,performance.now(),true)
  }
  for(const button of attacks){
    on(button,'pointerdown',e=>{
      if(blocked()||held||drag||e.button!==0)return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      const now=performance.now()
      held={id:e.pointerId,button,x:e.clientX,y:e.clientY,travel:button.offsetWidth*1.1,
        since:now,started:button!==attack}
      button.classList.add('active')
      if(held.started)strike(button,now,true)
    })
    on(button,'pointermove',previewStrike)
    for(const event of ['pointerup','pointercancel','lostpointercapture'])on(button,event,releaseAttack)
    on(button,'contextmenu',e=>e.preventDefault())
    on(button,'click',e=>{if(e.detail===0)strike(button,performance.now(),true)})
  }

  function clearCast(){
    if(!drag)return
    drag.button.classList.remove('m19Casting')
    drag=null
    root.classList.remove('m22Aiming')
    guide.hidden=true;hint.hidden=true;cancel.hidden=true
    hint.classList.remove('invalid')
    view.aimPoint?.(null)
  }
  function positionCast(e){
    if(e?.pointerId===drag.id){drag.x=e.clientX;drag.y=e.clientY}
    const h=getHero(),d=drag.def
    const dx=drag.x-drag.x0,dy=drag.y-drag.y0,length=Math.hypot(dx,dy)
    if(length>=10)drag.moved=true
    const rect=cancel.getBoundingClientRect()
    drag.cancelled=drag.moved&&(length<10||
      (drag.x>=rect.left-5&&drag.x<=rect.right+5&&drag.y>=rect.top-6&&drag.y<=rect.bottom+6))
    cancel.classList.toggle('active',drag.cancelled)
    cancel.textContent=drag.cancelled?'Thả để hủy':'Kéo vào đây để hủy'
    let vx=dx,vy=-dy
    // Respect camera projection for direction. Thumb travel controls distance,
    // independently of zoom, so long-range casts can reach either map edge.
    if(view.project&&view.world&&length>0){
      const center=view.project(h.x,h.y)
      const origin=view.world(center.x,center.y)
      const p=view.world(center.x+dx*24/length,center.y+dy*24/length)
      if(Number.isFinite(p?.x-origin?.x)&&Number.isFinite(p?.y-origin?.y)){
        vx=p.x-origin.x;vy=p.y-origin.y
      }
    }
    const s=getState()
    const p=skillPoint(s,h,d,vx,vy,length/drag.travel,locked)
    if(!drag.moved&&!['dash','blink'].includes(d.kind)){
      const pick=tapSkillTarget(s,h,d,locked,cfg.priority)
      const u=s.units.find(u=>u.id===pick.target)
      if(u)Object.assign(p,{x:u.x,y:u.y,target:u.id})
      if(pick.invalid)p.invalid=pick.invalid
    }
    drag.point=p
    view.aimPoint?.(drag.cancelled?null:{...p,skillId:d.id})
    const invalid=!!(drag.cancelled||p.invalid)
    const u=p.target==null?null:s.units.find(u=>u.id===p.target)
    guide.hidden=!drag.moved
    guide.classList.toggle('invalid',invalid)
    guide.style.setProperty('--direction',Math.atan2(dy,dx)+'rad')
    guide.style.setProperty('--reach',Math.min(1,length/drag.travel)*48+'%')
    hint.classList.toggle('invalid',invalid)
    hint.textContent=drag.cancelled?'Hủy chiêu':p.invalid||
      (u?unitName(u)+' · '+Math.ceil(u.hp)+' HP':d.name)+' · '+Math.round(distance(h,p))+' / '+p.range
  }
  function beginCast(e,button){
    if(!enabled()||e.button!==0)return
    e.preventDefault()
    if(blocked()||drag)return
    const index=+button.dataset.skill,h=getHero(),base=defs.get(h.code)?.skills[index]
    if(!base)return
    const s=getState(),d=classicSkill(s,base,h.skillLevels[index]||1)
    releaseAttack()
    aim(null)
    // Keep short taps separate from holds, including cooldown and passive skills.
    const mana=s.freeCast||toggleActive(s,h,d)?0:d.cost
    if(!h.skillLevels[index]||h.cd[index]>0||h.mp<mana||d.kind==='passive'){
      button.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,button,index,simple:true,self:true,x0:e.clientX,y0:e.clientY}
      return
    }
    button.setPointerCapture(e.pointerId)
    const self=selfCast(d)
    const b=button.getBoundingClientRect()
    drag={id:e.pointerId,button,index,def:d,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,
      travel:clamp(b.width*1.55,50,99)*100/cfg.sensitivity,moved:false,self}
    button.classList.add('m19Casting')
    if(!self){
      view.follow?.()
      root.classList.add('m22Aiming')
      guide.style.left=b.left+b.width/2+'px'
      guide.style.top=b.top+b.height/2+'px'
      hint.hidden=false;cancel.hidden=false
      positionCast(e)
    }
  }
  function endCast(e){
    if(e.pointerId!==drag?.id)return
    if(blocked()){clearCast();return}
    if(drag.simple){
      const {index,x0,y0}=drag
      clearCast()
      if(Math.hypot(e.clientX-x0,e.clientY-y0)<10)skill(index)
      return
    }
    if(!drag.self)positionCast(e)
    const {index,point,self,moved,cancelled,def}=drag
    const movedSelf=self&&Math.hypot(e.clientX-drag.x0,e.clientY-drag.y0)>drag.travel*.6
    clearCast()
    if(cancelled||movedSelf)return
    const action={type:'cast',index}
    if(moved){
      if(point.invalid){toast(point.invalid);return}
      action.x=point.x;action.y=point.y
      if(point.target!=null)action.target=point.target
    }else if(!self){
      const pick=tapSkillTarget(getState(),getHero(),def,locked,cfg.priority)
      if(pick.invalid){toast(pick.invalid);return}
      Object.assign(action,pick)
    }
    issue(action)
  }
  for(const button of hud.querySelectorAll('[data-skill]')){
    on(button,'pointerdown',e=>beginCast(e,button))
    on(button,'pointermove',e=>{if(e.pointerId===drag?.id&&!drag.self&&!blocked())positionCast(e)})
    on(button,'pointerup',endCast)
    for(const event of ['pointercancel','lostpointercapture'])on(button,event,e=>{if(e.pointerId===drag?.id)clearCast()})
    // Main handles the keyboard and the complete RTS click path.
    on(button,'click',e=>{if(enabled()&&e.detail!==0){e.preventDefault();e.stopPropagation()}},true)
    on(button,'contextmenu',e=>{if(enabled())e.preventDefault()})
  }
  function resetInput(){
    portraitPress=null
    releaseAttack()
    clearCast()
    if(joy)resetStick()
  }
  on(window,'blur',resetInput)
  on(window,'resize',resetInput)
  on(document,'visibilitychange',()=>{if(document.hidden)resetInput()})
  on(hud,'click',e=>{
    const id=e.target.closest('button')?.id
    if(enabled()&&['auto','heal35','stop','menu'].includes(id)){
      resetInput()
      if(id!=='menu')setLock()
    }
  },true)
  function update(){
    if(!enabled())return
    if(blocked()){
      resetInput()
      if(!getHero()?.hp){setLock();faces.hidden=true;lastScan=-Infinity}
      return
    }
    const now=performance.now()
    refreshAttacks(now)
    if(joy)move(now)
    // A tap commits on release, so starting a drag doesn't order a stray hit.
    if(held&&!held.moved&&(held.started||now-held.since>=190)){
      const first=!held.started
      held.started=true
      strike(held.button,now,first)
    }
    if(drag&&!drag.self)positionCast()
  }
  function settings(){
    resetInput()
    modal('m19Settings','Điều khiển',`<div id="m19Settings">
      <div class="pair"><button data-m19-mode="rts">Chạm để đi</button><button data-m19-mode="moba">MOBA</button></div>
      <p id="m19Help"></p>
      <div id="m19Layout">
        <div class="m22Select">
          <label>Ưu tiên đánh và tung chiêu<select id="m22Priority">${Object.entries(priorities).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
          <label>Chân dung địch<select id="m22Faces"><option value="show">Hiện</option><option value="hide">Ẩn</option></select></label>
        </div>
        <div class="pair m22Presets"><button data-preset="small">Gọn</button><button data-preset="large">Dễ chạm</button></div>
        ${sliders.map(([k,title,lo,hi,step])=>`<label for="m19_${k}"><span>${title}</span><input id="m19_${k}" type="range" min="${lo}" max="${hi}" step="${step}"><output></output></label>`).join('')}
      </div>
      <div class="pair"><button id="m19Default">Mặc định</button><button class="cta" id="m19Done">Xong</button></div>
    </div>`)
    const box=document.getElementById('m19Settings')
    const save=()=>{
      try{localStorage.setItem(key,JSON.stringify(cfg))}catch{}
      apply()
      if(!enabled())setLock()
      for(const btn of box.querySelectorAll('[data-m19-mode]'))btn.classList.toggle('on',btn.dataset.m19Mode===cfg.mode)
      box.querySelector('#m19Help').textContent=enabled()?
        'Nửa trái · Chạm và kéo để di chuyển. Thả tay để ẩn cần. Nửa phải · Tách hai ngón để phóng to, chụm lại để thu nhỏ. Chạm ＋ để học chiêu. Chạm chiêu để tung, giữ 0,4 giây để xem hoặc kéo để ngắm. Kéo về điểm đầu để hủy. Chạm chân dung địch để khóa hoặc bỏ khóa. Giữ kiếm để đánh liên tục, kéo để chọn mục tiêu. Mũ lính ưu tiên kết liễu. Tháp chỉ đánh công trình.':
        'Chạm đất để đi hoặc chạm địch để đánh. Chọn chiêu rồi chạm mục tiêu. Chạm chiêu lần hai để tự chọn mục tiêu.'
      box.querySelector('#m19Layout').hidden=!enabled()
      box.querySelector('#m22Priority').value=cfg.priority
      box.querySelector('#m22Faces').value=cfg.portraits?'show':'hide'
      for(const [k] of sliders){
        const el=box.querySelector('#m19_'+k)
        el.value=cfg[k]
        el.nextElementSibling.textContent=cfg[k]+'%'
      }
    }
    box.onclick=e=>{
      const button=e.target.closest('button')
      if(!button)return
      if(button.id==='m19Done')return close()
      if(button.id==='m19Default')cfg=defaults()
      else if(button.dataset.m19Mode)cfg.mode=button.dataset.m19Mode
      else if(button.dataset.preset){
        const small=button.dataset.preset==='small'
        Object.assign(cfg,{size:small?85:120,stickSize:small?85:120,faceSize:small?85:115,
          opacity:small?80:100,stickOpacity:small?70:100,faceOpacity:small?85:100,right:1,rise:1})
      }
      else return
      save()
    }
    box.onchange=e=>{
      if(e.target.id==='m22Priority')cfg.priority=e.target.value
      else if(e.target.id==='m22Faces')cfg.portraits=e.target.value==='show'
      else return
      save()
    }
    box.oninput=e=>{
      const k=e.target.id.slice(4)
      if(sliders.some(row=>row[0]===k)){cfg[k]=+e.target.value;save()}
    }
    save()
  }
  apply()
  setLock()
  update()
  return {update,settings,cancelCast:clearCast,clearLock:()=>setLock(),dispose(){
    if(disposed)return
    disposed=true
    queuedStop=false
    resetInput();setLock()
    controller.abort();zone.remove();root.remove()
    hud.classList.remove('m19')
    for(const [k] of sliders)hud.style.removeProperty('--m19-'+k)
  }}
}
