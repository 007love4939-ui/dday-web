// Roster and post-match panels share the game's modal and delegated selection.
import {HEROES} from './data.js'
import {classicSkill} from './classicSkill19.js'
import {damageRange,MAX_HERO_LEVEL} from './heroStats19.js'
import {spellSound,stopAudio,voiceLine} from './sfx.js'
import {esc,icon,keys,role,teams,pic,clock,toggleLabel} from './ui.js'
const heroes=new Map(HEROES.map(d=>[d.id,d]))
const number=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0})
const n=v=>number.format(Number(v)||0)
const norm=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('đ','d').replace(/['’]/g,'')
const $=id=>document.getElementById(id)
const off=()=>{}
let stop=off
export function disposeShowcase(){
 const dispose=stop
 stop=off
 dispose()
}

// Preview assets are lazy, so the player can still browse without a GPU.
export const stageMarkup=()=>`<div id="sc-stage">
  <img id="sc-face" alt="" draggable="false">
  <canvas id="sc-scene" tabindex="0" aria-label="Kéo hoặc nhấn phím trái và phải để xoay tướng"></canvas>
  <canvas id="sc-fx" aria-hidden="true"></canvas>
  <button id="sc-spin">${icon('reload')}</button>
 </div>`
export function preview(root,team,{silentSelection=false}={}){
 const el=$('sc-stage'),surface=$('sc-scene'),overlay=$('sc-fx'),face=$('sc-face')
 const ctx=overlay.getContext('2d')
 let spells,project,preload,shown=false
 function playSpell(){
   if(!spell||!spells||!ready||shown)return
   const event={id:1,kind:'skill',skillId:spell.id,team,x:spell.passiveAura?0:Math.min(139,camera.right*.68),y:0,source:1,fromX:0,fromY:0}
   // Thunder Clap's additive strips assume an opaque ground plane. On a transparent
   // preview canvas the regular 2D shockwave keeps the background visible.
   if(spell.id==='AHtc'&&root.id==='pick29')return
   shown=spells.cast(event,[],now)
   el.dataset.spell=shown?spell.id:''
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const spin=$('sc-spin')
 let auto=!reduced,yaw=-1,drag=null,last=0,now=0,spell,cast=-1,frame=0
 let scene,camera,gl,models,actor,hero,drawEffects,done=false,dirty=true,ready=false
 let w=0,h=0,ratio=1
 const observer=new ResizeObserver(()=>{dirty=true})
 observer.observe(el)
 function rotate(){
   spin.setAttribute('aria-pressed',String(auto))
   spin.classList.toggle('on',auto)
   spin.title=auto?'Dừng xoay':'Tự xoay'
   spin.setAttribute('aria-label',spin.title)
 }
 rotate()
 spin.onclick=()=>{auto=!auto;rotate()}
 surface.onpointerdown=e=>{
   if(drag||e.button!==0)return
   surface.setPointerCapture(e.pointerId)
   auto=false;rotate()
   drag={id:e.pointerId,x:e.clientX,angle:yaw}
 }
 surface.onpointermove=e=>{
   if(e.pointerId===drag?.id)yaw=drag.angle+(e.clientX-drag.x)*.016
 }
 surface.onlostpointercapture=()=>{drag=null}
 surface.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight'].includes(e.key))return
   e.preventDefault()
   auto=false;rotate()
   yaw+=e.key==='ArrowLeft'?-.27:.27
 }
 function fallback(){
   spin.hidden=true
   surface.hidden=true
   el.dataset.status='portrait'
   face.hidden=false
 }
 function load(){
   if(!models||!hero||done)return
   if(actor){scene.remove(actor);actor.userData.release?.()}
   const a=models.make({code:hero.id,team,kind:'hero',id:1,portrait:true})
   if(!a)return fallback()
   actor=a
   scene.add(a)
   a.userData.ready.then(ok=>{
     if(done||a!==actor)return
     if(!ok)return fallback()
     surface.hidden=false;spin.hidden=false
     ready=true;dirty=true
     el.dataset.status='ready'
   }).catch(()=>{if(!done&&a===actor)fallback()})
 }
 function resize(){
   w=Math.max(1,el.clientWidth);h=Math.max(1,el.clientHeight)
   ratio=Math.min(1.8,window.devicePixelRatio||1)
   gl.setPixelRatio(ratio)
   gl.setSize(w,h,false)
   overlay.width=Math.round(w*ratio);overlay.height=Math.round(h*ratio)
   ctx.setTransform(ratio,0,0,ratio,0,0)
   const sy=Math.max(139,191*h/w),sx=sy*w/h
   Object.assign(camera,{left:-sx,right:sx,top:sy,bottom:-sy})
   camera.updateProjectionMatrix()
   dirty=false
 }
 function animate(t){
   if(done)return
   if(!root.isConnected)return
   frame=requestAnimationFrame(animate)
   if(!ready||document.hidden||t-last<1000/31)return
   const dt=last?Math.min(.09,(t-last)/1000):0
   last=t;now+=dt
   if(dirty)resize()
   if(auto)yaw+=dt*.47
   const age=now-cast
   actor.rotation.y=yaw
   actor.userData.animate(age<.47&&!spell?.passiveAura?(spell?.kind==='passive'?'attack':'spell'):'stand',now,dt)
   gl.render(scene,camera)
   face.hidden=true
   surface.style.opacity='1'
   ctx.clearRect(0,0,w,h)
   playSpell()
   spells?.frame(camera,ctx,[],now,()=>0,project,w/(2*camera.right))
   if(spell&&!shown&&age<1.25&&drawEffects){
     const self=spell.id==='AHtc'||spell.passiveAura||['buff','shield','heal','aura','summon','blink'].includes(spell.kind)
     const x=self?w*.5:w*.5+Math.min(w*.31,h*.51),y=self?h*.59:h*.64
     const event={id:1,t:cast,kind:spell.kind==='heal'?'heal':'skill',team,x,y,
       element:spell.element,skillId:spell.id,skill:spell.kind,fromX:w*.50,fromY:h*.45}
     drawEffects(ctx,[event],null,(x,y)=>({x,y}),()=>0,now,Math.min(.55,h/500),true)
   }
 }
 async function init(){
   const [T,M,F,S]=await Promise.all([import('./vendor/three.js'),import('./models.js'),import('./effects.js'),import('./classicSpells.js')])
   if(done)return
   const options={alpha:true,antialias:true,powerPreference:'low-power'}
   const context=surface.getContext('webgl2',options)||surface.getContext('webgl',options)
   if(!context)return fallback()
   gl=new T.WebGLRenderer({canvas:surface,context,...options})
   gl.setClearColor(0,0)
   scene=new T.Scene()
   camera=new T.OrthographicCamera(-150,150,150,-150,1,2400)
   camera.position.set(0,207,700)
   camera.lookAt(0,103,0)
   spells=S.createSpellLayer(gl,{preview:true})
   preload=S.warmSpells
   if(hero)preload(hero.skills.map(s=>s.id))
   const v=new T.Vector3()
   project=(x,y,z)=>{v.set(x,z,-y).project(camera);return {x:(1+v.x)*w/2,y:(1-v.y)*h/2}}
   models=M.createModels()
   drawEffects=F.drawEffects
   load()
   frame=requestAnimationFrame(animate)
 }
 init().catch(()=>{if(!done)fallback()})
 return {
   select(d){
     if(hero===d)return
     hero=d;cast=-5;spell=null;ready=false;shown=false
     if(!silentSelection)voiceLine(d.id,'select',true)
     spells?.clear();preload?.(d.skills.map(s=>s.id))
     el.dataset.spell=''
     yaw=-1.01;last=0
     face.src=d.icon;face.alt=d.name;face.hidden=false
     surface.style.opacity='0'
     if(!surface.hidden)el.dataset.status='loading'
     load()
   },
   cast(s){
     spell=s;cast=now;shown=false
     if(root.id==='pick29'){spells?.clear();el.dataset.spell=''}
     spellSound({skillId:s.id,kind:'skill'},0,true)
     if(auto)yaw=-.83
   },
   dispose(){
     done=true
     observer.disconnect()
     cancelAnimationFrame(frame)
     stopAudio('preview')
     spells?.dispose();models?.dispose()
     gl?.dispose()
     gl?.forceContextLoss()
   }
 }
}

const fraction=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:4})
function attrs(d){
 const stat=k=>{
   const main=d.primary===k
   const plus='+'+fraction.format(d[k+'Gain'])
   const name=k.toUpperCase()
   const tip=name+(main?' (chính)':'')+' '+d[k]+', '+plus+' mỗi cấp'
   return `<span class="sc-${k}${main?' sc-main':''}" aria-label="${tip}" title="${tip}">${name}<b>${d[k]}</b><small>${plus}/cấp</small></span>`
 }
 const hit=damageRange(d).join('–')
 return ['str','agi','int'].map(stat).join('')+
   `<span class="sc-pools" title="Máu và mana cấp 1"><b>${n(d.hp)} HP</b><small>${n(d.mp)} MP</small></span>`+
   `<span>Công<b>${hit}</b></span><span>Giáp<b>${fraction.format(d.armor)}</b></span>`
}
function card(d,taken,pick){
 const title=d.name+' · '+role[d.role]+(taken.has(d.id)?' · Đã có người chọn':'')
 const name=title+' '+d.skills.map(s=>s.name).join(' ')
 return `<button data-hero="${esc(d.id)}" data-name="${esc(name)}" title="${esc(title)}" aria-label="${esc(title)}" ${taken.has(d.id)?'disabled':''}${pick===d.id?' aria-current="true"':''}>
   ${pic(d)}<span>${esc(d.name)}</span>${taken.has(d.id)?'<i>'+icon('lock')+'</i>':''}</button>`
}
function skillButton(s,i){
 return `<button data-sc-skill="${i}" aria-label="${esc(keys[i]+' · '+s.name)}" title="${esc(s.name)}">${pic(s)}<b>${keys[i]}</b></button>`
}

