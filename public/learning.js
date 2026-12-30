import { $, esc, icon, pic, keys } from './ui.js'
import { learning, attributeStep } from './learningRules.js'
import { HEROES } from './data.js'
import { damageRange } from './heroStats19.js'
import { rules as heroRules } from './heroData19.js'
import { skillMetrics } from './skillMetrics.js'
import { classicSkill } from './classicSkill19.js'
import { preview, stageMarkup } from './showcase.js'

export const attribute = {
 id:'Aamk', name:'Cộng chỉ số', icon:'assets/icons/BTNStatUp.png',
 desc:`Mỗi bậc +${attributeStep} STR, AGI và INT. Tối đa +${10*attributeStep} mỗi chỉ số.`
}
export const kindLabel=d=>d.passiveAura?'Hào quang nội tại':d.toggle?'Bật/tắt':d.kind==='passive'?'Nội tại':d.kind==='aura'?'Hào quang':'Chủ động'
export const fmt=n=>Number(n.toFixed(2)).toLocaleString('vi-VN',{maximumFractionDigits:2})
const nextText=({rank,max})=>rank===max?'Tối đa':rank?'Bậc '+rank+' → '+(rank+1):'Chưa học → Bậc 1'
const row=(label,values)=>'<tr><th scope="row">'+esc(label)+'</th>'+values.map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>'

function attributeTable(h,info){
 const step=info.rank===info.max?0:attributeStep
  const d=HEROES.find(v=>v.id===h.code)
  const hit=mean=>damageRange(d,mean).join('–')
  const items=[['Sức mạnh',h.str],['Nhanh nhẹn',h.agi],['Trí tuệ',h.int],['Máu tối đa',h.maxHp,heroRules.StrHitPointBonus],['Mana tối đa',h.maxMp,heroRules.IntManaBonus],['Sát thương cơ bản',h.damage,heroRules.StrAttackBonus,hit],['Giáp',h.armor,heroRules.AgiDefenseBonus]]
 return `<table class="lr-table lr-attribute"><thead><tr><th>Chỉ số</th><th>Hiện tại</th><th>${step?'Sau khi học':'Tối đa'}</th></tr></thead><tbody>
  ${items.map(([name,value,factor=1,format=fmt])=>row(name,[format(value),format(value+step*factor)])).join('')}</tbody></table>
  <div class="lr-levels">Cấp yêu cầu ${info.levels.map((n,i)=>'<b class="'+(i<info.rank?'past':i===info.rank?'next':'')+'">'+n+'</b>').join('')}</div>`
}
// Shared by the quick card and the learning table. Both mirror cast modifiers.
export function skillCosts(state,d){
 if(d.kind==='passive')return []
 return [
   ['Mana',String(state.freeCast?0:d.cost)],
   ['Hồi chiêu',fmt(state.freeCast?0:d.cd*(state.settings?.cooldown??1))+' s'],
   ['Tầm',d.range?String(d.range):'Bản thân']
 ]
}
export function detailTable(d,h,info,state){
 const {rank,levels}=info
 const ranks=levels.map((_,i)=>classicSkill(state,d,i+1))
 const data=ranks.map((skill,i)=>skillMetrics(skill,h,i+1))
 const costs=ranks.map(skill=>skillCosts(state,skill))
 const fixed=[],variable=[]
 for(const [i,[name,value]] of costs[0].entries()){
   const values=costs.map(c=>c[i][1])
   if(values.every(v=>v===value))fixed.push(`<span>${esc(name)} <b>${esc(value)}</b></span>`)
   else variable.push(row(name,values))
 }
 const meta=ranks[0].kind==='passive'?'Kích hoạt tự động':fixed.join('')
 return `${meta?'<div class="lr-meta">'+meta+'</div>':''}
 <table class="lr-table"><colgroup><col>${levels.map((_,i)=>'<col class="'+(i===rank?'next':i===rank-1?'past':'')+'">').join('')}</colgroup>
 <thead><tr><th>Bậc kỹ năng</th>${levels.map((_,i)=>'<th scope="col" class="'+(i===rank?'next':i===rank-1?'past':'')+'">'+(i+1)+(i===rank-1?' ✓':'')+'</th>').join('')}</tr></thead>
 <tbody>${row('Cấp yêu cầu',levels)}${variable.join('')}${data[0].map(([name],j)=>row(name,data.map(m=>m[j]?.[1]??'—'))).join('')}</tbody></table>`
}

