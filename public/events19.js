import {slow25} from './status25.js'
import {summonCommander50} from './commanders36.js'
import {sites50,inside50,warning50,pan50,blast50,march50,countdown50} from './ritual50.js'
import {initTroop39,judgeCast39} from './creepSkills39.js'
import {spells39,troops39} from './creepData39.js'
// Classic timers and unit codes from source/map.j. See EVENTS.md for the
// conversion of Warcraft III attacks, stat overrides and independent rules.
import { LANES } from './world.js'
import { unitRows, defenses, damageFactors } from './classicUnits19.js'

// Custom_V1 combat types, with Units/MiscGame.txt overrides from JDay199b.
const armorIndex={small:0,medium:1,large:2,fort:3,normal:4,hero:5,divine:6,none:7}
export function classicDamageFactor(from,target,magic=false) {
  if((magic||from.attackType==='magic') && (target.judge||target.spellImmune39)) return 0
  const type=magic?'spells':from.attackType||(from.kind==='hero'?'hero':from.siege?'siege':'normal')
  const armor=target.armorType||(target.kind==='hero'?'hero':target.kind==='creep'?'large':'fort')
  return damageFactors[type]?.[armorIndex[armor]]??1
}

function classicHp(s,u,hp) {
  if(u.team>1||u.owner)return hp
  const ranks=(s.flagCount?.[u.team]||0)+(s.tithe?1:0)
  return Math.round(hp*(100+30*ranks)/100)
}

// Warcraft's handicap scales maximum health, preserving the current fraction.
export function applyClassicHandicap(s,team) {
  if(s.rules!=='classic'||team>1)return
  for(const u of s.units) {
    if(u.team!==team||u.hp<=0||u.owner||u.kind==='hero')continue
    const base=u.baseLife50??unitRows[u.mapCode]?.[0]
    if(!base)continue
    const max=classicHp(s,u,base)
    u.hp=Math.max(1,Math.round(max*u.hp/u.maxHp))
    u.maxHp=max
  }
}

export function applyClassicUnit(s,u,code=u.mapCode||u.code) {
  if(s.rules!=='classic'||!unitRows[code])return u
  const [base,armor,speed,hpRegen,damage,dice,sides,range,cooldown,acquire,attackType,armorType,upgrade]=unitRows[code]
  const hp=classicHp(s,u,base)
  // Trig_DdayWarning researches three ranks of Rhme and Rume (ratd).
  const rolls=dice+(upgrade&&s.time>=855&&u.team<2&&!u.owner?3:0)
  Object.assign(u,{mapCode:code,maxHp:hp,hp,armor,speed,hpRegen,damage:damage+rolls*(sides+1)/2,
    dice:rolls,sides,range,cooldown,acquisition:u.kind==='creep'?Math.max(range,acquire):range,
    attackType,armorType})
  if(attackType==='siege')u.siege=true
  else delete u.siege
  if(!s.statsOnly)initTroop39(s,u)
  return u
}

function classicDefenses(s,api) {
  s.flagCount=[0,0]
  const existing=new Map()
  for(const u of s.units) {
    if(u.kind==='base')applyClassicUnit(s,u)
    if(u.kind==='tower')existing.set(u.x+','+u.y,u)
  }
  for(const [team,code,x,y] of defenses) {
    // Keep the pre-existing 12 IDs and the two available faction tower meshes.
    const lane=y>-1200?0:y<-2752?2:1
    const u=existing.get(x+','+y)||api.create('tower',team,team?'owtw':'hgtw',{x,y},lane,1,0,0,0,0)
    applyClassicUnit(s,u,code)
    // Cliff towers are meant to be attacked at range. Leave the original
    // coordinates intact and expose the minimum walkable approach to the AI.
    const p=api.snap(x,y,1600)
    if(!p||p.x!==x||p.y!==y)u.approach=p?Math.ceil(Math.hypot(p.x-x,p.y-y)):1600
  }
}

