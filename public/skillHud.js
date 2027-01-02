import { $, esc, icon, keys, pic } from './ui.js'
import { learning, attributeStep } from './learningRules.js'
import { skillMetrics } from './skillMetrics.js'
import { classicSkill } from './classicSkill19.js'
import { summonNotice46 } from './abilities.js'
import { attribute, kindLabel, fmt, skillCosts } from './learning.js'

const label=(i,d)=>i===4?'Cộng chỉ số':keys[i]+' · '+d.name
const holdMs=400
export const upgradeButton=i=>`<button id="up${i}" data-upgrade="${i}" hidden>${icon('plus')}</button>`

// An unlearned skill shows its first rank. At the cap there is no next column.
export function quickInfo(h,state,base,i){
 const {rank,max,need,can,reason}=learning(h,i)
 const next=rank<max
 const d=i===4?base:classicSkill(state,base,rank||1)
 const capacity=i===4?null:summonNotice46(state,h,d,rank)
 const upgrade=i!==4&&rank&&next?classicSkill(state,base,rank+1):d
 const title=rank===max?'Bậc '+rank+'/'+max:rank?'Bậc '+rank+' → '+(rank+1):'Chưa học → Bậc 1'
 const kind=i===4?'Chỉ số':(i===3?'Chiêu cuối · ':'')+kindLabel(d)
 const stats=(skill,r)=>i===4?
   [['Sức mạnh',h.str],['Nhanh nhẹn',h.agi],['Trí tuệ',h.int]].map(([key,n])=>[key,fmt(n+(r-rank)*attributeStep)]):
   skillMetrics(skill,h,r)
 const curr=stats(d,rank),future=next?stats(upgrade,rank+1):[]
 const rows=(next?future:curr).map(([key,value],j)=>{
   const before=curr[j]?.[1]
   const change=next&&before!=null&&before!==value
   return `<div><span>${esc(key)}</span>${change?'<s>'+esc(before)+'</s><i>→</i>':''}<b class="${change?'gain':''}">${esc(value)}</b></div>`
 }).join('')
 const before=i===4?[]:skillCosts(state,d)
 const after=i===4?[]:skillCosts(state,upgrade)
 const costs=before.length?`<div class="quickCosts">${before.map(([name,value],j)=>{
   const to=after[j][1]
   const label=name==='Hồi chiêu'?'Hồi':name
   return `<span>${label} <b>${esc(value)}${value===to?'':' → '+esc(to)}</b></span>`
 }).join('')}</div>`:''
 const status=can?(rank?'Nâng lên bậc '+(rank+1):'Học bậc 1')+' · 1 điểm':reason
 return `<header>${pic(d)}<div><strong>${esc(d.name)}</strong><small>${kind} · ${title}</small></div></header>
  <p>${esc(d.desc)}${capacity?' <strong class="limit46">'+esc(capacity.message)+'</strong>':''}</p>${costs}<div class="quickRows">${rows}</div>
  <footer class="${can?'ready':''}">${icon(can?'plus':need?'lock':'check')}${esc(status)}<span>${rank}/${max}</span></footer>`
}

