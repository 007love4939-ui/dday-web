import {inventoryItem30} from './equipment.js'
import { ITEMS } from './data.js'
import { recommended, missingParts, ruleItem, counterGear, purchasePlan, sellPrice } from './equipment.js'
import { classicConflict, gearFamily } from './classicGear21.js'
import { cost, esc, pic } from './ui.js'
import { classicAtShop, classicStock, gearSupply43, gearWait43 } from './classicShop19.js'
import { classicTabs, classicPanel, updateProximity } from './classicShopUI19.js'

const item = new Map(ITEMS.map(d=>[d.id,d]))
const categories = [
  ['guide','Gợi ý'],['all','Tất cả'],['attack','Tấn công'],['defense','Phòng thủ'],
  ['mana','Năng lượng'],['speed','Tốc độ'],['aura','Hỗ trợ lính'],['active','Kích hoạt'],['craft','Ghép đồ']
]
const normalize = text=>String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
const byPrice=(a,b)=>a.gold-b.gold||a.wood-b.wood
const affordable=(h,d)=>h.gold>=d.gold&&h.wood>=d.wood
const hold=(h,d)=>h.items.includes(d.id)
const inUse=(h,d)=>Math.ceil(h.gearCD?.[d.active?.effect]||0)
const disabled=b=>b?'disabled':''
const funds=d=>cost(d.gold,d.wood)

// The queue belongs to this HUD, not to server snapshots or the next match.
// No resources move until a player explicitly presses a purchase button.
const queues=new WeakMap()
function queueFor(host){
  if(!queues.has(host))queues.set(host,[])
  return queues.get(host)
}
// Refresh previews when an ally buys the last copy or the queue refills.
const supplyKey=(s,h)=>s.rules==='classic'?Math.floor(s.time)+':'+JSON.stringify(s.classicStock?.[h.team]):''
const nextText=(plan,h,classic)=>{
  if(plan.error)return plan.error
  if(plan.done)return 'Đã có'
  if(classic&&!classicAtShop(h))return 'Về nhà để mua'
  const {bill}=plan
  if(bill.gold>h.gold)return 'Thiếu '+Math.ceil(bill.gold-h.gold)+' vàng'
  if(bill.wood>h.wood)return 'Thiếu '+Math.ceil(bill.wood-h.wood)+' gỗ'
  return ''
}
function quickBuy(host,queue,{issue,getState,toast}){
  let el=document.getElementById('quick21')
  if(!el){
    el=document.createElement('button')
    el.id='quick21'
    el.hidden=true
    host.after(el)
  }
  let signature,lastClick=-Infinity,hero
  el.update=h=>{
    hero=h
    while(queue.length&&h.items.includes(queue[0]))queue.shift()
    if(!queue.length){el.hidden=true;signature='';return}
    const s=getState()
    const key=[h.items.join('/'),queue.join('/'),h.level,h.gold,h.wood,classicAtShop(h),supplyKey(s,h)].join(':')
    if(signature===key)return
    signature=key
    const plan=purchasePlan(s,h,queue[0])
    const msg=nextText(plan,h,s.rules==='classic')
    const target=plan.action?item.get(plan.action.item):plan.goal
    const title=target.name+' · '+(msg||(plan.action.type==='craft'?'Ghép':'Mua')+' '+plan.bill.gold+' vàng · '+plan.bill.wood+' gỗ')
    el.title=title
    el.setAttribute('aria-label',title)
    el.hidden=false
    el.classList.toggle('ready',!msg)
    el.innerHTML=pic(target)+'<small>'+(msg?'…':plan.action.type==='craft'?'◆':'+')+'</small>'
  }
  el.onclick=e=>{
    e.stopPropagation()
    if(!queue.length||performance.now()-lastClick<300)return
    const s=getState(),plan=purchasePlan(s,hero,queue[0])
    const msg=nextText(plan,hero,s.rules==='classic')
    if(msg){toast?.(msg);return}
    lastClick=performance.now()
    issue(plan.action)
  }
  return el
}

export function updateStore(hero){
  document.getElementById('quick21')?.update?.(hero)
  document.getElementById('store19')?.update?.(hero)
}

