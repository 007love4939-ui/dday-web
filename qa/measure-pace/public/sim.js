// JDay 19.9b battlefield. All state that affects the next tick survives JSON.
// No client clocks, DOM, network, or per-frame renderer state are used here.
import { HEROES, ITEMS } from './data.js'
import { BASES, LANES, TOWERS, BOUNDS, walkable } from './world.js'
import { think } from './bot.js'
import { findPath } from './nav.js'

import { prepareHeroes,initStats,levelStats,afterSpell,abilityTick,passiveHit,defendHit,incoming,clearAbilities } from './abilities.js'
import { prepareItems,transact,gearTick,gearHit } from './equipment.js'
import { initEvents,eventTick,eventDeath } from './events19.js'

prepareHeroes(HEROES)
prepareItems(ITEMS)
export const MODES = ['classic','fast','mid','random','training','botbattle','custom','survival']
const heroes = new Map(HEROES.map(h => [h.id, h]))
const [xmin, ymin, xmax, ymax] = BOUNDS
const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
const round = n => Math.round(n * 100) / 100
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2
const pair = ([x, y]) => ({ x, y })
const base = BASES.map(pair)
const heroOf = (s, id) => s.units.find(u => u.kind === 'hero' && u.slot === id)
const byId = (s, id) => s.units.find(u => u.id === id)
const structure = u => u.kind === 'tower' || u.kind === 'base'
const valid = p => Number.isFinite(p.x) && Number.isFinite(p.y) &&
  p.x >= xmin && p.x <= xmax && p.y >= ymin && p.y <= ymax
const open = (x, y) => x >= xmin && x <= xmax && y >= ymin && y <= ymax && walkable(x, y)
const directions = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)])
const paths = LANES.map(path => [path.map(pair).concat(base[1]), path.map(pair).reverse().concat(base[0])])
const orders = new Map(Object.entries({
  group: 'Tập trung', attack: 'Tấn công', defend: 'Phòng thủ',
  back: 'Rút lui', follow: 'Theo tôi', push: 'Đẩy đường'
}))

