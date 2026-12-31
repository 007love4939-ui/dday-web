/** V16 optional personal accounts, invitations and LAN discovery. */
import {esc,icon,teams} from './ui.js'
import {qrMatrix} from './net19-qr.js'
const validCode=code=>typeof code==='string'&&/^[A-Z0-9]{4,10}$/.test(code)
const local=host=>['localhost','127.0.0.1','[::1]'].includes(host)
const privateIP=host=>/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)\d/.test(host)&&/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
function baseAddress(input,mode='lan'){
  if(!input)return null
  try{
    const hasProto=/^[a-z]+:\/\//i.test(input)
    const uri=new URL(hasProto?input:(mode==='lan'?'http://':'https://')+input)
    if(!['http:','https:','ws:','wss:'].includes(uri.protocol)||uri.username||uri.password)return null
    if(mode==='lan'&&!uri.port&&!hasProto)uri.port=(globalThis.location?.port||'2024')
    uri.protocol=['http:','ws:'].includes(uri.protocol)?'http:':'https:'
    return uri
  }catch{return null}
}
export function inviteLink(input,mode,code){
  const uri=baseAddress(input,mode)
  if(!uri||!validCode(code)||!['lan','online'].includes(mode))return ''
  return uri.origin+'/?mode='+mode+'&room='+code
}
export function parseInvite(href) {
  try{
    const uri=new URL(href)
    const mode=uri.searchParams.get('mode')
    const code=uri.searchParams.get('room')?.toUpperCase()
    if(!inviteLink(uri.href,mode,code))return null
    return {endpoint:uri.origin,mode,code}
  }catch{return null}
}

export function onlineRows(rooms) {
  return rooms.filter(r=>r.mode==='online' && validCode(r.code)).map(r=>{
    const observer=r.rules==='botbattle'
    const capacity=r.capacity??(observer?16:r.size*2)
    const full=r.players>=capacity
    const running=!observer&&(r.playing||r.phase&&r.phase!=='lobby')
    const onlyTeam=!observer&&r.freeTeams?.length===1&&[0,1].includes(r.freeTeams[0])?r.freeTeams[0]:null
    return {...r,observer,capacity,disabled:!!(running||full),onlyTeam,
      action:running?'Đang đấu':full?'Đã đầy':observer?'Xem trận':'Tham gia'}
  }).sort((a,b)=>Number(a.disabled)-Number(b.disabled))
}

