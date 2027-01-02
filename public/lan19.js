import {$,esc,icon} from './ui.js'
import {modes19} from './menu19.js'

const localHost=host=>['127.0.0.1','localhost','[::1]'].includes(host)
const labels=new Map(modes19.map(([id,title])=>[id,title]))
export function validLanPeer(value){
  try{
    const url=new URL(value)
    return value===url.origin&&url.protocol==='http:'&&/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(url.hostname)&&/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname)
  }catch{return false}
}
export function lanRows(packet,allowPeers=false,invite=''){
  const own=(packet.lanRooms||packet.rooms||[]).filter(r=>r.mode==='lan').map(r=>({...r,endpoint:''}))
  const nearby=allowPeers?(packet.nearby||[]).filter(r=>r.mode==='lan'&&validLanPeer(r.endpoint)):[]
  const seen=new Set()
  return [...own,...nearby].filter(r=>{
    const id=r.endpoint+'/'+r.code
    if(!/^[A-Z0-9]{4,10}$/.test(r.code)||seen.has(id))return false
    seen.add(id)
    return true
  }).map(r=>{
    const observer=r.rules==='botbattle'
    const capacity=r.capacity??(observer?16:r.size*2)
    const full=r.players>=capacity
    const playing=!observer&&(!!r.playing||!!r.phase&&r.phase!=='lobby')
    const invited=!!invite&&!r.endpoint&&r.code===invite
    return {...r,capacity,observer,invited,disabled:full||playing,
      action:playing?'Đang đấu':full?'Đã đầy':'Tham gia'}
  }).sort((a,b)=>Number(b.invited)-Number(a.invited)||Number(a.disabled)-Number(b.disabled))
}
function roomButton(r){
  const kind=labels.get(r.rules)||'Tùy chỉnh'
  const info=r.observer?'khán giả':'người'
  const tag=r.invited?'Được mời':r.locked?'Có khóa':''
  return `<button class="lanRoom${r.invited?' invited':''}" data-room="${esc(r.code)}" data-peer="${esc(r.endpoint)}" ${r.disabled?'disabled':''}>
    <span class="lanBadge">${icon(r.locked?'lock':'flag')}</span>
    <span class="lanInfo"><strong>Phòng của ${esc(r.hostName)}</strong>
      <small>${kind} · ${esc(r.size)}v${esc(r.size)} · ${esc(r.players)}/${esc(r.capacity)} ${info}</small>
      ${tag?`<em>${tag}</em>`:''}
    </span>
    <span class="lanEnter">${r.action}${r.disabled?'':icon('next')}</span>
  </button>`
}
export function lanBrowser({modal,close,enter,toast}){
  let rows=[],invite='',loaded=false,discovery=false
  function reset(code=''){
    invite=code
    rows=[]
    loaded=discovery=false
  }
  function receive(m,endpoint){
    const local=localHost(location.hostname)&&endpoint===location.origin
    // A new connection sends one generic list before the LAN subscription.
    if(loaded&&m.lanRooms==null&&discovery)return
    discovery=local&&!!m.discovery
    loaded=true
    rows=lanRows(m,discovery,invite)
  }
  function render({connected,connecting,addresses,endpoint}){
    const host=localHost(location.hostname)&&endpoint===location.origin
    const isolated=host&&connected&&loaded&&!addresses.length
    $('lanCount').textContent=rows.length?'· '+rows.length:''
    $('lanSearch').textContent=isolated?'Chỉ máy này':discovery?'Tự tìm trên mạng nội bộ':''
    let hint=''
    if(!endpoint)hint='Quét mã QR của chủ phòng bằng camera hoặc nhập máy chủ trong Kết nối nâng cao.'
    else if(!connected)hint=connecting?'Đang tìm phòng…':'Chưa kết nối được. Bấm Làm mới hoặc quét lại mã QR của chủ phòng.'
    else if(isolated)hint='Để chơi cùng máy khác, mở CHOI_LAN_V50.cmd trên PC đã kết nối Wi-Fi.'
    else if(!rows.length)hint=loaded?'Chưa có phòng. Bạn có thể tạo phòng hoặc quét mã QR của chủ phòng.':'Đang tìm phòng…'
    const expired=connected&&loaded&&invite&&!rows.some(r=>r.invited)
    const html=(expired?'<p class="lanNotice">Phòng được mời đã đóng hoặc không còn chờ người chơi.</p>':'')+
      rows.map(roomButton).join('')+(hint?`<p class="lanEmpty">${rows.length?'':icon('lan')}${hint}</p>`:'')
    const list=$('rooms')
    // Avoid replacing a button under a pointer or stealing keyboard focus on each heartbeat.
    if(list._lanMarkup!==html){
      list.innerHTML=html
      list._lanMarkup=html
    }
  }
  function select(code,peer){
    const row=rows.find(r=>r.code===code&&r.endpoint===peer)
    if(!row||row.disabled)return toast('Phòng này không còn chỗ.')
    if(!row.locked)return enter(row,'')
    modal('lanPassword','Phòng của '+esc(row.hostName),`<form id="lanUnlock">
      <label>Mật khẩu phòng<input id="lanKey" type="password" maxlength="128" required autocomplete="off"></label>
      <button class="cta" type="submit">Tham gia</button></form>`)
    $('lanKey').focus()
    $('lanUnlock').onsubmit=e=>{
      e.preventDefault()
      const key=$('lanKey').value
      close()
      if(!rows.some(r=>r.code===code&&r.endpoint===peer&&!r.disabled))return toast('Phòng này không còn chỗ.')
      enter(row,key)
    }
  }
  return {reset,receive,render,select}
}