// The preview owns its model and sound channel. Only the confirm button issues a command.
export function openLearning({hero,index,getHero,getState,modal,close,issue,toast,online}){
 const skills=[...hero.skills,attribute]
 const h=getHero()
 let current=index??skills.findIndex((_,i)=>learning(h,i).can)
 if(current<0)current=0
 let stamp='',stage=null,waiting=null,retry,lockTimer,locked=false
 modal('learning','Học kỹ năng',`
  <div id="learnBody">
   <div id="learnList" role="group" aria-label="Kỹ năng của tướng">${skills.map((d,i)=>`
    <button data-learn="${i}" type="button">
     <span class="lr-icon">${pic(d)}<kbd>${keys[i]||'+'}</kbd></span>
     <span class="lr-copy"><b>${esc(d.name)}</b><small></small></span>
     <span class="lr-rank"></span>
    </button>`).join('')}
   </div>
   <div class="lr-right">
    <div class="lr-scroll" tabindex="0">
     <div id="learnSummary" aria-live="polite"></div>
     <div id="learnValues"></div>
     <div id="learnDemo" hidden></div>
    </div>
    <div class="lr-controls"><button id="learnPreview"></button><button id="learnConfirm" class="cta"></button></div>
   </div>
  </div>
  <div class="lr-foot"><button id="learnLater"></button><span id="learnHint"></span></div>`)
 const root=$('modal')
 root.querySelector('h2').insertAdjacentHTML('afterend',`<span id="learnHero">${pic(hero)}${esc(hero.name)} <b id="learnLevel"></b></span><output id="learnPoints"></output>`)
 const buttons=[...$('learnList').children],box=root.querySelector('.lr-scroll')
 const demo=$('learnDemo'),values=$('learnValues'),show=$('learnPreview'),confirm=$('learnConfirm')
 function endDemo(){
   stage?.dispose()
   stage=null
   demo.hidden=true
   demo.replaceChildren()
   values.hidden=false
   show.innerHTML=icon('play')+'Xem thử hiệu ứng'
 }
 function draw(){
   const u=getHero(),state=getState()
   if(!u||!state||!$('learnBody'))return
   if(waiting&&learning(u,waiting.index).rank>waiting.rank){
     const done=waiting
     clearTimeout(retry)
     waiting=null
     toast(skills[done.index].name+' · Đã học bậc '+(done.rank+1),1550)
     if(u.points===0){close();return}
     locked=true
     lockTimer=setTimeout(()=>{locked=false;draw()},450)
   }
   const tag=[current,u.level,u.points,...u.skillLevels,u.attributeRank,u.str,u.agi,u.int,u.damage,u.armor,u.maxHp,u.maxMp,state.rules,state.settings?.cooldown,state.freeCast,!!waiting,locked].join('/')
   if(stamp===tag)return
   stamp=tag
   $('learnPoints').textContent=u.points+' điểm'
   $('learnLevel').textContent='Cấp '+u.level
   $('learnLater').textContent=u.points?'Giữ điểm':'Đóng'
   const info=learning(u,current),base=skills[current]
   const d=current===4?base:classicSkill(state,base,info.rank||1)
   buttons.forEach((b,i)=>{
     const x=learning(u,i)
     const status=x.rank===x.max?'Tối đa':x.can?'Có thể học':u.level<x.need?'Cần cấp '+x.need:'Đủ cấp'
     b.setAttribute('aria-pressed',String(i===current))
     b.classList.toggle('available',x.can)
     b.classList.toggle('blocked',x.need!=null&&x.need>u.level)
     b.querySelector('small').innerHTML=(x.need>u.level?icon('lock'):'')+status
     b.querySelector('.lr-rank').textContent=x.rank+'/'+x.max
     b.title=skills[i].name+' · '+status
     b.setAttribute('aria-label',b.title+' · '+x.rank+'/'+x.max)
   })
   $('learnSummary').innerHTML=`<div class="lr-title">${pic(d)}<div><small>${current===4?'Nội tại':(current===3?'Chiêu cuối · ':'')+kindLabel(d)}</small><h3>${esc(d.name)}</h3></div><b>${nextText(info)}</b></div><p>${esc(d.desc)}</p>`
   values.innerHTML=current===4?attributeTable(u,info):detailTable(base,u,info,state)
   show.hidden=current===4
   confirm.disabled=!!waiting||locked||!info.can
   confirm.innerHTML=waiting?'Đang học…':info.can?icon('plus')+(info.rank?'Nâng bậc':'Học kỹ năng')+' · 1 điểm':(info.rank===info.max?icon('check'):icon('lock'))+esc(info.reason)
   $('learnHint').textContent=(online?'Trận vẫn tiếp diễn. ':'')+(u.points?'Chỉ trừ điểm khi xác nhận.':'Bạn vẫn có thể xem các kỹ năng.')
 }
 function select(i){
   if(i<0||i>=skills.length)return
   current=i
   endDemo()
   box.scrollTop=0
   draw()
   buttons[current].focus({preventScroll:true})
 }
 buttons.forEach((b,i)=>b.onclick=()=>select(i))
 $('learnLater').onclick=close
 show.onclick=()=>{
   if(stage){endDemo();box.scrollTop=0;return}
   values.hidden=true
   demo.hidden=false
   demo.innerHTML=stageMarkup()+'<button id="learnReplay">'+icon('reload')+' Phát lại</button>'
   show.innerHTML=icon('back')+'Xem chỉ số'
   const spell=classicSkill(getState(),skills[current],learning(getHero(),current).rank||1)
   stage=preview(demo,hero.team,{silentSelection:true})
   stage.select(hero)
   stage.cast(spell)
   $('learnReplay').onclick=()=>stage?.cast(spell)
   box.scrollTop=box.scrollHeight
 }
 confirm.onclick=()=>{
   if(waiting||locked)return
   const info=learning(getHero(),current)
   if(!info.can){draw();return}
   waiting={index:current,rank:info.rank}
   confirm.disabled=true
   retry=setTimeout(()=>{waiting=null;draw()},4500)
   issue({type:'upgrade',index:current,expectedRank:info.rank})
   draw()
 }
 function key(e){
   if(e.ctrlKey||e.metaKey||e.altKey||e.code==='Escape')return
   const idx=keys.indexOf(e.key.toUpperCase())
   const listFocused=buttons.includes(e.target)
   if(e.code==='Tab'){
     const els=[...root.querySelectorAll('button:enabled,[tabindex="0"]')].filter(el=>el.getClientRects().length)
     els[(els.indexOf(e.target)+(e.shiftKey?-1:1)+els.length)%els.length]?.focus()
   }else if(e.code==='KeyK'){if(!e.repeat)close()}
   else if(idx!==-1)select(idx)
   else if(e.code==='Digit5'||e.code==='Equal')select(4)
   else if(listFocused&&e.code.startsWith('Arrow'))select((current+(['ArrowLeft','ArrowUp'].includes(e.code)?4:1))%5)
   else return
   e.stopImmediatePropagation()
   e.preventDefault()
 }
 document.addEventListener('keydown',key,true)
 select(current)
 return {
   update:draw,
   error(){waiting=null;clearTimeout(retry);stamp='';draw()},
   dispose(){
     clearTimeout(retry);clearTimeout(lockTimer)
     document.removeEventListener('keydown',key,true)
     endDemo()
   }
 }
}
