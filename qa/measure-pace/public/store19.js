import { ITEMS } from './data.js'
import { recommended, missingParts } from './equipment.js'
import { cost, esc, pic } from './ui.js'

const item = new Map(ITEMS.map(d=>[d.id,d]))
const categories = [
  ['guide','Gợi ý'],['all','Tất cả'],['attack','Tấn công'],['defense','Phòng thủ'],
  ['mana','Năng lượng'],['speed','Tốc độ'],['aura','Hỗ trợ lính'],['active','Kích hoạt'],['craft','Ghép đồ']
]
const normalize = text=>String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d')
const byPrice=(a,b)=>a.gold-b.gold||a.wood-b.wood
const words=new Map(ITEMS.map(d=>[d.id,normalize([d.name,d.desc,d.active?.desc,d.id].join(' '))]))
const affordable=(h,d)=>h.gold>=d.gold&&h.wood>=d.wood
const hold=(h,d)=>h.items.includes(d.id)
const inUse=(h,d)=>Math.ceil(h.gearCD?.[d.active?.effect]||0)
const article=id=>item.get(id)
const disabled=b=>b?'disabled':''
const funds=d=>cost(d.gold,d.wood)
const goods=ITEMS.slice().sort(byPrice)

export function updateStore(hero){
  document.getElementById('store19')?.update?.(hero)
}