export function openStore({h,modal,issue,getState=()=>({}),toast}){
  const classic=getState?.()?.rules==='classic'
  const article=id=>ruleItem(classic?'classic':null,item.get(id)||inventoryItem30(id))
  const goods=ITEMS.map(d=>article(d.id)).filter(d=>!classic||d.tierOnly||gearSupply43(h.team,d)).sort(byPrice)
  const words=new Map(goods.map(d=>[d.id,normalize([d.name,d.desc,d.active?.desc,d.id,d.recipe?.token].join(' '))]))
  const host=document.getElementById('shop')
  const queue=queueFor(host||document)
  const quick=host&&quickBuy(host,queue,{issue,getState,toast})
  const available=classic?[categories[0],...classicTabs,...categories.slice(1)]:categories
  const special=()=>classic&&!search&&selectedSlot<0&&classicTabs.some(([id])=>id===tab)
  const plan=recommended(h,getState())
  const counter=counterGear(getState(),h)
  const suggest=Array.from(new Set(plan.concat(['hlst','hslv','pclr','stwp']).concat(
    plan.flatMap(id=>article(id).recipe?.parts.map(k=>classic&&gearFamily(k)?gearFamily(k)[0]:k)||[])
  ))).map(article)
  let tab='guide',search='',selected=suggest.find(d=>!hold(h,d)&&affordable(h,d))?.id||suggest[0].id
  let lastItems,lastFunds,lastClock,selectedSlot=-1
  const tabs=available.map(([id,name])=>`<button data-equip-tab="${id}" aria-pressed="${id===tab}">${name}</button>`).join('')
  modal('store','Cửa hàng',`
    <div id="store19">
      <div class="eq-toolbar">
        <input class="eq-search" type="search" placeholder="Tìm tên hoặc chỉ số…" aria-label="Tìm trang bị" autocomplete="off" />
        ${classic?'<span class="cs-proximity"></span>':''}<div id="balance"></div>
      </div>
      <div class="eq-tabs">${tabs}</div>
      <div class="eq-body">
        <section class="eq-stock" aria-label="Danh mục"></section>
        <section class="eq-detail" aria-label="Chi tiết và công thức"></section>
      </div>
      <div class="eq-rack"><b>Hành trang</b><div id="bag"></div><small class="eq-hint"></small><div class="eq-queue21" aria-label="Ưu tiên mua"></div></div>
    </div>`)
  const root=document.getElementById('store19')
  const q=selector=>root.querySelector(selector)
  const stock=q('.eq-stock'),detail=q('.eq-detail'),bag=q('#bag')
  const panel=classic&&classicPanel({stock,detail,getState,getHero:()=>h,issue})
  function card(d){
    return `<button class="eq-card" title="${esc(d.name+' · '+d.desc)}" data-catalog="${d.id}" aria-pressed="${selected===d.id}">
      ${pic(d)}<span><strong>${esc(d.name)}</strong><span>${funds(d)}</span></span>
      <small>${hold(h,d)?'✓':d.recipe?'◆':d.active?'✦':''}</small></button>`
  }
  function renderCatalog(){
    for(const btn of root.querySelectorAll('[data-equip-tab]'))btn.setAttribute('aria-pressed',!search&&btn.dataset.equipTab===tab)
    if(special())return panel.render(tab)
    const show=search?goods.filter(d=>words.get(d.id).includes(search)):tab==='guide'?suggest:
      goods.filter(d=>tab==='all'||(tab==='craft'?d.recipe:d.category===tab))
    if(show.length&&!show.some(d=>d.id===selected)&&selectedSlot<0)selected=show[0].id
    const caption=!search&&tab==='guide'&&counter?'<button class="eq-counter21" data-chip="'+counter.id+'">'+pic(article(counter.id))+'<span><b>'+esc(article(counter.id).name)+'</b> · '+esc(counter.why)+'</span></button>':''
    stock.innerHTML=caption+(show.map(card).join('')||'<p class="muted">Không tìm thấy vật phẩm.</p>')
  }
  function renderBag(){
    bag.innerHTML=Array.from({length:6},(_,i)=>{
      const d=article(h.items[i])
      return `<button data-pocket="${i}" aria-pressed="${i===selectedSlot}" title="${esc(d?.name||'Ô trống')}" ${disabled(!d)}>
        ${d?pic(d):i+1}${d?.active?'<em>✦</em>':''}</button>`
    }).join('')
    q('.eq-hint').textContent=h.items.length===6?'Đầy túi · Chọn đồ để bán':'Chọn đồ để dùng hoặc bán'
  }
  function linkChip(id,need){
    const d=article(id)
    return `<button data-chip="${id}" class="${need&&hold(h,d)?'owned':''}">
      ${pic(d)}<span>${esc(d.name)} ${need?(hold(h,d)?'✓':funds(d)):''}</span></button>`
  }
  function tiers(id){
    const chain=gearFamily(id)
    if(!chain)return ''
    return '<div class="eq-tiers21">'+chain.map((k,i)=>'<button data-chip="'+k+'" title="'+esc(article(k).name)+'" class="'+(h.items.includes(k)?'owned':'')+'" aria-pressed="'+(k===selected)+'">'+pic(article(k))+'<small>'+(i?'C.'+i*5:'Gốc')+(h.items.includes(k)?' ✓':'')+'</small></button>').join('')+'</div>'
  }
  function showQueue(){
    for(let i=queue.length-1;i>=0;i--)if(h.items.includes(queue[i]))queue.splice(i,1)
    quick?.update(h)
    const rack=q('.eq-queue21')
    rack.innerHTML=queue.map((id,i)=>'<button title="'+esc(article(id).name)+'" data-chip="'+id+'">'+pic(article(id))+'<small>'+(i+1)+'</small></button>').join('')
    rack.hidden=!queue.length
    q('.eq-hint').hidden=!!queue.length
  }
  function renderDetail(reset=false){
    if(special())return
    if(reset)detail.scrollTop=0
    const d=article(selected)
    if(!d)return
    const uses=goods.filter(x=>x.recipe?.parts.includes(d.id))
    const tree=tiers(d.id)
    const locked=classic&&(d.tierOnly||d.recipe)
    const pinned=queue.includes(d.id)
    const pinButton=hold(h,d)?'':'<button data-pin21="'+d.id+'" aria-pressed="'+pinned+'" '+disabled(!pinned&&queue.length>=3)+'>'+(pinned?'Bỏ ghim':queue.length>=3?'Đã ghim 3':'Ghim mua')+'</button>'
    const active=d.active
    const pocket=selectedSlot>=0
    const top=detail.scrollTop
    detail.innerHTML=`
      <div class="eq-heading">${pic(d)}<div><strong>${esc(d.name)}</strong><div>${funds(d)}</div></div></div>
      <p>${esc(d.desc)}</p>
      ${classic&&!pocket&&!d.tierOnly?'<small class="eq-supply43"></small>':''}
      ${active?`<p class="eq-fx">✦ ${esc(active.desc)} ${active.consume?'Dùng một lần. ':''}Hồi ${active.cd} giây.</p>`:''}
      ${pocket?`<div class="eq-actions">${active?`<button data-use="${selectedSlot}" class="cta">Dùng</button>`:''}<button data-sell="${selectedSlot}">Bán ${funds(sellPrice(getState().rules,d))}</button></div>`:
        `<div class="eq-actions">${locked?'':`<button class="cta" data-buy="${d.id}">Mua ngay</button>`}${pinButton}</div>`}
      ${pinned?'<small>Đã ghim · Chạm biểu tượng bên cạnh ví để mua từng bước.</small>':''}
      ${!pocket&&!hold(h,d)&&(d.recipe||locked)?'<button class="eq-next21" data-next21></button><small class="eq-left21"></small>':''}
      ${d.recipe?`<div class="eq-label">Ghép đồ · ${esc(d.recipe.token)}</div>
        <div class="eq-components">${d.recipe.parts.map(id=>'<div>'+linkChip(id,true)+tiers(id)+'</div>').join('')}</div>
        <button class="eq-forge" data-craft="${d.id}">Ghép ${funds(d.recipe)}</button>
        <small>${classic?'Giá trên cùng gồm nguyên liệu và phí ghép.':'Tiết kiệm 80 vàng khi ghép đủ hai món.'}</small>`:''}
      ${tree?'<div class="eq-label">Tự nâng khi lên cấp</div>'+tree+'<small>Mỗi lần lên cấp chỉ nâng một bậc.</small>':''}
      ${uses.length?`<div class="eq-label">Dùng để ghép</div>${uses.map(x=>linkChip(x.id,false)).join('')}`:''}
    `
    detail.scrollTop=top
    renderCosts()
  }
  function renderCosts(){
    if(special())return
    const d=article(selected)
    const away=classic&&!classicAtShop(h)
    const sell=q('[data-sell]')
    if(sell)sell.disabled=away
    const buy=q('[data-buy]'),craft=q('[data-craft]'),use=q('[data-use]')
    const conflict=classic&&classicConflict(h.items,d.id)
    const supplyInfo=q('.eq-supply43')
    const wait=classic&&gearWait43(getState(),h.team,d)
    if(supplyInfo){
      const g=gearSupply43(h.team,d)
      if(!g)supplyInfo.textContent=wait
      else{
        const {count,wait:seconds}=classicStock(getState(),h.team,g)
        const text=(d.recipe?'Cuộn ghép':'Kho phe')+' '+count+'/'+g.stock+
          (seconds?' · '+(getState().time<g.start?'Mở sau ':'Thêm 1 sau ')+seconds+' giây':'')
        if(supplyInfo.textContent!==text)supplyInfo.textContent=text
      }
    }
    if(buy){
      const full=h.items.length>=6
      const duplicate=classic&&d.id==='stwp'&&hold(h,d)
      buy.disabled=away||full||!!conflict||!!wait||!affordable(h,d)
      const text=away?'Về nhà để mua':duplicate?'Đã có cuộn dịch chuyển':conflict?'Đã có '+article(conflict).name:full?'Đầy túi':wait?wait:h.gold<d.gold?'Thiếu '+Math.ceil(d.gold-h.gold)+' vàng':h.wood<d.wood?'Thiếu '+(d.wood-h.wood)+' gỗ':'Mua ngay'
      if(buy.textContent!==text)buy.textContent=text
    }
    const next=q('[data-next21]')
    if(craft||next){
      const p=purchasePlan(getState(),h,d.id)
      if(craft)craft.disabled=away||!!wait||missingParts(h,d).length>0||!affordable(h,d.recipe)||!!p.error
      if(next){
        const err=nextText(p,h,classic)
        next.hidden=p.action?.type==='craft'
        next.disabled=!!err
        next.innerHTML=(p.action?.type==='buy'?'Mua '+esc(article(p.action.item).name)+(err?' · ':' '+funds(p.bill)):'')+esc(err)
        q('.eq-left21').innerHTML='Còn cần '+funds(p.total)+(p.pending.length?' · Tối thiểu cấp '+p.pending[0].level:'')
      }
    }
    if(use){
      const cd=inUse(h,d)
      use.disabled=!!cd||h.hp<=0||h.stun>0
      use.textContent=cd?'Hồi '+cd+'s':'Dùng'
    }
  }
  function update(hero){
    if(!hero)return
    h=hero
    const inv=h.items.join(',')+':'+h.level
    const purse=Math.floor(h.gold)+':'+h.wood
    const clock=inUse(h,article(selected))+':'+(h.hp<=0)+':'+(h.stun>0)+':'+(classic&&classicAtShop(h))+':'+supplyKey(getState(),h)
    if(classic)updateProximity(root,h)
    if(lastItems!==inv){
      if(h.items[selectedSlot]!==selected)selectedSlot=-1
      lastItems=inv
      showQueue();renderBag();renderCatalog();renderDetail()
      lastFunds=null
    }
    if(lastFunds!==purse){
      lastFunds=purse
      q('#balance').innerHTML=cost(h.gold,h.wood,true)
      for(const b of stock.children)if(b.dataset.catalog)b.classList.toggle('expensive',!affordable(h,article(b.dataset.catalog)))
      renderCosts()
    }
    if(lastClock!==clock){lastClock=clock;renderCosts()}
    if(special())panel.update()
  }
  function filter(){
    selectedSlot=-1
    stock.scrollTop=0
    renderCatalog();renderBag();renderDetail(true)
    lastFunds=null
    update(h)
  }
  function choose(id,slot=-1){
    if(special()){
      tab='all'
      renderCatalog()
    }
    selected=id
    selectedSlot=slot
    for(const btn of stock.querySelectorAll('[data-catalog]'))btn.setAttribute('aria-pressed',btn.dataset.catalog===id)
    renderBag();renderDetail(true)
  }
  root.update=update
  root.querySelector('.eq-search').oninput=e=>{search=normalize(e.target.value.trim());filter()}
  root.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button||button.disabled)return
    e.stopPropagation()
    const d=button.dataset
    if(d.equipTab){
      tab=d.equipTab;search='';q('.eq-search').value=''
      filter()
    }else if(special()&&(d.offer||d.purchase||d.send!=null))panel.click(d)
    else if(d.pin21){
      const i=queue.indexOf(d.pin21)
      if(i>=0)queue.splice(i,1)
      else if(queue.length<3)queue.push(d.pin21)
      showQueue();renderDetail()
    }
    else if(d.next21!=null){
      const p=purchasePlan(getState(),h,selected)
      if(!nextText(p,h,classic))issue(p.action)
    }
    else if(d.chip||d.catalog)choose(d.chip||d.catalog)
    else if(d.pocket!=null)choose(h.items[+d.pocket],+d.pocket)
    else if(d.buy)issue({type:'buy',item:d.buy})
    else if(d.craft)issue({type:'craft',item:d.craft})
    else if(d.sell!=null)issue({type:'sell',index:+d.sell,item:selected})
    else if(d.use!=null)issue({type:'use',index:+d.use,item:selected})
    update(h)
  })
  update(h)
}