const center = {x:272,y:-1984,team:2}
const sides = ['Ánh Sáng','Bóng Tối']
const road = ['trên','giữa','dưới']
const spawnPoints = [
  [0,0,-3968,-704],[0,2,-3968,-2880],[1,0,4224,-1024],[1,2,4288,-3328]
]
// Rect_085, 067, 090, 087, 070, 088. First row marches toward the Castle.
const neutralPoints = [
  [[-1168,416],[-624,-1920],[-1360,-4032]],
  [[1632,304],[960,-1968],[1632,-3968]]
]
// [time, units per lane, Light, Dark, hp, damage, range]
const waves = [
  [15,2,'nrel','ntrv',800,15,145],
  [70,2,'ntks','nane',800,26,145],
  [120,2,'nplg','nnws',900,34,145],
  [200,2,'u00H','u00I',550,80,670],
  [350,1,'ntrd','n018',1600,64,455],
  [400,2,'u00H','u00I',550,80,670],
  [500,1,'ngrd','nrwm',2000,50,455],
  [700,2,'nowe','nsln',1000,80,175],
  [900,1,'nmgd','nbdo',2500,150,230],
  [1100,1,'Ecen','Nmag',3000,70,350],
  [1300,2,'n01Z','n020',1800,80,170],
  [2300,2,'nsgb','njgb',3500,200,180],
  [2500,2,'nano','nsbm',4500,300,180],
  [2700,1,'e00L','u00J',5000,350,600],
  [3000,1,'n02M','u00G',6000,400,600]
]
const milestones = [
  [855,'Ngày phán xét đến gần · Quân tinh nhuệ ra trận'],
  [860,'Cenarius và Mannoroth tiến ra đường giữa'],
  [1500,'Phán xét I · Chuẩn bị phòng thủ'],
  [1515,'Phán xét I · Quân trung lập tấn công'],
  [1725,'Sắp có quân tiếp viện trên không'],
  [1755,'Long quân xuất trận'],
  [1800,'Phán xét II · Chuẩn bị phòng thủ'],
  [1805,'Lính và công trình tăng 30% sinh lực'],
  [1815,'Phán xét II · Người đá tấn công'],
  [2150,'Giờ phán xét · Judge sắp xuất hiện'],
  [2172,'Cảnh báo · Chấn động ở cầu giữa'],
  [2177,'Judge xuất hiện ở cầu giữa'],
  [2355,'Thưởng hạ tướng ×2 · Có thể phá trại lính'],
  [2600,'Mưa sao băng · Tránh vùng sét đánh']
]
const deadline = (s,t) => s.rules==='fast' ? Math.ceil(t/4) : t
const distance = (a,b) => (a.x-b.x)**2+(a.y-b.y)**2
const scaleHp = (u,factor) => {
  u.hp=Math.round(u.hp*factor)
  u.maxHp=Math.round(u.maxHp*factor)
}
const interval = s => s.rules==='fast' ? 12 : s.rules==='custom' ? s.settings.waveInterval : 20
const longGame = s => ['classic','random','botbattle'].includes(s.rules)
const notify = (api,text,p=center) => api.emit('msg',p,text)

export function initEvents(s,api) {
  s.spawners=[]
  s.cycle=0
  s.rotations=[false,false,false]
  s.reinforceAt=0
  s.nextPulse=1
  s.judgeId=0
  s.tithe=false
  if (s.rules==='survival') {
    s.units=s.units.filter(u=>u.team===0)
    s.nextRegular=s.nextWave=5
    s.survival={kills:0,bosses:0,cleared:0,remaining:{}}
    notify(api,'Giữ vững Castle · Cứ 5 đợt có một thủ lĩnh')
    return
  }
  if(s.rules==='custom') s.nextWave=s.nextRegular=interval(s)
  s.nextWave=Math.min(s.nextRegular,deadline(s,waves[0][0]))
  if(s.rules==='classic'){
    s.ritual50=0
    classicDefenses(s,api)
  }
  else if (longGame(s)) {
    // The random and bot-battle variants retain their previous pacing.
    for(const u of s.units) {
      if(u.kind==='base') {
        scaleHp(u,4.6)
        u.armor=18
        u.damage=225
        u.range=800
      } else if(u.kind==='tower') {
        scaleHp(u,4)
        u.armor=13
        u.damage=145
      }
    }
  }
  for(const [team,lane,x,y] of spawnPoints) if(s.lanes.includes(lane)) {
    const u=api.create('tower',team,team?'usep':'hbar',{x,y},lane,2500,0,0,0,6)
    u.name=(team?'Hầm mộ':'Doanh trại')+' đường '+road[lane]
    Object.assign(u,{spawner:true,invulnerable:true,mode:'stop'})
    applyClassicUnit(s,u)
    s.spawners.push(u.id)
  }
}