// Snap targets just outside a bridge or on a cliff to the nearest playable point.
function snap(x, y, radius = 320) {
  if (open(x, y)) return { x, y }
  for (let r = 24; r <= radius; r += 24) {
    for (const [dx, dy] of directions) {
      const a = round(x + r * dx), b = round(y + r * dy)
      if (open(a, b)) return { x: a, y: b }
    }
  }
  return null
}
function home(h) {
  const p = base[h.team]
  return snap(p.x + (h.team ? -1 : 1) * 380, p.y + [0, 194, -194, 380, -380][h.slot % 5], 800) || paths[1][h.team][0]
}
function emit(s, kind, u, text = '', from = null, extra = {}) {
  const e = { id: ++s.eventId, t: s.time, kind, x: u.x, y: u.y, team: u.team, text, ...extra }
  if (from?.weapon) e.weapon = from.weapon
  if (from) { e.fromX = from.x; e.fromY = from.y }
  s.events.push(e)
  if (s.events.length > 24) s.events.shift()
}
function make(s, kind, team, code, p, lane, hp, damage, range, speed, armor) {
  const u = {
    id: ++s.uid, kind, team, code, x: p.x, y: p.y, lane, hp, maxHp: hp,
    damage, range, speed, armor, anim: 'stand', facing: team ? 3.142 : 0,
    target: 0, attackAt: 0, scanAt: 0
  }
  s.units.push(u)
  return u
}
function spawnHero(s, slot, index) {
  const team = slot.team
  let data = heroes.get(slot.hero)
  if (!data || data.team !== team) {
    const pool = HEROES.filter(d => d.team === team)
    data = pool[(s.seed + index) % pool.length]
  }
  const lane = s.lanes.length === 3 ? [1, 0, 2, 1, 2][index] : s.lanes[index % s.lanes.length]
  const h = make(s, 'hero', team, data.id, home({team, slot: slot.id}), lane,
    data.hp, data.damage, data.range, data.speed, data.armor ?? (data.role === 'tank' ? 6 : 3))
  Object.assign(h, {
    slot: slot.id, name: String(slot.name || data.name).slice(0, 30),
    bot: !!slot.bot, auto: false, difficulty: clamp(Math.trunc(Number(slot.level) || 0), 0, 4),
    level: 1, xp: 0, nextXp: 180, kills: 0, deaths: 0, respawn: 0, farm: 0,
    maxMp: data.mp || 380, mp: data.mp || 380, gold: 600, wood: 2,
    items: [], cd: [0, 0, 0, 0], skillLevels: [1, 1, 1, 0], points: 0,
    mode: 'guard', recall: 0, stun: 0, slow: 0, shield: 0, buff: 0, aura: 0,
    thinkAt: 0.1 + (slot.id % 5) * 0.027, castAt: 0,
    damageDone:0, healingDone:0, assists:0, towers:0, earned:0,
    weapon: data.role==='archer'?'bow': data.range>300?'magic':data.role==='tank'?'hammer':'blade'
  })
  initStats(h,data)
  if(s.rules==='custom') {
    h.gold=s.settings.gold
    while(h.level<s.settings.level) reward(s,h,h.nextXp)
    for(const i of [3,0,1,2])while(h.points&&!upgrade(h,i)) {}
  }
  if(s.rules==='botbattle')h.bot=true
  if(s.rules==='training'){
    h.bot=false
    h.dummy=!!slot.bot
    practiceReset(s,h)
  }
}
export function createGame(config = {}) {
  const rules=MODES.includes(config.rules)?config.rules:'classic'
  const size = rules==='training'?1:[1, 2, 3, 5].includes(config.size) ? config.size : 1
  const fast = config.rules === 'fast'
  const lanes = ['mid','training'].includes(rules)||fast && size === 1 ? [1] : fast && size === 2 ? [0, 2] : [0, 1, 2]
  const input=rules==='custom'?config.settings||{}:{}
  const get=(key,min,max,def)=>Number.isFinite(input[key])?clamp(input[key],min,max):def
  const settings={speed:get('speed',.5,2,1),level:Math.floor(get('level',1,100,1)),gold:Math.floor(get('gold',0,100000,600)),cooldown:get('cooldown',0,2,1),waveInterval:get('waveInterval',5,60,20)}
  const s = {
    rules,settings,size, seed: config.seed >>> 0, time: 0, winner: null,
    score: [0, 0], lanes, units: [], events: [], uid: 0, eventId: 0, orders: [null, null],
    // Count60 starts the classic 20 s spawner at t=55, first regular tick at t=60.
    wave: 0, nextWave: fast ? 4 : 15, nextRegular: fast ? 12 : 60,
    nextIncome: 1, special: 0, phase: 0, bounty: 1
  }
  const scale = (fast ? 0.72 : 1) * (1 + (size - 1) * 0.12)
  for (const t of [0, 1]) {
    make(s, 'base', t, t ? 'unp2' : 'hcas', base[t], 1, Math.round(5100 * scale), 92, 780, 0, 8)
  }
  for (const t of TOWERS) {
    if (lanes.includes(t.lane)) make(s, 'tower', t.team, t.code, t, t.lane,
      Math.round(2050 * scale), 86, 720, 0, 5)
  }
  const counts = [0, 0]
  for (const slot of config.slots || []) {
    if (!Number.isInteger(slot?.id) || ![0, 1].includes(slot.team) || slot.id < 0 ||
        Math.floor(slot.id / 5) !== slot.team || counts[slot.team] >= size || heroOf(s, slot.id)) continue
    spawnHero(s, slot, counts[slot.team]++)
  }
  s.events.length=0
  if(rules==='training'){
    s.units=s.units.filter(u=>u.kind==='hero')
    s.nextWave=0
  }else initEvents(s,apiFor(s))
  return s
}

