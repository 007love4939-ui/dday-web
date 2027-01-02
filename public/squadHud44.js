// Selection is local to this client. Only explicit orders enter the simulation or replay.
import {canControl44,capacity44,cargoCost44,maxGroup44,used44} from './squad44.js'
import {goods30} from './marketData30.js'
import {classicItems} from './classicShop19.js'
import {esc,icon,pic} from './ui.js'

const units44=new Map(classicItems.filter(d=>d.unit&&!d.neutral).map(d=>[d.unit,d]))
const carrier=u=>u.mapCode==='nC09'&&u.scout30
const armed=u=>!u.worker&&!u.scout30&&(u.sapper30||u.damage>0)
const lanes=['Trên','Giữa','Dưới']
const orders={follow:'Theo tướng',stop:'Đứng yên',attack:'Đánh',move:'Di chuyển',repair:'Sửa nhà',load:'Lên tàu',unload:'Thả quân'}
const hints={attack:'Chọn địch',move:'Chọn điểm đến',repair:'Chọn nhà bị hư',unload:'Chọn điểm thả'}
const label=u=>u.worker?'Thợ sửa nhà':carrier(u)?'Zeppelin':units44.get(u.mapCode)?.name||u.name||goods30[u.mapCode]?.name||(u.hired?'Lính thuê':'Triệu hồi')
const stateLabel=u=>carrier(u)?used44(u)+'/'+capacity44+' chỗ':u.mode==='lane'?'Đường '+lanes[u.lane]?.toLowerCase():orders[u.mode]||'Sẵn sàng'
const action=(op,text,symbol)=>`<button data-op44="${op}">${symbol?icon(symbol):''}${text}</button>`