// All units are ordinary simulation entities. Store only IDs in side tables
// so that JSON replay, host rejoin and pause/resume do not create stale refs.
function march(s,api,team,lane,code,i,n,hp,dmg,range,options={}) {
  const dir=options.marchTeam??team
  const [x,y]=options.origin||LANES[lane].at(dir?-1:0)
  const formation=(i-(n-1)/2)*105
  const point=api.snap(x+(dir?1:-1)*Math.floor(i/2)*83,y+formation)||{x,y}
  const factor=s.tithe && team!==2 ? 1.3 : 1
  const u=api.create('creep',team,code,point,lane,Math.round(hp*factor),Math.round(dmg),range,
    options.speed||265,options.armor??2)
  Object.assign(u,{mode:'lane',waypoint:options.waypoint??1,formation})
  if(s.rules!=='classic')u.expires=s.time+160
  if(team===2) u.marchTeam=dir
  if(options.siege)u.siege=true
  return applyClassicUnit(s,u)
}
function boss(u,name,bonus,at) {
  Object.assign(u,{boss:true,name,bonusGold:bonus,powerAt:at+5})
  return u
}
function special(s,api,[at,n,light,dark,hp,damage,range]) {
  const cannon=light==='u00H'
  const index=s.units.length
  api.wave(n,[light,dark],true)
  const fast=s.rules==='fast'
  for(let k=index;k<s.units.length;k++) {
    const u=s.units[k]
    const health=at===120?(u.team?800:1000):at===1100&&u.team?3300:hp
    u.maxHp=u.hp=Math.round(health*(fast?0.72:1)*(s.tithe?1.3:1))
    u.damage=at===900&&u.team?160:at===1100&&!u.team?50:damage
    u.range=range
    u.siege=cannon||at>=2300
    u.special=true
    applyClassicUnit(s,u)
    if(at===1100)boss(u,u.team?(s.rules==='classic'?'Magtheridon':'Mannoroth'):'Cenarius',240,s.time)
  }
  if((at===2300||at===2500)&&s.lanes.includes(1)) {
    for(const t of [0,1]) {
      const u=march(s,api,t,1,t?'n001':'n00I',0,1,2500,100,200,{speed:320})
      boss(u,'Phó tướng '+sides[t],380,s.time)
    }
  }
  if(cannon)notify(api,'Đại bác viện binh đã xuất trận')
  else if(at>=2300)notify(api,'Viện quân tinh nhuệ · Đợt '+(waves.findIndex(w=>w[0]===at)-10))
}

