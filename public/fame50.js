import {HEROES} from './data.js'
import {esc,icon,pic,options,teams,role} from './ui.js'
import {mastery50,tier50} from './honors50.js'

const heroById=new Map(HEROES.map(h=>[h.id,h]))
const ordered=[...HEROES].sort((a,b)=>a.name.localeCompare(b.name,'vi'))
const tabs=[
 ['rank','medal','Xếp hạng'],['achievements','shield','Thành tích'],
 ['mastery','roster','Thông thạo'],['rewards','flag','Phần thưởng']
]
const boards=[
 ['rank','Hạng mùa'],['1','1 đấu 1'],['2','2 đấu 2'],['3','3 đấu 3'],['5','5 đấu 5'],
 ['hero','Top tướng'],['kills','Hạ gục'],['medals','Huy chương'],['friends','Bạn bè']
]
const palette=['#ce8b60','#cfdeee','#ffd37a','#83ecd7','#86d6ff','#bf9cff','#ff9980','#ffe3ab']
const stages=['Đồng','Bạc','Vàng','Bạch kim','Kim cương']
const badgeArt=['BattleRoar','MoonStone','Berserk','StormBolt','FrostMourne','HeartOfAszune','Avatar','OneRing','OrbOfFire','StarFall','Marksmanship','LightningShield','UnholyStrength','HealingWave','HolyBolt','ThunderClap','MoonArmor','DeathCoil','OrbOfFrost','StaffOfSanctuary']
const fmt=new Intl.NumberFormat('vi-VN')
const num=n=>fmt.format(Number(n)||0)
const date=new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'})
const rate=row=>row?.games?Math.round(100*row.wins/row.games)+'%':'—'
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d').trim()
const stat=(value,label)=>`<div><b>${value}</b><small>${label}</small></div>`
const text=(value,label)=>`<b>${num(value)}</b> ${label}`
const track=(value,max,start=0)=>`<div class="f50-track" aria-hidden="true"><i style="width:${Math.min(100,Math.max(0,100*(value-start)/(max-start||1)))}%"></i></div>`
const choice=(id,label,list,value)=>`<select data-f50="${id}" aria-label="${label}">${options(list,value)}</select>`
const emblem=`<svg class="f50-emblem" viewBox="0 0 68 62" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round">
 <path d="M15 16 34 6l19 10-2 22-17 17-17-17Z" fill="#141d2a"/>
 <path d="m19 18 15-8 15 8-2 18-13 13-13-13Z" fill="#623e20" stroke="#d8af61"/>
 <path fill="#e5bf75" d="m34 15 3.8 9 9 1-7 6 2 10-7.8-5-8 5 2-10-7-6 9-1Z"/>
 <path d="M15 22 2 14l4 12 10 5M6 28l4 10 8 3M13 42l7 7 7 1M53 22l13-8-4 12-10 5m10-3-4 10-8 3m5 1-7 7-7 1" fill="#b9904f"/>
 <path d="m34 1 3 4-3 4-3-4Zm0 51 3 4-3 4-3-4Z" fill="#fff4bb"/>
</svg>`
const blank=(title,message,action='')=>`<div class="f50-empty">${emblem}<strong>${esc(title)}</strong><p>${esc(message)}</p>${action}</div>`
const retry=`<button data-f50="refresh">${icon('reload')}Thử lại</button>`
const scroll=html=>`<div class="f50-scroll" tabindex="0">${html}</div>`
const favorite=p=>Object.entries(p.byHero||{}).sort((a,b)=>b[1].xp-a[1].xp||b[1].games-a[1].games)[0]?.[0]
const worn=(p,key)=>p[key+'s'].find(a=>a.id===p[key])?.name||''
function avatar(p,frame,hero,name){
 const i=p.frames.findIndex(a=>a.id===frame)
 const prize={'top-1':'#ffdb64','top-2':'#e3efff','top-3':'#f2a271','top-10':'#d490ff','top-100':'#65e7ed'}[frame]
 const trim=prize||(i>0?palette[(i-1)%palette.length]:'#a49576')
 const portrait=heroById.get(hero)
 const initials=String(name||'').trim().split(/\s+/).slice(0,2).map(part=>Array.from(part)[0]).join('').toUpperCase()
 const fallback=initials?'<span class="f50-initials">'+esc(initials)+'</span>':'<img src="app33-180.png" alt="">'
 return `<span class="f50-avatar ${prize?'f50-prize ':''}${i>0?'f50-trim':''}" style="--trim:${trim}">${portrait?pic(portrait):fallback}</span>`
}
function person(p,r,hero){
 const title=esc(r.title)
 return `<div class="f50-person">${avatar(p,r.frame,hero,r.name)}<span class="f50-grow"><b>${esc(r.name)}</b>${title?`<small>${title}</small>`:''}</span></div>`
}
const self=p=>person(p,{...p,title:worn(p,'title')},favorite(p))
const metric=k=>({hero:'XP',kills:'Mạng',medals:'Huy chương'}[k]||'Điểm')
const caption=k=>({hero:'XP thông thạo tích lũy',kills:'Số lần hạ tướng trong mùa',medals:'Huy chương nhận trong mùa',friends:'Điểm mùa của bạn bè'}[k]||'Điểm xếp hạng mùa')
function rankBar(p,kind,heroId){
 return `<div class="f50-bar">
  <div class="f50-kicker f50-grow">Top 100</div>
  ${choice('kind','Bảng xếp hạng',boards,kind)}
  ${kind==='hero'?choice('hero','Chọn tướng',ordered.map(h=>[h.id,h.name]),heroId):''}
  <button data-f50="rules" class="square" aria-label="Cách tính hạng" aria-expanded="false" title="Cách tính hạng">${icon('help')}</button>
 </div>
 <div class="f50-help" hidden>
  <p>${caption(kind)}. Cần đủ ${num(p.placementGames)} trận để được xếp hạng. Solo, LAN, Online và đấu Bot đều tính điểm. Thắng cộng 20, thua trừ 20, tối thiểu 0 điểm. Khi máy chủ nhận diện được hồ sơ hai đội, mức thay đổi từ 15 đến 30 điểm tùy chênh lệch. Mỗi bảng đội hình và mỗi tướng cần đủ 10 trận riêng. Khi Bot đấu Bot, hãy chọn phe trước trận. Kết quả dự đoán không cộng chỉ số chiến đấu hay thông thạo. Khi tự điều khiển tướng, thắng được 100 XP và thua được 50 XP.</p>
  <p>Luyện tập, tùy chỉnh, thử kỹ năng, xem trận và phát lại không nhận điểm hoặc phần thưởng.</p>
 </div>`
}
function standing(p,kind,heroId,board){
 const {rows=[],mine,total}=board
 const h=kind==='hero'?heroById.get(heroId):null
 const label=metric(kind)
 const provisional=!mine?.rank
 const games=mine?.games??(h?p.byHero[heroId]?.games:p.bySize?.[kind]?.games??p.games)??0
 const left=Math.max(0,p.placementGames-games)
 const statPoints=mine?.points??(h?p.byHero[heroId]?.xp:kind==='kills'?p.kills:kind==='medals'?p.medals:p.bySize?.[kind]?.points??p.points)??0
 const rank=kind==='rank'?p.tier:null
 const sub=provisional&&!left?'Chưa có thứ hạng':provisional?`Phân hạng · ${num(games)}/${num(p.placementGames)} trận`:
    `${h?esc(mastery50(statPoints).label):esc(p.tier.label)} · ${rate(mine)} thắng`
 const own=`<div class="f50-mine f50-line">
   <div class="f50-position">${provisional?'—':'#'+num(mine.rank)}<small>Của bạn</small></div>
   <div class="f50-grow">${person(p,{name:p.name,frame:p.frame,title:sub},h?.id||favorite(p))}</div>
   ${rank?.next!=null?`<div class="f50-next"><small>${esc(rank.label)} · Còn ${num(rank.next-statPoints)} điểm để lên ${esc(tier50(rank.next).label)}</small>${track(statPoints,rank.next,rank.start)}</div>`:''}
   <div class="f50-value">${num(statPoints)}<small>${label}</small></div>
 </div>`
 const heading=`<div class="f50-listhead">${h?pic(h):''}<span class="f50-grow">${h?esc(h.name)+' · ':''}${caption(kind)}</span><span>${num(total)} người</span></div>`
 if(!rows.length){
  const info=kind==='friends'?'Thêm bạn qua tài khoản để so hạng sau kỳ phân hạng.':
    `${left?'Chơi thêm '+num(left)+' trận'+(h?' với '+h.name:'')+' để phân hạng.':'Chưa có người chơi đủ điều kiện trong bảng này.'}${kind==='rank'?' Solo, LAN và đấu Bot đều được tính.':''}`
  return scroll(heading+blank('Chưa có người xếp hạng',info))+own
 }
 function row(r){
  const isMe=mine?.rank===r.rank
  const tier=h?mastery50(r.points).label:r.tier
  return `<div role="row" class="f50-row${isMe?' f50-own':''}" data-place="${num(r.rank)}">
   <div role="cell" class="f50-place">${num(r.rank)}</div>
   <div role="cell">${person(p,r,h?.id||r.heroId||(isMe?favorite(p):null))}</div>
   <div role="cell" class="f50-wide">${esc(tier)}</div>
   <div role="cell" class="f50-wide">${num(r.games)}</div>
   <div role="cell">${rate(r)}</div>
   <b role="cell">${num(r.points)}</b>
  </div>`
 }
 const podium=[1,0,2].filter(i=>rows[i]).map(i=>{
   const r=rows[i],portrait=h?.id||r.heroId||(mine?.rank===r.rank?favorite(p):null)
   return `<div class="champ50 n${i+1}" title="${esc(r.name)} · ${num(r.points)} ${label}">
    <div class="crest50">${i===0?emblem:''}${avatar(p,r.frame,portrait,r.name)}<strong>${i+1}</strong></div>
    <b>${esc(r.name)}</b><small>${num(r.points)} ${label}</small></div>`
 }).join('')
 return scroll(heading+'<div class="podium50" aria-label="Ba vị trí dẫn đầu">'+podium+'</div>'+`<div role="table" aria-label="${caption(kind)}">
   <div role="row" class="f50-row f50-labels">
    <div role="columnheader">#</div><div role="columnheader">Người chơi</div><div role="columnheader" class="f50-wide">${h?'Thông thạo':'Bậc mùa'}</div>
    <div role="columnheader" class="f50-wide">Trận</div><div role="columnheader">Thắng</div><div role="columnheader">${label}</div>
   </div>${rows.map(row).join('')}</div>`)+own
}
function achievement(a,i){
 const {name,steps,level,value,special}=a
 const reached=level===steps.length
 const target=steps[Math.min(level,steps.length-1)]
 const label=special?'Đặc biệt':stages[Math.max(0,level-1)]
 const color=!level?'#a6b7ca':special?'#ffd589':palette[level-1]
 return `<details class="f50-card f50-badge" style="--trim:${color}">
  <summary>
   <span class="f50-line"><img src="assets/icons/BTN${badgeArt[i%badgeArt.length]}.png" alt="" loading="lazy">
    <span class="f50-grow"><b>${esc(name)}</b><small>${level?label:'Chưa đạt'} · ${num(level)}/${num(steps.length)}</small></span>${icon('next')}</span>
   <span class="f50-desc">${esc(a.description)}</span>
   ${track(value,target)}
   <span class="f50-line"><small class="f50-grow">${reached?'Đã hoàn thành':special?'Đặc biệt':`Mốc ${stages[level]}`}</small><small>${num(value)} / ${num(target)}</small></span>
  </summary>
  <div class="f50-steps">${steps.map((goal,j)=>`<div class="f50-line"><span class="f50-grow">${special?'Đặc biệt':stages[j]}</span>${num(goal)}${icon(j<level?'check':'lock')}</div>`).join('')}</div>
 </details>`
}
function achievements(p,group){
 const a=p.achievements,l=p.lifetime
 const choices=[['','Mọi nhóm'],...[...new Set(a.map(x=>x.group))].map(g=>[g,g])]
 const earned=a.filter(x=>x.level>0).length
 const groups=choices.slice(1).filter(([g])=>!group||g===group)
 return `<div class="f50-bar"><div class="f50-grow"><b class="f50-gold">${num(earned)} / ${num(a.length)} thành tích</b>
  <small>${num(a.reduce((n,x)=>n+x.level,0))} mốc đã đạt</small></div>${choice('group','Nhóm thành tích',choices,group)}</div>`+
 scroll((group?'':`<div class="f50-card f50-overview">
   ${self(p)}<div class="f50-stats">${stat(num(l.games),'Tổng trận')}${stat(rate(l),'Tỉ lệ thắng')}${stat(num(l.best),'Chuỗi cao nhất')}${stat(num(l.towers),'Trụ đã phá')}
    ${stat(num(l.kills),'Hạ gục')}${stat(num(l.deaths),'Tử trận')}${stat(num(l.assists),'Hỗ trợ')}${stat(num(l.farm),'Lính đã hạ')}</div>
  </div>`)+groups.map(([g])=>`<h3>${esc(g)}</h3><div class="f50-grid">${a.map((x,i)=>x.group===g?achievement(x,i):'').join('')}</div>`).join(''))
}
function heroCards(p,query,team){
 const list=ordered.filter(h=>(team===''||String(h.team)===team)&&norm(h.name).includes(norm(query)))
 list.sort((a,b)=>(p.byHero[b.id]?.xp||0)-(p.byHero[a.id]?.xp||0))
 if(!list.length)return blank('Không tìm thấy tướng','Thử tên khác hoặc chọn cả hai phe.')
 return `<div class="f50-grid">${list.map(h=>{
  const r=p.byHero[h.id]||{},xp=r.xp||0,m=mastery50(xp)
  return `<details class="f50-card f50-hero" style="--trim:${palette[m.index]}">
   <summary><span class="f50-line">${pic(h)}<span class="f50-grow"><b>${esc(h.name)}</b>
     <small>${esc(m.label)} · ${num(xp)} XP</small></span>${icon('next')}</span>
     ${track(xp,m.next??Math.max(1,xp),m.next==null?0:m.start)}
     <span class="f50-line"><small class="f50-grow">${num(r.games)} trận · ${rate(r)} thắng</small>
     <small>${m.next==null?'Tối đa':'Còn '+num(m.next-xp)+' XP'}</small></span>
   </summary>
   <div class="f50-steps"><p>${teams[h.team]} · ${esc(role[h.role])}<br>Hạ gục / Tử trận / Hỗ trợ · ${[r.kills,r.deaths,r.assists].map(num).join(' / ')}</p>
    <button data-f50="top" data-hero="${esc(h.id)}">${icon('medal')}Xem Top tướng</button></div>
  </details>`
 }).join('')}</div>`
}
function mastery(p,query,team){
 return `<div class="f50-bar f50-search">
   <span class="f50-gold">${num(Object.values(p.byHero).filter(r=>r.games).length)} / ${HEROES.length} tướng</span>
   <input type="search" placeholder="Tìm tướng…" aria-label="Tìm tướng" data-f50="search" value="${esc(query)}">
   ${choice('team','Phe tướng',[['','Cả hai phe'],['0',teams[0]],['1',teams[1]]],team)}
  </div>`+scroll(heroCards(p,query,team))
}
function ranks(){
 const list=[]
 let rank=tier50(0)
 while(rank){
  list.push(rank)
  rank=rank.next==null?null:tier50(rank.next)
 }
 return list
}
function rewards(p,filter){
 const tabList=[['title','Danh hiệu'],['frame','Khung ảnh'],['season','Thưởng mùa']]
 const wornPreview=`<div class="f50-card f50-line f50-preview"><div class="f50-grow">${self(p)}</div>
   <div><small>Khung đang dùng</small><b>${esc(worn(p,'frame'))}</b></div></div>`
 const menu=`<div class="f50-bar f50-cats">${tabList.map(([id,name])=>`<button data-f50="cat" data-id="${id}" aria-pressed="${id===filter}" class="${id===filter?'on':''}">${name}</button>`).join('')}</div>`
 if(filter==='season'){
  return menu+scroll(`<div class="f50-card f50-season">
   <div class="f50-line">${emblem}<div class="f50-grow"><b>${esc(p.seasonLabel)} · ${p.placed?esc(p.tier.label):'Đang phân hạng'}</b>
    <small>Ngày cuối mùa là ${date.format(p.seasonEnd-1)} theo giờ Việt Nam</small></div></div>
   <div class="f50-stats">${stat(num(p.points),'Điểm mùa')}${stat(num(p.games),'Trận')}${stat(num(p.wins),'Thắng')}${stat(num(p.medals),'Huy chương')}</div>
   <p>${p.placed?'Đã hoàn tất phân hạng.':'Chơi thêm '+num(p.placementGames-p.games)+' trận để phân hạng.'} Sang mùa mới, bạn giữ 50% điểm mùa cùng toàn bộ thành tích và thông thạo.</p></div>
   <h3>Hiệu ứng vinh danh</h3><p>Danh hiệu hiện trên bảng điểm. Khi có danh hiệu, khung hoặc thông thạo từ Chiến binh, chân dung tướng tỏa sáng lúc vào trận, hạ gục và hồi sinh.</p><h3>Phần thưởng cuối mùa</h3>
   <p>Hoàn thành phân hạng để nhận khung ảnh và danh hiệu theo bậc cuối mùa. Top 1, 2, 3, 10 và 100 trên bảng tổng có phần thưởng riêng.</p>
   <div class="f50-ranks">${ranks().map((r,i)=>`<div class="${p.placed&&p.tier.index===i?'f50-current':''}">${avatar(p,'tier-'+i,favorite(p))}<b>${esc(r.label)}</b><small>${num(r.start)} điểm</small></div>`).join('')}</div>
   <h3>Lịch sử mùa</h3>
   ${p.archive.length?`<div class="f50-grid">${p.archive.map(a=>`<div class="f50-card"><b class="f50-gold">${esc(a.label||a.season)} · ${esc(a.tier)}${a.rank?' · #'+num(a.rank):''}</b>
    <p>${text(a.points,'điểm')} · ${text(a.wins,'thắng')} / ${text(a.games,'trận')} · ${text(a.medals,'huy chương')}</p><small>${esc(a.reward||'Chưa đạt thưởng')}</small>${(a.badges||[]).map(b=>'<span class="medal50">'+icon('medal')+esc(b)+'</span>').join('')}</div>`).join('')}</div>`:'<p>Phần thưởng của bạn sẽ hiện ở đây sau khi kết thúc mùa đầu tiên.</p>'}`)
 }
 const list=p[filter+'s']
 return menu+scroll(wornPreview+`<h3>${filter==='title'?'Danh hiệu':'Khung ảnh'} · ${list.filter(x=>x.unlocked).length} / ${list.length}</h3>
  <div class="f50-grid">${list.map(r=>{
   const active=p[filter]===r.id
   const glyph=filter==='title'?icon(active?'check':r.unlocked?'flag':'lock'):avatar(p,r.id,favorite(p))
   return `<button class="f50-card f50-gear${active?' f50-active':''}" data-f50="equip" data-id="${esc(r.id)}" data-part="${filter}" aria-pressed="${active}" ${active||!r.unlocked?'disabled':''}>
    ${glyph}<span class="f50-grow"><b>${esc(r.name)}</b><small>${esc(r.description)}</small>
    <span>${active?'Đang dùng':r.unlocked?'Trang bị':'Chưa mở'}</span></span></button>`
  }).join('')}</div>`)
}