export function openStore({h,modal,issue}){
  const plan=recommended(h)
  const suggest=Array.from(new Set(plan.flatMap(id=>[...(article(id).recipe?.parts||[]),id])
    .concat(['hslv','pclr','stwp']))).map(article)
  let tab='guide',search='',selected=suggest.find(d=>!hold(h,d)&&affordable(h,d))?.id||suggest[0].id
  let lastItems,lastFunds,lastClock,selectedSlot=-1
  const tabs=categories.map(([id,name])=>`<button data-equip-tab="${id}" aria-pressed="${id===tab}">${name}</button>`).join('')
  modal('store','Cửa hàng',`
    <div id="store19">
      <div class="eq-toolbar">
        <input class="eq-search" type="search" placeholder="Tìm tên hoặc chỉ số…" aria-label="Tìm trang bị" autocomplete="off" />
        <div id="balance"></div>
      </div>
      <div class="eq-tabs">${tabs}</div>
      <div class="eq-body">
        <section class="eq-stock" aria-label="Danh mục"></section>
        <section class="eq-detail" aria-label="Chi tiết và công thức"></section>
      </div>
      <div class="eq-rack"><b>Hành trang</b><div id="bag"></div><small class="eq-hint"></small></div>
    </div>`)
  const root=document.getElementById('store19')
  const q=selector=>root.querySelector(selector)
  const stock=q('.eq-stock'),detail=q('.eq-detail'),bag=q('#bag')
  function card(d){
    return `<button class="eq-card" title="${esc(d.name+' · '+d.desc)}" data-catalog="${d.id}" aria-pressed="${selected===d.id}">
      ${pic(d)}<span><strong>${esc(d.name)}</strong><span>${funds(d)}</span></span>
      <small>${hold(h,d)?'✓':d.recipe?'◆':d.active?'✦':''}</small></button>`
  }
  function renderCatalog(){
    const show=search?goods.filter(d=>words.get(d.id).includes(search)):tab==='guide'?suggest:
      goods.filter(d=>tab==='all'||(tab==='craft'?d.recipe:d.category===tab))
    if(show.length&&!show.some(d=>d.id===selected)&&selectedSlot<0)selected=show[0].id
    stock.innerHTML=show.map(card).join('')||'<p class="muted">Không tìm thấy vật phẩm.</p>'
    for(const btn of root.querySelectorAll('[data-equip-tab]'))btn.setAttribute('aria-pressed',!search&&btn.dataset.equipTab===tab)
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
  function renderDetail(reset=false){
    if(reset)detail.scrollTop=0
    const d=article(selected)
    if(!d)return
    const uses=goods.filter(x=>x.recipe?.parts.includes(d.id))
    const upgrade=d.upgrade
    const active=d.active
    const pocket=selectedSlot>=0
    const top=detail.scrollTop
    detail.innerHTML=`
      <div class="eq-heading">${pic(d)}<div><strong>${esc(d.name)}</strong><div>${funds(d)}</div></div></div>
      <p>${esc(d.desc)}</p>
      ${active?`<p class="eq-fx">✦ ${esc(active.desc)} ${active.consume?'Dùng một lần. ':''}Hồi ${active.cd} giây.</p>`:''}
      ${pocket?`<div class="eq-actions">${active?`<button data-use="${selectedSlot}" class="cta">Dùng</button>`:''}<button data-sell="${selectedSlot}">Bán ${cost(Math.floor(d.gold/2),Math.floor(d.wood/2))}</button></div>`:
        `<div class="eq-actions"><button class="cta" data-buy="${d.id}">Mua ngay</button></div>`}
      ${d.recipe?`<div class="eq-label">Nguyên liệu</div>
        <div class="eq-components">${d.recipe.parts.map(id=>linkChip(id,true)).join('')}</div>
        <button class="eq-forge" data-craft="${d.id}">Ghép ${funds(d.recipe)}</button>
        <small>Tiết kiệm 80 vàng khi ghép đủ hai món.</small>`:''}
      ${upgrade?`<div class="eq-label">Tự nâng khi lên cấp từ cấp ${upgrade.level}</div>${linkChip(upgrade.next,false)}`:''}
      ${uses.length?`<div class="eq-label">Dùng để ghép</div>${uses.map(x=>linkChip(x.id,false)).join('')}`:''}
    `
    detail.scrollTop=top
    renderCosts()
  }
  function renderCosts(){
    const d=article(selected)
    const buy=q('[data-buy]'),craft=q('[data-craft]'),use=q('[data-use]')
    if(buy){
      const full=h.items.length>=6
      buy.disabled=full||!affordable(h,d)
      const text=full?'Đầy túi':h.gold<d.gold?'Thiếu '+(d.gold-h.gold)+' vàng':h.wood<d.wood?'Thiếu '+(d.wood-h.wood)+' gỗ':'Mua ngay'
      if(buy.textContent!==text)buy.textContent=text
    }
    if(craft)craft.disabled=missingParts(h,d).length>0||!affordable(h,d.recipe)
    if(use){
      const cd=inUse(h,d)
      use.disabled=!!cd||h.hp<=0||h.stun>0
      use.textContent=cd?'Hồi '+cd+'s':'Dùng'
    }
  }
  function update(hero){
    if(!hero)return
    h=hero
    const inv=h.items.join(',')
    const purse=Math.floor(h.gold)+':'+h.wood
    const clock=inUse(h,article(selected))+':'+(h.hp<=0)+':'+(h.stun>0)
    if(lastItems!==inv){
      if(h.items[selectedSlot]!==selected)selectedSlot=-1
      lastItems=inv
      renderBag();renderCatalog();renderDetail()
      lastFunds=null
    }
    if(lastFunds!==purse){
      lastFunds=purse
      q('#balance').innerHTML=funds(h)
      for(const b of stock.children)if(b.dataset.catalog)b.classList.toggle('expensive',!affordable(h,article(b.dataset.catalog)))
      renderCosts()
    }
    if(lastClock!==clock){lastClock=clock;renderCosts()}
  }
  function filter(){
    selectedSlot=-1
    stock.scrollTop=0
    renderCatalog();renderBag();renderDetail(true)
    lastFunds=null
    update(h)
  }
  function choose(id,slot=-1){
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
    }else if(d.chip||d.catalog)choose(d.chip||d.catalog)
    else if(d.pocket!=null)choose(h.items[+d.pocket],+d.pocket)
    else if(d.buy)issue({type:'buy',item:d.buy})
    else if(d.craft)issue({type:'craft',item:d.craft})
    else if(d.sell!=null)issue({type:'sell',index:+d.sell,item:selected})
    else if(d.use!=null)issue({type:'use',index:+d.use,item:selected})
    update(h)
  })
  update(h)
}
