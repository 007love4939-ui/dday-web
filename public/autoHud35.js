import {$,icon} from './ui.js'
import {fountainsFor} from './fountains28.js'

export const autoButtons=`
<button id="auto" class="order35" aria-pressed="false" aria-label="Auto đánh (F), giữ để chỉnh tự rút lui" title="Auto đánh (F) · Giữ để chỉnh tự rút lui">
 ${icon('solo')}<b>AUTO</b>
</button>
<button id="heal35" class="order35" aria-pressed="false" aria-label="Đi bộ về đài hồi máu (H)" title="Đi bộ về đài hồi máu (H)">
 ${icon('heal35')}<b>MÁU</b>
</button>`

const lanes=['trên','giữa','dưới']
export function autoStatus(s,h){
 const available=!!fountainsFor(s)[h.team]
 const a=$('auto'),b=$('heal35')
 a.classList.toggle('smart35',!!h.limit35)
 b.disabled=!available
 b.title=available?'Đi bộ về đài hồi máu (H)':'Bản đồ này không có đài hồi máu'
 for(const [btn,on] of [[a,!!h.auto],[b,!!h.heal35]]){
  btn.classList.toggle('on',on)
  btn.setAttribute('aria-pressed',String(on))
 }
 if(h.heal35){
   if(h.rest35)return h.heal35==='return'?'Hồi đủ 95% sẽ ra đường '+lanes[h.lane35]:h.hp>=h.maxHp?'Đã đầy máu · Đang chờ':'Đang hồi máu'
   return h.heal35==='return'?'Tự rút lui · Về đài':'Đi bộ về đài'
 }
 if(!h.auto)return ''
 return h.wait35?'Chờ lính ngoài tầm trụ':'Auto đánh · Đường '+lanes[h.lane35??h.lane]+(h.limit35?' · '+h.limit35+'%':'')
}

export function showAutoSettings({s,h,modal,issue,close,toast}){
 if(!fountainsFor(s)[h.team])return toast('Bản đồ này không có đài hồi máu')
 const value=h.limit35||30
 modal('autoPanel35','Tự rút lui',`
 <div class="settings35">
  <label class="toggle35">${icon('heal35')}<strong>Tự về máu khi Auto đánh</strong>
    <input id="enable35" type="checkbox" ${h.limit35?'checked':''}>
  </label>
  <div class="health35">
   <label for="limit35">Rút lui khi máu dưới <output id="pct35">${value}%</output></label>
   <input type="range" min="10" max="80" step="1" id="limit35" value="${value}">
   <div class="marks35"><span>10%</span><span>80%</span></div>
  </div>
  <p>Tướng đi bộ về đài, bỏ qua giao tranh và trở lại đường cũ khi hồi đủ <strong>95% máu</strong>.</p>
  <p>Bấm <strong>Máu</strong> để về đài và đứng chờ. Di chuyển hoặc bấm Dừng để hủy.</p>
  <button class="cta" id="apply35">${icon('check')} Áp dụng</button>
 </div>`)
 const range=$('limit35'),toggle=$('enable35')
 const update=()=>{
  range.disabled=!toggle.checked
  $('pct35').textContent=range.value+'%'
 }
 update()
 range.oninput=toggle.onchange=update
 $('apply35').onclick=()=>{
   const limit=toggle.checked?+range.value:0
   issue({type:'retreat35',limit})
   close()
   toast(limit?'Auto sẽ về khi máu dưới '+limit+'%':'Đã tắt tự rút lui')
 }
}

// The click following a completed hold must not also toggle attack.
export function bindHold(button,open){
 let hold=null,origin=null,used=false
 function clear(){
   clearTimeout(hold)
   origin=null
 }
 button.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0)return
   clear()
   used=false
   origin=e
   hold=setTimeout(()=>{
     used=true
     clear()
     if(button.isConnected)open()
   },520)
 })
 button.addEventListener('pointermove',e=>{
   if(origin&&Math.hypot(e.clientX-origin.clientX,e.clientY-origin.clientY)>10)clear()
 })
 for(const event of ['pointerup','pointercancel','pointerleave','lostpointercapture'])button.addEventListener(event,clear)
 button.addEventListener('click',e=>{
   if(used&&e.detail!==0){used=false;e.preventDefault();e.stopImmediatePropagation()}
 },true)
 button.oncontextmenu=e=>{e.preventDefault();if(!used){clear();used=true;open()}}
}
