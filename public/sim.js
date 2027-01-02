import { tick25,clear25,slow25,stun25,attackRate25,attackDamage25,armor25 } from './status25.js'
import { auraOnAttack25,auraPulse25 } from './classicAura25.js'
import { tickTimeStop41 } from './timeStop41.js'
// JDay 19.9b battlefield. All state that affects the next tick survives JSON.
// No client clocks, DOM, network, or per-frame renderer state are used here.
import { HEROES, ITEMS } from './data.js'
import { BASES, LANES, TOWERS, BOUNDS, walkable } from './world.js'
import { recoverAtFountain, fountainFootprint } from './fountains28.js'
import { placeCommanders36,defend36 } from './commanders36.js'
import {blast50} from './ritual50.js'
import { heroSpawn } from './heroSpawn27.js'
import { autoTurn,autoOrder,laneTurn,clearAuto } from './auto35.js'
import { think, learnBotSkills } from './aiStrategy.js'
import { learning, pointBudget, migrateSkills } from './learningRules.js'
import { rules as heroRules } from './heroData19.js'
import { MAX_HERO_LEVEL, xpToNext, classicRate, rollDamage, migrateStats } from './heroStats19.js'
import { findPath } from './nav.js'
import { steerClassic } from './classicMove19.js'
import { workerTurn } from './classicRepair19.js'
import { order44, boarding44, turn44 } from './squad44.js'

import { prepareHeroes,initStats,levelStats,afterSpell,abilityTick,proc,passiveHit,defendHit,incoming,clearAbilities,tickClassicMines,tickClassicBolts } from './abilities.js'
import { prepareItems,transact,gearTick,gearHit,ruleItem,useAnkh30 } from './equipment.js'
import { recordCorpse30, pulse30 } from './marketGear30.js'
import { initEvents,eventTick,eventDeath,classicDamageFactor } from './events19.js'
import { classicKill, CLASSIC_START } from './classicEconomy19.js'
import { classicSkill } from './classicSkill19.js'
import { classicShop, classicAtShop } from './classicShop19.js'
import { market30 } from './trade30.js'
import { classicAttack, classicProjectiles, classicReach, cancelAttack, turnClassic } from './classicAttack19.js'

import {troopTick39,detonate39,arrow39,power39,hit39,defend39,onDeath39,manaFlare39} from './creepSkills39.js'
import {concealed36} from './guardPosts36.js'
import {migrateWaves42} from './summons42.js'
import {summonBlocked46,summonFull46} from './abilities.js'
import { seenBy, botView } from './vision22.js'
export const DEFAULT_BOT_LEVEL = 4