export function initNetwork({send,connect,toast,modal,close,getEndpoint,getRoom,setEndpoint,join,home,getMode}) {
  const by=id=>document.getElementById('net19-'+id)
  const post=(op,fields={})=>send({type:'net19',op,...fields})
  let addresses=[],rooms=[],servers=[],enabled=false,account=null,secure=false,available=true,pendingInvite,lastOrigin,seen=false
  let refreshing
  const endpoint=()=>baseAddress(getEndpoint(),getRoom()?.mode||getMode?.()||(document.getElementById('online')?.classList.contains('on')?'online':'lan'))
  const current=()=>endpoint()?.origin
  const authAllowed=()=>window.isSecureContext&&endpoint()&&(endpoint().protocol==='https:'||local(endpoint().hostname))
  function announce(message){
    if(!message)return
    if(by('status'))by('status').textContent=message
    else toast(message,4200)
  }
  function clear(){
    account=null;secure=false;available=true;addresses=[];rooms=[];servers=[];enabled=false;seen=false;pendingInvite=null
    clearInterval(refreshing)
  }
  function bind(container,handler) {
    container.onclick=e=>{
      const button=e.target.closest('button[data-n19]')
      if(!button||button.disabled)return
      e.preventDefault()
      e.stopPropagation()
      handler(button.dataset.n19,button.dataset.value)
    }
  }
  const btn=(op,label,value='',disabled=false)=>'<button type="button" data-n19="'+op+'" data-value="'+esc(value)+'" '+(disabled?'disabled':'')+'>'+esc(label)+'</button>'
  const action=(op,name)=>{
    if(['login','register'].includes(op)){
      if(!authAllowed()||!secure||lastOrigin!==current())return announce('Vui lòng kết nối lại máy chủ bảo mật.')
      const user=by('user').value.trim(),pwd=by('password')
      if(!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(user)||pwd.value.length<10)return announce('Tên bắt đầu bằng chữ cái, gồm 3–20 chữ, số hoặc dấu _. Mật khẩu tối thiểu 10 ký tự.')
      post(op,{name:user,password:pwd.value})
      pwd.value=''
      announce('Đang xác thực…')
    }else if(op==='request'){
      const input=by('friend'),id=input.value.trim()
      if(!id)return input.focus()
      post(op,{name:id})
      input.value=''
    }else if(op==='acceptInvite'&&pendingInvite&&!getRoom()){
      const {code,mode,locked}=pendingInvite
      pendingInvite=null
      fill(current(),mode,code,locked)
    }else if(op==='dismiss'){
      pendingInvite=null
      showInvite()
    }else if(op==='qr')invite()
    else if(op==='switch'){
      const uri=baseAddress(name)
      if(!uri||!servers.includes(uri.origin)||getRoom()||!privateIP(uri.hostname))return
      if(location.protocol==='https:'&&uri.protocol==='http:')return announce('Mở '+uri.origin+' trong trình duyệt để chơi qua LAN.')
      clear()
      close()
      setEndpoint(uri.origin,'lan','')
      connect()
    }else if(op==='choose'){
      const row=rooms.find(r=>r.code===name)
      if(row)fill(current(),row.mode,row.code,row.locked)
    }else if(op==='refresh'){
      if(!current())return announce('Nhập địa chỉ máy chủ trong mục LAN hoặc Online.')
      if(lastOrigin!==current())clear()
      lastOrigin=current()
      connect({type:'net19',op:'profile'})
    }else if(['accept','decline','remove','logout','invite'].includes(op))post(op,{name})
  }
  function fill(url,mode,code,locked){
    if(!url||getRoom()||!validCode(code))return
    close()
    setEndpoint(url,mode,code)
    connect({type:'list'})
    if(mode==='lan')return
    if(locked)document.getElementById('password')?.focus()
    else document.getElementById('join')?.focus()
    toast(locked?'Nhập mật khẩu phòng '+code+' để tham gia.':'Đã điền mã '+code+'. Chọn phe rồi nhấn Vào phòng.',4800)
  }
  function renderOnline(connected){
    const box=document.getElementById('rooms')
    if(!box)return
    const rows=connected?onlineRows(rooms):[]
    const html=rows.map(r=>{
      const label=r.observer?'Khán giả':r.onlyTeam!=null?'Còn phe '+teams[r.onlyTeam]:r.size+'v'+r.size
      const info=r.hostName+' · '+label+' · '+r.players+'/'+r.capacity+' · '+r.action
      return '<button type="button" class="matchRow" data-room="'+esc(r.code)+'" title="'+esc(info)+'"'+(r.disabled?' disabled':'')+'>'+
        '<strong>'+esc(r.code)+'</strong>'+(r.locked?icon('lock'):'')+'<span>'+esc(r.hostName)+' · '+esc(label)+'</span>'+
        esc(r.players)+'/'+esc(r.capacity)+' '+r.action+(r.disabled?'':icon('next'))+'</button>'
    }).join('')||'<p class="muted">'+(connected?'Chưa có phòng chờ. Hãy tạo phòng mới.':'Dùng chung địa chỉ máy chủ để chơi từ xa.')+'</p>'
    if(box._onlineMarkup!==html){box.innerHTML=html;box._onlineMarkup=html}
  }
  function joinOnline(code,password=''){
    const find=()=>onlineRows(rooms).find(r=>r.code===code&&!r.disabled)
    const row=find(),origin=current()
    if(!row||!origin||getRoom())return toast('Phòng này đã đóng hoặc không còn chỗ.')
    function enter(key){
      const live=find()
      if(!live||origin!==current()||getMode?.()!=='online'||getRoom())return toast('Danh sách đã thay đổi. Hãy chọn lại phòng.')
      const name=document.getElementById('name')?.value.trim()
      if(!name)return toast('Nhập tên người chơi.')
      const tab=document.querySelector('[data-team].on,[data-team][aria-pressed="true"]')
      // A one-tap join can use the last free side. Manual code entry always
      // honors the chosen side. Never reuse a password for a public room.
      if(live.onlyTeam!=null&&Number(tab?.dataset.team)!==live.onlyTeam){
        toast('Vào phe '+teams[live.onlyTeam]+' còn chỗ.')
        return connect({type:'join',mode:'online',name,code,password:live.locked?key:''})
      }
      setEndpoint(getEndpoint(),'online',code)
      join(false,live.locked?key:'')
    }
    if(!row.locked||password)return enter(password)
    modal('onlinePassword','Phòng của '+esc(row.hostName),'<form id="net19-unlock"><label>Mật khẩu phòng<input type="password" id="net19-key" required maxlength="128" autocomplete="off"></label><button class="cta" type="submit">Tham gia</button></form>')
    by('key').focus()
    by('unlock').onsubmit=e=>{
      e.preventDefault()
      const key=by('key').value
      close()
      enter(key)
    }
  }
  function showInvite(){
    const area=by('invitation')
    if(!area)return
    area.innerHTML=pendingInvite?'<div class="net19-row net19-notice"><span>'+esc(pendingInvite.from)+' mời bạn vào phòng '+esc(pendingInvite.code)+'</span>'+btn('acceptInvite','Chọn phòng','',!!getRoom())+btn('dismiss','Bỏ qua')+'</div>':''
  }
  function showProfile(){
    const area=by('profile')
    if(!area)return
    if(!seen){area.innerHTML='<p>Chọn máy chủ để xem tài khoản.</p>';return}
    if(!available){area.innerHTML='<p>Máy chủ chưa mở lưu tài khoản.</p>';return}
    if(!secure||!authAllowed()){
      area.innerHTML='<h3>Chế độ khách</h3><p>Bạn có thể vào phòng và quét mã QR. Hãy mở game qua HTTPS hoặc localhost để đăng nhập.</p>'
      return
    }
    if(!account){
      if(by('user'))return
      area.innerHTML='<h3>Tài khoản máy chủ</h3><div class="net19-form"><label>Tên tài khoản<input id="net19-user" maxlength="20" autocapitalize="off" autocomplete="username" placeholder="3–20 chữ, số, dấu _"></label><label>Mật khẩu<input id="net19-password" type="password" minlength="10" maxlength="128" autocomplete="current-password" placeholder="Từ 10 ký tự"></label></div>'+
       '<div class="net19-row">'+btn('login','Đăng nhập')+btn('register','Tạo tài khoản')+'</div><p>Tài khoản và bạn bè được lưu riêng trên máy chủ này. Đăng nhập lại khi đổi kết nối.</p>'
      by('password').onkeydown=e=>{if(e.key==='Enter')action('login')}
      return
    }
    const text=by('friend')?.value||''
    area.innerHTML='<div class="net19-row"><h3>'+esc(account.name)+'</h3>'+btn('logout','Đăng xuất')+'</div>'+
      '<div class="net19-row"><input id="net19-friend" maxlength="20" aria-label="Tên tài khoản bạn bè" autocapitalize="off" placeholder="Tên tài khoản bạn bè" value="'+esc(text)+'">'+btn('request','Kết bạn')+'</div>'+
      account.pending.map(name=>'<div class="net19-row net19-notice"><span>'+esc(name)+' muốn kết bạn</span>'+btn('accept','Đồng ý',name)+btn('decline','Từ chối',name)+'</div>').join('')+
      '<h3>Bạn bè · '+account.friends.length+'</h3>'+
      (account.friends.map(f=>'<div class="net19-row"><span class="'+(f.online?'net19-active':'')+'">'+(f.online?'● ':'○ ')+esc(f.name)+'</span>'+(getRoom()?btn('invite','Mời đấu',f.name,!f.online):'')+btn('remove','Xóa',f.name)+'</div>').join('')||'<p>Gửi lời mời kết bạn để cùng chơi.</p>')
    by('friend').onkeydown=e=>{if(e.key==='Enter')action('request')}
  }
  function showServers(){
    const area=by('servers')
    if(!area||getRoom())return
    const waiting=rooms.filter(r=>r.rules==='botbattle'||!r.playing&&(!r.phase||r.phase==='lobby'))
    area.innerHTML='<h3>Phòng đang chờ · '+waiting.length+'</h3>'+
      waiting.slice(0,24).map(row=>{
        const capacity=row.capacity??(row.rules==='botbattle'?16:row.size*2)
        return '<div class="net19-row"><span>'+esc(row.hostName)+' · '+esc(row.players)+'/'+esc(capacity)+' · '+(row.mode==='lan'?'LAN':'Online')+(row.locked?' · Có khóa':'')+'</span>'+btn('choose',row.code,row.code,row.players>=capacity)+'</div>'
      }).join('')+
      '<h3>Máy chủ cùng mạng</h3>'+
      servers.map(url=>'<div class="net19-row"><span>'+esc(url)+'</span>'+btn('switch','Kết nối',url)+'</div>').join('')+
      '<p>'+(enabled?'Máy chủ tự tìm game trong mạng qua mDNS. Chỉ kết nối địa chỉ bạn tin cậy.':'Mở bản PC trên Wi-Fi để tìm máy chủ qua mDNS. Có thể nhập IP hoặc quét mã QR khi mạng chặn multicast.')+'</p>'
  }
  function panel(){
    clearInterval(refreshing)
    if(current()!==lastOrigin)clear()
    lastOrigin=current()
    modal('net19','Kết nối và bạn bè',
      '<div id="net19-main"><div class="net19-row"><span class="net19-server">'+esc(current()||'Chưa chọn máy chủ')+'</span>'+btn('refresh','Làm mới')+(getRoom()?btn('qr','Mã QR'):'')+'</div>'+
      '<div id="net19-status" role="status"></div><div id="net19-invitation"></div><section id="net19-profile"></section><section id="net19-servers"></section></div>')
    bind(by('main'),action)
    showProfile();showServers();showInvite()
    if(current())action('refresh')
  }
  function invite(){
    const room=getRoom()
    if(!room)return panel()
    const actual=endpoint()
    const localHost=local(actual?.hostname)
    const list=[...new Set([...(localHost?addresses:[]),...(actual?[actual.origin]:[])])]
      .map(value=>baseAddress(value,room.mode))
      .filter(u=>u&&!local(u.hostname)&&u.hostname!=='0.0.0.0'&&u.hostname!=='judgement.invalid'&&(!localHost||privateIP(u.hostname)))
    if(!list.length){toast('Máy chủ chưa có địa chỉ mạng để chia sẻ. Hãy bật Wi-Fi rồi mở lại máy chủ.');return}
    modal('net19','Mời vào phòng '+esc(room.code),
      '<div id="net19-qr"><canvas id="net19-canvas" aria-label="Mã QR vào phòng"></canvas><div><h3>'+esc(room.mode==='lan'?'Cùng mạng Wi-Fi':'Máy chủ Online')+'</h3>'+
      '<p>'+(room.mode==='lan'?'Dùng điện thoại cùng Wi-Fi quét mã, rồi bấm Tham gia.':'Quét mã bằng camera điện thoại. Chọn phe rồi nhấn Vào phòng.')+(room.locked?' Gửi mật khẩu riêng.':'')+'</p>'+
      (list.length>1?'<label>Địa chỉ của máy chủ<select id="net19-host">'+list.map((u,i)=>'<option value="'+i+'">'+esc(u.host)+'</option>').join('')+'</select></label>':'')+
      '<input id="net19-link" readonly aria-label="Liên kết phòng"><div class="net19-row">'+btn('copy','Sao chép')+btn('friends','Bạn bè')+'</div></div></div>')
    function draw(){
      const url=inviteLink(list[Number(by('host')?.value||0)].origin,room.mode,room.code)
      by('link').value=url
      const matrix=qrMatrix(url),canvas=by('canvas'),scale=8
      canvas.width=canvas.height=(matrix.length+8)*scale
      const ctx=canvas.getContext('2d')
      ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.fillStyle='#07101a'
      matrix.forEach((row,y)=>row.forEach((on,x)=>{if(on)ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale)}))
    }
    if(by('host'))by('host').onchange=draw
    bind(by('qr'),async op=>{
      if(op==='friends')return panel()
      if(op==='copy'){
        const field=by('link')
        field.focus();field.select()
        try{await navigator.clipboard.writeText(field.value);toast('Đã sao chép liên kết.')}
        catch{toast('Đã chọn liên kết. Dùng lệnh Sao chép của thiết bị.')}
      }
    })
    draw()
  }
  function receive(m){
    if(m.type==='offline'){clear();showProfile();showServers();showInvite();return false}
    if(m.type==='list'){
      if(current()!==lastOrigin)clear()
      lastOrigin=current()
      addresses=Array.isArray(m.addresses)?m.addresses:[]
      rooms=(m.rooms||[]).filter(r=>validCode(r.code)&&['online','lan'].includes(r.mode))
      showServers()
      return false
    }
    if(m.type!=='net19')return false
    if(m.op==='profile'){
      seen=true;account=m.account;secure=m.secure;available=m.available
      showProfile()
      if(by('main')&&!getRoom()){
        post('discover')
        clearInterval(refreshing)
        refreshing=setInterval(()=>{
          if(!by('main')||getRoom()||current()!==lastOrigin)return clearInterval(refreshing)
          post('discover')
        },6500)
      }
    }
    if(m.op==='servers'){
      enabled=m.enabled
      servers=(m.servers||[]).filter(x=>{const u=baseAddress(x);return u&&x===u.origin&&privateIP(u.hostname)})
      showServers()
    }
    if(m.op==='invitation'&&validCode(m.code)){
      pendingInvite=m
      showInvite()
      announce(m.from+' mời vào phòng '+m.code+'. Xem mục Bạn bè.')
    }
    announce(m.message)
    return true
  }
  function start(){
    const details=parseInvite(location.href)
    if(!details){
      if(new URL(location.href).searchParams.get('mode')!=='lan')return false
      setEndpoint(location.origin,'lan','')
      connect({type:'list'})
      return true
    }
    // Stay on the origin opened by the user. Room passwords are entered manually.
    fill(details.endpoint,details.mode,details.code,false)
    try{history.replaceState(null,'',location.pathname)}catch{}
    return true
  }
  return {start,panel,invite,receive,renderOnline,joinOnline,dispose:clear}
}