export function initSkillHud({hero,getHero,getState,blocked,issue,toast,cancelCast}){
 const hud=$('hud'), skills=[...hero.skills,attribute],book=$('learnOpen')
 const tip=document.createElement('aside')
 tip.id='skillTip'
 tip.setAttribute('role','tooltip')
 tip.hidden=true
 hud.append(tip)
 const ac=new AbortController()
 const on=(el,name,fn)=>el.addEventListener(name,fn,{signal:ac.signal,capture:true})
 let shown=null,source=null,hideTimer,stamp='',press=null,ignoreClick=null,wait=null,retry
 let lastPurchase=-Infinity
 const ups=skills.map((_,i)=>$('up'+i))
 function hide(){
   clearTimeout(hideTimer)
   source?.removeAttribute('aria-describedby')
   source?.classList.remove('inspecting')
   source=null;shown=null;stamp='';tip.hidden=true
 }
 function draw(){
   if(shown==null)return
   if(blocked()||source.hidden)return hide()
   const h=getHero(),s=getState(),d=skills[shown]
   const tag=[h.level,h.points,h.attributeRank,...h.skillLevels,h.str,h.int,h.agi,h.maxHp,h.damage,
     d.type==='wounds'?h.hp:0,s.rules,s.freeCast,s.settings?.cooldown,
     d.kind==='summon'?summonNotice46(s,h,classicSkill(s,d,h.skillLevels[shown]),h.skillLevels[shown])?.badge:''].join('/')
   if(tag===stamp)return
   stamp=tag
   tip.innerHTML=quickInfo(h,s,d,shown)
   tip.hidden=false
   // The card never intercepts a drag, and stays above the controls in either orientation.
   const portrait=shown===4
   const anchor=portrait?$('portrait'):hud.querySelector('.actions')
   const rect=anchor.getBoundingClientRect()
   const below=portrait&&rect.top<innerHeight/2
   const side=!portrait&&hud.classList.contains('m19')&&rect.top<tip.offsetHeight+12&&rect.left>tip.offsetWidth+14
   const x=side?rect.left-tip.offsetWidth-8:portrait?rect.left:rect.right-tip.offsetWidth/1.15
   const y=side?rect.top-28:below?rect.bottom+12:rect.top-tip.offsetHeight-9
   tip.style.left=Math.max(7,Math.min(innerWidth-tip.offsetWidth-7,x))+'px'
   tip.style.top=Math.max(5,Math.min(innerHeight-tip.offsetHeight-5,y))+'px'
 }
 function show(i,el=$('skill'+i),brief=true){
   if(blocked()||!el||el.hidden)return
   hide()
   shown=i;source=el
   source.setAttribute('aria-describedby','skillTip')
   source.classList.add('inspecting')
   draw()
   if(brief)hideTimer=setTimeout(hide,3400)
 }
 function releaseWait(){
   wait=null;clearTimeout(retry)
 }
 function update(){
   const h=getHero()
   if(wait&&learning(h,wait.i).rank>wait.rank){
     const {i,rank}=wait
     releaseWait()
     toast(skills[i].name+' · Đã học bậc '+(rank+1),1150)
   }
   book.classList.toggle('available',h.points>0)
   const count=book.querySelector('b')
   if(count.textContent!==String(h.points)){
     count.textContent=h.points
     book.setAttribute('aria-label','Sổ kỹ năng · '+h.points+' điểm (K)')
   }
   for(const [i,up] of ups.entries()){
     const {can,rank,max}=learning(h,i)
     up.hidden=!can
     up.disabled=!!wait
     if(up.dataset.rank===String(rank))continue
     up.dataset.rank=rank
     up.setAttribute('aria-label',(rank?'Nâng ':'Học ')+label(i,skills[i])+' lên bậc '+(rank+1)+' · 1 điểm')
     if(i===4)continue
     $('rank'+i).innerHTML=Array.from({length:max},(_,k)=>'<em'+(k<rank?' class="lit"':'')+'></em>').join('')
     $('skill'+i).setAttribute('aria-label',label(i,skills[i])+' · '+rank+'/'+max+' · Giữ để xem')
   }
   draw()
 }
 function purchase(i,expectedRank){
   if(blocked()||wait)return
   const info=learning(getHero(),i)
   if(!info.can||expectedRank!==info.rank)return
   const now=performance.now()
   if(now-lastPurchase<350)return
   lastPurchase=now
   hide()
   wait={i,rank:info.rank}
   retry=setTimeout(releaseWait,4200)
   issue({type:'upgrade',index:i,expectedRank})
   update()
 }

 function finish(cancel=false){
   if(!press)return
   clearTimeout(press.timer)
   if(press.reading||press.moved||cancel)ignoreClick=press.el
   if(press.reading||cancel)hide()
   press=null
 }
 function reset(){
   if(press)cancelCast()
   finish(true)
   hide()
 }
 on(window,'resize',reset)
 // A focus change between buttons also fires a captured blur.
 on(window,'blur',e=>{if(e.target===window)reset()})
 on(document,'visibilitychange',reset)
 on(document,'pointerdown',e=>{if(!press&&!tip.hidden)hide()})
 for(const el of hud.querySelectorAll('[data-skill],[data-upgrade]')){
   const up=el.hasAttribute('data-upgrade')
   const i=Number(el.dataset.upgrade??el.dataset.skill)
   on(el,'pointerenter',e=>{
     if(!press&&e.pointerType==='mouse'&&!e.buttons)show(i,el,false)
   })
   on(el,'pointerleave',e=>{if(!press&&source===el&&e.pointerType==='mouse')hide()})
   on(el,'contextmenu',e=>e.preventDefault())
   on(el,'pointerdown',e=>{
     if(blocked()||e.button!==0)return
     if(press){e.preventDefault();e.stopImmediatePropagation();return}
     ignoreClick=null
     el.setPointerCapture(e.pointerId)
     press={id:e.pointerId,el,x:e.clientX,y:e.clientY,rank:learning(getHero(),i).rank}
     press.timer=setTimeout(()=>{
       if(blocked())return reset()
       press.reading=true
       cancelCast()
       show(i,el,false)
     },holdMs)
   })
   on(el,'pointermove',e=>{
     if(e.pointerId!==press?.id||press.moved||press.reading)return
     if(Math.hypot(e.clientX-press.x,e.clientY-press.y)>=10){
       press.moved=true
       clearTimeout(press.timer)
     }
   })
   on(el,'pointerup',e=>{
     if(e.pointerId!==press?.id)return
     const {reading,moved,x,y,rank}=press
     finish()
     if(reading||up){e.preventDefault();e.stopImmediatePropagation()}
     // A second finger can release + without a click while the stick is held.
     // Commit only a short tap from the pointer that pressed this button.
     if(up&&!reading&&!moved&&Math.hypot(e.clientX-x,e.clientY-y)<10)purchase(i,rank)
   })
   for(const event of ['pointercancel','lostpointercapture'])on(el,event,e=>{
     if(e.pointerId===press?.id)finish(true)
   })
   on(el,'click',e=>{
     const ignore=ignoreClick===el&&e.detail!==0
     if(ignore)ignoreClick=null
     if(ignore||up){
       e.preventDefault();e.stopImmediatePropagation()
       // Pointer taps already committed above. Keep keyboard activation.
       if(up&&e.detail===0)purchase(i,learning(getHero(),i).rank)
     }
   })
 }
 update()
 return {show,update,reset,error:releaseWait,dispose(){reset();releaseWait();ac.abort();tip.remove()}}
}
