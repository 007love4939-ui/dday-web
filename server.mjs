import { teamView } from './public/vision22.js'
import http from 'node:http'
import { createReadStream, realpathSync } from 'node:fs'
import { stat, realpath } from 'node:fs/promises'
import { dirname, extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomInt, randomBytes, createHmac, timingSafeEqual } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import { WebSocketServer, WebSocket } from 'ws'
import { BOUNDS } from './public/world.js'
import { MAX_HERO_LEVEL } from './public/heroStats19.js'
import { createNetwork } from './net19.mjs'
import { localAddress } from './net19lan.mjs'

const script = fileURLToPath(import.meta.url)
const base = realpathSync(resolve(dirname(script), 'public'))
const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp',
  '.gif':'image/gif', '.avif':'image/avif', '.svg':'image/svg+xml', '.ico':'image/x-icon',
  '.json':'application/json', '.glb':'model/gltf-binary', '.gltf':'model/gltf+json',
  '.wav':'audio/wav', '.ogg':'audio/ogg', '.mp3':'audio/mpeg', '.m4a':'audio/mp4',
  '.wasm':'application/wasm', '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf',
  '.webmanifest':'application/manifest+json', '.txt':'text/plain; charset=utf-8'
}
async function serve(req, res) {
  const finish = (status, text) => { res.statusCode = status; res.end(text) }
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  if (!['GET','HEAD'].includes(req.method)) return finish(405, 'Method not allowed')
  let url
  try { url = decodeURIComponent(req.url.split('?')[0]) }
  catch { return finish(400,'Bad URL') }
  if (url === '/health') {
    res.setHeader('Content-Type','application/json')
    res.setHeader('Cache-Control','no-store')
    return finish(200, JSON.stringify({ok:true,game:'Judgement',version:'0.24.0'}))
  }
  if (url === '/') url = '/index.html'
  if (!url.startsWith('/') || /[\\:\u0000-\u001f]/.test(url) ||
      url.slice(1).split('/').some(s => !s || s.startsWith('.') || /[. ]$/.test(s))) return finish(404,'Not found')
  try {
    const file = await realpath(resolve(base, url.slice(1)))
    if (!file.startsWith(base + sep)) return finish(404,'Not found')
    const info = await stat(file)
    if (!info.isFile()) return finish(404,'Not found')
    const etag = 'W/"' + info.size + '-' + Math.trunc(info.mtimeMs) + '"'
    res.setHeader('ETag', etag)
    res.setHeader('Cache-Control', url.startsWith('/assets/') ? 'public, max-age=300' : 'no-cache')
    if (req.headers['if-none-match'] === etag) return finish(304)
    res.setHeader('Content-Type', mime[extname(file).toLowerCase()] || 'application/octet-stream')
    res.setHeader('Content-Length', info.size)
    if (req.method === 'HEAD') return res.end()
    // Mobile media players probe a short byte range before streaming.
    let range
    if (extname(file).toLowerCase()==='.mp3') {
      res.setHeader('Accept-Ranges','bytes')
      const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
      if(m && !req.headers['if-range'] && (m[1]||m[2])){
        const start=m[1]?Number(m[1]):Math.max(0,info.size-Number(m[2]))
        const end=m[1]&&m[2]?Math.min(Number(m[2]),info.size-1):info.size-1
        if(start>end||start>=info.size){
          res.setHeader('Content-Range','bytes */'+info.size)
          res.setHeader('Content-Length',0)
          return finish(416)
        }
        res.statusCode=206
        res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+info.size)
        res.setHeader('Content-Length',end-start+1)
        range={start,end}
      }
    }
    const stream = createReadStream(file,range)
    res.once('close', () => stream.destroy())
    stream.on('error', () => res.destroy()).pipe(res)
  } catch { finish(404,'Not found') }
}