function practiceReset(s,h){
  Object.assign(h,{x:h.team?265:-265,y:-1952,hp:h.maxHp,mp:h.maxMp,respawn:0,stun:0,slow:0,anim:'stand',castAt:0,auto:false,gold:99999,wood:9999})
  h.cd.fill(0)
  resetAim(h,h.dummy?'stop':'guard')
}
function practice(s,h,a){
  if (s.rules!=='training'||h.dummy) return 'Chỉ dùng trong Luyện tập'
  if(a.option==='reset'){
    for(const u of s.units) if(u.kind==='hero')practiceReset(s,u)
    s.units=s.units.filter(u=>u.kind==='hero')
  }else if(a.option==='level'){
    const goal=Math.min(100,h.level+5)
    while(h.hp>0&&h.level<goal)reward(s,h,h.nextXp)
  }else if(a.option==='unlimited'){
    s.freeCast=!s.freeCast
    if(s.freeCast){h.cd.fill(0);h.mp=h.maxMp}
  }else if(a.option==='dummy'){
    const enemy=s.units.find(u=>u.dummy)
    if(enemy){practiceReset(s,enemy);Object.assign(enemy,snap(h.x+(h.team?-1:1)*280,h.y)||{x:h.x,y:h.y})}
  }else return 'Tùy chọn không hợp lệ'
}

const bindings=new WeakMap()
function apiFor(s){
  let api=bindings.get(s)
  if(api)return api
  api={
    damage:(from,target,amount)=>hurt(s,from,target,amount,true),
    emit:(...a)=>emit(s,...a),
    create:(...a)=>make(s,...a),
    wave:(...a)=>newWave(s,...a),
    snap,
    heal:(from,target,amount)=>{
      if(!target||target.hp<=0||!Number.isFinite(amount))return 0
      const n=clamp(Math.round(amount),0,target.maxHp-target.hp)
      target.hp+=n
      if(n>0){
        if(from?.kind==='hero')from.healingDone+=n
        emit(s,'heal',target,'+'+n,from,{element:'holy'})
      }
      return n
    },
    summon:(h,code,seconds=20,scale=0.5)=>{
      const p=snap(h.x,h.y+120)||h
      const unit=make(s,'creep',h.team,code||h.code,p,h.lane,Math.round(h.maxHp*scale),Math.round(h.damage*scale),h.range,h.speed,1)
      unit.owner=h.id
      unit.expires=s.time+seconds
      advance(unit,h.lane)
      return unit
    }
  }
  bindings.set(s,api)
  return api
}

function resetAim(u, mode = 'guard') {
  u.target = 0
  u.mode = mode
  u.recall = 0
  u.scanAt = 0
  delete u.route
  delete u.goal
}
function upgrade(h, i) {
  if (!Number.isInteger(i) || i < 0 || i > 3) return 'Kỹ năng không hợp lệ'
  const rank = h.skillLevels[i]
  if (rank >= (i === 3 ? 3 : 4)) return 'Đã đạt cấp tối đa'
  const need = i === 3 ? 6 + rank * 5 : 1 + rank * 2
  if (h.level < need) return 'Cần tướng cấp ' + need
  if (!h.points) return 'Chưa có điểm kỹ năng'
  h.points--
  h.skillLevels[i]++
}
// The caller chooses the acting slot. Network data can never replace that identity.
export function command(s, slotId, action) {
  if (s.winner !== null) return 'Trận đã kết thúc'
  const h = heroOf(s, slotId)
  if (!h || h.bot || !action || typeof action !== 'object') return 'Lệnh không hợp lệ'
  return issue(s, h, action, false)
}
function issue(s, h, a, ai) {
  switch (a.type) {
    case 'training': return practice(s,h,a)
    case 'buy': case 'sell': case 'craft': case 'use': return transact(s,h,a,apiFor(s))
    case 'upgrade': return upgrade(h, a.index)
    case 'order':
      if (!orders.has(a.order)) return 'Chiến thuật không hợp lệ'
      s.orders[h.team] = { order: a.order, slot: h.slot, until: s.time + 18 }
      emit(s, 'msg', h, h.name + ' • ' + orders.get(a.order))
      return
    case 'auto':
      h.auto = !h.auto
      h.thinkAt = 0
      resetAim(h)
      return
  }
  if (h.hp <= 0) return 'Chờ hồi sinh'
  switch (a.type) {
    case 'move': {
      if (!valid(a)) return 'Ngoài bản đồ'
      const goal = snap(a.x, a.y)
      if (!goal) return 'Vị trí không thể đến'
      resetAim(h, 'move')
      h.goal = goal
      break
    }
    case 'attack': {
      const u = byId(s, a.target)
      if (!u || u.invulnerable || u.team === h.team || u.hp <= 0) return 'Hãy chọn một kẻ địch'
      resetAim(h, 'attack')
      h.target = u.id
      break
    }
    case 'stop': resetAim(h, 'stop'); break
    case 'recall':
      if (h.stun > 0) return 'Đang bị choáng'
      if (h.recall > 0) return 'Đang biến về'
      resetAim(h, 'recall')
      h.recall = 3
      break
    case 'cast': return cast(s, h, a)
    default: return 'Lệnh không hợp lệ'
  }
  if (!ai) h.auto = false
}
// Run the same fixed-size slices for a local match, autosave replay or server tick.
export function step(s, dt) {
  if (!Number.isFinite(dt) || dt <= 0 || s.winner !== null) return
  dt*=s.settings.speed
  while (dt > 1e-7 && s.winner === null) {
    const slice = Math.min(dt, 0.05)
    tick(s, slice)
    dt -= slice
  }
}