prepareHeroes(HEROES)
prepareItems(ITEMS)
export const MODES = ['classic','fast','mid','random','training','botbattle','custom','survival']
const heroes = new Map(HEROES.map(h => [h.id, h]))
export function migrateGame(state) {
  migrateWaves42(state)
  state.autoVersion35=true
  state.summonLimit46=true
  state.laneChase50=true
  // A pre-update save past the blast must never explode the map retroactively.
  if(state.rules==='classic'&&state.time<blast50)state.ritual50??=0
  placeCommanders36(state,make)
  if(state.settings)state.settings.speed=1
  return migrateStats(migrateSkills(state),heroes,new Map(ITEMS.map(d=>[d.id,ruleItem(state.rules,d)])))
}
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
function emit(s, kind, u, text = '', from = null, extra = {}) {
  const e = { id: ++s.eventId, t: s.time, kind, x: u.x, y: u.y, team: u.team, text, ...extra }
  if (from?.weapon) e.weapon = from.weapon
  if (from) { e.fromX = from.x; e.fromY = from.y }
  s.events.push(e)
  if (s.events.length > 24) s.events.shift()
  return e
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
  const h = make(s, 'hero', team, data.id, heroSpawn(s,team,index), lane,
    data.hp, data.damage, data.range, data.speed, data.armor)
  Object.assign(h, {
    slot: slot.id, name: String(slot.name || data.name).slice(0, 30),
    bot: !!slot.bot, auto: false,
    difficulty: slot.level == null && (slot.bot || s.rules==='botbattle')
      ? DEFAULT_BOT_LEVEL : clamp(Math.trunc(Number(slot.level) || 0), 0, 4),
    level: 1, xp: 0, nextXp: xpToNext(1), kills: 0, deaths: 0, respawn: 0, farm: 0,
    gold: 600, wood: 2,
    items: [], cd: [0, 0, 0, 0], skillLevels: [0, 0, 0, 0], attributeRank: 0, points: 1,
    mode: 'guard', stun: 0, slow: 0, shield: 0, buff: 0, aura: 0,
    thinkAt: 0.1 + (slot.id % 5) * 0.027, castAt: 0,
    damageDone:0, healingDone:0, assists:0, towers:0, earned:0,
    weapon: data.range>=300?(data.role==='archer'?'bow':'magic'):(data.role==='tank'?'hammer':'blade')
  })
  if(s.rules==='classic')Object.assign(h,CLASSIC_START)
  initStats(h,data)
  if(s.rules==='custom') {
    h.gold=s.settings.gold
    while(h.level<s.settings.level) reward(s,h,h.nextXp)
  }
  if(s.rules==='botbattle')h.bot=true
  if(s.rules==='training'){
    h.bot=false
    h.dummy=!!slot.bot
    practiceReset(s,h)
  }
  if(h.bot) learnBotSkills(h,data,a=>issue(s,h,a,true))
}
export function createGame(config = {}) {
  const rules=MODES.includes(config.rules)?config.rules:'classic'
  const size = rules==='training'?1:[1, 2, 3, 5].includes(config.size) ? config.size : 1
  const fast = config.rules === 'fast'
  const lanes = ['mid','training'].includes(rules)||fast && size === 1 ? [1] : fast && size === 2 ? [0, 2] : [0, 1, 2]
  const input=rules==='custom'?config.settings||{}:{}
  const get=(key,min,max,def)=>Number.isFinite(input[key])?clamp(input[key],min,max):def
  const settings={speed:1,level:Math.floor(get('level',1,MAX_HERO_LEVEL,1)),gold:Math.floor(get('gold',0,100000,600)),cooldown:get('cooldown',0,2,1),waveInterval:get('waveInterval',5,60,20)}
  const s = {
    rules,settings,size, fog:config.fog===true && rules!=='training' && rules!=='botbattle', seed: config.seed >>> 0, time: 0, winner: null,
    score: [0, 0], lanes, units: [], events: [], uid: 0, eventId: 0, orders: [null, null],
    // Count60 starts the classic 20 s spawner at t=55, first regular tick at t=60.
    wave: 0, nextWave: fast ? 4 : 15, nextRegular: fast ? 12 : 60,
    autoVersion35:true, summonLimit46:true, laneChase50:true, fountainMap28:true, nextIncome: 1, special: 0, phase: 0, bounty: 1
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
  placeCommanders36(s,make)
  return s
}

function practiceReset(s,h){
  clearAuto(h)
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
    const goal=Math.min(MAX_HERO_LEVEL,h.level+5)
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
    advance,
    blink:(h,p)=>{resetAim(h);Object.assign(h,p)},
    retrain:h=>{
      delete h.reincarnate
      delete h.aiUpgradeLevel
      levelStats(h,heroes.get(h.code))
      h.hp=Math.max(1,h.hp)
      h.mp=Math.max(0,h.mp)
    },
    reward:(h,amount)=>reward(s,h,amount),
    portal:(h,point)=>{
      resetAim(h,'portal')
      h.portalAt=s.time+1
      h.portalGoal=point
      h.anim='spell'
      h.animUntil=h.portalAt
    },
    damage:(from,target,amount)=>hurt(s,from,target,amount,true),
    physical:(from,target,n)=>hurt(s,from,target,n),
    proc:(u,chance)=>proc(s,u,chance),
    digest:(u,v,n)=>applyLoss(s,u,v,n,false),
    explode50:u=>die(s,u,{team:2,kind:'ritual',x:u.x,y:u.y}),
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
  if(u.portalAt){
    delete u.portalAt
    delete u.portalGoal
    u.animUntil=0
  }
  if (mode!=='attack' && u.windup) cancelAttack(u)
  if (u.attackOnly) delete u.attackOnly
  u.target = 0
  u.mode = mode
  u.scanAt = 0
  delete u.route
  delete u.goal
}
function upgrade(h, i, expectedRank) {
  const {rank,can,reason} = learning(h,i)
  if (!can) return reason
  if (expectedRank !== undefined && rank !== expectedRank) return 'Bậc kỹ năng đã thay đổi'
  h.points--
  if (i === 4) {
    h.attributeRank++
    levelStats(h,heroes.get(h.code))
  } else h.skillLevels[i]++
}
// The caller chooses the acting slot. Network data can never replace that identity.
export function command(s, slotId, action) {
  if (s.winner !== null) return 'Trận đã kết thúc'
  const h = heroOf(s, slotId)
  if (!h || h.bot || !action || typeof action !== 'object') return 'Lệnh không hợp lệ'
  return issue(s, h, action, false)
}
function issue(s, h, a, ai) {
  if(h.stopUntil41>s.time&&(a.type==='cast'||a.type==='use'))return 'Đang bị dừng thời gian'
  switch (a.type) {
    case 'training': return practice(s,h,a)
    case 'squad44': return order44(s,h,a,apiFor(s),valid,resetAim)
    case 'classicShop': return classicShop(s,h,a,apiFor(s))
    case 'market30': return market30(s,h,a,apiFor(s))
    case 'buy': case 'sell': case 'craft':
      if(s.rules==='classic'&&!classicAtShop(h))return 'Hãy về căn cứ để mua bán hoặc ghép đồ'
      return transact(s,h,a,apiFor(s))
    case 'use': return transact(s,h,a,apiFor(s))
    case 'upgrade': return upgrade(h, a.index, a.expectedRank)
    case 'order':
      if (!orders.has(a.order)) return 'Chiến thuật không hợp lệ'
      s.orders[h.team] = { order: a.order, slot: h.slot, until: s.time + 18 }
      emit(s, 'msg', h, h.name + ' • ' + orders.get(a.order))
      return
    case 'retreat35': case 'heal35': return autoOrder(s,h,a,resetAim)
    case 'auto':
      if(s.autoVersion35)return autoOrder(s,h,a,resetAim)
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
      if (!u || u.invulnerable || u.team === h.team || u.hp <= 0 || concealed36(s,h.team,u) || !seenBy(s,h.team,u)) return 'Hãy chọn một kẻ địch'
      if (a.only!==undefined && !((a.only==='creep' && u.kind==='creep') ||
          (a.only==='tower' && structure(u)))) return 'Sai loại mục tiêu'
      if(h.windup && h.target!==u.id)cancelAttack(h)
      resetAim(h, 'attack')
      if (a.only) h.attackOnly=a.only
      h.target = u.id
      break
    }
    case 'stop': resetAim(h, 'stop'); break
    case 'cast':
      if(h.portalAt>s.time)return 'Đang dịch chuyển'
      return cast(s, h, a)
    default: return 'Lệnh không hợp lệ'
  }
  if (!ai) clearAuto(h)
}
// Run the same fixed-size slices for a local match, autosave replay or server tick.
export function step(s, dt) {
  if (!Number.isFinite(dt) || dt <= 0 || s.winner !== null) return
  // Recover pre-V28 saves and replay checkpoints whose routes cross a new footprint.
  if(!s.fountainMap28){
    for(const u of s.units)if(u.kind==='hero'||u.kind==='creep'){
      if(fountainFootprint(u.x,u.y))Object.assign(u,snap(u.x,u.y))
      if(u.goal&&fountainFootprint(u.goal.x,u.goal.y))u.goal=snap(u.goal.x,u.goal.y)||u.goal
      delete u.route
    }
    s.fountainMap28=true
  }
  while (dt > 1e-7 && s.winner === null) {
    const slice = Math.min(dt, 0.05)
    tick(s, slice)
    dt -= slice
  }
}

