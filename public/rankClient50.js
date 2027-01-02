import {openFame50} from './fame50.js'
import {mastery50} from './honors50.js'
import {esc} from './ui.js'

// Credentials are scoped to one authority. A LAN room never receives the
// rank token for a different server. Authoritative results only come from HTTP.
const local='dday50:'
const mem=new Map()
function get(k,d=null){
 try{return JSON.parse(localStorage.getItem(local+k)??'null')??mem.get(k)??d}catch{return mem.get(k)??d}
}
function set(k,v){
 mem.set(k,v)
 try{if(v==null)localStorage.removeItem(local+k);else localStorage.setItem(local+k,JSON.stringify(v));return true}catch{return false}
}
const unrated=s=>!s||!['classic','fast','random','mid','survival','botbattle'].includes(s.rules)||
 ['watchClassic40','freeCast','test','testing','testMode','cheat','cheats','debug','training','practice','custom','sandbox','dummy','replay','playback','spectator'].some(k=>s[k])||s.units?.some(h=>h.dummy)
const hex=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
const prod='https://dday-web.onrender.com'
const normalize=s=>{
 const u=new URL(s.replace(/^ws/,'http'))
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Địa chỉ máy chủ không hợp lệ.')
 return u.origin
}
export function rankClient50({modal,close,toast,name}){
 const fixed=location.hostname==='dday-web.007love4939.workers.dev'||location.hostname==='judgement.invalid'||!location.host
 const origin=fixed?prod:location.origin
 let base=get('host',origin),config=null,auth=null,active=null,last=null
 const syncs=new Map()
 let identitySocket,localBadge
 function connectedTo(url){try{return normalize(url)===base}catch{return false}}
 function link(m,url){
  if(!connectedTo(url)||m.op!=='profile'||!m.rankKey||!m.account)return
  const prev=identity()
  if(prev?.guest){
   if(m.claimed50)set('outbox',get('outbox',[]).map(v=>v.host===base&&v.owner===prev.name?{...v,owner:m.account.name}:v))
   else set('previous:'+base,prev)
  }
  set('user:'+base,{name:m.account.name,key:m.rankKey,guest:false})
 }
 async function identify(ws){
  if(ws===identitySocket||!ws)return
  identitySocket=ws
  try{
   await ready()
   if(!connectedTo(ws.url))return
   const u=await user()
   if(ws===identitySocket&&ws.readyState===WebSocket.OPEN&&connectedTo(ws.url))ws.send(JSON.stringify({type:'identity50',key:u.key}))
  }catch{}
 }
 async function badge(item){
  try{
   const {slot,config}=item.proof
   if(slot<0)return
   const id=config.slots.find(s=>s.id===slot)?.hero,p=await api.profile()
   const xp=p.byHero[id]?.xp||0
   const title=p.titles.find(t=>t.id===p.title&&t.id!=='default')?.name||''
   const place=p.byHero[id]?.games>=10?(await api.board('hero',id)).mine?.rank:0
   if(active===item&&(xp||title||p.frame!=='default'))localBadge={title,frame:p.frame,xp,grade:mastery50(xp).index,place:place||0}
  }catch{}
 }
 const identity=()=>get('user:'+base)
 const pending=()=>get('outbox',[]).filter(p=>(!p.host||p.host===base)&&(!p.owner||p.owner===identity()?.name))
 const ready=()=>config??=(async()=>{
  if(!fixed&&!get('host')){
   try{
    const r=await fetch('/rank50/config',{signal:AbortSignal.timeout(4500)})
    const info=await r.json()
    if(info.url)base=normalize(info.url)
   }catch{}
  }
  return base
 })()
 async function post(op,data={},key,host=base){
  let r,v
  try{
   r=await fetch(host+'/rank50/'+op,{method:'POST',credentials:'omit',redirect:'error',
    headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},
    body:JSON.stringify(data),signal:AbortSignal.timeout(op==='finish'?170000:15000)})
   v=await r.json()
  }catch{throw Error('Không kết nối được máy chủ xếp hạng.')}
  if(r.status===401&&key&&get('user:'+host)?.key===key){
   const old=get('user:'+host)
   if(old.guest)set('user:'+host,null)
   else set('user:'+host,{...old,expired:true})
  }
  if(!r.ok)throw Object.assign(Error(v.message||'Không thể đồng bộ xếp hạng.'),{status:r.status})
  return v
 }
 async function user(){
  await ready()
  if(identity())return identity()
  if(!auth){
   const host=base
   auth=post('guest',{name:name()},null,host).then(v=>{
    const account={...v,guest:true}
    if(!get('user:'+host))set('user:'+host,account)
    return get('user:'+host)
   }).finally(()=>auth=null)
  }
  return auth
 }
 const extended=p=>({...p,pending:pending().length,server:new URL(base).host})
 const api={
  async profile(){const u=await user();return extended(await post('profile',{},u.key))},
  async board(kind,heroId){const u=await user();return post('board',{kind,heroId},u.key)},
  async equip(data){const u=await user();return extended(await post('equip',data,u.key))},
  account
 }
 function open(tab='rank'){
  openFame50({modal,close,toast,api,tab})
  void flush()
 }
 function authenticate(op,login,password){
  const host=base,guest=identity()
  return new Promise((resolve,reject)=>{
   const ws=new WebSocket(host.replace(/^http/,'ws')+'/ws')
   const timer=setTimeout(()=>end('Máy chủ không trả lời.'),20000)
   function end(err,v){clearTimeout(timer);ws.onclose=null;ws.close();if(err)reject(Error(err));else resolve(v)}
   ws.onclose=()=>end('Kết nối bị ngắt.')
   ws.onopen=()=>ws.send(JSON.stringify({type:'net19',op,name:login,password,rank50:true,
    guest50:op==='register'&&guest?.guest?guest.key:undefined}))
   ws.onmessage=e=>{
    const m=JSON.parse(e.data)
    if(m.type!=='net19')return
    if(m.op==='error')return end(m.message)
    if(m.op!=='profile'||!m.account)return
    if(!m.rankKey)return end('Máy chủ chưa hỗ trợ tài khoản V50.')
    const u={name:m.account.name,key:m.rankKey,guest:false}
    if(op==='register'&&guest?.guest){
     set('outbox',get('outbox',[]).map(p=>p.host===host&&p.owner===guest.name?{...p,owner:u.name}:p))
    }else if(guest?.guest)set('previous:'+host,guest)
    set('user:'+host,u)
    end(null,u)
   }
  })
 }
 async function account(){
  await ready()
  const u=identity(),linked=u&&!u.guest&&!u.expired,count=pending().length
  const secure=base.startsWith('https://')||['localhost','127.0.0.1','[::1]'].includes(new URL(base).hostname)
  modal('rankAccount50','Tài khoản xếp hạng',
   '<div class="rankForm50"><b>'+esc(u?.name||'Chưa kết nối')+'</b><small>'+esc(base)+' · '+count+' trận chờ</small>'+
   (linked?'<p>Đã liên kết với tài khoản Online. Đăng nhập cùng tài khoản trên thiết bị khác để dùng chung điểm.</p><button data-rankop="logout">Đăng xuất</button>':
    secure?'<p>Đăng ký mới để giữ tiến độ khách trên máy này. Đăng nhập sẽ mở hồ sơ đã có của tài khoản.</p><label>Tài khoản Online<input id="r50name" autocomplete="username" placeholder="3–20 ký tự, bắt đầu bằng chữ cái"></label><label>Mật khẩu<input id="r50pass" type="password" autocomplete="current-password" placeholder="10–128 ký tự"></label><div class="pair"><button data-rankop="login">Đăng nhập</button><button data-rankop="register">Đăng ký</button></div>':
    '<p>Đăng nhập cần HTTPS hoặc localhost. Bạn vẫn có thể chơi với hồ sơ khách.</p>')+
   '<details><summary>Máy chủ xếp hạng</summary><p>Chọn cùng một máy chủ cho Solo, LAN và Online. Mỗi máy chủ lưu hồ sơ riêng.</p><input id="r50host" aria-label="Máy chủ" value="'+esc(base)+'"><button data-rankop="host">Kết nối</button></details>'+
   '<p>Đủ 10 trận để vào bảng mùa. Solo, LAN và Online đều được tính. Bot đấu Bot chỉ tính dự đoán trước trận. Luyện tập, Tùy chỉnh, Xem bot thử nghiệm và phát lại không nhận điểm, thành tích hay XP.</p>'+
   '<div role="status" id="r50status"></div><div class="pair"><button data-rankop="flush">Đồng bộ</button><button class="cta" data-rankop="back">Vinh danh</button></div></div>')
  const root=document.querySelector('.rankForm50')
  const status=root.querySelector('#r50status')
  root.onclick=async e=>{
   const op=e.target.closest('[data-rankop]')?.dataset.rankop
   if(!op||root.inert)return
   if(op==='back')return open()
   root.inert=true
   status.textContent='Đang kết nối…'
   try{
    if(op==='host'){
     const host=normalize(root.querySelector('#r50host').value.trim())
     if(host!==origin&&!host.startsWith('https://')&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))throw Error('Dùng HTTPS cho máy chủ từ xa.')
     if((await post('config',{},null,host)).version!==50)throw Error('Cần máy chủ phiên bản V50.')
     base=host;set('host',host)
    }else if(op==='logout'){
     if(count)throw Error('Còn trận đang chờ. Hãy đồng bộ trước khi đăng xuất.')
     await post('logout',{},u.key).catch(e=>{if(e.status!==401)throw e})
     set('user:'+base,get('previous:'+base));set('previous:'+base,null)
    }else if(op==='flush'){
     await flush()
     if(pending().length)throw Error(last||'Chưa đồng bộ xong. Game sẽ tự thử lại.')
    }else{
     await authenticate(op,root.querySelector('#r50name').value.trim(),root.querySelector('#r50pass').value)
    }
    if(root.isConnected)open()
   }catch(e){status.textContent=e.message}finally{root.inert=false}
  }
 }
 function begin(proof,match=hex(),resume){
  if(active?.match===match)return active
  localBadge=null
  const item=active={proof,match,host:resume?.host,owner:resume?.owner,ticket:resume?.ticket}
  void badge(item)
  item.opened=start(item).catch(e=>{item.error=e.message})
  return item
 }
 async function start(item){
  await ready()
  item.host??=base
  item.owner??=identity()?.name
  const u=await user()
  if(item.host&&item.host!==base||item.owner&&item.owner!==u.name)throw Error('Hãy dùng đúng hồ sơ và máy chủ khi bắt đầu trận.')
  item.host=base;item.owner=u.name
  if(item.ticket)return
  const proof={...item.proof,ticks:0,orders:[]}
  const info=await post('start',{match:item.match,proof},u.key)
  item.ticket=info.ticket
 }
 function display(item,message){
  const el=document.querySelector('#rankReceipt50')
  item.message=message
  const current=el&&el.dataset.match===item.match
  if(current){
   el.textContent=message
   el.toggleAttribute('data-earned',!!item.earned)
  }
 }
 function store(item,remove=false){
  const queue=get('outbox',[]).filter(v=>v.match!==item.match||v.host!==item.host||v.owner!==item.owner)
  if(!remove)queue.push({proof:item.proof,match:item.match,host:item.host,owner:item.owner,ticket:item.ticket})
  return set('outbox',queue)
 }
 async function submit(item){
  if(syncs.has(item.match))return syncs.get(item.match)
  const job=(async()=>{
   try{
    await item.opened
    if(!item.ticket)await start(item)
    const u=identity()
    if(!u||base!==item.host||u.name!==item.owner)throw Error('Hãy đăng nhập lại hồ sơ đã chơi.')
    if(!store(item))toast('Bộ nhớ đầy. Hãy giữ game mở để đồng bộ.')
    display(item,'Đang xác minh kết quả…')
    const r=await post('finish',{proof:item.proof,ticket:item.ticket},u.key)
    store(item,true)
    const txt=(r.botPick?(r.win?'Dự đoán đúng · ':'Dự đoán sai · '):'')+(r.delta>0?'+':'')+r.delta+' điểm · '+r.tier+' '+r.points+
     (r.xp?' · +'+r.xp+' XP':'')+(r.unlocked?.length?' · '+r.unlocked.join(', '):'')+(r.promoted?' · Lên hạng!':'')
    item.earned=true
    display(item,txt)
    toast(txt)
    last=''
   }catch(e){
    last=e.message
    const final=[404,409,410,413,422].includes(e.status)
    store(item,final)
    display(item,final?'Không tính điểm · '+e.message:'Chờ đồng bộ · '+e.message)
   }
  })().finally(()=>syncs.delete(item.match))
  syncs.set(item.match,job)
  return job
 }
 async function flush(){
  const queue=get('outbox',[])
  if(!queue.length)return
  await ready()
  for(const p of queue){
   if(p.host&&p.host!==base||p.owner&&p.owner!==identity()?.name)continue
   await submit(p)
  }
 }
 window.addEventListener('online',flush)
 setInterval(flush,60000)
 void flush()
 return {
  open,account,api,identify,link,
  get badge(){return localBadge},
  enrich(msg,url){
   if(msg.type!=='net19'||!connectedTo(url))return msg
   if(!['login','register','logout'].includes(msg.op))return msg
   const u=identity()
   if(msg.op==='logout'){
    if(u&&!u.guest&&!pending().length){
     set('user:'+base,get('previous:'+base));set('previous:'+base,null)
     void post('logout',{},u.key).catch(()=>{})
    }
    return msg
   }
   return {...msg,rank50:true,guest50:msg.op==='register'&&u?.guest?u.key:undefined}
  },
  solo(config,slot,pick){
   active=null;localBadge=null
   if(!unrated(config))begin({config,slot:config.rules==='botbattle'?-1:slot,pick:config.rules==='botbattle'?pick:null,orders:[],ticks:0})
  },
  network(m){
   if(m.type==='start50'){
    if(unrated(m.proof?.config)){active=null;localBadge=null;return}
    begin(m.proof,m.match)
   }
   if(m.type==='finish50'&&active?.match===m.match){
    active.proof.ticks=m.ticks
    active.proof.orders=m.orders
    active.done=true
    void submit(active)
   }
  },
  tick(){if(active)active.proof.ticks++},
  order(action,slot){if(active)active.proof.orders.push([active.proof.ticks,slot,structuredClone(action)])},
  reset(){active=null;identitySocket=null;localBadge=null},
  snapshot(){if(active){const {proof,match,host,owner,ticket}=active;return {proof,match,host,owner,ticket}}},
  resume(data,s){
   active=null;localBadge=null
   if(data&&!unrated(s)&&data.proof?.config.seed===s.seed&&data.proof.config.rules===s.rules)begin(data.proof,data.match,data)
  },
  result(s,online){
   const el=document.createElement('div')
   el.id='rankReceipt50';el.setAttribute('role','status')
   const results=document.querySelector('#sc-results')
   if(results)results.querySelector('.sc-recap').after(el)
   else document.querySelector('#modal .scroll')?.prepend(el)
   if(unrated(s)||!active){el.textContent='Trận này không tính xếp hạng hoặc thành tích.';return}
   el.dataset.match=active.match
   display(active,active.message||'Đang xác minh kết quả…')
   if(!online&&!active.done){active.done=true;void submit(active)}
  }
 }
}