export function openPicker({team,pick,taken=new Set(),modal,chooseHero,toast=off,rules}){
 disposeShowcase()
 const pool=HEROES.filter(h=>h.team===team)
 pick=pick?.id??pick
 const available=pool.filter(d=>!taken.has(d.id))
 if(!pool.length)return toast('Không tìm thấy tướng của phe này.')
 const roles=Object.entries(role).filter(([id])=>pool.some(d=>d.role===id))
 modal('picker','Chọn tướng · '+teams[team],`
   <div id="sc-picker" class="sc-theme${team}">
    <div class="sc-library">
     <div class="sc-tools">
      <input id="search" type="search" placeholder="Tìm tướng, kỹ năng…" aria-label="Tìm tướng hoặc kỹ năng" autocomplete="off">
      <select id="sc-filter" aria-label="Lọc vai trò"><option value="">Mọi vai trò</option>${roles.map(([id,t])=>'<option value="'+id+'">'+t+'</option>').join('')}</select>
      <button id="dice" title="Chọn ngẫu nhiên" aria-label="Chọn ngẫu nhiên"${available.length?'':' disabled'}>${icon('dice')}<span>Ngẫu nhiên</span></button>
     </div>
     <div class="sc-listhead">
      <output id="sc-count"></output>
      <label><input type="checkbox" id="sc-inspect"> Xem trước khi chọn</label>
     </div>
     <div id="sc-grid">${pool.map(d=>card(d,taken,pick)).join('')}<p id="sc-empty" hidden>Không có tướng phù hợp.</p></div>
    </div>
    <div class="sc-profile">
     <div id="sc-title"><strong id="sc-name"></strong><span id="sc-role"></span></div>
     ${stageMarkup()}
     <div id="sc-attrs" aria-label="Chỉ số cấp 1 và mức tăng mỗi cấp"></div>
     <div class="sc-abilities">
      <div id="sc-skills"></div>
      <div id="sc-detail" aria-live="polite"></div>
     </div>
     <div class="sc-act">
      <button id="sc-prev" aria-label="Tướng trước">${icon('back')}</button>
      <button id="sc-pick" class="cta">Chọn tướng</button>
      <button id="sc-next" aria-label="Tướng kế tiếp">${icon('next')}</button>
     </div>
    </div>
   </div>`)
 const root=$('sc-picker'),search=$('search'),filter=$('sc-filter'),grid=$('sc-grid')
 const cards=[...grid.querySelectorAll('[data-hero]')]
 const stage=preview(root,team)
 const text=cards.map(b=>norm(b.dataset.name))
 let current,shown=pool,timer
 function spell(i,animate=true){
   const base=current.skills[i]
   if(!base)return
   const s=classicSkill({rules},base,1)
   for(const b of $('sc-skills').children)b.setAttribute('aria-pressed',String(+b.dataset.scSkill===i))
   const meta=s.passiveAura?'Hào quang nội tại':s.toggle?toggleLabel(s):s.kind==='passive'||(!s.cd&&!s.cost)?'Nội tại':n(s.cost)+' MP · '+n(s.cd)+' giây'
   $('sc-detail').innerHTML=`<div><b>${esc(s.name)}</b><small>${meta}</small></div><p>${esc(s.desc)}</p>`
   if(animate)stage.cast(s)
 }
 function show(d,scroll=false){
   if(!d||d===current)return
   current=d
   for(const b of cards){
     const selected=b.dataset.hero===d.id
     b.classList.toggle('sc-hot',selected)
     if(scroll&&selected)b.scrollIntoView({block:'nearest',inline:'nearest'})
   }
   $('sc-name').textContent=d.name
   $('sc-role').textContent=role[d.role]+' · '+(d.range>250?'Đánh xa':'Cận chiến')+' · Cấp 1–'+MAX_HERO_LEVEL
   $('sc-attrs').innerHTML=attrs(d)
   $('sc-skills').innerHTML=d.skills.map(skillButton).join('')
   $('sc-pick').disabled=taken.has(d.id)
   $('sc-pick').textContent=taken.has(d.id)?'Đã có người chọn':'Chọn tướng'
   stage.select(d)
   spell(0,false)
 }
 function apply(){
   clearTimeout(timer)
   const words=norm(search.value.trim()).split(/\s+/)
   shown=pool.filter((d,i)=>{
     const ok=(!filter.value||filter.value===d.role)&&words.every(s=>text[i].includes(s))
     cards[i].hidden=!ok
     return ok
   })
   $('sc-count').textContent=shown.length+' / '+pool.length+' tướng'
   $('sc-empty').hidden=!!shown.length
   $('sc-next').disabled=$('sc-prev').disabled=shown.length<2
   if(!shown.includes(current))show(shown.find(d=>!taken.has(d.id))||shown[0])
   $('sc-pick').disabled=!shown.length||taken.has(current.id)
 }
 function cycle(inc){
   clearTimeout(timer)
   show(shown[(shown.indexOf(current)+inc+shown.length)%shown.length],true)
 }
 function confirm(){
   if(!current||!shown.includes(current)||taken.has(current.id))return
   if(typeof chooseHero==='function')chooseHero(current.id)
   else cards.find(c=>c.dataset.hero===current.id)?.click()
 }
 $('sc-inspect').disabled=!chooseHero
 $('sc-pick').onclick=confirm
 $('sc-next').onclick=()=>cycle(1)
 $('sc-prev').onclick=()=>cycle(-1)
 grid.onclick=e=>{
   const b=e.target.closest('[data-hero]')
   if(!b)return
   if($('sc-inspect').checked){
     e.stopPropagation()
     clearTimeout(timer)
     show(heroes.get(b.dataset.hero))
   }
 }
 grid.onpointerover=e=>{
   const b=e.target.closest('[data-hero]')
   if(e.pointerType!=='mouse'||!b||b.contains(e.relatedTarget)||$('sc-inspect').checked)return
   clearTimeout(timer)
   timer=setTimeout(()=>show(heroes.get(b.dataset.hero)),100)
 }
 grid.onpointerleave=()=>clearTimeout(timer)
 grid.onfocusin=e=>{
   const b=e.target.closest('[data-hero]')
   if(b&&b.matches(':focus-visible'))show(heroes.get(b.dataset.hero))
 }
 $('sc-skills').onclick=e=>{
   const b=e.target.closest('[data-sc-skill]')
   if(b)spell(+b.dataset.scSkill)
 }
 function shortcut(e){
   if(!root.isConnected||e.ctrlKey||e.metaKey||e.altKey||e.repeat||e.target.matches('input,select,textarea'))return
   const i=keys.indexOf(e.key.toUpperCase())
   if(i>=0&&e.key.length===1)spell(i)
 }
 // This panel supports multi-term and role searches. Suppress the simple legacy filter.
 search.oninput=e=>{e.stopPropagation();apply()}
 search.onkeydown=e=>{if(e.key==='Enter'&&shown.length===1)confirm()}
 filter.onchange=apply
 document.addEventListener('keydown',shortcut)
 const observer=new MutationObserver(()=>{if(!root.isConnected)disposeShowcase()})
 observer.observe(root.closest('#modal')||root.parentElement,{childList:true})
 stop=()=>{
   document.removeEventListener('keydown',shortcut)
   clearTimeout(timer)
   observer.disconnect()
   stage.dispose()
 }
 show(pool.find(h=>h.id===pick)||available[0]||pool[0],true)
 apply()
}