function addresses(port) {
  return Object.values(networkInterfaces()).flat().filter(ip => ip && !ip.internal &&
    localAddress(ip.address)).map(ip => 'http://' + ip.address + ':' + port).sort()
}
function validTeam(team) { return team === 0 || team === 1 }
function level(n) { return Number.isInteger(n) && n >= 0 && n <= 4 }
function validSeat(r, id) {
  return Number.isInteger(id) && id>=0 && id<10 && id%5<r.size
}
function customSettings(m) {
  if (m.rules !== 'custom') return {}
  const out = {}
  for (const [k,min,max,base] of [['gold',0,100000,600],['level',1,MAX_HERO_LEVEL,1],
    ['waveInterval',5,60,20],['cooldown',0,2,1],['speed',.5,2,1]]) {
    const n=m.settings?.[k] ?? base
    if (!Number.isFinite(n) || n<min || n>max) return
    out[k] = k==='speed'||k==='cooldown' ? n : Math.floor(n)
  }
  return out
}
function name(value) {
  return (typeof value === 'string' && value.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} _.-]/gu, '').trim().slice(0,22)) || 'Chiến binh'
}
const hardLimit = 2 * 1024 * 1024
const stateLimit = 128 * 1024
function send(ws, msg) {
  if (ws?.readyState !== WebSocket.OPEN) return
  if (ws.bufferedAmount > hardLimit) return ws.terminate()
  ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg))
}
function error(ws, message) { send(ws, {type:'error', message}) }
function plain(s) {
  return {id:s.id, team:s.team, hero:s.hero, name:s.name, level:s.level, bot:s.bot, ready:s.ready, connected:s.connected}
}
function parseAction(a) {
  if (!a || typeof a !== 'object') return
  const { type, target, x, y, index, order, item, expectedRank } = a
  const point = Number.isFinite(x) && Number.isFinite(y) && Math.abs(x) < 100000 && Math.abs(y) < 100000
  const skill = Number.isInteger(index) && index >= 0 && index <= 3
  switch (type) {
    case 'recall': case 'auto': case 'stop': return {type}
    case 'move': if (point) return {type,x,y}; break
    case 'attack':
      if (Number.isSafeInteger(target)) {
        if (a.only===undefined) return {type,target}
        if (a.only==='tower'||a.only==='creep') return {type,target,only:a.only}
      }
      break
    case 'cast':
      if (skill && (target == null || Number.isSafeInteger(target)) && (point || (x == null && y == null)))
        return {type,index,x,y,target}
      break
    case 'upgrade':
      if ((skill || index === 4) && (expectedRank === undefined || Number.isInteger(expectedRank)))
        return {type,index,expectedRank}
      break
    case 'use': case 'sell':
      if (Number.isInteger(index) && index>=0 && index<6 && (item===undefined || typeof item==='string' && item.length<=64))
        return {type,index,item}
      break
    case 'classicShop':
      if (a.op==='buy' && typeof item==='string' && item.length<=64) return {type,op:'buy',item}
      if (a.op==='transfer' && Number.isSafeInteger(target) && target>=0 && target<10 &&
          [a.gold,a.wood].every(n=>Number.isSafeInteger(n) && n>=0)) {
        return {type,op:'transfer',target,gold:a.gold,wood:a.wood}
      }
      break
    case 'craft': case 'buy': if (typeof item === 'string' && item.length <= 64) return {type,item}; break
    case 'order': if (['group','attack','defend','back','follow','push'].includes(order)) return {type,order}
  }
}

