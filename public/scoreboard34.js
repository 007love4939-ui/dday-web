import {trim50,tag50} from './flair50.js'
import {esc,pic,cost,clock,icon,iconBtn,teams} from './ui.js'
import {HEROES} from './data.js'
import {inventoryItem30,ruleItem} from './equipment.js'

const heroes=new Map(HEROES.map(h=>[h.id,h]))
const article=(rules,id)=>ruleItem(rules,inventoryItem30(id))
const heroUnits=s=>s.units.filter(h=>h.kind==='hero')

// Only observe the team-filtered snapshot. Never keep a reference to a live bag.
export function sightHistory(){
 const seen=new Map()
 let lastTime=-1
 function observe(s){
   if(!s.fog||s.viewTeam==null)return
   if(s.time<lastTime)seen.clear()
   lastTime=s.time
   for(const h of s.units){
     if(h.kind!=='hero'||h.team===s.viewTeam)continue
     let record=seen.get(h.slot)
     if(!record||record.code!==h.code||record.items.length!==h.items.length||
       h.items.some((id,i)=>record.items[i]!==id||record.charges[i]!==h.charges30?.[i])){
       record={code:h.code,items:h.items.slice(),charges:h.charges30?.slice()??[]}
       seen.set(h.slot,record)
     }
     record.time=s.time
   }
 }
 function read(row){
   const past=seen.get(row.slot)
   return past?.code===row.code?past:null
 }
 return {observe,read,clear(){seen.clear();lastTime=-1}}
}

export function boardRows(s,history){
 const units=heroUnits(s)
 const visible=new Map(units.map(h=>[h.slot,h]))
 return (s.roster||units).map(row=>{
   const h=visible.get(row.slot)
   const past=h?null:history.read(row)
   return {row,h,items:h?.items??past?.items,charges:h?.charges30??past?.charges,lastSeen:past?.time}
 })
}

function gearCells(entry,rules){
 const {row,items,charges}=entry
 return Array.from({length:6},(_,i)=>{
   const d=article(rules,items?.[i])
   if(!d)return items?'<span class="gear34 empty34" aria-label="Ô trống"></span>':
     '<span class="gear34 unknown34" aria-label="Chưa thấy">?</span>'
   const label=esc(row.name+' · '+d.name)
   return `<button type="button" class="gear34" data-index34="${i}" data-hero34="${row.slot}"
     aria-label="${label}" aria-pressed="false" title="${esc(d.name)}">${pic(d)}
     ${charges?.[i]?'<small>'+Number(charges[i])+'</small>':''}</button>`
 }).join('')
}

export function describeGear(entry,i,rules){
 const d=article(rules,entry?.items?.[i])
 if(!d)return ''
 const active=d.active
 const stamp=entry.lastSeen==null?'':' · Thấy lúc '+clock(entry.lastSeen)
 const description=esc(d.desc||'').replace(/\|n/g,'<br>')
 return `${pic(d)}<div><strong>${esc(d.name)}</strong><small>${esc(entry.row.name+stamp)}</small>
 ${description?'<p>'+description+'</p>':''}
 ${active?`<p class="effect34">Kích hoạt · ${esc(active.desc)} ${active.consume?'Dùng một lần. ':''}${active.cd?'Hồi '+active.cd+' giây.':''}</p>`:''}
 </div>${iconBtn('clear34','close','Đóng chi tiết')}`
}

function rowHTML({row},self,badges){
 const badge=badges?.[row.slot]
 const d=heroes.get(row.code)
 return `<div class="rankRow${row.slot===self?' self34':''}" data-slot34="${row.slot}"${trim50(badge)}>
   ${pic(d,'face34')}
   <div class="identity34">
     <div><strong>${esc(row.name)}</strong>${row.slot===self?'<em>Bạn</em>':''}</div>
     ${tag50(badge)}<small>${esc(d?.name)} · Cấp <span class="level34"></span></small>
     <small class="stats34"></small>
   </div>
   <div class="money34"><b></b><div></div><small class="classicPoints" hidden></small></div>
   <div class="items34" role="group" aria-label="Trang bị của ${esc(row.name)}"></div>
 </div>`
}

