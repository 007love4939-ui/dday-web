import {cost,esc,pic,teams,icon} from './ui.js'
import {shops30,offers30,canReach30} from './trade30.js'
let active=null
export function refreshMarket30(){
  if(!active?.root.isConnected){active=null;return}
  active.update()
}
export function openMarket30({site,getState,getHero,modal,issue,close,displayStore,toast}){
  const initial=shops30(getState()).find(b=>b.id===site)
  if(!initial)return
  const h=getHero()
  if(!h||initial.team!==h.team)return toast('Chỉ mua được ở cửa hàng của phe mình.')
  // A pointer release opens the panel before the browser dispatches click.
  // Consume only the trailing click, never the next deliberate press.
  const guard=new AbortController()
  const stopGuard=()=>guard.abort()
  const capture={capture:true,once:true,signal:guard.signal}
  window.addEventListener('pointerdown',stopGuard,capture)
  window.addEventListener('click',e=>{
    if(e.detail>0){e.preventDefault();e.stopImmediatePropagation()}
    stopGuard()
  },capture)
  setTimeout(stopGuard,550)
  modal('market30',esc(initial.label||initial.name)+`<small class="mk30-sub">${esc(initial.name)}</small>`,`
    <div class="mk30" data-shop="${esc(site)}">
      <div class="mk30-bar"><span class="mk30-owner">${icon(h.team?'moon':'sun')} ${teams[h.team]}</span>
        <span class="mk30-funds"></span>
        <button type="button" class="mk30-all" title="Mở cửa hàng nhanh (B)">Cửa hàng B</button>
      </div>
      <div class="mk30-main"><div class="mk30-list" role="group" aria-label="Mặt hàng"></div>
        <div class="mk30-article">
          <div class="mk30-info"></div>
          <div class="mk30-pay"><div class="mk30-status" role="status"></div>
            <button class="mk30-buy" type="button"></button></div>
        </div>
      </div>
    </div>`)
  const root=document.querySelector('#modal .mk30'),el=q=>root.querySelector('.mk30-'+q)
  const list=el('list'),info=el('info'),buy=el('buy'),funds=el('funds'),msg=el('status')
  let selected,signature,shown,rows=[],stamp=0
  const content=(box,html)=>{if(box._content!==html){box.innerHTML=html;box._content=html}}
  function update(){
    const s=getState(),hero=getHero()
    if(!hero||!root.isConnected)return
    const current=shops30(s).find(b=>b.id===site)
    if(!current){close();toast('Cửa hàng đã thay đổi. Chọn lại công trình.');return}
    rows=offers30(s,hero,current)
    const row=rows.find(d=>d.id===selected)||rows[0]
    content(funds,cost(hero.gold,hero.wood,true))
    const key=rows.map(d=>[d.id,d.gold,d.wood].join('/')).join(',')
    if(key!==signature){
      signature=key
      list.innerHTML=rows.map(d=>`<button type="button" data-product="${esc(d.id)}" title="${esc(d.name)}">
        ${pic(d)}<span><strong>${esc(d.name)}</strong><small>${cost(d.gold,d.wood)}</small></span><i></i></button>`).join('')
    }
    if(!row){buy.disabled=true;buy.textContent='Chưa có hàng';return}
    selected=row.id
    for(const [i,b] of [...list.children].entries()){
      const d=rows[i],on=d.id===selected
      if(b.getAttribute('aria-pressed')!==String(on))b.setAttribute('aria-pressed',String(on))
      b.classList.toggle('locked',!!d.error)
      const text=d.wait>0&&d.count<1?Math.ceil(d.wait)+'s':(Number.isFinite(d.count)&&d.count<100?'×'+d.count:'')
      if(b.lastElementChild.textContent!==text)b.lastElementChild.textContent=text
    }
    const detail=[row.id,row.desc,row.gold,row.wood].join('|')
    if(shown!==detail){
      shown=detail
      info.innerHTML=`<div class="mk30-title">${pic(row)}<div><strong>${esc(row.name)}</strong><div>${cost(row.gold,row.wood)}</div></div></div>
        <p>${esc(row.desc||'').replace(/\|n/g,'<br>')}</p>`
      info.scrollTop=0
    }
    const err=row.error||(!canReach30(hero,current)?'Đến gần cửa hàng để mua.':'')
    msg.classList.toggle('warn',!!err)
    const status=err||(Number.isFinite(row.count)&&row.count<100?'Còn '+row.count+' trong kho':'Sẵn sàng')
    if(msg.textContent!==status)msg.textContent=status
    buy.disabled=!!err||performance.now()<stamp
    const title=(current.units||[]).includes(row.id)?'Thuê quân':'Mua ngay'
    if(buy.textContent!==title)buy.textContent=title
  }
  list.onclick=e=>{
    const b=e.target.closest('[data-product]')
    if(!b)return
    selected=b.dataset.product;update()
  }
  el('all').onclick=displayStore
  buy.onclick=()=>{
    update()
    if(buy.disabled||!root.isConnected||!selected)return
    stamp=performance.now()+230
    issue({type:'market30',site,item:selected})
    update()
  }
  active={root,update};update()
}