// Unit variants with the same skeleton use their parent mesh and carry
// their map object ID separately. The captain is the final member.
const formations=[
  ['hfoo','ugho','h005','u002',420,18,145],
  ['earc','ohun','e001','o003',350,23,470],
  ['hrif','ucry','h006','u003',500,26,450],
  ['hkni','uabo','h007','u004',890,34,155],
  ['ebal','umtw',null,null,390,61,590],
  ['hmpr','uskm',null,null,465,28,470]
]
const elite=[
  ['hhes','nfel','hcth','n007',555,20,145],
  ['eshd','ndqv','e002','n009',950,40,500],
  ['nwzd','nrvi',null,null,1200,40,500],
  ['nbld','nfot','n008','n00B',1180,54,155]
]
function regular(s,api,reinforce=false) {
  if(!reinforce) {
    s.cycle=s.cycle%7+1
    if(s.cycle===7) return
    if(s.cycle===4) s.reinforceAt=s.time+3
  }
  const stage=reinforce?1:s.cycle
  const advanced=s.time>=855
  const rotate=stage===4?2:stage-1
  let group=formations[stage-1]
  if(advanced&&stage===3)group=elite[2]
  if(advanced&&[1,2,4].includes(stage)) {
    s.rotations[rotate]=!s.rotations[rotate]
    if(s.rotations[rotate])group=elite[stage-1]
    else if(stage===2)group=['nssn','nskm','n006','n00A',1000,33,550]
  }
  const blocked=s.units.filter(u=>u.spawner&&u.hp<=0)
  const tier=Math.floor(s.time/180), late=Math.max(0,Math.floor((s.time-2355)/100))
  let produced=0
  for(const lane of s.lanes) for(const t of [0,1]) {
    if(blocked.some(u=>u.team===t&&u.lane===lane))continue
    const mid=lane===1
    const dragon=stage===5&&s.time>=1755&&lane===t*2
    const rotated=advanced&&stage<=4
    let n=(mid?[5,4,3,3,3,0]:[4,3,2,2,2,3])[stage-1]
    if(rotated&&(stage===2||stage===3||group[1]==='nfel'&&t===1))n--
    if(reinforce&&!mid&&!t)n--
    if(dragon)n=1
    for(let i=0;i<n;i++) {
      const leader=i===n-1&&group[t+2]
      const code=dragon?(t?'nbdo':'nbzd'):leader&&group===formations[0]?leader:group[t]
      const hp=dragon?2400:group[4]+(leader?200:0)+tier*29+late*165
      const damage=dragon?120:group[5]+(leader?17:0)+tier*2.7+late*16
      const u=march(s,api,t,lane,code,i,n,hp,damage,dragon?500:group[6],
        {siege:stage===5,speed:stage===5?240:280})
      u.mapCode=dragon&&t?'nbwm':leader||code
      if(u.mapCode!==code)applyClassicUnit(s,u)
      u.regular=true
      produced++
    }
  }
  if(produced&&!reinforce)s.wave++
}
function invasion(s,api,first) {
  const n=first?5:3
  for(const target of [0,1]) for(const lane of s.lanes) {
    const marchTeam=1-target, origin=neutralPoints[target][lane]
    const path=LANES[lane]
    let waypoint=0
    while(waypoint<path.length-1 && (path.at(marchTeam?-1-waypoint:waypoint)[0]-origin[0])*(marchTeam?-1:1)<0)waypoint++
    for(let i=0;i<n;i++) {
      const u=march(s,api,2,lane,first?'n00W':'n00U',i,n,first?1000:1800,80,170,
        {origin,marchTeam,waypoint,speed:235,armor:first?3:5})
      u.invasion=first?1:2
    }
  }
  s.wave++
}
function milestone(s,api,[at,text]) {
  if(at===860&&s.rules==='classic')text='Cenarius và Magtheridon tiến ra đường giữa'
  notify(api,at===2600&&s.rules==='classic'?'Mưa sao băng · Toàn bản đồ chịu sát thương mỗi 10 giây':text)
  if(at===855&&s.rules==='classic') {
    for(const u of s.units)if(u.team<2&&!u.owner&&u.hp>0&&unitRows[u.mapCode]?.[12]) {
      u.dice+=3
      u.damage+=3*(u.sides+1)/2
    }
  } else if(at===860&&s.lanes.includes(1)) {
    for(const t of [0,1]) {
      const u=march(s,api,t,1,t?'Nmag':'Ecen',0,1,t?3300:3000,t?70:50,350,
        {origin:t?[1776,-1920]:[-1520,-1952],waypoint:3})
      boss(u,t?(s.rules==='classic'?'Magtheridon':'Mannoroth'):'Cenarius',300,s.time)
    }
  } else if(at===1515||at===1815) invasion(s,api,at===1515)
  else if(at===1755) {
    for(const t of [0,1]) {
      const [x,y]=t?[6656,-2880]:[-5824,-2496]
      const u=api.create('creep',t,t?'ndrk':'ndrz',{x,y},1,2500,0,0,0,0)
      Object.assign(u,{mode:'stop',invulnerable:true,vendor:true,name:'Long điện'})
    }
  } else if(at===1805) {
    s.tithe=true
    if(s.rules==='classic')for(const t of [0,1])applyClassicHandicap(s,t)
    else for(const u of s.units)if(u.team<2&&u.hp>0&&u.kind!=='hero'&&!u.owner)scaleHp(u,1.3)
  } else if(at===2177) {
    const u=boss(api.create('creep',2,'N010',center,1,40000,250,300,300,14),'Judge',1500,s.time)
    applyClassicUnit(s,u)
    Object.assign(u,{mode:'guard',judge:true,expires:s.time+deadline(s,360),facing:0})
    if(s.rules==='classic')u.magicUntil=u.expires
    s.judgeId=u.id
  } else if(at===2355) {
    s.bounty=2
    for(const u of s.units) if(u.spawner)u.invulnerable=false
  } else if(at===2600) {
    // The map uses an almost invisible 0.01 scale unit as a spell source.
    s.skyTear={code:'n019',...(s.rules==='classic'?{mp:troops39.n019.initial-spells39.A030.cost,maxMp:troops39.n019.mana,recast39:s.time+spells39.A030.duration,ready39:{A030:s.time+spells39.A030.cd},last39:'A030'}:{}),x:-160,y:-1888,team:2,kind:'creep',expires:s.time+deadline(s,180),castAt:s.time+(s.rules==='classic'?10:5)}
  }
}