function setText(node,value){
 if(node.textContent!==String(value))node.textContent=value
}

export function createScoreboard(){
 const history=sightHistory()
 let root,detail,selection,rows,rules
 const elements=new Map()
 function unmount(){
   if(root)root.removeEventListener('click',inspect)
   elements.clear()
   root=detail=selection=rows=null
 }
 function reset(){unmount();history.clear()}
 function inspect(e){
   const btn=e.target.closest('button')
   if(!btn)return
   if(btn.id==='clear34'||selection?.btn===btn)selection=null
   else if(btn.hasAttribute('data-index34')){
     const slot=Number(btn.dataset.hero34),index=Number(btn.dataset.index34)
     selection={slot,index,btn,id:rows.get(slot)?.items?.[index]}
   }
   updateDetail()
 }
 function updateDetail(){
   const entry=selection&&rows.get(selection.slot)
   if(!entry||entry.items?.[selection.index]!==selection.id)selection=null
   if(selection)selection.btn=elements.get(selection.slot).bag.querySelector('[data-index34="'+selection.index+'"]')
   const was=root.querySelector('[aria-pressed="true"]')
   if(was&&was!==selection?.btn)was.setAttribute('aria-pressed','false')
   selection?.btn?.setAttribute('aria-pressed','true')
   const html=selection?describeGear(entry,selection.index,rules):''
   if(detail.rendered!==html){
     detail.innerHTML=html
     detail.rendered=html
     detail.hidden=!html
     detail.scrollTop=0
     const btn=selection?.btn
     if(btn&&btn.getBoundingClientRect().bottom>root.querySelector('.teams34').getBoundingClientRect().bottom)
       btn.scrollIntoView({block:'nearest'})
   }
 }
 function mount(el,s,self,badges){
   unmount()
   root=el
   rules=s.rules
   const entries=boardRows(s,history)
   const sections=[0,1].map(t=>{
     const team=entries.filter(e=>e.row.team===t)
     return `<section class="side34 faction${t}"><h3>${icon(t?'moon':'sun')}${teams[t]} <span id="points34-${t}"></span></h3>
     ${team.map(e=>rowHTML(e,self,badges)).join('')}</section>`
   }).join('')
   root.innerHTML=`<div class="teams34">${sections}</div><div class="detail34" aria-live="polite" hidden></div>`
   detail=root.querySelector('.detail34')
   for(const node of root.querySelectorAll('[data-slot34]')){
     const get=s=>node.querySelector(s)
     elements.set(Number(node.dataset.slot34),{node,stats:get('.stats34'),level:get('.level34'),
       score:get('.money34 b'),points:get('.classicPoints'),gold:get('.money34 div'),bag:get('.items34')})
   }
   root.addEventListener('click',inspect)
   refresh(s)
 }
 function refresh(s){
   if(!root)return
   history.observe(s)
   for(const t of [0,1])setText(root.querySelector('#points34-'+t),s.score[t])
   rows=new Map()
   for(const entry of boardRows(s,history)){
     const {row,h,items,charges,lastSeen}=entry
     rows.set(row.slot,entry)
     const el=elements.get(row.slot)
     if(!el)continue
     setText(el.level,row.level)
     setText(el.score,row.kills+' / '+row.deaths)
     el.points.hidden=rules!=='classic'||s.ritual50==null
     if(!el.points.hidden)setText(el.points,(row.classicPoints||0)+' điểm')
     const gold=h?Math.floor(h.gold):null
     if(gold!==el.amount){
       el.gold.innerHTML=h?cost(gold,0):'—'
       el.amount=gold
     }
     el.node.classList.toggle('hidden34',!h)
     setText(el.stats,h?'STR '+Math.floor(h.str)+' · AGI '+Math.floor(h.agi)+' · INT '+Math.floor(h.int)
        :lastSeen==null?'Ngoài tầm nhìn':'Thấy lúc '+clock(lastSeen))
     // A network update must not replace the button between pointerdown and click.
     const key=JSON.stringify([items,charges])
     if(key!==el.key){
       el.key=key
       el.bag.innerHTML=gearCells(entry,rules)
     }
   }
   if(selection)updateDetail()
 }
 return {reset,mount,refresh,unmount,observe:history.observe}
}
