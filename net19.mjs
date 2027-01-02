/** V16 accounts are optional and scoped to one server. No account secrets
 * live in the lobby, public directory, snapshots or reconnect messages. */
import {scrypt,randomBytes,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {homedir} from 'node:os'
import {resolve,dirname,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {readFileSync,writeFileSync,renameSync,mkdirSync,realpathSync} from 'node:fs'
import {browseLAN,localAddress} from './net19lan.mjs'

const derive=promisify(scrypt)
const publicDir=realpathSync(fileURLToPath(new URL('./public',import.meta.url)))
const accountKey=value=>typeof value==='string'&&/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(value)?value.toLowerCase():null
const loopback=ip=>['::1','127.0.0.1','::ffff:127.0.0.1'].includes(ip)
const hostLocal=host=>/^(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]+)?$/i.test(host||'')
const say=(ws,data)=>{if(ws.readyState===1)ws.send(JSON.stringify({type:'net19',...data}))}
const fail=(ws,message)=>say(ws,{op:'error',message})
const MAX_FRIENDS=64
function save(file,accounts) {
  if(!file)return
  mkdirSync(dirname(file),{recursive:true,mode:0o700})
  const dest=resolve(realpathSync(dirname(file)))
  if((dest+sep).toLowerCase().startsWith((publicDir+sep).toLowerCase()))throw Error('Account storage is private')
  const scratch=file+'.'+randomBytes(12).toString('hex')+'.tmp'
  writeFileSync(scratch,JSON.stringify({schema:1,accounts:[...accounts]}),{mode:0o600,flag:'wx',flush:true})
  renameSync(scratch,file)
}
function load(file) {
  if(!file)return new Map()
  try {
    const data=JSON.parse(readFileSync(file,'utf8'))
    if(data.schema!==1||!Array.isArray(data.accounts))throw Error('Invalid data')
    return new Map(data.accounts)
  } catch(e){
    if(e.code==='ENOENT')return new Map()
    // Preserve an unreadable data file. Public play still works.
    console.warn('Account storage unavailable. Check permissions and format.')
    return null
  }
}
function permitted(req,proxy) {
  const headers=req.headers||{}
  if(req.socket.encrypted)return true
  if(!loopback(req.socket.remoteAddress))return false
  if(proxy&&headers['x-forwarded-proto']==='https')return true
  if(!hostLocal(headers.host)||headers['x-forwarded-for']||headers['x-forwarded-proto'])return false
  if(!headers.origin)return true
  try{return hostLocal(new URL(headers.origin).host)}catch{return false}
}

export function createNetwork({options={},getRooms,rank}={}) {
  const file=options.accountFile===false?null:resolve(options.accountFile||process.env.JUDGEMENT_ACCOUNTS||resolve(homedir(),'.judgement-v19','users.json'))
  const proxy=options.trustTlsProxy??process.env.TRUST_TLS_PROXY==='1'
  const mode=options.mode||process.env.GAME_MODE||'both'
  let users,lan,closed=false,activeKdf=0
  const peers=new Map(),limits=new Map()
  function allowed(peer,key,limit,ms) {
    const id=peer.ip+'/'+key
    let gate=limits.get(id)
    const now=Date.now()
    if(!gate||gate.until<=now){
      if(limits.size>=2048)for(const [k,v] of limits)if(v.until<=now)limits.delete(k)
      if(limits.size>=2048&&!gate)return false
      limits.set(id,gate={until:now+ms,count:0})
    }
    return ++gate.count<=limit
  }
  function sessions(key) {
    return [...peers].filter(([,p])=>p.user===key).map(([ws])=>ws)
  }
  function profile(ws,message) {
    const p=peers.get(ws)
    if(!p)return
    const a=users?.get(p.user)
    const list=a?{
      name:a.name,
      friends:a.friends.map(id=>({name:users.get(id).name,online:!!sessions(id).length})),
      pending:a.pending.map(id=>users.get(id).name)
    }:null
    say(ws,{op:'profile',account:list,secure:p.secure,available:users!==null,message,...(p.key50?{rankKey:p.key50,claimed50:!!p.claimed50}:{})})
  }
  function changed(user){
    const a=users?.get(user)
    if(!a)return
    for(const id of a.friends)for(const ws of sessions(id))profile(ws)
  }
  function commit(...rows) {
    const next=new Map(users)
    for(const row of rows)next.set(accountKey(row.name),row)
    save(file,next)
    users=next
  }
  async function auth(ws,p,m) {
    if(!p.secure)return fail(ws,'Tài khoản chỉ dùng qua HTTPS hoặc trên máy chủ cục bộ.')
    if(p.user||p.busy)return fail(ws,'Đã đăng nhập hoặc đang xác thực.')
    const id=accountKey(m.name)
    if(!id||typeof m.password!=='string'||m.password.length<10||m.password.length>128)return fail(ws,'Tên 3–20 ký tự, bắt đầu bằng chữ cái. Mật khẩu 10–128 ký tự.')
    if(activeKdf>=2||!allowed(p,'auth',12,60000))return fail(ws,'Có nhiều yêu cầu xác thực. Vui lòng thử lại sau.')
    const register=m.op==='register'
    const a=users.get(id)
    if(register&&users.size>=5000)return fail(ws,'Máy chủ đã đủ tài khoản.')
    if(register&&a)return fail(ws,'Tên này đã được sử dụng.')
    const salt=a?.salt||randomBytes(16).toString('hex')
    p.busy=true
    activeKdf++
    try {
      const result=await derive(m.password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
      if(closed||peers.get(ws)!==p||ws.readyState!==1)return
      if(register){
        if(users.has(id))return fail(ws,'Tên này đã được sử dụng.')
        commit({name:m.name,salt,hash:result.toString('hex'),friends:[],pending:[]})
      }else if(!a||!timingSafeEqual(result,Buffer.from(a.hash,'hex'))){
        return fail(ws,'Sai tên đăng nhập hoặc mật khẩu.')
      }
      if(m.rank50===true&&rank){
        p.key50=rank.login(users.get(id),m.guest50,register)
        p.claimed50=register&&!!m.guest50
      }
      p.user=id
      profile(ws,register?'Đã tạo tài khoản.':'Đã đăng nhập.')
      changed(id)
    } finally {activeKdf--;p.busy=false}
  }
  function processMessage(ws,m) {
    const p=peers.get(ws)
    if(!p||closed)return
    if(m.op==='discover'){
      const visible=p.lan&&!!lan?.available()
      say(ws,{op:'servers',enabled:visible,servers:visible?lan.servers():[]})
      return
    }
    if(users===undefined)users=load(file)
    if(m.op==='profile')return profile(ws)
    if(!users)return fail(ws,'Không đọc được dữ liệu tài khoản.')
    if(m.op==='login'||m.op==='register'){
      auth(ws,p,m).catch(()=>fail(ws,'Chưa thể xác thực hoặc lưu tài khoản.'))
      return
    }
    const user=p.user,a=users.get(user)
    if(!a)return fail(ws,'Hãy đăng nhập trước.')
    if(m.op==='logout'){
      if(p.key50){rank?.revoke(p.key50);p.key50=null}
      p.user=null
      profile(ws,'Đã đăng xuất.')
      changed(user)
      return
    }
    const id=accountKey(m.name),b=users.get(id)
    if(!b||id===user)return fail(ws,'Không tìm thấy người chơi phù hợp.')
    const online=sessions(id)
    let message
    switch(m.op){
      case 'invite': {
        const r=ws.slot?.r
        if(!r||r.state||!a.friends.includes(id))return fail(ws,'Bạn cần ở phòng chờ và đã kết bạn.')
        if(!online.length)return fail(ws,'Bạn bè đang ngoại tuyến.')
        if(!allowed(p,'invite',8,30000))return fail(ws,'Vui lòng đợi trước khi mời tiếp.')
        for(const other of online)say(other,{op:'invitation',from:a.name,code:r.code,mode:r.mode,locked:!!r.lock})
        return profile(ws,'Đã mời '+b.name+'.')
      }
      case 'request':
        if(!allowed(p,'friends',16,60000))return fail(ws,'Đã đạt giới hạn yêu cầu kết bạn.')
        if(a.friends.includes(id)||a.pending.includes(id)||b.pending.includes(user))return fail(ws,'Hai bạn đã kết bạn hoặc đang chờ xác nhận.')
        if(b.pending.length>=32||a.friends.length>=MAX_FRIENDS||b.friends.length>=MAX_FRIENDS)return fail(ws,'Danh sách đã đầy.')
        commit({...b,pending:[...b.pending,user]})
        message='Đã gửi lời mời kết bạn.'
        break
      case 'accept':
        if(!a.pending.includes(id))return fail(ws,'Lời mời không còn hiệu lực.')
        if(a.friends.length>=MAX_FRIENDS||b.friends.length>=MAX_FRIENDS)return fail(ws,'Danh sách bạn đã đầy.')
        commit({...a,pending:a.pending.filter(k=>k!==id),friends:[...a.friends,id]},{...b,friends:[...b.friends,user]})
        message='Đã kết bạn với '+b.name+'.'
        break
      case 'decline':
        if(!a.pending.includes(id))return fail(ws,'Lời mời không còn hiệu lực.')
        commit({...a,pending:a.pending.filter(k=>k!==id)})
        message='Đã từ chối lời mời.'
        break
      case 'remove':
        if(!a.friends.includes(id))return fail(ws,'Người chơi không có trong danh sách.')
        commit({...a,friends:a.friends.filter(k=>k!==id)},{...b,friends:b.friends.filter(k=>k!==user)})
        message='Đã xóa khỏi danh sách bạn.'
        break
      default:return fail(ws,'Thao tác không hợp lệ.')
    }
    for(const client of sessions(user))profile(client,client===ws?message:undefined)
    for(const client of online)profile(client,m.op==='request'?a.name+' muốn kết bạn.':undefined)
  }
  return {
    rankFriends(name){if(users===undefined)users=load(file);return users?.get(accountKey(name))?.friends?.map(id=>users.get(id)?.name).filter(Boolean)||[]},
    attach(ws,req) {
      const ip=req.socket.remoteAddress||''
      const local=loopback(ip)
      const forwarded=proxy&&local&&req.headers['x-forwarded-proto']==='https'
      const client=forwarded?String(req.headers['x-forwarded-for']||ip).split(',').at(-1).trim():ip
      peers.set(ws,{secure:permitted(req,proxy),ip:client,user:null,launcher:local&&!forwarded&&hostLocal(req.headers.host),lan:!forwarded&&(local||localAddress(ip.replace(/^::ffff:/,'')))})
      ws.once('close',()=>{
        const user=peers.get(ws)?.user
        peers.delete(ws)
        changed(user)
      })
    },
    handle(ws,m) {
      if(m?.type!=='net19')return false
      try {processMessage(ws,m)}catch{fail(ws,'Không thể lưu thay đổi.')}
      return true
    },
    listen(address) {
      lan?.close()
      lan=undefined
      if(mode!=='online'&&options.discovery!==false&&process.env.JUDGEMENT_MDNS!=='0'&&address&&
        (address.address==='0.0.0.0'||localAddress(address.address)))lan=browseLAN(address,getRooms)
    },
    changed(){lan?.changed()},
    directory(ws){
      const visible=peers.get(ws)?.launcher&&!!lan?.available()
      return {discovery:!!visible,nearby:visible?lan.rooms():[]}
    },
    close() {
      closed=true
      peers.clear()
      limits.clear()
      lan?.close()
    }
  }
}