function pulse(s,api) {
  if(s.rules==='classic') {
    for(const u of s.units)if(u.kind!=='hero'&&!u.commander&&u.hp>0&&u.hp<u.maxHp&&u.hpRegen>0)
      u.hp=Math.min(u.maxHp,u.hp+u.hpRegen)
  } else if(longGame(s)&&s.time<1805) {
    for(const u of s.units) {
      if(u.hp<=0||u.hp>=u.maxHp||u.spawner||!['tower','base'].includes(u.kind))continue
      if(u.attackAt<s.time-8)u.hp=Math.min(u.maxHp,u.hp+(u.kind==='base'?35:12))
    }
  }
  if(s.judgeId&&!s.units.some(u=>u.id===s.judgeId&&u.hp>0&&u.expires>s.time)){
    notify(api,'Judge đã rời chiến trường')
    s.judgeId=0
  }
  for(const b of s.units) {
    if(!b.boss||b.hp<=0||b.expires<=s.time)continue
    if(s.rules==='classic') {
      if(b.judge)judgeCast39(s,b,api)
      continue
    }
    if(b.powerAt>s.time||b.stun>0)continue
    const targets=s.units.filter(u=>u.hp>0&&!u.invulnerable&&u.team!==b.team&&
      (u.kind==='hero'||u.kind==='creep')&&distance(u,b)<(b.judge?800:370)**2)
    if(!targets.length)continue
    targets.sort((a,c)=>distance(a,b)-distance(c,b))
    b.powerAt=s.time+(b.judge?6:9)
    b.anim='spell'
    b.animUntil=s.time+.6
    api.emit('skill',b,b.judge?'Sét phán xét':'Địa chấn',b,{skill:'aoe',element:b.judge?'lightning':'earth',source:b.id})
    let prev=b
    for(const v of targets.slice(0,b.judge?16:5)) {
      if(b.hp<=0)break
      if(b.judge)api.emit('shot',v,'',prev,{team:b.team,element:'lightning',source:b.id,target:v.id})
      api.damage(b,v,b.judge?300:Math.round(b.damage*1.2))
      if(v.hp>0)slow25(s,v,'bossChill',b,b.judge?2:1)
      prev=v
    }
  }
  const sky=s.skyTear
  if(sky&&s.rules==='classic'&&sky.expires>s.time&&(sky.recast39==null||sky.recast39<=s.time)){
    const d=spells39.A030,unit=troops39.n019
    sky.mp=Math.min(unit.mana,(sky.mp??unit.initial)+unit.regen*d.duration)-d.cost
    sky.recast39=s.time+d.duration
    sky.ready39={A030:s.time+d.cd}
    sky.last39='A030'
  }
  if(sky&&sky.expires<=s.time)delete s.skyTear
  else if(sky&&sky.castAt<=s.time) {
    if(s.rules==='classic') {
      // Sky Tear's level-one A030: 500 every 10s, half on buildings.
      const d=spells39.A030
      sky.castAt=s.time+d.B
      for(const u of s.units)if(!u.invulnerable&&u.hp>0&&u.team<2&&distance(u,sky)<=d.area**2) {
        if(u.kind==='hero')api.emit('skill',u,'',null,{team:2,skill:'aoe',element:'lightning',skillId:'A030'})
        api.damage(sky,u,u.kind==='tower'||u.kind==='base'?d.A*d.C:d.A)
      }
      return
    }
    sky.castAt=s.time+5
    for(const u of s.units) if(!u.invulnerable&&u.hp>0&&u.team<2&&
        (u.kind==='hero'||u.kind==='creep')&&distance(u,sky)<1450**2) {
      api.emit('skill',u,'',null,{team:2,skill:'aoe',element:'lightning'})
      api.damage(sky,u,240)
    }
  }
}

