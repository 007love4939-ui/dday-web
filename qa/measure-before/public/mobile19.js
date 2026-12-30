import { HEROES } from './data.js'
import { BOUNDS, walkable } from './world.js'

const defs = new Map(HEROES.map(h => [h.id,h]))
const key = 'judgement.touch.v19'
const clamp = (n,min,max) => Math.min(max,Math.max(min,n))
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y)
const building = u => u.kind==='tower'||u.kind==='base'
const validEnemy = (h,u) => u && u.team!==h.team && u.hp>0 && !u.invulnerable
const targetNames = {hero:'Tướng',creep:'Lính',tower:'Trụ'}
const defaults = () => ({
  mode: matchMedia('(pointer:coarse)').matches?'moba':'rts',
  size:100, left:2, bottom:4, right:1, rise:1
})
const sliders = [
  ['size','Cỡ nút',80,120,5],
  ['left','Cần di chuyển · lề trái',0,10,1],
  ['bottom','Cần di chuyển · lề dưới',0,15,1],
  ['right','Cụm chiêu · lề phải',0,8,1],
  ['rise','Cụm chiêu · lề dưới',0,10,1]
]
function preferences(){
  const p=defaults()
  try{
    const data=JSON.parse(localStorage.getItem(key))
    if(data && ['rts','moba'].includes(data.mode)){
      p.mode=data.mode
      for(const [k,,lo,hi] of sliders)if(Number.isFinite(data[k]))p[k]=clamp(data[k],lo,hi)
    }
  }catch{}
  return p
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

export function targets(s,h,kind){
  return s.units.filter(u=>validEnemy(h,u) && distance(h,u)<=1450 &&
    (!kind || (kind==='tower'?building(u):u.kind===kind)))
    .sort((a,b)=>distance(h,a)-distance(h,b)||a.id-b.id)
}

export function skillPoint(s,h,d,dx,dy,strength,lock){
  const jump=d.kind==='blink'||d.kind==='dash'
  const range=jump?620:800
  const area=d.kind==='aoe'||['AHtc','AOws','A03R','A01X'].includes(d.id)
  const radius=area?335:d.kind==='dash'?245:75
  const vector=Math.hypot(dx,dy)
  const r=(range-1)*clamp(strength,0,1)/(vector||1)
  const [l,b,right,top]=BOUNDS
  const p={x:clamp(h.x+dx*r,l,right-1),y:clamp(h.y+dy*r,b,top-1),range,radius}
  if(['bolt','stun','slow','heal'].includes(d.kind)){
    const heal=d.kind==='heal'
    let best=Infinity
    for(const u of s.units){
      if(u.hp<=0||building(u)||distance(h,u)>range)continue
      if(heal ? u.team!==h.team||u.kind!=='hero' : !validEnemy(h,u))continue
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
  const root=document.createElement('div')
  root.id='m19Pad'
  root.innerHTML=`<button id="m19Stick" aria-label="Cần di chuyển" title="Giữ và kéo để di chuyển">
    <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M44 13 50 7 56 13 M13 44 7 50 13 56 M44 87 50 93 56 87 M87 44 93 50 87 56"/></svg><i></i></button>
    <div id="m19Cluster">
      <div id="m19Locks" role="group" aria-label="Khóa mục tiêu">
        ${Object.entries(targetNames).map(([type,label])=>`<button data-m19-lock="${type}" aria-pressed="false">${label}</button>`).join('')}
      </div>
      <div id="m19Cancel" hidden>Kéo vào đây để hủy</div>
      <button id="m19Attack" aria-label="Đánh thường" title="Đánh thường">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 27 32 8 43 5 40 16 21 33Z" fill="currentColor"/><path d="M13 23 25 35M8 40 18 30M5 37 11 43" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M20 28 40 8" stroke="#784924" stroke-width="2"/></svg>
      </button>
    </div><div id="m19Hint" hidden></div>`
  hud.append(root)
  const $=sel=>root.querySelector(sel)
  const stick=$('#m19Stick'),thumb=stick.querySelector('i'),attack=$('#m19Attack')
  const cancel=$('#m19Cancel'),hint=$('#m19Hint'),locks=$('#m19Locks')
  const controller=new AbortController()
  const on=(el,event,fn,capture=false)=>el.addEventListener(event,fn,{signal:controller.signal,capture})
  let cfg=preferences(),joy=null,drag=null,held=null,queuedStop=false,locked=null,kind=null,disposed=false
  let lastMove=-Infinity,lastAttack=-Infinity
  const enabled=()=>cfg.mode==='moba'&&!disposed
  const blocked=()=>!enabled()||paused?.()||!getState()||getState().winner!=null||!(getHero()?.hp>0)||getHero().bot
  function apply(){
    root.hidden=!enabled()
    hud.classList.toggle('m19',enabled())
    for(const [k,v] of Object.entries(cfg))if(k!=='mode')hud.style.setProperty('--m19-'+k,k==='size'?v/100:v+(k==='left'||k==='right'?'vw':'vh'))
  }
  function setLock(id=null,group=null){
    if(id===locked&&kind===group)return
    locked=id;kind=group
    view.lock?.(id)
    for(const button of locks.children)button.setAttribute('aria-pressed',String(button.dataset.m19Lock===group))
  }
  const currentLock=()=>locked==null?null:getState()?.units.find(u=>u.id===locked)
  on(locks,'click',e=>{
    const group=e.target.closest('button')?.dataset.m19Lock
    if(!group||blocked()||drag)return
    const list=targets(getState(),getHero(),group)
    if(!list.length){setLock();toast('Không có '+targetNames[group].toLowerCase()+' địch gần đây.');return}
    const index=list.findIndex(u=>u.id===locked)+1
    if(index===list.length){setLock();toast('Đã bỏ khóa mục tiêu.');return}
    const u=list[index]
    setLock(u.id,group)
    toast('Đã khóa '+(defs.get(u.code)?.name||targetNames[group].toLowerCase())+' · '+Math.ceil(u.hp)+' HP')
  })

  function stopMotion(){
    if(!queuedStop)return
    queuedStop=false
    if(getHero()?.hp>0&&!getHero().bot&&getState()?.winner==null)issue({type:'stop'})
  }
  function resetStick(){
    joy=null
    thumb.style.transform=''
    stick.classList.remove('active')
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
    const x=(e.clientX-joy.x)/joy.r,y=(joy.y-e.clientY)/joy.r
    const len=Math.max(1,Math.hypot(x,y))
    joy.dx=x/len;joy.dy=y/len
    thumb.style.transform='translate('+joy.dx*joy.r+'px,'+(-joy.dy*joy.r)+'px)'
    if(len===1&&Math.hypot(x,y)<.15)stopMotion()
    else move(performance.now())
  }
  on(stick,'pointerdown',e=>{
    if(blocked()||joy||e.button!==0)return
    e.preventDefault()
    stick.setPointerCapture(e.pointerId)
    const b=stick.getBoundingClientRect()
    joy={id:e.pointerId,x:b.left+b.width/2,y:b.top+b.height/2,r:b.width*.32}
    stick.classList.add('active')
    if(!drag)aim(null)
    view.follow?.()
    lastMove=-Infinity
    steer(e)
  })
  on(stick,'pointermove',steer)
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    on(stick,event,e=>{if(e.pointerId===joy?.id)resetStick()})
    on(attack,event,e=>{if(e.pointerId===held){held=null;attack.classList.remove('active')}})
  }
  function strike(now,press=false){
    if(blocked()||drag||(!press&&now-lastAttack<220))return
    const h=getHero(),s=getState(),u=currentLock()||targets(s,h)[0]
    lastAttack=now
    if(!validEnemy(h,u)){if(press)toast('Không có mục tiêu gần đây.');return}
    if(!press&&h.mode==='attack'&&h.target===u.id)return
    queuedStop=false
    aim(null)
    issue({type:'attack',target:u.id})
  }
  on(attack,'pointerdown',e=>{
    if(blocked()||held!=null||drag||e.button!==0)return
    e.preventDefault()
    attack.setPointerCapture(e.pointerId)
    held=e.pointerId
    attack.classList.add('active')
    strike(performance.now(),true)
  })
  on(attack,'click',e=>{if(e.detail===0)strike(performance.now(),true)})

  function clearCast(){
    if(!drag)return
    drag.button.classList.remove('m19Casting')
    drag=null
    hint.hidden=true;cancel.hidden=true;locks.hidden=false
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
    const p=skillPoint(getState(),h,d,vx,vy,length/drag.travel,locked)
    drag.point=p
    view.aimPoint?.(drag.cancelled?null:p)
    hint.textContent=drag.cancelled?'Hủy chiêu':p.invalid||d.name+' · '+Math.round(distance(h,p))+' / '+p.range
  }
  function beginCast(e,button){
    if(!enabled()||e.button!==0)return
    e.preventDefault()
    if(blocked()||drag)return
    const index=+button.dataset.skill,h=getHero(),d=defs.get(h.code)?.skills[index]
    if(!d)return
    aim(null)
    if(!h.skillLevels[index]||h.cd[index]>0||h.mp<d.cost||d.kind==='passive'){skill(index);return}
    button.setPointerCapture(e.pointerId)
    const self=['shield','buff','summon','aura'].includes(d.kind)
    drag={id:e.pointerId,button,index,def:d,x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY,
      travel:clamp(button.getBoundingClientRect().width*1.55,50,99),moved:false,self}
    button.classList.add('m19Casting')
    if(!self){
      view.follow?.()
      hint.hidden=false;cancel.hidden=false;locks.hidden=true
      positionCast(e)
    }
  }
  function endCast(e){
    if(e.pointerId!==drag?.id)return
    if(blocked()){clearCast();return}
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
    }else if(!self&&def.kind!=='heal'){
      const u=currentLock()
      if(u&&!building(u)&&distance(getHero(),u)<=800&&!['dash','blink'].includes(def.kind))action.target=u.id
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
    held=null
    attack.classList.remove('active')
    clearCast()
    if(joy)resetStick()
  }
  on(window,'blur',resetInput)
  on(window,'resize',resetInput)
  on(document,'visibilitychange',()=>{if(document.hidden)resetInput()})
  on(hud,'click',e=>{
    const id=e.target.closest('button')?.id
    if(enabled()&&['auto','stop','recall','menu'].includes(id)){
      resetInput()
      if(id!=='menu')setLock()
    }
  },true)
  function update(){
    if(!enabled())return
    if(blocked()){
      resetInput()
      if(!getHero()?.hp)setLock()
      return
    }
    const u=currentLock()
    if(locked!=null&&(!validEnemy(getHero(),u)||distance(getHero(),u)>1650))setLock()
    const now=performance.now()
    if(joy)move(now)
    if(held!=null)strike(now)
    if(drag&&!drag.self)positionCast()
  }
  function settings(){
    resetInput()
    modal('m19Settings','Điều khiển',`<div id="m19Settings">
      <div class="pair"><button data-m19-mode="rts">Chạm để đi</button><button data-m19-mode="moba">MOBA</button></div>
      <p id="m19Help"></p>
      <div id="m19Layout">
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
        'Giữ cần để đi, chạm kiếm để đánh. Chạm loại mục tiêu để lần lượt khóa từng địch rồi bỏ khóa. Chạm chiêu để tự chọn mục tiêu hoặc kéo để ngắm. Kéo về điểm đầu để hủy.':
        'Chạm đất để đi hoặc chạm địch để đánh. Chọn chiêu rồi chạm mục tiêu. Chạm chiêu lần hai để tự chọn mục tiêu.'
      box.querySelector('#m19Layout').hidden=!enabled()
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
  return {update,settings,dispose(){
    if(disposed)return
    disposed=true
    queuedStop=false
    resetInput();setLock()
    controller.abort();root.remove()
    hud.classList.remove('m19')
    for(const [k] of sliders)hud.style.removeProperty('--m19-'+k)
  }}
}