// Normalize damage, healing, and farm so long matches do not drown out assists.
function champion(all,winner){
 const best=k=>Math.max(1,...all.map(u=>u[k]||0))
 const highDamage=best('damageDone'),highHeal=best('healingDone'),highFarm=best('farm')
 const merit=u=>(u.kills||0)*3+(u.assists||0)*2+(u.towers||0)*4-(u.deaths||0)+
   (u.damageDone||0)/highDamage*5+(u.healingDone||0)/highHeal*4+(u.farm||0)/highFarm*2
 const winners=all.filter(h=>h.team===winner)
 return (winners.length?winners:all).reduce((a,b)=>!a||merit(b)>merit(a)?b:a,null)
}
const lineName=h=>h?.name||heroes.get(h?.code)?.name||'Tướng'
const score=h=>[h.kills,h.deaths,h.assists].map(n).join(' / ')
const total=(list,k)=>list.reduce((t,h)=>t+(Number(h[k])||0),0)
const cols=[['damageDone','Sát thương'],['healingDone','Hồi máu'],['farm','Lính'],['towers','Trụ'],['earned','Vàng']]
function teamRows(units,team,slot,mvp,top){
 const roster=units.filter(h=>h.team===team)
 if(!roster.length)return ''
 return `<tbody class="sc-theme${team}"><tr class="sc-team-total"><th scope="row">${icon(team?'moon':'sun')} ${teams[team]}</th>
   <td>${score({kills:total(roster,'kills'),deaths:total(roster,'deaths'),assists:total(roster,'assists')})}</td>
   ${cols.map(([k])=>'<td>'+n(total(roster,k))+'</td>').join('')}</tr>
   ${roster.map(h=>{
     const d=heroes.get(h.code),own=slot===h.slot
     return `<tr class="sc-row${own?' sc-mine':''}">
      <th scope="row"><div class="sc-player">${pic(d)}<div><b>${esc(lineName(h))}${own?' · Bạn':''}</b>
       <small>${esc(d?.name||h.code)} · Cấp ${n(h.level)}</small></div>${h===mvp?'<i>MVP</i>':''}</div></th>
      <td data-label="Hạ / Chết / Hỗ trợ">${score(h)}</td>
      ${cols.map(([k,label])=>`<td data-label="${label}"${k==='damageDone'||k==='healingDone'?' style="--sc-ratio:'+Math.min(100,100*(h[k]||0)/top[k])+'%"':''}>${n(h[k])}</td>`).join('')}
     </tr>`
   }).join('')}</tbody>`
}
export function openResults({state,slot,modal,spectator=false}){
 disposeShowcase()
 const all=state.units.filter(h=>h.kind==='hero'&&!h.illusion&&!h.clone)
 const win=state.winner,own=spectator?null:all.find(h=>h.slot===slot)
 const title=win==null?'Kết quả trận đấu':!own?teams[win]+' chiến thắng':own.team===win?'Chiến thắng':'Thất bại'
 const mvp=champion(all,win)
 const top={damageDone:Math.max(1,...all.map(h=>h.damageDone||0)),healingDone:Math.max(1,...all.map(h=>h.healingDone||0))}
 const tally=state.score??[0,0]
 const banner=team=>`<div class="sc-theme${team}"><span>${icon(team?'moon':'sun')} ${teams[team]}</span><b>${n(tally[team])}</b></div>`
 const award=mvp?`<div class="sc-award">${pic(heroes.get(mvp.code))}<div><small>${icon('medal')} MVP</small><b>${esc(lineName(mvp))}</b></div></div>`:''
 modal('result',esc(title),`
   <div id="sc-results">
    <div class="sc-banner">${banner(0)}${award}${banner(1)}</div>
    <div class="sc-recap">${win==null?'':teams[win]+' thắng · '}${clock(state.time)}${state.wave!=null?' · Đợt '+n(state.wave):''}</div>
    <div class="sc-ledger"><table><thead><tr><th scope="col">Tướng</th><th scope="col">Hạ / Chết / Hỗ trợ</th>
     ${cols.map(([,label])=>'<th scope="col">'+label+'</th>').join('')}</tr></thead>
     ${[0,1].map(team=>teamRows(all,team,own?.slot??-1,mvp,top)).join('')}</table></div>
    <button class="cta" id="exit">${icon('home')} Về sảnh</button>
   </div>`)
}