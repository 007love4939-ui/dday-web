import { esc, cost, pic, clock, icon } from './ui.js'
import { classicItems, classicAvailable, classicAtShop, classicBuyError, classicFlagCount,
  classicStock, deadHeroes, transferError } from './classicShop19.js'
import { classicRate } from './heroStats19.js'

export const classicTabs=[['tomes','Sách'],['trade','Đổi & gửi'],['forces','Viện quân']]
const label={str:'sức mạnh',agi:'nhanh nhẹn',int:'trí tuệ',hp:'máu tối đa'}
const price=d=>d.gold?cost(d.gold,d.wood):`<span class="wood">${icon('wood')}${d.wood}</span>`
const stockLabel=(s,h,d)=>{
  if(d.start>s.time)return 'Mở lúc '+clock(d.start)
  const {count,wait}=classicStock(s,h.team,d)
  return 'Kho phe '+count+'/'+d.stock+(wait?' · Thêm 1 sau '+clock(wait):'')
}
const statText=(stats,s)=>Object.entries(stats).map(([k,v])=>k==='xp'?
  '+'+Math.round(v*classicRate(s.time))+' kinh nghiệm ('+Math.round(100*classicRate(s.time))+'%)':
  '+'+v+' '+label[k]).join(', ')

function description(s,h,d){
  if(d.stats)return statText(d.stats,s)+'. Đọc ngay, cộng vĩnh viễn và không chiếm ô đồ.'
  if(d.heal)return 'Hồi ngay tối đa 5.000 máu cho tướng của bạn. Không chiếm ô đồ.'
  if(d.lumber)return 'Đổi 800 vàng lấy 6 gỗ.'
  if(d.coins)return 'Đổi 10 gỗ lấy 800 vàng.'
  if(d.revive){
    const pending=deadHeroes(s)
    const allies=pending.filter(u=>u.team===h.team).length
    return 'Sau 1 giây, hồi sinh cả hai phe. Hiện có '+allies+' tướng phe mình và '+(pending.length-allies)+' tướng địch đang chờ.'
  }
  if(d.flag)return 'Tăng 30% máu lính và công trình phe mình. Cờ thứ 5 hoàn lại 20 gỗ. Phe mình đã có '+classicFlagCount(s,h.team)+' cờ.'
  if(d.worker){
    if(s.noRepair)return 'Luật cấm sửa nhà (-nr) đang áp dụng cho cả hai phe.'
    const crew=s.units.filter(u=>u.worker&&u.owner===h.id&&u.hp>0)
    const status=h.pauseRepairs?'Đã tạm dừng. ':crew.some(u=>u.outOfFunds)?'Thiếu tài nguyên. ':''
    return 'Có '+crew.length+' thợ. '+status+'Thợ tự sửa nhà chính trước, sau đó đến trụ và trại. Phí trừ dần vào vàng và gỗ của bạn theo máu đã sửa.'
  }
  if(d.neutral)return 'Gọi 3 quái trung lập ở đường giữa bên phần sân địch. Quái đánh cả hai phe.'
  if(d.cannon)return 'Pháo đẩy đường giữa. Tầm bắn 1.200, máu 550. Nên có lính phía trước che chắn.'
  return 'Chỉ huy đẩy đường giữa từ căn cứ. Máu 2.500, giáp 50. Chủ quân nhận thưởng khi chỉ huy hạ địch.'
}
function setText(el,text){
  if(el&&el.textContent!==text)el.textContent=text
}
const allyList=(s,h)=>s.units.filter(u=>u.kind==='hero'&&u.team===h.team&&u.slot!==h.slot)
function transferForm(s,h){
  const allies=allyList(s,h)
  if(!allies.length)return '<p>Không có đồng đội để nhận tài nguyên.</p>'
  return `<div class="cs-transfer">
    <label>Người nhận<select data-recipient>${allies.map(u=>`<option value="${u.slot}">${esc(u.name)}${u.bot?' · Bot':''}</option>`).join('')}</select></label>
    <div class="cs-funds">${['gold','wood'].map((key,i)=>`<label class="${key}"><span>${icon(i?'wood':'coin')} ${i?'Gỗ':'Vàng'}</span>
      <input type="number" inputmode="numeric" min="0" step="1" data-amount="${key}" placeholder="0">
    </label>`).join('')}</div>
    <button class="cta" data-send>Gửi</button>
  </div>`
}

