// One private SQLite ledger per rank authority. Nothing in this file is served as a static asset.
import {DatabaseSync} from 'node:sqlite'
import {randomBytes,createHash} from 'node:crypto'
import {resolve,dirname,sep} from 'node:path'
import {mkdirSync,realpathSync} from 'node:fs'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {validate50,verify50} from './rankProof50.mjs'
import {mastery50,season50,fresh50,roll50,apply50,describe50,equip50,board50} from './public/honors50.js'

const hash=x=>createHash('sha256').update(x).digest('hex')
const token=()=>randomBytes(32).toString('hex')
const lifetime=7*86400000
const kinds=new Set(['rank','1','2','3','5','kills','medals','hero','friends'])
const gameRoot=realpathSync(fileURLToPath(new URL('./public',import.meta.url)))
function fail(status,message){throw Object.assign(new Error(message),{status})}
function require50(condition){if(!condition)fail(422,'Dữ liệu trận đấu không hợp lệ.')}
function openFile(file){
 if(file===':memory:')return new DatabaseSync(file)
 file=resolve(file)
 mkdirSync(dirname(file),{recursive:true,mode:0o700})
 if((realpathSync(dirname(file))+sep).toLowerCase().startsWith((gameRoot+sep).toLowerCase()))throw Error('Rank storage must be private')
 return new DatabaseSync(file)
}
const cleanName=name=>String(name||'').replace(/[^\p{L}\p{M}\p{N}_ .-]/gu,'').trim().slice(0,18)||'Người chơi'
const matchKey=(cfg,slot,pick)=>JSON.stringify([cfg.mode,cfg.rules,cfg.size,cfg.seed,cfg.fog,
 cfg.slots.map(p=>[p.id,p.team,p.bot,p.level,p.hero,p.name]),slot,pick])