export function initSquadHud44({getState,getHero,issue,view,blocked,resetCast,toast}){
  const hud=document.getElementById('hud')
  const trigger=document.createElement('button')
  trigger.id='squad44'
  trigger.className='square'
  trigger.hidden=true
  trigger.title='Điều quân (G)'
  trigger.setAttribute('aria-controls','troops44')
  trigger.setAttribute('aria-expanded','false')
  trigger.innerHTML=icon('roster')+'<b></b>'
  hud.querySelector('.cameraControls').append(trigger)
  const panel=document.createElement('section')
  panel.id='troops44'
  panel.hidden=true
  panel.setAttribute('aria-label','Điều quân')
  panel.innerHTML=`
    <header><strong>Điều quân <output></output></strong>
      <button data-op44="focus" aria-label="Xem vị trí quân đã chọn" title="Xem vị trí quân đã chọn">${icon('target')}</button>
      <button data-op44="close" aria-label="Đóng điều quân" title="Đóng (Esc)">${icon('close')}</button>
    </header>
    <div class="groups44">${action('all','Tất cả')}${action('hire','Lính thuê')}${action('summon','Triệu hồi')}${action('multi','Chọn nhiều')}</div>
    <div class="cards44" role="group" aria-label="Chọn quân"></div>
    <div class="actions44">
      <div>${action('move','Đi','flag')}${action('attack','Đánh','solo')}${action('stop','Dừng','stop')}${action('follow','Theo tôi','shield')}</div>
      <div><span>Đẩy đường</span>${lanes.map((name,i)=>action('lane'+i,name)).join('')}</div>
      <div class="workers44">${action('repair','Chọn nhà để sửa')}${action('autoRepair','Tự sửa nhà')}</div>
      <div class="ships44">${action('load','Lên tàu')}${action('unload','Thả tại điểm…')}${action('drop','Thả ngay')}</div>
    </div>
    <div class="docks44" hidden><div><span></span>${action('back','Quay lại')}</div><div></div></div>`
  const hint=document.createElement('button')
  hint.id='squadHint44'
  hint.hidden=true
  hint.title='Hủy lệnh (Esc)'
  hud.append(panel,hint)
  const find=sel=>panel.querySelector(sel)
  const button=op=>find('[data-op44="'+op+'"]')
  const strip=find('.cards44'),docks=find('.docks44')
  strip.onwheel=e=>{
    if(e.deltaX||strip.scrollWidth<=strip.clientWidth)return
    strip.scrollLeft+=e.deltaY
    e.preventDefault()
  }
  let open=false,op='',multi=false,roster=[],signature='',dockKey=''
  const ids=new Set()
  const chosen=()=>roster.filter(u=>ids.has(u.id))
  const passengers=()=>chosen().filter(cargoCost44)
  const loaded=()=>chosen().filter(u=>carrier(u)&&u.cargo39?.length)
  const aiming=()=>!!op&&op!=='load'
  function close(){
    if(!open)return
    open=false
    op=''
    trigger.classList.remove('on')
    trigger.setAttribute('aria-expanded','false')
    hud.classList.remove('target44')
    hint.hidden=panel.hidden=true
    view.squad44(null)
  }
  function cancel(){
    if(!op)return close()
    op=''
    draw()
  }
  function toggle(){
    if(open)return close()
    if(blocked()||trigger.hidden)return
    resetCast()
    open=true
    multi=false
    if(!ids.size)ids.add(roster[0].id)
    trigger.classList.add('on')
    trigger.setAttribute('aria-expanded','true')
    draw()
    strip.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  function update(){
    const s=getState(),h=getHero()
    roster=s.units.filter(u=>canControl44(h,u))
    trigger.hidden=!roster.length||s.winner!=null
    const count=String(roster.length)
    if(trigger.lastElementChild.textContent!==count){
      trigger.lastElementChild.textContent=count
      trigger.setAttribute('aria-label','Điều quân ('+count+')')
    }
    for(const id of ids)if(!roster.some(u=>u.id===id))ids.delete(id)
    if(!open)return
    if(trigger.hidden||blocked())return close()
    // A casualty or completed boarding must never transfer a pending order to a new unit.
    if(!ids.size||(op==='unload'&&!loaded().length)||(op==='load'&&(!passengers().length||!roster.some(carrier)))||
       (op==='attack'&&!chosen().some(armed))||(op==='repair'&&!chosen().some(u=>u.worker)))op=''
    draw()
  }
  function draw(){
    const group=chosen(),ships=roster.filter(carrier)
    view.squad44({op,ids,owned:new Set(roster.map(u=>u.id))})
    hud.classList.add('target44')
    panel.hidden=aiming()
    hint.hidden=!aiming()
    if(aiming()){
      hint.textContent=hints[op]+'  ·  Hủy ×'
      return
    }
    find('output').textContent=ids.size+'/'+roster.length
    button('multi').setAttribute('aria-pressed',String(multi))
    button('focus').disabled=!group.length
    button('hire').disabled=!roster.some(u=>u.hired&&!u.worker&&!carrier(u))
    button('summon').disabled=!roster.some(u=>!u.hired)
    // Keep each button and scroll offset stable while HP or orders change.
    const key=roster.map(u=>u.id).join(',')
    if(signature!==key){
      signature=key
      const offset=strip.scrollLeft
      strip.innerHTML=roster.map((u,i)=>{
        const image=units44.get(u.mapCode)||goods30[u.mapCode]
        return `<button data-unit44="${u.id}" title="${esc(label(u))} · #${i+1}">
          ${pic(image)||icon(u.hired?'shield':'sun')}<b>${i+1}</b>
          <span>${esc(label(u))}</span><small></small><i></i></button>`
      }).join('')
      strip.scrollLeft=offset
    }
    roster.forEach((u,i)=>{
      const card=strip.children[i]
      card.setAttribute('aria-pressed',String(ids.has(u.id)))
      card.querySelector('small').textContent=stateLabel(u)
      card.style.setProperty('--life44',Math.ceil(u.hp/u.maxHp*100)+'%')
    })
    find('.actions44').hidden=op==='load'
    docks.hidden=op!=='load'
    if(op==='load'){
      const cost=passengers().reduce((n,u)=>n+cargoCost44(u),0)
      docks.querySelector('span').textContent='Chọn tàu · Cần '+cost+' chỗ'
      const html=ships.map(u=>{
        const reserved=roster.reduce((n,v)=>n+(v.mode==='load'&&v.target===u.id&&!ids.has(v.id)?cargoCost44(v):0),0)
        const free=Math.max(0,capacity44-used44(u)-reserved)
        return `<button data-ship44="${u.id}" ${cost>free?'disabled':''}>Tàu #${roster.indexOf(u)+1} · Trống ${free}/${capacity44}</button>`
      }).join('')
      if(html!==dockKey){dockKey=html;docks.lastElementChild.innerHTML=html}
      return
    }
    for(const el of panel.querySelectorAll('.actions44 button'))el.disabled=!group.length
    button('attack').disabled=!group.some(armed)
    find('.workers44').hidden=!group.some(u=>u.worker)
    find('.ships44').hidden=!ships.length
    button('load').disabled=!passengers().length
    button('drop').disabled=button('unload').disabled=!loaded().length
  }
  function select(group){
    op=''
    ids.clear()
    if(group.length>maxGroup44)toast('Chọn tối đa '+maxGroup44+' quân mỗi lần.')
    for(const u of group.slice(0,maxGroup44))ids.add(u.id)
    draw()
  }
  function choose(id){
    const u=roster.find(v=>v.id===id)
    if(!u)return
    if(!multi)return select([u])
    if(ids.has(id))ids.delete(id)
    else if(ids.size>=maxGroup44)return toast('Chọn tối đa '+maxGroup44+' quân mỗi lần.')
    else ids.add(id)
    op=''
    draw()
  }
  function send(order,group=chosen(),fields={}){
    if(!group.length||blocked())return false
    close()
    issue({type:'squad44',op:order,ids:group.map(u=>u.id),...fields})
  }
  function pick({x,y,target}){
    if(!open||blocked())return false
    if(!op){
      if(target!=null)choose(target)
      else close()
      return false
    }
    if(op==='load')return false
    if(op==='move'||op==='unload')return send(op,op==='move'?chosen():loaded(),{x,y})
    const v=getState().units.find(u=>u.id===target)
    const repair=op==='repair'
    if(!v||v.hp<=0||(repair?v.team!==getHero().team||v.hp>=v.maxHp:v.team===getHero().team)){
      toast(repair?'Chọn công trình phe mình đang hư hại.':'Chọn địch trong tầm nhìn.',1500)
      return false
    }
    const group=chosen().filter(u=>repair?u.worker:armed(u)&&!(u.sapper30&&v.flying))
    if(!group.length){toast('Không có quân đánh được mục tiêu này.');return false}
    return send(op,group,{target})
  }
  trigger.onclick=toggle
  hint.onclick=cancel
  panel.onclick=e=>{
    const btn=e.target.closest('button')
    if(!btn||blocked()||btn.disabled)return
    const {op44:key,unit44,ship44}=btn.dataset
    if(unit44)return choose(+unit44)
    if(ship44)return send('load',passengers(),{target:+ship44})
    if(key==='close')return close()
    if(key==='back')return cancel()
    if(key==='multi'){multi=!multi;draw();return}
    if(key==='all')return select(roster)
    if(key==='hire')return select(roster.filter(u=>u.hired&&!u.worker&&!carrier(u)))
    if(key==='summon')return select(roster.filter(u=>!u.hired))
    const group=chosen()
    if(!group.length)return
    if(key==='focus'){view.focus(group[0].x,group[0].y);return}
    if(key==='autoRepair')return send('repair',group.filter(u=>u.worker))
    if(key==='drop')return send('unload',loaded())
    if(key.startsWith('lane'))return send('lane',group,{lane:+key.at(-1)})
    if(key==='stop'||key==='follow')return send(key)
    if(key==='load'||Object.hasOwn(hints,key)){
      resetCast()
      op=key
      draw()
    }
  }
  return {toggle,cancel,close,update,pick,active:()=>open,selected:id=>open&&ids.has(id),
    pointOnMap:()=>op==='move'||op==='unload',
    dispose(){close();trigger.remove();panel.remove();hint.remove()}}
}