// All purchases are validated again in the authoritative simulation. Keep the form
// mounted while new online snapshots replace the actor and their teammates.
export function classicPanel({stock,detail,getState,getHero,issue}) {
  const q=selector=>detail.querySelector(selector)
  let tab,selected,items=[],late=false
  const packet=()=>({type:'classicShop',op:'transfer',target:Number(q('[data-recipient]').value),
    gold:Number(q('[data-amount="gold"]').value),wood:Number(q('[data-amount="wood"]').value)})
  function render(tabName){
    tab=tabName
    const s=getState(),h=getHero()
    late=s.time>=1755
    items=classicItems.filter(d=>d.category===tab&&classicAvailable(s,h,d))
    const share=tab==='trade'?`<button class="eq-card cs-share" data-offer="share" aria-pressed="false">
      ${icon('roster')}<span><strong>Gửi đồng đội</strong><span>Vàng và gỗ</span></span></button>`:''
    const caption=tab==='tomes'?(late?'Long điện · Đọc sách tại nhà':'Tiệm sách · Long điện mở lúc 29:15'):
      tab==='trade'?'Giả kim & tiếp tế':'Thợ và viện quân · Cờ mở lúc 29:15'
    stock.innerHTML=`<div class="cs-caption">${caption}</div>`+items.map(d=>`
      <button class="eq-card" data-offer="${d.id}" aria-pressed="false">${pic(d)}
      <span><strong>${esc(d.name)}</strong><span>${price(d)}</span></span><small></small></button>`).join('')+share
    const first=tab==='trade'&&h.hp<=0&&h.respawn>1?'I00V':
      tab==='forces'&&!late?items[1].id:items[0].id
    choose(first)
  }
  function choose(id){
    selected=id
    const d=items.find(x=>x.id===id)
    for(const btn of stock.querySelectorAll('[data-offer]'))btn.setAttribute('aria-pressed',btn.dataset.offer===id)
    if(id==='share'){
      detail.innerHTML=transferForm(getState(),getHero())
      for(const el of detail.querySelectorAll('input,select'))el.oninput=update
    }else{
      detail.innerHTML=`<div class="eq-heading">${pic(d)}<div><strong>${esc(d.name)}</strong><div>${price(d)}</div></div></div>
        <p class="cs-description"></p>
        <div class="eq-actions"><button class="cta" data-purchase="${d.id}"></button></div>
        ${d.worker?'<div class="eq-actions"><button data-purchase="wr19" hidden></button><button data-purchase="nr19" hidden>Cấm sửa hai phe (-nr)</button></div>':''}
        <small class="cs-stock"></small>${d.stats?'<div class="eq-label">Đã đọc</div><div class="cs-totals"></div>':''}`
    }
    detail.scrollTop=0
    update()
  }
  function update(){
    const s=getState(),h=getHero()
    if(tab==='tomes'&&late!==(s.time>=1755))return render(tab)
    for(const d of items){
      const card=stock.querySelector('[data-offer="'+d.id+'"]')
      if(!card)continue
      const {count,wait}=classicStock(s,h.team,d)
      card.classList.toggle('expensive',!!classicBuyError(s,h,d))
      setText(card.querySelector('small'),!count?(s.time<d.start?'':clock(wait)):d.stock>1?'×'+count:'')
    }
    if(selected==='share'){
      const send=q('[data-send]')
      if(!send)return
      const err=transferError(s,h,packet())
      send.disabled=!!err
      setText(send,err||'Gửi đồng đội')
      return
    }
    const d=items.find(x=>x.id===selected)
    const error=classicBuyError(s,h,d)
    if(d.worker){
      const toggle=q('[data-purchase="wr19"]')
      toggle.hidden=!!s.noRepair||!s.units.some(u=>u.worker&&u.owner===h.id&&u.hp>0)
      setText(toggle,h.pauseRepairs?'Sửa tiếp':'Dừng sửa')
      q('[data-purchase="nr19"]').hidden=!!s.noRepair||s.time>=15||![0,5].includes(h.slot)
    }
    const button=q('[data-purchase]')
    button.disabled=!!error
    const {wait,count}=classicStock(s,h.team,d)
    setText(button,!count&&error?.startsWith('Chờ ')?'Chờ '+clock(wait):
      error||(d.stats?'Mua và đọc':d.revive?'Hồi sinh hai phe':d.worker?'Thuê thợ':d.heal?'Hồi máu':d.unit?'Gọi quân':d.flag?'Mua cờ':'Đổi ngay'))
    setText(q('.cs-description'),description(s,h,d))
    setText(q('.cs-stock'),stockLabel(s,h,d))
    if(d.stats)setText(q('.cs-totals'),statText(h.tomes||{},s)||'Chưa tăng chỉ số từ sách')
  }
  function click(data){
    if(data.offer)choose(data.offer)
    if(data.purchase)issue({type:'classicShop',op:'buy',item:data.purchase})
    if(data.send!=null){
      issue(packet())
      for(const el of detail.querySelectorAll('input'))el.value=''
      update()
    }
  }
  return {render,update,click}
}

export function updateProximity(root,h){
  const near=classicAtShop(h)
  const hint=root.querySelector('.cs-proximity')
  setText(hint,near?(h.hp<=0?'Đang hồi sinh':'Trong căn cứ'):'Về nhà để mua')
  hint.classList.toggle('cs-away',!near)
}