function survivalWave(s,api) {
  const w=++s.wave
  const lane=s.lanes[(w-1)%s.lanes.length], heavy=w%5===0
  const active=w<4?[lane]:w<9?[lane,...s.lanes.filter(l=>l!==lane).slice(-1)]:s.lanes
  const scale=1+(s.size-1)*.16
  const n=Math.min(7,3+Math.floor(w/8))
  const units=['ugho','uskm','nane','uabo','n018','nnws','ntrv','nsln']
  const health=Math.round((210+w*41+w*w*1.9)*scale)
  s.survival.remaining[w]=active.length*n+Number(heavy)
  for(const l of active) {
    for(let i=0;i<n;i++) {
      const code=i===n-1?(w%3?'uskm':'umtw'):units[(w-1)%units.length]
      const u=march(s,api,1,l,code,i,n,health,14+w*3,i===n-1?485:155,
        {speed:Math.min(390,260+w*4),siege:code==='umtw'})
      u.survivalWave=w
      delete u.expires
    }
  }
  if(heavy) {
    const judge=w%15===0
    const b=march(s,api,1,lane,judge?'N010':w%10?'Nmag':'n020',0,1,health*5,70+7*w,210,{armor:7,speed:250})
    boss(b,judge?'Judge':'Thủ lĩnh đợt '+w,400+25*w,s.time)
    b.survivalWave=w
    b.judge=judge
    delete b.expires
  }
  notify(api,heavy?'Thủ lĩnh đang tới đường '+road[lane]:'Đợt '+w+' · Đường '+active.map(l=>road[l]).join(', '))
  s.nextRegular=s.nextWave=s.nextWave+Math.max(12,23-Math.floor(w/3))
}

// Independent of phase and wave indices so old saves keep their next wave.
// Snapshot both rectangles before firing deaths or creating either commander.
function ritualTick50(s,api){
  if(s.ritual50===0&&s.time>=warning50){
    s.ritual50=1
    api.emit('msg',center,'Bắt đầu triệu hồi Uther và Tichondrius · 120 giây',null,{global50:true})
  }
  if(s.ritual50===1&&s.time>=pan50){
    s.ritual50=2
    api.emit('msg',center,'Rời vùng đánh dấu ở đường giữa!',null,{global50:true})
  }
  if(s.ritual50===2&&s.time>=blast50){
    s.ritual50=3
    const victims=s.units.filter(u=>u.hp>0&&inside50(u))
    for(const u of victims)if(u.hp>0)api.explode50(u)
    for(const site of sites50){
      const u=summonCommander50(api,site)
      u.hp=u.maxHp=classicHp(s,u,u.baseLife50)
      api.emit('skill',site,'',site,{skill:'aoe',skillId:'AHfs',element:'fire',radius:512,ritualFx50:true})
      api.emit('skill',site,'',site,{skill:'aoe',skillId:'AOws',element:'earth',radius:512})
    }
    api.emit('msg',center,'Uther và Tichondrius đã xuất hiện!',null,{global50:true})
  }
  if(s.ritual50===3&&s.time>=march50){
    s.ritual50=4
    for(const u of s.units)if(u.giant50&&u.hp>0){
      u.mode='lane'
      api.emit('msg',u,u.name+' tiến công căn cứ địch',null,{global50:true})
    }
  }
}