// Shared EXP, personal last hit gold and wood.
function reward(s, h, amount) {
  if (h.level >= 100 || h.hp <= 0) return
  h.xp += Math.round(amount * (s.time >= 855 && s.time < 1755 && s.rules === 'classic' ? 0.8 : 1))
  while (h.level < 100 && h.xp >= h.nextXp) {
    h.xp -= h.nextXp
    h.nextXp += 50
    h.level++
    h.points = Math.min(h.points + 1, 15 - h.skillLevels.reduce((a,b) => a + b, 0))
    levelStats(h,heroes.get(h.code))
    emit(s, 'msg', h, h.name + ' • Cấp ' + h.level)
  }
  if (h.level >= 100) h.xp = h.nextXp
}
function die(s, u, killer) {
  u.hp = 0
  u.anim = 'death'
  if (u.kind === 'base') {
    s.winner = 1 - u.team
    emit(s, 'msg', u, s.winner ? 'Bóng Tối chiến thắng!' : 'Ánh Sáng chiến thắng!')
    return
  }
  const isHero = u.kind === 'hero', tower = u.kind === 'tower'
  const owner = killer.kind === 'hero' ? killer : killer.owner ? byId(s, killer.owner) : null
  if(isHero)clearAbilities(u)
  if (isHero && u.reincarnate > s.time) {
    const index=heroes.get(u.code).skills.findIndex(d=>d.id==='AOre')
    if(index>=0)u.cd[index]=75
    u.reincarnate = 0
    u.shield = u.aura = u.buff = u.stun = u.slow = 0
    u.respawn = 3
    resetAim(u)
    emit(s,'msg',u,u.name+' • Tái sinh')
    return
  }
  if(s.rules!=='training')eventDeath(s,u,killer,apiFor(s))
  if(tower&&owner)owner.towers++
  if (isHero) {
    resetAim(u)
    u.deaths++
    u.respawn = Math.ceil((7 + u.level * 1.4) * (s.rules === 'fast' ? 0.62 : 1))
    u.shield = u.aura = u.buff = u.stun = u.slow = 0
    if (killer.team<2)s.score[killer.team]++
    if (owner) {
      owner.kills++
      owner.streak=owner.killUntil>=s.time?owner.streak+1:1
      owner.killUntil=s.time+10
      const label=!s.firstBlood?'First Blood':owner.streak===2?'Double Kill':owner.streak===3?'Triple Kill':owner.streak>3?'Hủy diệt':''
      s.firstBlood=true
      if(label) emit(s,'announce',owner,label+' · '+owner.name,null,{streak:owner.streak})
    }
    u.streak=0
    u.killUntil=0
    if(s.rules==='training')u.respawn=2
    const name = owner?.name || (structure(killer) ? 'Trụ' : 'Lính')
    emit(s, 'kill', u, name + '  ⚔  ' + u.name, killer, {team:killer.team})
  } else if (tower) emit(s, 'msg', u, 'Trụ ' + (u.team ? 'Bóng Tối' : 'Ánh Sáng') + ' đã bị phá!')
  else u.removeAt = s.time + 0.85
  const nearby = s.units.filter(h => h.kind === 'hero' && h.team === killer.team && h.hp > 0 &&
    (h === owner || dist2(h, u) <= 1220 ** 2))
  const xp = Math.ceil((isHero ? 240 + u.level * 40 : tower ? 270 : u.owner ? 25 : 75) / Math.sqrt(nearby.length || 1))
  for (const h of nearby) {
    reward(s,h,xp)
    if (h !== owner) {
      const coin=isHero?90:tower?125:10
      h.gold+=coin
      h.earned+=coin
      if(isHero)h.assists++
    }
  }
  if (owner) {
    const gold = isHero ? 500*s.bounty : tower ? 380 : u.owner ? 25 : 70
    owner.gold += gold
    owner.earned += gold
    owner.wood += isHero ? 5*s.bounty : tower ? 3 : u.owner ? 0 : 1
    if (u.kind === 'creep') owner.farm++
    emit(s, 'gold', u, '+' + gold, null, { team: owner.team, slot: owner.slot })
  }
}
function hurt(s, from, u, amount, magic = false) {
  if (!u || u.hp <= 0 || u.team === from.team || s.winner !== null) return
  if (u.spawnUntil > s.time || u.invulnerable) return
  amount=incoming(s,from,u,amount,magic)
  if(!(amount>0&&Number.isFinite(amount)))return
  if (u.recall > 0) {
    resetAim(u)
    emit(s,'msg',u,'Biến về bị ngắt')
  }
  const armor = magic ? u.armor * 0.3 : u.armor + (u.buff>0 ? 3 : 0)
  let dmg = Math.max(1, Math.round(amount / (1 + Math.max(0, armor) * 0.055)))
  // Fortifications initially resist siege. Their protection wanes as reinforcements arrive.
  if(structure(u) && !u.spawner && ['classic','fast','random','botbattle'].includes(s.rules)){
    const quick=s.rules==='fast'
    const fade=quick?clamp((s.time-210)/240,0,1):Math.min(1,s.time/1755)
    const fort=u.kind==='base'
    const towers=fort&&s.units.some(t=>t.team===u.team&&t.kind==='tower'&&!t.spawner&&t.hp>0)
    const early=quick?(fort ? .038 : .27):(fort ? .11 : .61)
    const ramp=quick?1+Math.max(0,s.time-630)/75:1
    dmg=Math.max(1,Math.round(dmg*(early+(1-early)*fade)*(towers ? .35 : 1)*ramp))
  }
  if (u.shield > 0) {
    const blocked = Math.min(dmg,u.shield)
    u.shield -= blocked
    dmg -= blocked
  }
  const credit=from.kind==='hero'?from:from.owner?byId(s,from.owner):null
  if(credit?.kind==='hero')credit.damageDone+=Math.min(u.hp,dmg)
  u.hp = Math.max(0, u.hp - dmg)
  if (dmg > 0 && (u.kind === 'hero' || from.kind === 'hero' || magic || structure(u)))
    emit(s,'hit',u,'-' + dmg,from,{target:u.id})
  if (u.hp <= 0) die(s,u,from)
}
function face(u,target) {
  if (u.x !== target.x || u.y !== target.y) u.facing = Math.atan2(target.y - u.y,target.x - u.x)
}
function cast(s,h,a) {
  const i = a.index
  if (!Number.isInteger(i) || i < 0 || i > 3) return 'Kỹ năng không hợp lệ'
  const d = heroes.get(h.code).skills[i], kind = d.kind
  if (!h.skillLevels[i]) return 'Chưa học kỹ năng'
  if(h.silenceUntil>s.time)return 'Đang bị câm lặng'
  if (kind === 'passive') return 'Kỹ năng bị động'
  if (h.stun > 0) return 'Đang bị choáng'
  if (h.cd[i] > 0 || h.castAt > s.time) return 'Kỹ năng đang hồi'
  if (h.mp < d.cost) return 'Thiếu năng lượng'
  const hasPoint = a.x !== undefined || a.y !== undefined
  if (hasPoint && !valid(a)) return 'Vị trí không hợp lệ'
  const rank = h.skillLevels[i]
  const self = ['shield','buff','aura','summon'].includes(kind)
  const lock = ['bolt','slow','stun','heal'].includes(kind)
  const jump = kind === 'dash' || kind === 'blink'
  let target = a.target == null ? null : byId(s, a.target)
  const heal = kind === 'heal'
  const legal = u => !!u && u.hp > 0 && !structure(u) &&
    (heal ? u.team === h.team && u.kind === 'hero' : u.team !== h.team)
  if (a.target != null && !target && !self) return 'Mục tiêu không tồn tại'
  if (lock && target && !legal(target)) return 'Sai mục tiêu'
  if (!self && !target && (lock || !hasPoint)) {
    const p = hasPoint ? a : h
    let cost = Infinity
    for (const u of s.units) {
      if (!legal(u) || dist2(h,u) > (jump ? 620 : 800) ** 2) continue
      const rank = hasPoint ? dist2(p,u) : heal ? u.hp / u.maxHp :
        (h.target === u.id ? -1 : (u.kind === 'hero' ? 0 : 800 ** 2) + dist2(p,u))
      if (rank < cost) {cost = rank; target = u}
    }
    if (!target && lock) return 'Không có mục tiêu trong tầm'
  }
  let p = self ? h : target || (hasPoint ? a : null)
  if (!p && jump) p = snap(h.x + Math.cos(h.facing)*520, h.y + Math.sin(h.facing)*520,80)
  if (!p && kind === 'aoe') p = h
  if (!p) return 'Hãy chọn mục tiêu'
  if (dist2(h,p) > (jump ? 620 : 800) ** 2) return 'Ngoài tầm kỹ năng'
  if (jump && !open(p.x,p.y)) return 'Không thể đáp tại đây'
  if (h.recall > 0) resetAim(h)
  h.mp -= d.cost
  h.cd[i] = s.freeCast ? 0 : d.cd*s.settings.cooldown
  if(s.freeCast)h.mp=h.maxMp
  h.anim = 'spell'
  h.animUntil = s.time + 0.45
  h.castAt = s.time + 0.25
  face(h,p)
  const element=d.element||(/frost|ice|băng|snow/i.test(d.name)?'ice':/fire|flame|burn|lửa|inferno/i.test(d.name)?'fire':/storm|lightning|thunder|sét/i.test(d.name)?'lightning':kind==='heal'?'holy':kind==='summon'?'nature':kind==='dash'?'physical':'shadow')
  emit(s,'skill',h,d.name,h,{x:p.x,y:p.y,index:i,skill:kind,skillId:d.id,element,source:h.id})
  afterSpell(s,h,d,rank,target,p,apiFor(s))
}