export function createServer(options = {}) {
  const rooms = new Map(), sessions = new Map(), key = randomBytes(32)
  const mode = options.mode || process.env.GAME_MODE || 'both'
  if (!['both','lan','online'].includes(mode)) throw Error('GAME_MODE must be both, lan or online')
  const grace = options.graceMs ?? 90000
  const heartbeatMs = options.heartbeatMs ?? 5000
  const staleMs = options.staleMs ?? 15000
  const server = http.createServer(serve)
  const network = createNetwork({options,getRooms:lanDirectory})
  const wss = new WebSocketServer({ noServer:true, maxPayload:4096,
    perMessageDeflate:{ threshold:1024, serverNoContextTakeover:true, zlibDeflateOptions:{level:2} } })
  const allowed = new Set(['http://127.0.0.1:18789', ...(process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)])
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/ws' || wss.clients.size >= 500) return socket.destroy()
    const origin = req.headers.origin
    if (origin && !allowed.has(origin)) {
      try {
        const from = new URL(origin)
        if (!['http:','https:'].includes(from.protocol) || from.host !== req.headers.host &&
          !['localhost','127.0.0.1','[::1]'].includes(from.hostname)) return socket.destroy()
      } catch { return socket.destroy() }
    }
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req))
  })
  let sim, heroes, loading, lan = []
  async function prepare() {
    if (!loading) loading = Promise.all([import('./public/sim.js'), import('./public/data.js')])
    const [engine, data] = await loading
    sim = engine
    heroes = [0,1].map(t => data.HEROES.filter(h => h.team === t).map(h => h.id))
  }
  function digest(value) { return createHmac('sha256', key).update(value).digest() }
  function available(r, team, hero, except) {
    return heroes[team].includes(hero) && !r.bans.includes(hero) &&
      ![...r.slots.values()].some(s=>s.id!==except && s.hero===hero)
  }
  function choose(r, team, id, except) {
    if (r.pickMode!=='random' && available(r,team,id,except)) return id
    const pool = heroes[team].filter(h=>available(r,team,h,except))
    return pool[randomInt(pool.length)]
  }
  function fighters(r) { return [...r.slots.values()].filter(s=>!s.observer).sort((a,b)=>a.id-b.id) }
  function captain(r,team) {
    return fighters(r).find(s=>s.team===team && !s.bot && s.connected)?.id ?? r.host
  }
  function communicate(s,m) {
    const r=s.r, ws=s.ws
    const teamOnly=m.channel==='team' || m.type==='pingMap'
    if (s.observer && teamOnly) return error(ws,'Khán giả chỉ có kênh chung.')
    const msg={type:m.type,from:s.id,name:s.name,team:s.team,channel:teamOnly?'team':'all'}
    const now=Date.now()
    if (m.type==='chat') {
      if (typeof m.text!=='string') return error(ws,'Tin nhắn không hợp lệ.')
      msg.text=m.text.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu,' ').replace(/\s+/gu,' ').trim().slice(0,180)
      if (!msg.text) return
      s.chatTimes=(s.chatTimes||[]).filter(t=>now-t<5000)
      if (s.chatTimes.length>=5) return error(ws,'Chờ vài giây trước khi gửi tiếp.')
      s.chatTimes.push(now)
    } else {
      const [l,b,right,top]=BOUNDS
      if (!r.state || r.state.winner!=null || !Number.isFinite(m.x) || !Number.isFinite(m.y) ||
          m.x<l || m.y<b || m.x>right || m.y>top) return error(ws,'Vị trí đánh dấu không hợp lệ.')
      if (s.pingAt>now) return
      s.pingAt=now+800
      Object.assign(msg,{x:Math.round(m.x),y:Math.round(m.y)})
    }
    for (const p of r.slots.values()) if (!teamOnly || p.team===s.team) send(p.ws,msg)
  }
  function summary(r) {
    const users = [...r.slots.values()].filter(p=>p.token)
    const capacity = r.rules==='botbattle'?16:r.size*2-r.lockedSeats.size-fighters(r).filter(p=>p.bot&&!p.token).length
    return {code:r.code, size:r.size, mode:r.mode, rules:r.rules, fog:r.fog, locked:!!r.lock,
      hostName:r.slots.get(r.host)?.name, players:users.length, capacity,
      freeTeams:r.rules==='botbattle'?[]:[0,1].filter(t=>free(r,t)!=null),
      playing:!!r.state, pickMode:r.pickMode}
  }
  function lanDirectory(){
    const result=[]
    for(const r of rooms.values()){
      if(r.mode!=='lan'||r.state?.winner!=null||!r.slots.get(r.host)?.connected)continue
      result.push(summary(r))
    }
    return result
  }
  function list(ws) {
    send(ws, {type:'list', rooms:[...rooms.values()].filter(r => (!r.state || r.rules==='botbattle' && r.state.winner==null) && r.slots.get(r.host)?.connected).map(summary),
      addresses:ws.local ? lan : [],
      ...(ws.local&&ws.lanMenu?{lanRooms:lanDirectory(),...network.directory(ws)}:{})})
  }
  let listTimer
  function notifyLists() {
    network.changed()
    // Merge simultaneous ready/pick changes. Explicit refreshes still reply immediately.
    if (listTimer) return
    listTimer = setTimeout(() => {
      listTimer = null
      for (const ws of wss.clients) if (!ws.slot && ws.bufferedAmount < stateLimit) list(ws)
    },40)
    listTimer.unref()
  }
  function roomUpdate(r) {
    const room = {...summary(r), slots:fighters(r).map(plain), host:r.host,
      observers:[...r.slots.values()].filter(s=>s.observer).map(plain), lockedSeats:[...r.lockedSeats],
      autoFill:r.autoFill, level:r.level, settings:r.settings, bans:r.bans, captains:[captain(r,0),captain(r,1)],
      swap:r.swap || null}
    for (const s of r.slots.values()) send(s.ws, {type:'room',room,slot:s.id})
    notifyLists()
  }
  function auth(s, ws) {
    if (s.ws && s.ws !== ws) {
      s.ws.slot = null
      send(s.ws,{type:'left',reason:'moved'})
      s.ws.close(4001, 'Session moved')
    }
    if (!s.token) {
      s.token = randomBytes(32).toString('base64url')
      sessions.set(s.token, s)
    }
    s.ws = ws
    ws.slot = s
    s.connected = true
    s.until = 0
    s.bot = false
    send(ws, {type:'session',token:s.token,slot:s.id,code:s.r.code,graceMs:grace})
  }
  function takeover(s, enabled, temporary=false) {
    if (!s.r.state || s.observer) return
    s.bot = enabled
    const hero = s.r.state.units.find(h => h.kind === 'hero' && h.slot === s.id)
    if (hero) {
      hero.bot = enabled
      hero.auto = false
      hero.temporaryBot = temporary
      hero.thinkAt = 0
      if (!enabled && s.r.state.winner == null) sim.command(s.r.state,s.id,{type:'stop'})
    }
  }
  function dispose(r) {
    rooms.delete(r.code)
    for (const s of r.slots.values()) {
      sessions.delete(s.token)
      if (s.ws) { s.ws.slot = null; send(s.ws,{type:'left'}) }
    }
    notifyLists()
  }
  function release(s, permanent) {
    const r = s.r
    if (s.ws) { s.ws.slot = null; s.ws = null }
    r.swap = null
    s.connected = false
    s.ready = false
    takeover(s, true, !permanent)
    if (permanent) {
      sessions.delete(s.token)
      s.token = null
      s.until = 0
      if (!r.state || s.observer) r.slots.delete(s.id)
    } else s.until = Date.now() + grace
    const users = [...r.slots.values()].filter(p => p.token)
    if (!users.length) return dispose(r)
    if (r.host === s.id) r.host = (users.find(p => p.connected) || users[0]).id
    roomUpdate(r)
  }
  function free(r, team) {
    for (let i=team*5; i<team*5+r.size; i++) if (!r.slots.has(i) && !r.lockedSeats.has(i)) return i
  }
  function bot(r, id, lv, hero) {
    const team = id < 5 ? 0 : 1
    const old=r.slots.get(id)
    const keep=r.pickMode==='random' && old && !r.bans.includes(old.hero)
    return {id,team,r,hero:keep ? old.hero : choose(r,team,hero,id),name:'Bot '+(id+1),level:lv,bot:true,ready:true,connected:true}
  }
  function enter(ws,m) {
    if (ws.slot) return error(ws,'Bạn đã ở trong một phòng.')
    if (m.type === 'resume') {
      const s = sessions.get(m.token)
      if (!s || s.until && Date.now() > s.until) return error(ws,'Phiên đã hết hạn.')
      auth(s,ws)
      if (!s.r.slots.get(s.r.host)?.connected) s.r.host = s.id
      takeover(s,false)
      roomUpdate(s.r)
      if (s.r.state) snapshot(s.r,s)
      return
    }
    let r
    const password = m.password ?? ''
    if (typeof password !== 'string' || password.length > 128) return error(ws,'Mật khẩu tối đa 128 ký tự.')
    if (m.team != null && !validTeam(m.team)) return error(ws,'Phe không hợp lệ.')
    if (m.type === 'create') {
      if (rooms.size >= 100) return error(ws,'Máy chủ đã đủ phòng.')
      if (![1,2,3,5].includes(m.size)) return error(ws,'Số người mỗi đội không hợp lệ.')
      const region = m.mode ?? 'lan'
      if (!['lan','online'].includes(region) || mode !== 'both' && mode !== region) return error(ws,'Máy chủ không hỗ trợ chế độ này.')
      let code
      do { code = randomBytes(3).toString('hex').toUpperCase() } while (rooms.has(code))
      const rules=m.rules??'classic', settings=customSettings(m)
      if (!['fast','classic','random','mid','botbattle','custom'].includes(rules) || !settings)
        return error(ws,'Luật hoặc thông số trận không hợp lệ.')
      const pickMode=rules==='random'?'random':m.pickMode??'free'
      if (!['random','draft','free'].includes(pickMode)) return error(ws,'Cách chọn tướng không hợp lệ.')
      r = {code, size:m.size, mode:region, rules, fog:m.fog===true, settings, pickMode, bans:[], lockedSeats:new Set(),
        autoFill:m.autoFill !== false, level:level(m.level) ? m.level : sim.DEFAULT_BOT_LEVEL, lock:password ? digest(password) : null,
        slots:new Map(), state:null, host:null}
    } else {
      if (ws.nextJoin > Date.now()) return error(ws,'Vui lòng chờ trước khi thử lại.')
      r = rooms.get(typeof m.code === 'string' ? m.code.trim().toUpperCase() : '')
      if (!r || m.mode!=null&&m.mode!==r.mode || r.state && (r.rules!=='botbattle' || r.state.winner!=null) || !r.slots.get(r.host)?.connected)
        return error(ws,'Phòng không tồn tại hoặc đã bắt đầu.')
      if (r.lock && !timingSafeEqual(r.lock, digest(password))) {
        if (++ws.bad >= 4) ws.nextJoin = Date.now() + 5000
        return error(ws,'Sai mật khẩu phòng.')
      }
    }
    // Observer ids never overlap the ten simulation slots.
    const observer = r.rules==='botbattle'
    const count = team => fighters(r).filter(p=>p.team===team).length
    let team = m.team ?? (count(0) <= count(1) ? 0 : 1)
    if (m.team==null && free(r,team)==null) team=1-team
    let id = free(r,team)
    if (observer) {
      team=null
      id=10
      while (r.slots.has(id)) id++
      if (id>=26) return error(ws,'Đã đủ 16 khán giả.')
      if (m.type==='create') for (const t of [0,1]) for (let i=t*5; i<t*5+r.size; i++) r.slots.set(i,bot(r,i,r.level))
    } else if (id === undefined) return error(ws,'Phe này đã đầy. Hãy chọn phe khác hoặc nhờ chủ phòng bỏ Bot.')
    const s = {r,id,team,observer,hero:observer?null:choose(r,team,m.hero),name:name(m.name),level:r.level,ready:observer}
    r.slots.set(id,s)
    if (r.host == null) { r.host = id; rooms.set(r.code,r) }
    auth(s,ws)
    roomUpdate(r)
    if (r.state) snapshot(r,s)
  }
  function swapSeats(r,a,b) {
    // Keep heroes on the side they belong to when teams change.
    if (a.team!==b.team) [a.hero,b.hero]=[b.hero,a.hero]
    ;[a.id,b.id]=[b.id,a.id]
    ;[a.team,b.team]=[b.team,a.team]
    if (r.host===a.id) r.host=b.id
    else if (r.host===b.id) r.host=a.id
    for (const p of [a,b]) {
      r.slots.set(p.id,p)
      if (p.bot) p.name='Bot '+(p.id+1)
      else {p.ready=false;send(p.ws,{type:'session',token:p.token,slot:p.id})}
    }
    r.swap=null
    roomUpdate(r)
  }
  function handle(ws,m) {
    if (network.handle(ws,m)) return
    if (m.type==='ping') {
      if (Number.isSafeInteger(m.at)) send(ws,{type:'pong',at:m.at})
      return
    }
    if (m.type === 'list') {
      ws.lanMenu=m.lan===true
      return list(ws)
    }
    if (['create','join','resume'].includes(m.type)) return enter(ws,m)
    const s = ws.slot
    if (!s) return m.type === 'leave' ? send(ws,{type:'left'}) : error(ws,'Bạn chưa tham gia phòng.')
    const r = s.r
    if (m.type === 'leave') { release(s,true); return send(ws,{type:'left'}) }
    if (m.type==='chat' || m.type==='pingMap') return communicate(s,m)
    if (m.type === 'action') {
      if (s.observer) return error(ws,'Khán giả không thể điều khiển Bot.')
      if (!r.state || r.state.winner != null) return error(ws,'Trận không hoạt động.')
      const action = parseAction(m.action)
      if (!action) return error(ws,'Lệnh không hợp lệ.')
      const msg = sim.command(r.state,s.id,action)
      if (msg) error(ws,msg)
      return
    }
    if (r.state) return error(ws,'Trận đã bắt đầu.')
    if (m.type==='swap') {
      const p=r.slots.get(m.slot)
      if (s.observer || !p || p.observer || p===s || !p.connected) return error(ws,'Không thể đổi chỗ này.')
      if (p.bot) return s.id===r.host ? swapSeats(r,s,p) : error(ws,'Chỉ chủ phòng được đổi chỗ với Bot.')
      if (r.swap) return error(ws,'Đã có đề nghị đổi chỗ.')
      r.swap={from:s.id,to:p.id,until:Date.now()+20000}
      return roomUpdate(r)
    }
    if (m.type==='swapReply') {
      const ask=r.swap
      if (!ask || ask.to!==s.id && ask.from!==s.id) return error(ws,'Không có đề nghị đổi chỗ.')
      if (m.accept===true && ask.to===s.id && ask.until>Date.now())
        return swapSeats(r,r.slots.get(ask.from),s)
      r.swap=null
      return roomUpdate(r)
    }
    if (m.type==='ban') {
      const team=heroes.findIndex(list=>list.includes(m.hero))
      if (r.pickMode!=='draft' || team<0 || captain(r,1-team)!==s.id)
        return error(ws,'Đội trưởng chỉ cấm tướng phe đối thủ.')
      if (r.bans.some(id=>heroes[team].includes(id))) return error(ws,'Đã cấm một tướng của phe này.')
      r.bans.push(m.hero)
      for (const p of fighters(r)) {
        if (p.hero===m.hero) p.hero=choose(r,p.team)
        if (!p.bot) p.ready=false
      }
      return roomUpdate(r)
    }
    if (m.type === 'change') {
      if (s.observer) return error(ws,'Khán giả không có vị trí điều khiển.')
      if (m.team != null && m.team !== s.team || m.slot!=null && s.id!==m.slot) {
        const nextTeam=m.team??(m.slot<5?0:1)
        if (!validTeam(nextTeam)) return error(ws,'Phe không hợp lệ.')
        const id = m.slot ?? free(r,nextTeam)
        if (!validSeat(r,id) || Math.floor(id/5)!==nextTeam || r.lockedSeats.has(id) || r.slots.has(id))
          return error(ws,'Vị trí đã bị khóa hoặc có người chơi.')
        r.swap=null
        r.slots.delete(s.id)
        if (r.host === s.id) r.host = id
        if (s.team!==nextTeam) s.hero=choose(r,nextTeam,m.hero)
        s.id = id; s.team = nextTeam; s.ready = false
        r.slots.set(id,s)
        send(ws,{type:'session',token:s.token,slot:id})
      } else if (m.hero != null && m.hero !== s.hero) {
        if (r.pickMode==='random' || !available(r,s.team,m.hero,s.id))
          return error(ws,'Tướng bị cấm, đã được chọn hoặc không thuộc phe này.')
        s.hero = m.hero; s.ready = false
      }
      if (typeof m.ready === 'boolean') s.ready = m.ready
      return roomUpdate(r)
    }
    if (s.id !== r.host) return error(ws,'Chỉ chủ phòng có quyền này.')
    if (m.type==='lock') {
      const id=m.slot
      if (!validSeat(r,id) || r.slots.has(id) || typeof m.locked!=='boolean') return error(ws,'Chỉ khóa được ô trống.')
      if (m.locked) r.lockedSeats.add(id)
      else r.lockedSeats.delete(id)
      return roomUpdate(r)
    }
    if (m.type === 'bot') {
      const id = m.slot
      if (!validSeat(r,id) || r.lockedSeats.has(id) ||
        !(m.level === -1 || level(m.level))) return error(ws,'Ô hoặc độ khó Bot không hợp lệ.')
      if (m.hero!=null && (r.pickMode==='random' || !available(r,id<5?0:1,m.hero,id)))
        return error(ws,'Không thể chọn tướng này cho Bot.')
      const old = r.slots.get(id)
      if (old && !old.bot) return error(ws,'Ô này đã có người chơi.')
      if (m.level === -1) r.slots.delete(id)
      else r.slots.set(id,bot(r,id,m.level,m.hero || old?.hero))
      return roomUpdate(r)
    }
    if (m.type !== 'start') return error(ws,'Yêu cầu không hợp lệ.')
    if (r.pickMode==='draft' && r.bans.length<2) return error(ws,'Hãy cấm một tướng của mỗi phe.')
    const active=[0,1].map(t=>r.size-[...r.lockedSeats].filter(id=>Math.floor(id/5)===t).length)
    if (active[0]!==active[1] || ![1,2,3,5].includes(active[0]))
      return error(ws,'Mở số ô bằng nhau ở hai phe, mỗi bên 1, 2, 3 hoặc 5 ô.')
    if (fighters(r).some(p => p !== s && !p.bot && (!p.connected || !p.ready)))
      return error(ws,'Hãy chờ mọi người sẵn sàng.')
    if (!r.autoFill && fighters(r).length !== 2*active[0]) return error(ws,'Hãy điền đủ hai đội hoặc thêm Bot.')
    for (const t of [0,1]) for (let i=0;i<r.size;i++) {
      const id = i + t*5
      if (!r.slots.has(id) && !r.lockedSeats.has(id)) r.slots.set(id,bot(r,id,r.level))
    }
    r.swap=null
    if (r.pickMode==='random') for (const p of fighters(r)) p.hero=choose(r,p.team,undefined,p.id)
    r.state = sim.createGame({size:active[0], rules:r.rules, settings:r.settings, slots:fighters(r).map(plain),
      fog:r.fog,seed:randomInt(1,0x7fffffff)})
    r.next = performance.now() + 50
    r.frame = 0
    r.tick = 0
    roomUpdate(r)
    snapshot(r)
  }
  function viewForSeat(r,s) {
    return s.observer ? r.state : teamView(r.state,s.team)
  }
  function snapshot(r,seat=null) {
    // Complete frames are independent. A slow peer skips obsolete frames and
    // receives the next current one. Never skip the final or handback frame.
    const packets = new Map()
    const mandatory = seat!=null || r.state.winner!=null || !r.tick
    for (const s of seat ? [seat] : r.slots.values()) {
      const ws=s.ws
      if (ws?.readyState !== WebSocket.OPEN) continue
      if (ws.bufferedAmount > hardLimit) { ws.terminate(); continue }
      if (!mandatory && (ws.sendingState || ws.bufferedAmount >= stateLimit)) continue
      const key=s.observer ? 'observer' : s.team
      if (!packets.has(key)) {
        packets.set(key,JSON.stringify({type:'state',tick:r.tick,state:viewForSeat(r,s)}))
      }
      ws.sendingState=true
      ws.send(packets.get(key), err=>{
        ws.sendingState=false
        if (err && ws.readyState===WebSocket.OPEN) ws.terminate()
      })
    }
  }
  wss.on('connection', (ws,req) => {
    const remote = (req.socket.remoteAddress || '').replace(/^::ffff:/,'')
    ws.local = mode !== 'online' && !req.headers['x-forwarded-for'] &&
      /^(?:127\.|::1$|10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)/.test(remote)
    network.attach(ws,req)
    ws.bad = 0
    ws.lastHeard = performance.now()
    ws.on('pong', () => ws.lastHeard = performance.now())
    ws.on('error', () => ws.terminate())
    ws.on('close', () => { if (ws.slot) release(ws.slot,false) })
    let start = Date.now(), count = 0, slow = 0
    ws.on('message', (raw,binary) => {
      if (binary || ws.readyState !== WebSocket.OPEN) return
      const now = Date.now()
      if (now - start >= 1000) { count = 0; slow = 0; start = now }
      if (++count > 100) { ws.close(1008, 'Rate limit'); return }
      let msg
      try {msg = JSON.parse(raw.toString())} catch {return error(ws,'JSON không hợp lệ.')}
      if (!msg || typeof msg.type !== 'string') return error(ws,'Thiếu loại yêu cầu.')
      ws.lastHeard = performance.now()
      if (msg.type !== 'action' && ++slow > 24) return error(ws,'Vui lòng thao tác chậm lại.')
      try { handle(ws,msg) } catch (err) { console.error('Room error',err); error(ws,'Không thể xử lý yêu cầu.') }
    })
    list(ws)
  })
  const tick = setInterval(() => {
    const t = performance.now()
    for (const r of rooms.values()) {
      if (!r.state || r.state.winner != null || t < r.next) continue
      try {
        // Advance fixed 50ms steps; one late frame never causes an unlimited catch-up burst.
        let due = 0
        while (r.next <= t && r.state.winner == null && due < 5) {
          sim.step(r.state,0.05)
          r.next += 50
          due++
        }
        if (r.next < t - 250) r.next = t+50
        r.frame += due
        r.tick += due
        if (r.frame >= 2 || r.state.winner != null) { r.frame %= 2; snapshot(r) }
        if (r.state.winner != null) {r.end = Date.now();notifyLists()}
      } catch (e) {
        console.error('Simulation error',e)
        for (const s of r.slots.values()) error(s.ws,'Trận bị dừng do lỗi máy chủ.')
        dispose(r)
      }
    }
  },20)
  const cleanup = setInterval(() => {
    const now = Date.now()
    for (const r of rooms.values()) {
      if (r.end && now - r.end >= 180000) { dispose(r); continue }
      if (r.swap && now>=r.swap.until) {r.swap=null;roomUpdate(r)}
      for (const s of r.slots.values()) if (s.until && s.until <= now) release(s,true)
    }
  },1000)
  let refreshLanAt=0
  const ping = setInterval(() => {
    const now=performance.now()
    for (const ws of wss.clients) {
      if (ws.readyState !== WebSocket.OPEN) continue
      if (now-ws.lastHeard>=staleMs || ws.bufferedAmount>hardLimit) ws.terminate()
      else ws.ping()
    }
    // Laptops can open the game offline and switch Wi-Fi later. Refresh QR
    // addresses and mDNS memberships only when the set of LAN addresses changes.
    if (mode==='online' || now<refreshLanAt) return
    refreshLanAt=now+10000
    const bound=server.address()
    if (!bound || bound.address!=='0.0.0.0') return
    const current=addresses(bound.port)
    if (lan.join(',')===current.join(',')) return
    lan=current
    network.listen(bound)
    for (const ws of wss.clients) if (ws.local) list(ws)
  },heartbeatMs)
  for (const timer of [tick,cleanup,ping]) timer.unref()
  return {
    server, httpServer:server, wsServer:wss,
    async listen(port = Number(options.port ?? process.env.PORT ?? 1999),host = options.host || process.env.HOST || '0.0.0.0') {
      await prepare()
      return new Promise((resolve,reject) => {
        server.once('error',reject)
        server.listen(port,host,() => {
          server.off('error',reject)
          const address = server.address()
          lan = host==='127.0.0.1' || host==='::1' ? [] : addresses(address.port)
          network.listen(address)
          resolve(address)
        })
      })
    },
    async close() {
      for (const timer of [tick,cleanup,ping]) clearInterval(timer)
      clearTimeout(listTimer)
      for (const ws of wss.clients) { ws.slot = null; ws.terminate() }
      network.close()
      wss.close()
      rooms.clear(); sessions.clear()
      await new Promise(resolve => {server.close(resolve); server.closeAllConnections()})
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === script) {
  const app = createServer()
  const {address,port} = await app.listen()
  console.log('Judgement • http://' + (address === '0.0.0.0' ? '127.0.0.1' : address) + ':' + port)
  if (address === '0.0.0.0') for (const url of addresses(port)) console.log('LAN • ' + url)
  let ending = false
  const shutdown = () => {
    if (ending) return
    ending = true
    app.close().then(() => process.exit(0))
  }
  if (process.env.JUDGEMENT_DESKTOP === '1') process.stdin.once('end',shutdown).resume()
  process.once('SIGINT',shutdown)
  process.once('SIGTERM',shutdown)
}