// Shared EXP, personal last hit gold and wood.
function reward(s, h, amount) {
  if (h.level >= MAX_HERO_LEVEL || h.hp <= 0) return
  const rate=['classic','botbattle','random'].includes(s.rules)?classicRate(s.time):1
  // Carry fractional XP between small awards so 60% and 80% remain distinct.
  const credit=round(amount*rate+(h.xpFraction||0))
  h.xp+=Math.floor(credit)
  h.xpFraction=round(credit-Math.floor(credit))
  while (h.level < MAX_HERO_LEVEL && h.xp >= h.nextXp) {
    h.xp -= h.nextXp
    h.level++
    h.nextXp=xpToNext(h.level)
    if (pointBudget(h) === h.level) h.points++
    levelStats(h,heroes.get(h.code))
    emit(s, 'msg', h, h.name + ' • Cấp ' + h.level)
  }
  if (h.level >= MAX_HERO_LEVEL) {
    h.xp = h.nextXp
    h.xpFraction=0
  }
}
function die(s, u, killer) {
  u.hp = 0
  if(s.rules==='classic')onDeath39(s,u,apiFor(s))
  recordCorpse30(s,u)
  if(u.windup)cancelAttack(u)
  if(u.root)u.root=0
  if(u.portalAt)resetAim(u)
  u.anim = 'death'
  if (u.kind === 'base') {
    s.winner = 1 - u.team
    for(const g of s.units)if(g.commander&&g.team===u.team){g.hp=0;g.anim='death';g.target=0;cancelAttack(g)}
    emit(s, 'msg', u, s.winner ? 'Bóng Tối chiến thắng!' : 'Ánh Sáng chiến thắng!')
    return
  }
  const isHero = u.kind === 'hero', tower = u.kind === 'tower'
  const master = killer.kind === 'hero' ? killer : killer.owner ? byId(s, killer.owner) : null
  const owner = master?.kind === 'hero' ? master : null
  if(isHero){clearAbilities(u);delete u.lightning30}
  else clear25(u)
  if(isHero&&!(u.reincarnate>s.time)&&useAnkh30(s,u)){
    u.rebirthHere=true
    u.shield=u.aura=u.buff=u.stun=u.slow=0
    u.respawn=3
    resetAim(u)
    emit(s,'skill',u,'Hồi sinh tại chỗ',u,{source:u.id,itemId:'ankh',element:'holy'})
    return
  }
  if (isHero && u.reincarnate > s.time) {
    const index=heroes.get(u.code).skills.findIndex(d=>d.id==='AOre')
    if(index>=0)u.cd[index]=s.rules==='classic'?classicSkill(s,heroes.get(u.code).skills[index],u.skillLevels[index]).cd:75
    if(s.rules==='classic')u.rebirthHere=true
    u.reincarnate = 0
    u.shield = u.aura = u.buff = u.stun = u.slow = 0
    u.respawn = 3
    resetAim(u)
    emit(s,'skill',u,u.name+' • Tái sinh',u,{source:u.id,skillId:'AOre',element:'holy'})
    return
  }
  if(s.rules!=='training')eventDeath(s,u,killer,apiFor(s))
  if(tower&&owner)owner.towers++
  if (isHero) {
    resetAim(u)
    u.deaths++
    // JASS HeroDied1..10: 7.5s per level, capped at 150s from level 20.
    u.respawn = s.rules==='classic' ? Math.min(150,7.5*u.level)
      : Math.ceil((7 + u.level * 1.4) * (s.rules === 'fast' ? 0.62 : 1))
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
    const name = owner?.name || (killer.kind==='ritual'?'Triệu hồi':killer.commander||killer.giant50?killer.name:structure(killer) ? 'Trụ' : 'Lính')
    emit(s, 'kill', u, name + '  ⚔  ' + u.name, killer, {team:killer.team,victim:u.code})
  } else if (tower) {
    if(killer.kind!=='ritual')emit(s, 'msg', u, 'Trụ ' + (u.team ? 'Bóng Tối' : 'Ánh Sáng') + ' đã bị phá!')
  }
  else u.removeAt = s.time + 0.85
  const nearby = s.units.filter(h => h.kind === 'hero' && h.team === killer.team && h.hp > 0 &&
    (h === owner || dist2(h, u) <= 1220 ** 2))
  if(s.rules==='classic')return classicKill(s,u,killer,owner,nearby,reward,emit)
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
  const classic = s.rules==='classic'
  if(classic)amount*=classicDamageFactor(from,u,magic)
  if(classic&&magic&&u.gear?.resist)amount*=1-u.gear.resist/100
  if(!(amount>0))return
  if(magic&&u.items?.includes('spsh')&&!(u.block30>s.time)&&!(u.magicUntil>s.time||u.immuneUntil>s.time)){
    u.block30=s.time+20
    emit(s,'skill',u,'Chặn phép',u,{itemId:'spsh',element:'holy'})
    return
  }
  amount=incoming(s,from,u,amount,magic)
  if(!(amount>0&&Number.isFinite(amount)))return
  if (u.portalAt) {
    resetAim(u)
    emit(s,'msg',u,'Dịch chuyển bị ngắt')
  }
  const armor = magic ? (classic?0:u.armor*.3) : armor25(u)
  const mitigation = classic && armor<0 ? 2-Math.pow(1-heroRules.DefenseArmor,-armor)
    : 1/(1+Math.max(0,armor)*heroRules.DefenseArmor)
  let dmg = Math.max(1,Math.round(amount*mitigation))
  // Time-based siege resistance only applies to the accelerated or alternate rules.
  if(structure(u) && !u.spawner && ['fast','random','botbattle'].includes(s.rules)){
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
  // Divide the post-mitigation damage once. A linked recipient does not
  // reflect, re-link or apply a second armor multiplier to the same hit.
  const link=u.link25
  if(link&&link.until>s.time&&dmg>0){
    const peers=s.units.filter(p=>p!==u&&p.team===u.team&&p.hp>0&&link.ids.includes(p.id)&&
      p.link25?.source===link.source&&p.link25.until===link.until&&p.link25.ids.includes(u.id)&&
      !(p.invulnerable||p.spawnUntil>s.time||p.immuneUntil>s.time||p.liftUntil>s.time))
    if(peers.length){
      const shared=Math.floor(dmg*link.fraction)
      dmg-=shared
      for(const [i,p] of peers.entries()){
        const part=Math.floor(shared/peers.length)+(i<shared%peers.length?1:0)
        if(part)applyLoss(s,from,p,part,magic)
      }
    }
  }
  applyLoss(s,from,u,dmg,magic)
}
function applyLoss(s,from,u,dmg,magic){
  const credit=from.kind==='hero'?from:from.owner?byId(s,from.owner):null
  if(credit?.kind==='hero')credit.damageDone+=Math.min(u.hp,dmg)
  u.hp = Math.max(0, u.hp - dmg)
  if (dmg > 0 && (u.kind === 'hero' || from.kind === 'hero' || magic || structure(u)))
    emit(s,'hit',u,'-' + dmg,from,{target:u.id,magic})
  if(u.channel39&&['Acan','Acn2'].includes(u.channel39.k))delete u.channel39
  if (u.hp <= 0) die(s,u,from)
}
function face(u,target) {
  if (u.x !== target.x || u.y !== target.y) u.facing = Math.atan2(target.y - u.y,target.x - u.x)
}
function cast(s,h,a) {
  const i = a.index
  if (!Number.isInteger(i) || i < 0 || i > 3) return 'Kỹ năng không hợp lệ'
  const rank = h.skillLevels[i]
  if (!rank) return 'Chưa học kỹ năng'
  const d=classicSkill(s,heroes.get(h.code).skills[i],rank), kind=d.kind
  if(h.hexUntil>s.time)return 'Đang bị hóa thú'
  if(h.silenceUntil>s.time||h.doom39)return 'Đang bị câm lặng'
  if (kind === 'passive') return 'Kỹ năng bị động'
  if (h.stun > 0) return 'Đang bị choáng'
  if (summonBlocked46(s,h,d)) return summonFull46
  if (h.cd[i] > 0 || h.castAt > s.time) return 'Kỹ năng đang hồi'
  const manaCost=s.freeCast||(d.toggle&&h.immolate)?0:d.cost
  if (h.mp < manaCost) return 'Thiếu năng lượng'
  const hasPoint = a.x !== undefined || a.y !== undefined
  if (hasPoint && !valid(a)) return 'Vị trí không hợp lệ'
  const self = !d.allyTarget && (d.selfCast || ['shield','buff','aura','summon'].includes(kind))
  const lock = d.allyTarget || ['bolt','slow','stun','heal'].includes(kind)
  const jump = kind === 'dash' || kind === 'blink'
  if(h.root>0&&(jump||d.type==='portal'))return 'Đang bị trói chân'
  const range=s.rules==='classic'&&Number.isFinite(d.range)?d.range:jump?620:800
  let target = self || a.target == null ? null : byId(s, a.target)
  if(d.allyTarget&&!hasPoint&&a.target==null)target=h
  const heal = kind === 'heal'
  const legal = u => !!u && u.hp > 0 && (d.targetsStructures||!structure(u)) &&
    (s.rules!=='classic'||!u.invulnerable) &&
    (d.allyTarget ? u.team===h.team&&!u.judge&&(d.id!=='A064'||!u.mechanical) : heal ? u.team === h.team && u.kind === 'hero' : u.team !== h.team && !concealed36(s,h.team,u) && seenBy(s,h.team,u))
  if (a.target != null && !target && !self) return 'Mục tiêu không tồn tại'
  if(target&&target.team!==h.team&&!seenBy(s,h.team,target))return 'Ngoài tầm nhìn'
  if (lock && target && !legal(target)) return 'Sai mục tiêu'
  if (!self && !target && (lock || !hasPoint)) {
    const p = hasPoint ? a : h
    let cost = Infinity
    for (const u of s.units) {
      if (!legal(u) || dist2(h,u) > range ** 2) continue
      const rank = hasPoint ? dist2(p,u) : heal ? u.hp / u.maxHp :
        (h.target === u.id ? -1 : (u.kind === 'hero' ? 0 : range ** 2) + dist2(p,u))
      if (rank < cost) {cost = rank; target = u}
    }
    if (!target && lock) return 'Không có mục tiêu trong tầm'
  }
  let p = self ? h : target || (hasPoint ? a : null)
  if (!p && jump) p = snap(h.x + Math.cos(h.facing)*Math.min(520,range), h.y + Math.sin(h.facing)*Math.min(520,range),80)
  if (!p && kind === 'aoe') p = h
  if (!p) return 'Hãy chọn mục tiêu'
  if (dist2(h,p) > range ** 2) return 'Ngoài tầm kỹ năng'
  if (jump && !open(p.x,p.y)) return 'Không thể đáp tại đây'
  if(h.windup)cancelAttack(h)
  h.mp -= manaCost
  h.cd[i] = s.freeCast ? 0 : d.cd*s.settings.cooldown
  if(s.freeCast)h.mp=h.maxMp
  h.anim = 'spell'
  h.animUntil = s.time + 0.45
  h.castAt = s.time + 0.25
  face(h,p)
  const element=d.element||(/frost|ice|băng|snow/i.test(d.name)?'ice':/fire|flame|burn|lửa|inferno/i.test(d.name)?'fire':/storm|lightning|thunder|sét/i.test(d.name)?'lightning':kind==='heal'?'holy':kind==='summon'?'nature':kind==='dash'?'physical':'shadow')
  const event=emit(s,'skill',h,d.name,h,{x:p.x,y:p.y,index:i,skill:kind,skillId:d.id,element,source:h.id,
    target:self?h.id:target?.id,rank,radius:d.radius,hops:d.type==='chain'||d.type==='chainHeal'})
  afterSpell(s,h,d,rank,target,p,apiFor(s),event)
  if(s.rules==='classic')manaFlare39(s,h,manaCost,apiFor(s))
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
      if(s.rules!=='classic')u.expires = s.time + 135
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
function walk(s,u, dest, dt) {
  if(u.root>0||u.boltUntil>s.time)return false
  if (!u.route?.length || dist2(u.route.at(-1),dest)>95*95) {
    const p = open(dest.x,dest.y) ? dest : snap(dest.x,dest.y)
    if (!p) return true
    // Flying units may cross WPM obstacles, but land and unload on legal cells.
    u.route = s.rules==='classic'&&u.flying&&!(u.net39>s.time)
      ? [{x:p.x,y:p.y}] : findPath(u.x,u.y,p.x,p.y)
    if (!u.route.length) return true
  }
  const next = u.route[0]
  if(s.rules==='classic'){
    if(!turnClassic(u,next,dt))return false
  }else face(u,next)
  const d = Math.sqrt(dist2(u,next))
  const adjusted=(u.hexUntil>s.time?100:u.speed)*Math.max(.01,1+(u.fx25?.speed||0))*(u.slow>0 ? 1-(u.moveSlow??.45) : 1)*(u.buff>0 ? 1.17 : 1)*(1+(u.windSpeed||0))
  // Hex replaces normal movement with its own 100-unit speed.
  const length = (s.rules==='classic'&&adjusted>0&&!(u.hexUntil>s.time)
    ? Math.max(150,Math.min(adjusted,heroRules.MaxUnitSpeed))
    : Math.min(adjusted,u.kind==='hero'?heroRules.MaxUnitSpeed:550))*dt
  if (d<=length) {
    u.x = next.x
    u.y = next.y
    u.route.shift()
  } else if (s.rules!=='classic' || !steerClassic(s,u,next,length,d)) {
    u.x += length*(next.x-u.x)/d
    u.y += length*(next.y-u.y)/d
  }
  if (u.anim !== 'spell') u.anim = 'walk'
  return !u.route.length
}
function push(s,u,dt) {
  const path = paths[u.lane][u.marchTeam??u.team]
  const p = path[u.waypoint]
  const dest = u.formation && open(p.x,p.y+u.formation) ? {x:p.x,y:p.y+u.formation} : p
  if (walk(s,u,dest,dt)) u.waypoint = Math.min(u.waypoint+1,path.length-1)
}
// Attack-move approximations for the web simulation. Include the last leg
// from each side lane to the opposing castle when measuring lateral drift.
const chaseRadius50=650, chaseSeconds50=3, laneWidth50=500
function onMarchRoute(u){
  const path=paths[u.lane][u.team]
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],dx=b.x-a.x,dy=b.y-a.y
    const px=u.x-a.x,py=u.y-a.y
    const t=clamp((px*dx+py*dy)/(dx*dx+dy*dy),0,1)
    if((px-t*dx)**2+(py-t*dy)**2<=laneWidth50**2)return true
  }
  return false
}
function scanTarget(s,u,interceptDist2=0) {
  const stationary = structure(u)
  const radius = stationary ? u.range : u.acquisition ?? (u.kind === 'hero' ? 665 : 595)
  let focus, best = Infinity
  for (const enemy of s.units) {
    if (enemy.invulnerable || concealed36(s,u.team,enemy) || enemy.team===u.team || enemy.hp<=0 || (stationary && structure(enemy))) continue
    if (s.rules==='classic' && enemy.kind==='tower' && u.range+65 < enemy.approach) continue
    const d = dist2(u,enemy)
    // During a pursuit only consider nearby troops that can intercept it.
    if(interceptDist2 && (enemy.kind!=='creep' || d>interceptDist2))continue
    if(enemy.kind==='hero' && d>u.range**2 &&
       (u.regroup50>s.time || u.dropHero50===enemy.id))continue
    if (d>radius**2 || (s.fog && !seenBy(s,u.team,enemy))) continue
    if (u.mode==='follow'&&u.owner&&d>classicReach(u,enemy)**2)continue
    // Towers prioritize creeps, defending heroes protect their own team.
    const cost = d + (stationary && enemy.kind==='hero' ? radius**2 : 0) -
      (u.kind==='hero' && enemy.kind==='hero' ? 200*200 : 0)
    if (cost<best) {focus=enemy;best=cost}
  }
  u.scanAt=s.time+0.22
  return focus
}
function acquire(s,u){
  const focus=scanTarget(s,u)
  u.target=focus?.id || 0
  return focus
}
function pursueHero(s,u,v){
  // Never redirect a swing that is still in reach, including its range buffer.
  const d=dist2(u,v)
  if(d<=(s.rules==='classic'?classicReach(u,v):u.range)**2)return v
  if(u.windup)cancelAttack(u)
  const blocked=u.dropHero50===v.id || u.regroup50>s.time
  const start=u.chase50??={x:u.x,y:u.y,until:s.time+chaseSeconds50}
  if(blocked || s.time>=start.until || dist2(u,start)>=chaseRadius50**2 || !onMarchRoute(u)){
    // Keep moving along the original route. A hero still next to the wave
    // may be hit, but hovering just outside melee reach cannot restart a chase.
    if(!blocked){
      u.dropHero50=v.id
      u.regroup50=s.time+2
    }
    u.target=0
    delete u.chase50
    delete u.route
    return acquire(s,u)
  }
  if(u.scanAt<=s.time){
    const closer=scanTarget(s,u,Math.min(d,Math.max(360,u.range+120)**2))
    if(closer){
      u.target=closer.id
      delete u.route
      delete u.chase50
      return closer
    }
  }
  return v
}
function attackRoll(s,u,v) {
  if(u.hide30>s.time&&u.cloakUntil===u.hide30)delete u.cloakUntil
  u.swings=(u.swings||0)+1
  return u.kind==='hero'?rollDamage(s,u,heroes.get(u.code)):u.dice?rollDamage(s,u,u):u.damage
}
function attack(s,u,v,dt) {
  const delay=u.kind==='hero' ? heroes.get(u.code).cooldown*Math.max(.2,u.attackFactor*(u.buff>0 ? .64/.87 : 1))
    : u.cooldown??(structure(u) ? .98 : 1.19)
  if(s.rules==='classic'){
    const period=delay*(u.form?.period??1)/attackRate25(u)
    return classicAttack(s,u,v,dt,period,attackRoll,impact,emit,arrow39)
  }
  face(u,v)
  if (u.attackAt > s.time || u.castAt > s.time) return
  const amount=attackRoll(s,u,v)
  u.attackAt=s.time+delay/(1+(u.fx25?.rate||0))
  u.anim='attack'
  u.animUntil=s.time+0.41
  if (u.range>300) emit(s,'shot',v,'',u,{team:u.team,source:u.id,target:v.id})
  impact(s,u,v,amount)
}
function impact(s,u,v,amount,arrow) {
  if(s.rules!=='classic'&&u.fx25?.power)amount*=1+u.fx25.power
  if(s.rules==='classic'){
    if(v.hp<=0||v.invulnerable||v.immuneUntil>s.time||v.liftUntil>s.time||v.spawnUntil>s.time)return
    if(u.hazeUntil>s.time&&proc(s,u,u.missChance??32))return
    if(defend39(s,u,v,apiFor(s)))return
    amount=power39(s,u,v,attackDamage25(u,amount),arrow,apiFor(s))
  }
  if (u.kind==='hero' && u.hp>0) {
    amount=passiveHit(s,u,v,amount,apiFor(s))
    amount=gearHit(s,u,v,amount,apiFor(s))
    if (u.buff>0) amount*=1+u.bonus
  }
  if (u.aura>0) amount*=1+u.boost
  if (s.rules!=='classic' && structure(v)) {
    if (u.siege) amount*=1.7
    if (u.kind==='hero') amount*=.8
  }
  if(v.kind==='hero')amount=defendHit(s,u,v,amount,apiFor(s))
  if(amount<=0)return
  const hp=v.hp
  const {frost,voodoo,reflect}=v.fx25||{}
  hurt(s,u,v,amount)
  if(s.rules==='classic'&&hp>v.hp&&(u.troop39||v.troop39||arrow))hit39(s,u,v,amount,hp-v.hp,arrow,apiFor(s))
  if(s.rules==='classic'&&hp>v.hp&&!structure(u)&&!structure(v)&&u.hp>0){
    const dealt=hp-v.hp
    if(u.range<=300&&u.fx25?.leech)apiFor(s).heal(u,u,dealt*u.fx25.leech)
    if(v.hp>0)auraOnAttack25(s,u,v,apiFor(s),proc)
    if(u.range<=300&&reflect)hurt(s,v,u,dealt*reflect,true)
    if(u.hp>0&&!(u.magicUntil>s.time||u.immuneUntil>s.time||u.liftUntil>s.time||u.judge)){
      if(frost&&u.range<=300)slow25(s,u,'frostArmor',v,frost,.4,.25)
      if(voodoo){hurt(s,v,u,1,true);stun25(s,u,'voodoo',v,voodoo)}
    }
  }
  if (u.hp>0 && u.aura>0 && u.auraId==='AUav' && !structure(v)) u.hp=Math.min(u.maxHp,u.hp+Math.floor((hp-v.hp)*0.25))
  if (v.aura>0 && v.auraId==='AEah' && !structure(u) && u.range<300 && v.hp>0)
    hurt(s,v,u,(hp-v.hp)*0.2,true)
}
function act(s,u,dt,units) {
  if(u.stopUntil41>s.time)return
  if(u.order39||u.channel39||u.bind39>s.time||u.troop39&&u.castAt>s.time)return
  if (u.spawner || u.dummy || (structure(u)&&u.damage<=0)) return
  if (u.stun>0) {if(u.windup)cancelAttack(u);u.anim='stand';return}
  if (u.animUntil<=s.time || !u.animUntil) u.anim='stand'
  if (u.mode==='stop' || u.portalAt) return
  if(u.hexUntil>s.time){
    if(u.windup)cancelAttack(u)
    if(u.mode==='move'&&walk(s,u,u.goal,dt))resetAim(u)
    return
  }
  if (u.commander)return defend36(s,u,dt,units,attack)
  if(s.rules==='classic'&&u.owner){
    if(turn44(s,u,dt,units,walk,resetAim,apiFor(s)))return
    if(u.worker&&u.mode==='lane')return push(s,u,dt)
  }
  if (u.worker)return workerTurn(s,u,dt,units,walk)
  if (u.scout30)return push(s,u,dt)
  if(u.sapper30&&u.troop39){
    if(!detonate39(s,u,apiFor(s)))push(s,u,dt)
    return
  }
  if (u.sapper30){
    const victims=s.units.filter(v=>v.team!==u.team&&v.hp>0&&!v.invulnerable&&!v.flying&&dist2(u,v)<=240**2)
    if(victims.some(v=>dist2(u,v)<=(structure(v)?190:90)**2)){
      emit(s,'skill',u,'Phát nổ',u,{element:'fire',radius:240})
      for(const v of victims)hurt(s,u,v,structure(v)?750:250,true)
      u.hp=0
      u.removeAt=s.time+.3
      u.anim='death'
      return
    }
    return push(s,u,dt)
  }
  if (u.mode==='move') {
    if (walk(s,u,u.goal,dt)) resetAim(u,u.heal35?'stop':'guard')
    return
  }
  const pilot=u.auto&&!u.bot&&s.autoVersion35
  if(pilot&&laneTurn(s,u,units,()=>paths[u.lane][u.team][u.waypoint],resetAim,advance,walk,dt))return
  const fixed = structure(u)||!!(u.summonedBy&&u.mapCode&&!u.speed)
  let v=units.get(u.target)
  const leash=fixed?(v && u.windup?classicReach(u,v):u.range):Math.max(900,u.acquisition||0)
  if (!v || v.invulnerable || v.hp<=0 || concealed36(s,u.team,v) || (s.fog && !seenBy(s,u.team,v)) || (u.mode!=='attack' && dist2(u,v)>leash**2)) {
    if(u.windup)cancelAttack(u)
    // A dedicated strike must not turn into a guard attack on a different type.
    // While held, the client can issue another matching order on the next scan.
    if (u.mode==='attack' && u.attackOnly) {
      resetAim(u,'stop')
      return
    }
    if (u.mode==='attack') resetAim(u)
    u.target=0
    v=null
  }
  const wave=s.laneChase50 && u.kind==='creep' && u.mode==='lane' && u.team<2 &&
    !u.boss && !u.owner && !u.summonedBy && !u.hired && !u.survivalWave
  if(wave){
    if(!v && u.chase50){delete u.chase50;delete u.route}
    if(u.dropHero50){
      const old=units.get(u.dropHero50)
      if(!old || old.hp<=0 || dist2(u,old)>(u.acquisition??595)**2)delete u.dropHero50
    }
    if(u.regroup50<=s.time)delete u.regroup50
  }
  // Only the bot planner may choose a new victim. Otherwise guard acquisition
  // immediately chases the nearest hero between decisions after a last hit.
  if (!v && !u.bot && !pilot && u.scanAt<=s.time) v=acquire(s,u)
  if(wave && v?.kind==='hero')v=pursueHero(s,u,v)
  if (v) {
    const reach=s.rules==='classic'?classicReach(u,v):u.range+(v.kind==='base'?165:v.kind==='tower'?65:0)
    if (dist2(u,v)<=reach**2) attack(s,u,v,dt)
    else {
      if(u.windup)cancelAttack(u)
      if(u.mode==='follow'&&u.owner)u.target=0
      else if(!fixed){
        const reached=walk(s,u,v,dt)
        // Old waves no longer time out in Classic. If the target is on a
        // cliff or behind an impassable tile, resume the lane instead of
        // repeatedly rebuilding the same impossible route every tick.
        if(reached&&s.rules==='classic'&&u.kind==='creep'&&u.mode==='lane'&&dist2(u,v)>reach**2){
          u.target=0
          u.scanAt=s.time+.6
        }
      }
    }
  } else if (u.mode==='lane') push(s,u,dt)
}