function newWave(s,count,codes,special) {
  const fast = s.rules === 'fast'
  const tier = Math.floor(s.time / (fast ? 36 : 90))
  const siege = special || (s.wave % 4 === 3)
  for (const lane of s.lanes) for (const team of [0,1]) {
    const origin = paths[lane][team][0]
    for (let i=0; i<count; i++) {
      const ranged = count > 1 && i === count-1
      const code = codes ? codes[team] : ranged ? (team ? 'u002' : 'h005') : (team ? 'ugho' : 'hfoo')
      const p = snap(origin.x + (team ? 1 : -1) * i * 105,origin.y + (i - (count-1)/2)*135) || origin
      const hp = (ranged ? 225 : 335) + 40*tier + (siege ? 110 : 0)
      const u = make(s,'creep',team,code,p,lane,hp,
        (ranged ? 29 : 22) + tier*3 + (siege ? 12 : 0),ranged ? 470 : 145,245,1)
      u.mode = 'lane'
      u.waypoint = 1
      u.formation = (i - (count-1)/2)*124
      u.expires = s.time + 135
      if (siege) u.siege = true
    }
  }
  s.wave++
}
function advance(u,lane) {
  if (u.mode === 'lane' && u.lane === lane) return
  resetAim(u,'lane')
  u.lane = lane
  const path = paths[lane][u.marchTeam??u.team]
  let nearest = 0
  for (let j=1;j<path.length;j++)
    if (dist2(u,path[j]) < dist2(u,path[nearest])) nearest = j
  const sign = u.team ? -1 : 1
  if ((u.x-path[nearest].x)*sign >= -120 && Math.abs(u.y-path[nearest].y)<700) nearest++
  u.waypoint = Math.min(nearest,path.length-1)
}
function walk(u, dest, dt) {
  if (!u.route?.length || dist2(u.route.at(-1),dest)>95*95) {
    const p = open(dest.x,dest.y) ? dest : snap(dest.x,dest.y)
    if (!p) return true
    u.route = findPath(u.x,u.y,p.x,p.y)
    if (!u.route.length) return true
  }
  const next = u.route[0]
  face(u,next)
  const d = Math.sqrt(dist2(u,next))
  const length = Math.min(u.speed,550) * dt * (u.slow>0 ? 0.55 : 1) * (u.buff>0 ? 1.17 : 1)
  if (d<=length) {
    u.x = next.x
    u.y = next.y
    u.route.shift()
  } else {
    u.x += length*(next.x-u.x)/d
    u.y += length*(next.y-u.y)/d
  }
  if (u.anim !== 'spell') u.anim = 'walk'
  return !u.route.length
}
function push(u,dt) {
  const path = paths[u.lane][u.marchTeam??u.team]
  const p = path[u.waypoint]
  const dest = u.formation && open(p.x,p.y+u.formation) ? {x:p.x,y:p.y+u.formation} : p
  if (walk(u,dest,dt)) u.waypoint = Math.min(u.waypoint+1,path.length-1)
}
function acquire(s,u) {
  const stationary = structure(u)
  const radius = stationary ? u.range : u.kind === 'hero' ? 665 : 595
  let focus, best = Infinity
  for (const enemy of s.units) {
    if (enemy.invulnerable || enemy.team===u.team || enemy.hp<=0 || (stationary && structure(enemy))) continue
    const d = dist2(u,enemy)
    if (d>radius**2) continue
    // Towers prioritize creeps, defending heroes protect their own team.
    const cost = d + (stationary && enemy.kind==='hero' ? radius**2 : 0) -
      (u.kind==='hero' && enemy.kind==='hero' ? 200*200 : 0)
    if (cost<best) {focus=enemy;best=cost}
  }
  u.scanAt=s.time+0.22
  u.target=focus?.id || 0
  return focus
}
function attack(s,u,v) {
  face(u,v)
  if (u.attackAt > s.time || u.castAt > s.time) return
  u.swings=(u.swings||0)+1
  let amount = u.damage
  if (u.kind === 'hero') {
    amount=passiveHit(s,u,v,amount,apiFor(s))
    amount=gearHit(s,u,v,amount,apiFor(s))
    if (u.buff>0) amount*=1+u.bonus
  }
  if (u.aura>0) amount*=1+u.boost
  if (structure(v) && u.siege) amount*=1.7
  if (structure(v) && u.kind==='hero') amount*=0.8
  u.attackAt = s.time + (u.kind==='hero' ? (u.buff>0 ? 0.64 : 0.87)*(u.attackFactor||1) : structure(u) ? 0.98 : 1.19)
  u.anim='attack'
  u.animUntil=s.time+0.41
  if (u.range>300) emit(s,'shot',v,'',u,{team:u.team,source:u.id,target:v.id})
  if(v.kind==='hero')amount=defendHit(s,u,v,amount,apiFor(s))
  if(amount<=0)return
  const hp=v.hp
  hurt(s,u,v,amount)
  if (u.aura>0 && u.auraId==='AUav' && !structure(v)) u.hp=Math.min(u.maxHp,u.hp+Math.floor((hp-v.hp)*0.25))
  if (v.aura>0 && v.auraId==='AEah' && !structure(u) && u.range<300 && v.hp>0)
    hurt(s,v,u,(hp-v.hp)*0.2,true)
}
function act(s,u,dt,units) {
  if (u.spawner || u.dummy) return
  if (u.stun>0) {u.anim='stand';return}
  if (u.animUntil<=s.time || !u.animUntil) u.anim='stand'
  if (u.mode==='stop' || u.recall>0) return
  if (u.mode==='move') {
    if (walk(u,u.goal,dt)) resetAim(u)
    return
  }
  const fixed = structure(u)
  let v=units.get(u.target)
  if (!v || v.invulnerable || v.hp<=0 || (u.mode!=='attack' && dist2(u,v)>(fixed ? u.range : 900)**2)) {
    if (u.mode==='attack') resetAim(u)
    u.target=0
    v=null
  }
  if (!v && u.scanAt<=s.time) v=acquire(s,u)
  if (v) {
    if (dist2(u,v)<=(u.range+(v.kind==='base'?165:v.kind==='tower'?65:0))**2) attack(s,u,v)
    else if (!fixed) walk(u,v,dt)
  } else if (u.mode==='lane') push(u,dt)
}