export function eventTick(s,dt,api) {
  if(s.rules==='training')return
  if(s.rules==='survival') {
    if(s.time>=s.nextWave)survivalWave(s,api)
  } else {
    while(s.phase<milestones.length&&s.time>=deadline(s,milestones[s.phase][0]))
      milestone(s,api,milestones[s.phase++])
    if(s.reinforceAt&&s.time>=s.reinforceAt) {
      s.reinforceAt=0
      regular(s,api,true)
    }
    if(s.time>=s.nextWave) {
      if(s.special<waves.length&&s.time>=deadline(s,waves[s.special][0]))
        special(s,api,waves[s.special++])
      if(s.time>=s.nextRegular) {
        if(s.rules==='fast') {
          const start=s.units.length
          api.wave(3,null,false)
          const closed=s.units.filter(u=>u.spawner&&u.hp<=0)
          if(closed.length)s.units=s.units.filter((u,i)=>i<start||!closed.some(c=>c.team===u.team&&c.lane===u.lane))
          if(s.tithe)for(let i=start;i<s.units.length;i++)scaleHp(s.units[i],1.3)
        }else regular(s,api)
        s.nextRegular+=interval(s)
      }
      s.nextWave=s.special<waves.length?Math.min(s.nextRegular,deadline(s,waves[s.special][0])):s.nextRegular
    }
  }
  if(s.rules==='classic'&&s.ritual50<4&&s.time>=warning50)ritualTick50(s,api)
  if(s.time>=s.nextPulse) {
    s.nextPulse=Math.floor(s.time)+1
    pulse(s,api)
  }
}
function teamReward(s,team,gold,wood) {
  for(const h of s.units)if(h.kind==='hero'&&h.team===team) {
    h.gold+=gold
    h.earned=(h.earned||0)+gold
    h.wood+=wood
  }
}
export function eventDeath(s,u,killer,api) {
  if(u.spawner) notify(api,sides[u.team]+' mất nguồn lính đường '+road[u.lane],u)
  if(u.judge&&u.id===s.judgeId)s.judgeId=0
  if(u.boss&&killer.team<2) {
    const message=sides[killer.team]+' hạ '+u.name
    if(s.rules==='classic')notify(api,message,u)
    else {
      teamReward(s,killer.team,u.bonusGold,u.judge?12:3)
      notify(api,message+' · Mỗi tướng +'+u.bonusGold+' vàng',u)
    }
  }
  if(u.survivalWave&&s.survival) {
    const wave=u.survivalWave
    s.survival.kills++
    if(u.boss)s.survival.bosses++
    if(--s.survival.remaining[wave]===0) {
      delete s.survival.remaining[wave]
      s.survival.cleared++
      teamReward(s,0,120,2)
      notify(api,'Đã dọn sạch đợt '+wave+' · +120 vàng, +2 gỗ')
    }
  }
}
export function getEventStatus(s) {
  if(s.rules==='training')return 'Luyện tập'
  const time=Math.max(0,Math.ceil(s.nextWave-s.time))
  const ritual=countdown50(s)
  if(ritual)return ritual
  if(s.judgeId)return 'Judge · Cầu giữa'
  if(s.survival)return 'Đợt '+s.wave+' · Hạ '+s.survival.kills+' · '+time+'s'
  return 'Đợt '+s.wave+' · '+time+'s'+(s.bounty===2?' · ×2':'')
}