// Keep network callbacks scoped to this instance. An older request must never
// replace a later filter, another modal or the account panel.
export function openFame50({modal,close,toast,api,tab='rank'}){
 if(!tabs.some(([id])=>id===tab))tab='rank'
 modal('fame50','Vinh danh',`<div id="fame50"><nav aria-label="Vinh danh">${tabs.map(([id,symbol,label])=>
  `<button data-f50="tab" data-id="${id}">${icon(symbol)}${label}</button>`).join('')}</nav>
  <section></section><div id="f50-status" role="status"></div></div>`)
 const root=document.getElementById('fame50'),box=root.closest('#modal'),head=box.querySelector('.modalHead')
 head.querySelector('h2').innerHTML=`${emblem}<span>Vinh danh<small id="f50-season"></small></span>`
 head.querySelector('#close').insertAdjacentHTML('beforebegin',`<button data-f50="account">${icon('online')}Tài khoản</button>
  <button class="square" data-f50="refresh" aria-label="Làm mới" title="Làm mới">${icon('reload')}</button>`)
 const content=root.querySelector('section'),status=root.querySelector('#f50-status')
 const account=head.querySelector('[data-f50=account]')
 let p=null,kind='rank',heroId='',group='',query='',team='',category='title',revision=0,fetching=false,saving=false
 const active=n=>root.isConnected&&n===revision
 function notice(msg){
  status.textContent=msg||(!p?'':[
    p.guest?'Khách · '+p.name:p.name,
    p.pending?num(p.pending)+' trận đang chờ đồng bộ':'',
    p.server
  ].filter(Boolean).join(' · '))
 }
 function highlight(){
  for(const b of root.querySelectorAll('[data-f50=tab]')){
   b.classList.toggle('on',b.dataset.id===tab)
   b.setAttribute('aria-pressed',String(b.dataset.id===tab))
  }
 }
 async function board(){
  const n=++revision
  content.innerHTML=rankBar(p,kind,heroId)+scroll(blank('Đang tải bảng xếp hạng…',''))
  try{
   const result=await api.board(kind,kind==='hero'?heroId:undefined)
   if(!active(n))return
   content.querySelector('.f50-scroll').outerHTML=standing(p,kind,heroId,result)
  }catch(e){
   if(active(n))content.querySelector('.f50-scroll').outerHTML=scroll(blank('Chưa tải được bảng',e.message,retry))
  }
 }
 function render(){
  highlight()
  if(!p||fetching)return
  revision++
  notice()
  if(tab==='rank')return board()
  if(tab==='mastery')content.innerHTML=mastery(p,query,team)
  else if(tab==='achievements')content.innerHTML=achievements(p,group)
  else content.innerHTML=rewards(p,category)
 }
 async function refresh(){
  if(fetching||saving)return
  const n=++revision
  fetching=true
  highlight()
  notice('Đang đồng bộ…')
  content.innerHTML=scroll(blank('Đang tải hồ sơ…',''))
  try{
   const next=await api.profile()
   if(!active(n))return
   p=next
   heroId=heroId||favorite(p)||ordered[0].id
   head.querySelector('#f50-season').textContent=p.seasonLabel+' · Còn '+Math.max(0,Math.ceil((p.seasonEnd-Date.now())/86400000))+' ngày · '+date.format(p.seasonEnd-1)
   fetching=false
   render()
  }catch(e){
   if(!active(n))return
   fetching=false
   p=null
   status.textContent=''
   content.innerHTML=scroll(blank('Chưa tải được hồ sơ',e.message,retry))
  }
 }
 async function equip(b){
  if(saving||!p)return
  saving=true
  const n=revision,area=content.querySelector('.f50-scroll'),pos=area.scrollTop
  const key=b.dataset.part,id=b.dataset.id
  notice('Đang lưu…')
  try{
   const next=await api.equip({title:p.title,frame:p.frame,[key]:id})
   if(!root.isConnected)return
   p=next
   if(active(n)||tab==='rewards'){
    const same=active(n)
    render()
    if(same)content.querySelector('.f50-scroll').scrollTop=pos
    notice('Đã trang bị '+worn(p,key)+'.')
   }else render()
  }catch(e){if(root.isConnected)notice(e.message)}
  finally{saving=false}
 }
 account.onclick=async e=>{
  e.stopPropagation()
  if(saving)return
  try{await api.account()}catch(err){if(root.isConnected)notice(err.message);else toast?.(err.message)}
 }
 head.querySelector('[data-f50=refresh]').onclick=e=>{e.stopPropagation();refresh()}
 root.onclick=e=>{
  e.stopPropagation()
  const b=e.target.closest('button[data-f50]')
  if(!b||b.disabled)return
  switch(b.dataset.f50){
   case 'refresh':return refresh()
   case 'tab':tab=b.dataset.id;break
   case 'cat':category=b.dataset.id;break
   case 'top':heroId=b.dataset.hero;kind='hero';tab='rank';break
   case 'equip':return equip(b)
   case 'rules':{
    const help=content.querySelector('.f50-help')
    help.hidden=!help.hidden
    b.setAttribute('aria-expanded',String(!help.hidden))
    return
   }
   default:return
  }
  render()
 }
 root.onchange=e=>{
  const {dataset,value}=e.target
  switch(dataset.f50){
   case 'kind':kind=value;break
   case 'hero':heroId=value;break
   case 'group':group=value;break
   case 'team':team=value;break
   default:return
  }
  render()
  root.querySelector(`[data-f50="${dataset.f50}"]`)?.focus({preventScroll:true})
 }
 root.oninput=e=>{
  if(e.target.dataset.f50!=='search')return
  query=e.target.value
  const area=content.querySelector('.f50-scroll')
  area.innerHTML=heroCards(p,query,team)
  area.scrollTop=0
 }
 root.onkeydown=e=>{
  if(e.key!=='Escape')return
  e.stopPropagation()
  if(e.target.dataset.f50==='search'&&query)return
  close()
 }
 const trap=e=>{
  if(!root.isConnected||e.key!=='Tab')return
  const list=[...box.querySelectorAll('button:enabled,input,select,summary,[tabindex="0"]')].filter(b=>b.getClientRects().length)
  if(e.target===(e.shiftKey?list[0]:list.at(-1))){
   e.preventDefault()
   list[e.shiftKey?list.length-1:0]?.focus()
  }
 }
 root.addEventListener('keydown',trap)
 head.addEventListener('keydown',trap)
 head.querySelector('#close').focus({preventScroll:true})
 return refresh()
}
