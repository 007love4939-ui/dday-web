import {esc} from './ui.js'
import {mastery50} from './honors50.js'
const mastery=['#baa581','#bce5fb','#f1c365','#73e8db','#b094ff','#ffe299']
const rim=['#c68859','#cbd7e6','#ebc57c','#86edcd','#69cfff','#a87cf4','#ff8468','#ffe8ae']
const prizes={'top-1':'#ffdd63','top-2':'#e7f1ff','top-3':'#ffa787','top-10':'#d290ff','top-100':'#65e7ed'}
export function trim50(f){
 if(!f)return ''
 const grade=Number(f.grade)||0
 const color=prizes[f.frame]||rim[Number(f.frame?.split('-')[1])]||'#826743'
 return ' data-fame="'+grade+'" style="--mastery50:'+(mastery[grade]||mastery[0])+';--rim50:'+color+'"'
}
export function tag50(f){
 if(!f)return ''
 const s=[f.place?'Top '+f.place:'',f.grade?mastery50(f.xp).label:'',f.title].filter(Boolean).join(' · ')
 return s?'<span class="tag50" title="'+esc(s)+'">'+esc(s)+'</span>':''
}
export function honorEffects50(){
 let previous,fx,stamp
 function show(h,f,label){
  if(!fx?.isConnected){
   fx=document.createElement('div')
   fx.id='fx50';fx.setAttribute('aria-hidden','true')
   document.getElementById('hud').append(fx)
  }
  fx.replaceChildren(document.createTextNode(label))
  const el=document.createElement('small')
  el.textContent=[f.title,f.place?'Top '+f.place:'',mastery50(f.xp).label].filter(Boolean).join(' · ')
  fx.append(el)
  const still=matchMedia('(prefers-reduced-motion: reduce)').matches
  fx.getAnimations().forEach(a=>a.cancel())
  fx.animate([{opacity:0},{opacity:1,offset:.14},{opacity:1,offset:.74},{opacity:0}],{duration:still?1500:2350})
  const face=document.getElementById('portrait')
  if(!still)face.animate([{filter:'brightness(1)'},{filter:'brightness(1.75) drop-shadow(0 0 13px #ffcf6f)'},{filter:'brightness(1)'}],{duration:950})
 }
 return {
  reset(){previous=null;stamp=null;fx?.remove();fx=null},
  update(h,f,playing){
   if(!f||!playing)return
   const face=document.getElementById('portrait')
   if(stamp!==f){
    stamp=f
    const el=document.createElement('div')
    el.innerHTML='<i'+trim50(f)+'></i>'
    face.dataset.fame=f.grade
    for(const k of ['--mastery50','--rim50'])face.style.setProperty(k,el.firstChild.style.getPropertyValue(k))
   }
   const label=!previous?'Xuất trận':h.hp>0&&previous.dead?'Hồi sinh':h.kills>previous.kills?'Hạ gục':''
   if(label&&(f.title||f.grade||f.frame!=='default'))show(h,f,label)
   previous={dead:h.hp<=0,kills:h.kills}
  }
 }
}