function cool(u,key,dt) {
  if (u[key]>0) u[key]=Math.max(0,Math.round((u[key]-dt)*10000)/10000)
}
function restore(s,h) {
  if(s.rules==='training'){practiceReset(s,h);return}
  Object.assign(h,home(h))
  h.hp=h.maxHp
  h.mp=h.maxMp
  h.anim='stand'
  h.thinkAt=s.time
  h.spawnUntil=s.time+1.5
  resetAim(h)
}
function updateHero(s,h,dt,income) {
  for (let i=0;i<4;i++) cool(h.cd,i,dt)
  if (income) {
    const coins=s.rules==='fast'?11:7
    h.gold+=coins
    h.earned+=coins
    if (s.nextIncome%24===0) h.wood++
  }
  if (h.hp<=0) {
    cool(h,'respawn',dt)
    if (h.respawn<=0) restore(s,h)
    return
  }
  abilityTick(s,h,dt,apiFor(s))
  gearTick(s,h,dt,apiFor(s))
  if (h.shieldUntil<=s.time) h.shield=0
  if (income) {
    const atBase=dist2(h,base[h.team])<=735**2
    h.hp=Math.min(h.maxHp,h.hp+(atBase?Math.ceil(h.maxHp*0.16):5))
    h.mp=Math.min(h.maxMp,h.mp+(atBase?Math.ceil(h.maxMp*0.2):6))
    reward(s,h,s.rules==='fast'?7:3)
  }
  if (h.recall>0) {
    cool(h,'recall',dt)
    if (!h.recall) {
      restore(s,h)
      emit(s,'heal',h,'Đã về nhà')
    }
  }
  if ((h.bot||h.auto) && h.thinkAt<=s.time) {
    h.thinkAt=s.time+[1.1,0.65,0.4,0.23,0.17][h.difficulty]
    think(s,h,a=>issue(s,h,a,true),lane=>advance(h,lane))
  }
}
function tick(s,dt) {
  s.time=Math.round((s.time+dt)*1e6)/1e6
  if(s.rules!=='training')eventTick(s,dt,apiFor(s))
  const income=s.nextIncome<=s.time
  s.units=s.units.filter(u=>!(u.removeAt<=s.time || u.expires<=s.time))
  const units=new Map()
  const first=(Math.round(s.time*20)+s.seed)%2
  const countAtStart=s.units.length
  for(let i=0;i<s.units.length;i++) {
    const u=s.units[first && i<countAtStart ? countAtStart-i-1 : i]
    units.set(u.id,u)
    if (u.kind==='hero') updateHero(s,u,dt,income)
    if (!structure(u)) {
      cool(u,'stun',dt)
      cool(u,'slow',dt)
      cool(u,'aura',dt)
      cool(u,'buff',dt)
    }
  }
  if (income) s.nextIncome++
  for (let t=0;t<2;t++) if (s.orders[t]?.until<=s.time) s.orders[t]=null
  // Alternate initiative to avoid giving one faction all simultaneous last hits.
  const count=s.units.length, reverse=(Math.floor(s.time*20)+s.seed)%2
  for (let i=0;i<count;i++) {
    const u=s.units[reverse?count-1-i:i]
    if (u.hp>0) act(s,u,dt,units)
    if (s.winner!==null) return
  }
}