export function createRank50(options={}){
 const now=options.rankClock||Date.now
 const file=options.rankFile??(options.accountFile===false?':memory:':process.env.JUDGEMENT_RANK_FILE||(options.accountFile?options.accountFile+'.sqlite':resolve(homedir(),'.judgement-v19','rank50.sqlite')))
 const url=options.rankURL??process.env.JUDGEMENT_RANK_URL??''
 const central=url?new URL(url).origin:''
 if(central&&!central.startsWith('https://')&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(central))throw Error('JUDGEMENT_RANK_URL requires HTTPS')
 let db
 const query=(sql,...args)=>db.prepare(sql).get(...args)
 const exec=(sql,...args)=>db.prepare(sql).run(...args)
 function init(){
  if(db)return
  db=openFile(file)
  db.exec(`PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;
   CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY,name TEXT UNIQUE COLLATE NOCASE,member TEXT UNIQUE,data TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,id TEXT NOT NULL,until INTEGER NOT NULL);
   CREATE TABLE IF NOT EXISTS tickets(id TEXT PRIMARY KEY,player TEXT NOT NULL,match TEXT NOT NULL,signature TEXT NOT NULL,started INTEGER NOT NULL,receipt TEXT, UNIQUE(player,match));
   CREATE INDEX IF NOT EXISTS rank_expiry ON tickets(started);
   CREATE INDEX IF NOT EXISTS rank_sessions ON sessions(until);`)
 }
 function tx(fn){
  db.exec('BEGIN IMMEDIATE')
  try{const v=fn();db.exec('COMMIT');return v}catch(e){db.exec('ROLLBACK');throw e}
 }
 function actor(key){
  if(!/^[a-f0-9]{64}$/.test(key||''))return
  return query('SELECT p.* FROM sessions s JOIN players p ON p.id=s.id WHERE s.key=? AND s.until>?',hash(key),now())
 }
 function save(id,p){exec('UPDATE players SET name=?,data=? WHERE id=?',p.name,JSON.stringify(p),id)}
 function session(id,guest){
  const key=token()
  exec('INSERT INTO sessions VALUES(?,?,?)',hash(key),id,now()+(guest?3650:30)*86400000)
  return key
 }
 function newPlayer(name,member=null){
  const id=token()
  exec('INSERT INTO players VALUES(?,?,?,?)',id,name,member,JSON.stringify(fresh50(name,now())))
  return id
 }
 function login(account,guestKey,register){
  init()
  return tx(()=>{
   const member=hash(account.name.toLowerCase()+'|'+account.salt)
   const guest=register&&actor(guestKey)
   let id=query('SELECT id FROM players WHERE member=?',member)?.id
   if(!id&&guest&&!guest.member){
    const p=JSON.parse(guest.data)
    id=guest.id;p.name=account.name
    save(id,p)
    exec('UPDATE players SET member=? WHERE id=?',member,id)
    exec('DELETE FROM sessions WHERE id=?',id)
   }
   if(!id)id=newPlayer(account.name,member)
   return session(id,false)
  })
 }
 function revoke(key){if(db&&key)exec('DELETE FROM sessions WHERE key=?',hash(key))}
 function readAll(){return db.prepare('SELECT data FROM players').all().map(x=>JSON.parse(x.data))}
 function rotate(){
  const time=now(),season=season50(time).id
  if(!query("SELECT 1 FROM players WHERE json_extract(data,'$.season')<>? LIMIT 1",season))return
  tx(()=>{
   const all=readAll().filter(p=>p.season!==season)
   const places=new Map(board50(all,{kind:'rank',me:'',friends:[]}).rows.map(r=>[r.name,r.rank]))
   for(const p of all){
    const updated=roll50(p,time,places.get(p.name)||null)
    exec('UPDATE players SET data=? WHERE name=?',JSON.stringify(updated),p.name)
   }
  })
 }
 const limits=new Map()
 function rate(ip,op,max){
  const t=now(),key=ip+'|'+op
  if(limits.size>4096)for(const [k,g] of limits)if(t>=g.until)limits.delete(k)
  if(limits.size>8192)fail(429,'Máy chủ đang bận.')
  let g=limits.get(key)
  if(!g||g.until<=t)limits.set(key,g={count:0,until:t+60000})
  if(++g.count>max)fail(429,'Vui lòng thử lại sau một phút.')
 }
 // The room server resolves identity locally. Only the public badge is
 // sent to peers. A different LAN server never receives rank credentials.
 function identify(key){
  if(!key||central)return
  init()
  const user=actor(key)
  if(!user)return
  rotate()
  const p=JSON.parse(query('SELECT data FROM players WHERE id=?',user.id).data)
  const title=describe50(p).titles.find(t=>t.id===p.title&&t.id!=='default')?.name||''
  const cache=new Map()
  return {id:user.id,points:p.points,badge(hero){
   const xp=p.byHero[hero]?.xp||0
   if(!xp&&!title&&p.frame==='default')return
   if(!cache.has(hero)){
    const grade=mastery50(xp).index
    const place=p.byHero[hero]?.games>=10?board50(readAll(),{kind:'hero',heroId:hero,me:p.name}).mine?.rank:0
    cache.set(hero,{title,frame:p.frame,grade,xp,place:place||0})
   }
   return cache.get(hero)
  }}
 }
 const rooms=new Map()
 function attach(match,participants){
  const seats=new Map()
  for(const {rankIdentity,team,id,observer,pick50} of participants){
   if(rankIdentity)seats.set(rankIdentity.id,{team,id:observer?-1:id,pick:observer?pick50:null,points:rankIdentity.points})
  }
  const average=t=>{
   const values=[...seats.values()].filter(s=>s.team===t)
   return values.length?values.reduce((n,s)=>n+s.points,0)/values.length:null
  }
  const a=average(0),b=average(1)
  for(const s of seats.values())if(a!=null&&b!=null)s.gap=s.team===0?b-a:a-b
  rooms.set(match,seats)
 }
 const inflight=new Map()
 async function dispatch(op,key,data,ip){
  if(op==='config')return {url:central,version:50}
  init()
  if(op==='guest'){
   rate(ip,'guest',40)
   return tx(()=>{
    const name=cleanName(data.name)+' #'+randomBytes(4).toString('hex').toUpperCase()
    const key=session(newPlayer(name),true)
    return {key,name}
   })
  }
  const user=actor(key)
  if(!user)fail(401,'Phiên xếp hạng đã hết hạn. Hãy đăng nhập lại.')
  const {id,name}=user
  if(op==='logout'){revoke(key);return {ok:true}}
  if(op==='start'){
   rate(ip,op,100)
   require50(Object.keys(data).every(k=>['proof','match'].includes(k))&&data.proof?.ticks===0&&data.proof?.orders?.length===0)
   validate50(data.proof)
   const {config,slot,pick}=data.proof
   const seat=rooms.get(data.match)?.get(id)
   if(seat&&(seat.id!==slot||seat.pick!==pick))fail(409,'Vị trí hoặc phe dự đoán không khớp với phòng.')
   const signature=hash(matchKey(config,slot,pick))
   require50(/^[a-zA-Z0-9_-]{8,90}$/.test(data.match))
   const match=config.mode==='solo'?'solo-'+config.seed:data.match
   const prev=query('SELECT * FROM tickets WHERE player=? AND match=?',id,match)
   if(prev){
    if(prev.signature!==signature)fail(409,'Không thể thay đổi phe hoặc đội hình đã chốt.')
    return {ticket:prev.id,started:prev.started}
   }
   exec('DELETE FROM tickets WHERE started<? AND receipt IS NULL',now()-lifetime)
   exec('DELETE FROM sessions WHERE until<?',now())
   const ticket=token(),started=now()
   exec('INSERT INTO tickets VALUES(?,?,?,?,?,NULL)',ticket,id,match,signature,started)
   return {ticket,started}
  }
  if(op==='finish'){
   require50(typeof data.ticket==='string'&&Object.keys(data).every(k=>k==='ticket'||k==='proof'))
   const ticket=query('SELECT * FROM tickets WHERE id=? AND player=?',data.ticket,id)
   if(!ticket)fail(404,'Không tìm thấy vé trận.')
   if(ticket.receipt)return {...JSON.parse(ticket.receipt),duplicate:true}
   if(ticket.started<now()-lifetime)fail(410,'Vé trận đã quá 7 ngày.')
   validate50(data.proof)
   const {config,slot,pick,ticks}=data.proof
   require50(hash(matchKey(config,slot,pick))===ticket.signature)
   if(!ticks)fail(422,'Trận chưa diễn ra.')
   if(ticks*50>now()-ticket.started+30000)fail(425,'Chờ máy chủ đối chiếu thời gian trận.')
   if(inflight.has(ticket.id))return inflight.get(ticket.id)
   rate(ip,'verify',32)
   const seat=rooms.get(ticket.match)?.get(id)
   const job=verify50(data.proof).then(result=>{
    if(seat&&seat.id===slot&&seat.team===result.team&&Number.isFinite(seat.gap))result.ratingGap=seat.gap
    if(!db)fail(503,'Máy chủ đang khởi động lại.')
    rotate()
    return tx(()=>{
     const row=query('SELECT * FROM players WHERE id=?',id)
     const prev=query('SELECT receipt FROM tickets WHERE id=?',ticket.id)
     if(prev?.receipt)return {...JSON.parse(prev.receipt),duplicate:true}
     if(!prev||!row)fail(410,'Vé trận đã hết hạn.')
     const current=JSON.parse(row.data),before=describe50(current)
     const applied=apply50(current,result,now())
     require50(applied?.profile)
     const {profile,delta,xp,unlocked}=applied
     const after=describe50(profile)
     const receipt={match:ticket.match,win:result.win,delta,xp,unlocked,points:profile.points,tier:after.tier.label,
       games:profile.games,promoted:after.tier.index>before.tier.index,name:row.name,botPick:result.botPick}
     save(id,profile)
     exec('UPDATE tickets SET receipt=? WHERE id=?',JSON.stringify(receipt),ticket.id)
     return receipt
    })
   }).finally(()=>inflight.delete(ticket.id))
   inflight.set(ticket.id,job)
   return job
  }
  rotate()
  const p=JSON.parse(query('SELECT data FROM players WHERE id=?',id).data)
  const describe=p=>({...describe50(p),guest:!user.member,linked:!!user.member})
  if(op==='profile')return describe(p)
  if(op==='equip'){
   const updated=equip50(p,data)
   if(!updated)fail(422,'Trang bị chưa mở khóa.')
   save(id,updated)
   return describe(updated)
  }
  if(op==='board'){
   require50(kinds.has(data.kind))
   const friends=user.member?options.rankFriends?.(name)??[]:[]
   return board50(readAll(),{kind:data.kind,heroId:data.heroId,me:name,friends})
  }
  fail(404,'Không có chức năng này.')
 }
 async function handle(req,res){
  const send=(status,value)=>{
   if(res.destroyed)return
   res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'})
   res.end(JSON.stringify(value))
  }
  try{
   const op=req.url.slice('/rank50/'.length)
   const origin=req.headers.origin
   if(origin&&/^https?:\/\//.test(origin)){
    // All writes require a bearer token, never ambient cookies. Only the
    // public game API accepts cross-origin clients (LAN hosts and localhost).
    res.setHeader('Access-Control-Allow-Origin',origin)
    res.setHeader('Vary','Origin')
    res.setHeader('Access-Control-Allow-Headers','content-type,authorization')
    res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS')
   }
   if(req.method==='OPTIONS'){res.writeHead(204);res.end();return}
   const remote=req.socket.remoteAddress||'unknown'
   const proxy=options.trustTlsProxy??process.env.TRUST_TLS_PROXY==='1'
   const ip=proxy&&['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote)&&req.headers['x-forwarded-proto']==='https'
    ?String(req.headers['x-forwarded-for']||remote).split(',').at(-1).trim():remote
   rate(ip,'http',1500)
   if(op==='config'&&req.method==='GET')return send(200,{url:central,version:50})
   if(req.method!=='POST'||!/^application\/json\b/.test(req.headers['content-type']||''))fail(415,'Cần gửi JSON.')
   const max=op==='finish'?8*1024*1024+1024:16384
   if(+req.headers['content-length']>max)fail(413,'Bản ghi quá lớn.')
   const parts=[]
   let n=0
   for await (const chunk of req){
    n+=chunk.length
    if(n>max)fail(413,'Bản ghi quá lớn.')
    parts.push(chunk)
   }
   const body=JSON.parse(Buffer.concat(parts).toString())
   require50(body&&typeof body==='object'&&!Array.isArray(body))
   const key=req.headers.authorization?.match(/^Bearer ([0-9a-f]{64})$/)?.[1]
   send(200,await dispatch(op,key,body,ip))
  }catch(e){
   if(e.code==='RANK_INVALID'||e.code==='RANK_BUSY')return send(e.code==='RANK_BUSY'?503:422,{message:e.message})
   if(e.status)return send(e.status,{message:e.message})
   if(e instanceof SyntaxError)return send(400,{message:'Dữ liệu không hợp lệ.'})
   console.error('Rank service',e.code||e.name)
   send(503,{message:'Chưa kết nối được máy chủ xếp hạng.'})
  }
 }
 return {handle,login,revoke,identify,attach,detach:match=>rooms.delete(match),close(){rooms.clear();db?.close();db=null}}
}