function cool(u,key,dt) {
  if (u[key]>0) u[key]=Math.max(0,Math.round((u[key]-dt)*10000)/10000)
}
function restore(s,h) {
  if(s.rules==='training'){practiceReset(s,h);return}
  if(h.rebirthHere)delete h.rebirthHere
  else {
    const index=s.units.filter(u=>u.kind==='hero' && u.team===h.team).indexOf(h)
    Object.assign(h,heroSpawn(s,h.team,index))
  }
  h.hp=h.ankh30?Math.min(h.maxHp,3000):h.maxHp
  h.mp=h.ankh30?Math.min(h.maxMp,1500):h.maxMp
  delete h.ankh30
  h.anim='stand'
  h.thinkAt=s.time
  h.spawnUntil=s.time+1.5
  resetAim(h)
}
function updateHero(s,h,dt,income) {
  for (let i=0;i<4;i++) cool(h.cd,i,dt)
  if (income && s.rules!=='classic') {
    const coins=s.rules==='fast'?11:7
    h.gold+=coins
    h.earned+=coins
    if (s.nextIncome%24===0) h.wood++
  }
  if (h.hp<=0) {
    if(h.mines)tickClassicMines(s,h,apiFor(s))
    cool(h,'respawn',dt)
    if (h.respawn<=0) restore(s,h)
    return
  }
  abilityTick(s,h,dt,apiFor(s))
  gearTick(s,h,dt,apiFor(s))
  if (h.shieldUntil<=s.time) h.shield=0
  if (income) {
    if(!recoverAtFountain(s,h)){
      h.hp=Math.min(h.maxHp,round(h.hp+h.hpRegen))
      h.mp=Math.min(h.maxMp,round(h.mp+h.mpRegen))
    }
    if(s.rules!=='classic')reward(s,h,s.rules==='fast'?7:3)
  }
  if(h.stopUntil41>s.time)return
  if(h.portalAt){
    if(h.stun>0 || h.root>0 || h.hexUntil>s.time)resetAim(h)
    else if(s.time+1e-7>=h.portalAt){
      Object.assign(h,h.portalGoal)
      resetAim(h)
      emit(s,'msg',h,'Đã dịch chuyển về nhà')
    }
  }
  if (!h.bot && (h.heal35||h.auto&&s.autoVersion35)) {
    autoTurn(s,h,resetAim,advance)
  } else if ((h.bot||h.auto) && h.thinkAt<=s.time) {
    h.thinkAt=s.time+[1.1,0.65,0.4,0.23,0.17][h.difficulty]
    think(botView(s,h.team),h,a=>issue(s,h,a,true),lane=>advance(h,lane))
  }
}
function tick(s,dt) {
  s.time=Math.round((s.time+dt)*1e6)/1e6
  if(s.rules!=='training')eventTick(s,dt,apiFor(s))
  if(s.sunHold41!=null||s.fields41)tickTimeStop41(s,dt)
  const income=s.nextIncome<=s.time
  s.units=s.units.filter(u=>!(u.removeAt<=s.time || u.expires<=s.time))
  if(s.rules==='classic'){
    boarding44(s,apiFor(s),resetAim)
    troopTick39(s,apiFor(s))
  }
  const units=new Map()
  const first=(Math.round(s.time*20)+s.seed)%2
  const countAtStart=s.units.length
  for(let i=0;i<s.units.length;i++) {
    const u=s.units[first && i<countAtStart ? countAtStart-i-1 : i]
    units.set(u.id,u)
    const controlled=!!u.control25
    if(s.rules==='classic'||u.mod25)tick25(s,u)
    if(income&&u.hp>0&&(u.kind==='hero'||u.healingWard30))pulse30(s,u,apiFor(s))
    if(income&&s.rules!=='classic'&&u.hp>0&&u.fx25?.unholy)u.hp=Math.min(u.maxHp,u.hp+u.fx25.unholy)
    if(income&&u.troop39&&u.hp>0&&u.mpRegen>0)u.mp=Math.min(u.maxMp,Math.round((u.mp+u.mpRegen)*1e6)/1e6)
    if (u.kind==='hero') updateHero(s,u,dt,income)
    else if(income && (u.kind==='creep'||u.commander))recoverAtFountain(s,u)
    if (!structure(u)||s.rules==='classic') {
      cool(u,'root',dt)
      if(!controlled&&!u.control25){cool(u,'stun',dt);cool(u,'slow',dt)}
      if(!u.slow && (u.moveSlow!=null||u.attackSlow!=null)){delete u.moveSlow;delete u.attackSlow}
      cool(u,'aura',dt)
      cool(u,'buff',dt)
    }
  }
  if(s.rules==='classic')for(const u of s.units){
    if(u.hp<=0||!u.fx25)continue
    if(u.fx25.plague||u.fx25.brilliance||u.fx25.unholy)auraPulse25(s,u,apiFor(s))
    if(income&&u.fx25?.regen&&u.hp>0)u.hp=Math.min(u.maxHp,round(u.hp+u.maxHp*u.fx25.regen))
  }
  if (income) s.nextIncome++
  for (let t=0;t<2;t++) if (s.orders[t]?.until<=s.time) s.orders[t]=null
  if(s.rules==='classic')classicProjectiles(s,dt,units,impact,emit)
  if(s.winner!==null)return
  // Alternate initiative to avoid giving one faction all simultaneous last hits.
  const count=s.units.length, reverse=(Math.floor(s.time*20)+s.seed)%2
  for (let i=0;i<count;i++) {
    const u=s.units[reverse?count-1-i:i]
    if (u.hp>0) act(s,u,dt,units)
    if (s.winner!==null) return
  }
  if(s.bolts?.length)tickClassicBolts(s,units,apiFor(s))
}
