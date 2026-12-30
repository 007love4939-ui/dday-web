// Runtime identities, ingredients and tier chains come directly from war3map.w3t and map.j.
// Prices, bonuses and action durations below are adjusted for independent Judgement matches.
import { HEROES, ITEMS } from './data.js'
import { BASES } from './world.js'
import { newGear, forge, chains } from './equipCatalog.js'

const roles = new Map(HEROES.map(h => [h.id,h.role]))
const items = new Map()
const actions = {
  hslv:['heal',12,'Hồi 320 máu.',true],
  pclr:['mana',12,'Hồi 230 năng lượng.',true],
  stwp:['return',45,'Dịch chuyển tức thời về gần nhà chính.',true],
  spro:['protect',20,'Tạo khiên 180 cho đồng minh trong bán kính 550 trong 5 giây.',true],
  sror:['roar',24,'Tăng 20% sát thương cho đồng minh trong bán kính 550 trong 6 giây.',true],
  shas:['haste',22,'Giải làm chậm và tăng 90 tốc chạy trong 5 giây.',true],
  I008:['prayer',24,'Hồi 260 máu cho đồng minh trong bán kính 550.',true],
  I009:['stone',32,'Tạo khiên 700 trong 4 giây.',true],
  I012:['nuke',30,'Gây 350 sát thương lên quân địch trong bán kính 480.',true],
  hlst:['heal',32,'Hồi 320 máu.'],
  mnst:['mana',30,'Hồi 230 năng lượng.'],
  I00T:['convert',17,'Dùng 95 năng lượng để hồi 300 máu.'],
  I02N:['convert',13,'Dùng 95 năng lượng để hồi 450 máu.'],
  I000:['fury',26,'Tăng 25% sát thương và tăng tốc đánh trong 7 giây.'],
  I02E:['fury',23,'Tăng 35% sát thương và tăng tốc đánh trong 7 giây.'],
  wcyc:['cyclone',22,'Làm choáng địch gần nhất trong bán kính 500 trong 1,5 giây.']
}
// gold, wood, HP, attack, armor, movement, mana
const stats = {
  hslv:[90,0,25],pclr:[70,0,10,0,0,0,20],stwp:[185,0,0,0,0,5],
  hlst:[440,1,180],mnst:[410,1,45,0,0,0,190],
  spro:[135,0,0,0,1],sror:[155,0,0,3],shas:[110,0,0,0,0,12],
  wcyc:[560,2,0,10,0,0,95],prvt:[380,0,300],rhth:[405,1,285],pmna:[380,0,50,0,0,0,235],
  brac:[380,1,70,0,4],evtl:[345,1,0,0,3,14],rwiz:[300,0,0,7,0,0,90],
  modt:[680,5,95,20],I000:[480,3,0,12,0,10],I002:[290,3,120,0,4],
  IC03:[690,5,40,22,0,12,145],IC15:[640,4,160,8,0,0,170],IC16:[710,6,160,24,0,10],
  I008:[260,1,40],I009:[285,2,35,0,1],I00T:[450,1,80,0,1,0,85],
  I00Y:[490,2,80,13,0,20],I00Z:[490,2,0,18,0,20],I012:[390,2,0,5],
  I01B:[280,1,25,6],I018:[470,2,55,10],I015:[735,3,85,17],
  I016:[590,3,0,15],I017:[310,1,145],I019:[485,2,60,0,4],I01A:[540,2,0,10,0,15],
  I02A:[1750,13,410,43,10,15],I02E:[1450,11,160,45,0,10],I02N:[1380,8,315,28,4,0,285],
  I02P:[945,5,0,36,4,12]
}
const traits = {
  I02C:{mp:180},I028:{mp:360,hpRegen:8,mpRegen:6},I00Q:{mp:115},
  I01S:{ward:260},I01R:{ward:200},I002:{ward:100},brac:{ward:120},
  evtl:{ward:80},I02P:{ward:150,pierce:7},modt:{leech:13,hpRegen:6},I02E:{leech:21,hpRegen:10},
  I01H:{shock:40},I026:{frost:1.5},I01P:{burn:50},rhth:{hpRegen:8},
  rwiz:{mpRegen:4},pmna:{mpRegen:6},mnst:{mpRegen:4},hlst:{hpRegen:6},
  I01B:{creepAura:10},I018:{creepAura:18},I015:{creepAura:28},
  I016:{creepAura:37},I017:{creepRegen:22},I019:{creepShield:60},I01A:{creepAura:20}
}
const series = [
  [355,0,0,15], [325,0,65], [445,1,0,20], [445,0,0,21], [400,0,60,14], [275,0,0,12]
]
const upgrade = new Map()
for(const [family,chain] of chains.entries()) for(const [n,id] of chain.entries()){
  const [gold,wood,hp,attack=0] = series[family]
  stats[id] = [gold+n*55,wood, hp+(family===1?n*25:0),attack+(family===1?0:family===5?n*3:n*5)]
  traits[id] = [{},{burn:10+n*10},{shock:20+n*5},{splash:20+n*5},{frost:1},{pierce:1+n*2}][family]
  if(n<3)upgrade.set(id,{next:chain[n+1],level:(n+1)*5})
}
const labels = {
  hp:v=>'+'+v+' máu',mp:v=>'+'+v+' NL',damage:v=>'+'+v+' sát thương',armor:v=>'+'+v+' giáp',
  speed:v=>'+'+v+' tốc chạy',hpRegen:v=>'+'+v+' máu/giây',mpRegen:v=>'+'+v+' NL/giây',
  leech:v=>'Hút '+v+'% máu',burn:v=>'Đốt '+v+' sát thương/giây trong bán kính 270',
  frost:v=>'Làm chậm '+String(v).replace('.',',')+' giây',shock:v=>v+'% gây thêm sát thương sét và làm chậm',
  splash:v=>'Đánh lan '+v+'%',pierce:v=>'Xuyên '+v+' giáp',ward:v=>'Khiên '+v+' trong 5 giây mỗi 12 giây',
  creepAura:v=>'Lính gần tăng '+v+'% sát thương',creepRegen:v=>'Lính gần hồi '+v+' máu/giây',
  creepShield:v=>'Lính gần nhận khiên '+v
}
function adapt(item){
  const x=stats[item.id]
  if(x){
    const [gold,wood,hp=0,damage=0,armor=0,speed=0,mp=0]=x
    Object.assign(item,{gold,wood,hp,damage,armor,speed,mp})
  }
  Object.assign(item,traits[item.id])
  const active=actions[item.id]
  if(active){
    const [effect,cd,desc,consume=false]=active
    item.active={effect,cd,desc,consume}
  }
  if(upgrade.has(item.id))item.upgrade=upgrade.get(item.id)
  item.desc=Object.entries(labels).filter(([k])=>item[k]).map(([k,fn])=>fn(item[k])).join(' · ')
  item.category=item.active?'active':item.creepAura||item.creepRegen||item.creepShield?'aura':
    item.speed>=20?'speed':item.damage>=12?'attack':item.mp?'mana':'defense'
}
export function prepareItems(catalogue=ITEMS){
  const known=new Set(catalogue.map(d=>d.id))
  for(const d of Object.values(newGear))if(!known.has(d.id))catalogue.push({...d})
  for(const d of catalogue){adapt(d);items.set(d.id,d)}
  for(const [id,source] of Object.entries(forge)){
    const d=items.get(id)
    const parts=source.parts.map(k=>items.get(k))
    // Price the complete article above the components. A complete recipe costs
    // at most the quick-buy price and its resale cannot finance an arbitrage.
    const gold=parts.reduce((v,p)=>v+p.gold,0)
    const wood=parts.reduce((v,p)=>v+p.wood,0)
    d.gold=Math.max(d.gold,gold+80)
    d.wood=Math.max(d.wood,wood+1)
    d.recipe={...source,gold:Math.max(0,d.gold-gold-80),wood:d.wood-wood,source}
  }
  return catalogue
}
prepareItems()

const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
const within=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<=r*r
const mobile=u=>u.kind==='creep'||u.kind==='hero'
const affordable=(h,d)=>h.gold>=d.gold&&h.wood>=d.wood
function priceError(h,d){
  if(h.gold<d.gold)return 'Thiếu '+(d.gold-h.gold)+' vàng'
  if(h.wood<d.wood)return 'Thiếu '+(d.wood-h.wood)+' gỗ'
}
function replace(h,indices,article){
  // Apply one combined stat delta, preventing free HP from intermediate clamps.
  const delta={hp:0,mp:0,damage:0,armor:0,speed:0}
  const account=(d,dir)=>{for(const k in delta)delta[k]+=dir*(d[k]||0)}
  const slot=indices.length?Math.min(...indices):h.items.length
  for(const i of indices.sort((a,b)=>b-a))account(items.get(h.items.splice(i,1)[0]),-1)
  if(article){h.items.splice(slot,0,article.id);account(article,1)}
  h.maxHp+=delta.hp
  h.maxMp+=delta.mp
  if(h.hp>0)h.hp=clamp(h.hp+delta.hp,1,h.maxHp)
  h.mp=clamp(h.mp+delta.mp,0,h.maxMp)
  for(const k of ['damage','armor','speed'])h[k]+=delta[k]
  h.gearLevel=h.level
  const bonuses={}
  for(const id of h.items){
    const part=traits[id]
    if(part)for(const k in part)bonuses[k]=Math.max(bonuses[k]||0,part[k])
  }
  h.gear=bonuses
}

export function missingParts(h,d){
  const pool=h.items.slice()
  return d.recipe?.parts.filter(id=>{
    const i=pool.indexOf(id)
    if(i<0)return true
    pool[i]=null
    return false
  })||[]
}
function shield(s,u,value,duration){
  u.shield=Math.max(u.shield||0,value)
  u.shieldUntil=Math.max(u.shieldUntil||0,s.time+duration)
}
function trigger(s,h,d,index,api){
  const x=d.active
  if(!x)return 'Trang bị này không có kỹ năng kích hoạt'
  if(h.hp<=0)return 'Chờ hồi sinh'
  if(h.stun>0)return 'Đang bị choáng'
  if(h.gearCD?.[x.effect]>0)return 'Còn '+Math.ceil(h.gearCD[x.effect])+' giây hồi'
  const allies=()=>s.units.filter(u=>u.hp>0&&u.team===h.team&&mobile(u)&&within(h,u,550))
  const enemies=r=>s.units.filter(u=>u.hp>0&&u.team!==h.team&&mobile(u)&&within(h,u,r))
  const damage=(u,n)=>api.damage(h,u,n)
  const heal=(u,n)=>api.heal(h,u,n)
  let point,foes
  switch(x.effect){
    case 'heal':case 'convert':
      if(h.hp>=h.maxHp)return 'Máu đã đầy'
      if(x.effect==='convert'&&h.mp<95)return 'Cần 95 năng lượng'
      break
    case 'mana': if(h.mp>=h.maxMp)return 'Năng lượng đã đầy'; break
    case 'return':{
      const [x0,y0]=BASES[h.team]
      point=api.snap(x0+(h.team?-360:360),y0)
      if(!point||within(h,point,125))return 'Đã ở gần nhà chính'
      break
    }
    case 'cyclone':case 'nuke':
      foes=enemies(x.effect==='nuke'?480:500)
      if(!foes.length)return 'Không có mục tiêu trong tầm'
      break
    case 'prayer': if(!allies().some(u=>u.hp<u.maxHp))return 'Đồng minh đã đầy máu';break
  }
  if(x.consume)replace(h,[index])
  h.gearCD??={}
  h.gearCD[x.effect]=x.cd
  switch(x.effect){
    case 'heal':heal(h,320);break
    case 'mana':h.mp=Math.min(h.maxMp,h.mp+230);break
    case 'convert':h.mp-=95;heal(h,d.id==='I02N'?450:300);break
    case 'return':
      Object.assign(h,point,{mode:'guard',target:0,recall:0,scanAt:0})
      delete h.route;delete h.goal
      break
    case 'protect':for(const u of allies())shield(s,u,180,5);break
    case 'stone':shield(s,h,700,4);break
    case 'roar':for(const u of allies()){u.aura=Math.max(u.aura||0,6);u.boost=Math.max(u.boost||0,.2)}break
    case 'prayer':for(const u of allies())if(u.hp<u.maxHp)heal(u,260);break
    case 'haste':h.slow=0;if(!h.gearHaste)h.speed+=90;h.gearHaste=5;break
    case 'fury':h.buff=Math.max(h.buff||0,7);h.bonus=Math.max(h.bonus||0,d.id==='I02E'?.35:.25);break
    case 'nuke':for(const u of foes)damage(u,350);break
    case 'cyclone':{
      const dist=u=>(u.x-h.x)**2+(u.y-h.y)**2
      const target=foes.reduce((a,b)=>dist(a)<=dist(b)?a:b)
      target.stun=Math.max(target.stun||0,1.5)
      api.emit('skill',target,'Lốc xoáy',h,{element:'ice'})
      break
    }
  }
  api.emit('skill',h,d.name,null,{element:x.effect==='nuke'?'fire':'holy'})
}
export function transact(s,h,a,api){
  if(a.type==='use'||a.type==='sell'){
    const i=a.index
    if(!Number.isInteger(i)||i<0||i>=h.items.length)return 'Ô trống'
    const d=items.get(h.items[i])
    if(!d||a.item!==undefined&&a.item!==d.id)return 'Trang bị đã thay đổi'
    if(a.type==='use')return trigger(s,h,d,i,api)
    replace(h,[i])
    h.gold+=Math.floor(d.gold/2)
    h.wood+=Math.floor(d.wood/2)
    return
  }
  const d=items.get(a.item)
  if(!d)return 'Vật phẩm không hợp lệ'
  const craft=a.type==='craft'
  if(!craft&&a.type!=='buy')return 'Lệnh không hợp lệ'
  if(!craft&&h.items.length>=6)return 'Đã đầy 6 ô trang bị'
  const bill=craft?d.recipe:d
  if(!bill)return 'Vật phẩm không có công thức'
  const consume=[]
  if(craft){
    for(const id of bill.parts){
      const i=h.items.findIndex((x,n)=>x===id&&!consume.includes(n))
      if(i<0)return 'Cần '+items.get(id).name
      consume.push(i)
    }
  }
  const err=priceError(h,bill)
  if(err)return err
  h.gold-=bill.gold
  h.wood-=bill.wood
  replace(h,consume,d)
  if(craft)api.emit('skill',h,'Ghép '+d.name,null,{element:'holy'})
}

export function gearTick(s,h,dt,api){
  if(h.gearCD)for(const k in h.gearCD){
    const n=h.gearCD[k]-dt
    if(n<=.00001)delete h.gearCD[k]
    else h.gearCD[k]=Math.round(n*10000)/10000
  }
  if(h.gearHaste>0){
    h.gearHaste=Math.max(0,h.gearHaste-dt)
    if(h.gearHaste<.00001){h.speed-=90;delete h.gearHaste}
  }
  if(!h.items.length)return
  if(h.gearLevel!==h.level){
    const prev=h.gearLevel??h.level
    if(h.level>prev)for(let i=0;i<h.items.length;i++){
      const next=upgrade.get(h.items[i])
      if(next&&h.level>=next.level){
        const d=items.get(next.next)
        replace(h,[i],d)
        api.emit('skill',h,'Nâng '+d.name,null,{element:'holy'})
      }
    }
    h.gearLevel=h.level
  }
  const b=h.gear
  if(!b||s.time<(h.gearAt||0))return
  h.gearAt=Math.round((s.time+1)*1000)/1000
  if(b.hpRegen)h.hp=Math.min(h.maxHp,h.hp+b.hpRegen)
  if(b.ward&&s.time>=(h.gearWardAt||0)){shield(s,h,b.ward,5);h.gearWardAt=s.time+12}
  if(b.mpRegen)h.mp=Math.min(h.maxMp,h.mp+b.mpRegen)
  if(!b.burn&&!b.creepAura&&!b.creepShield&&!b.creepRegen)return
  for(const u of s.units){
    if(u.hp<=0||u===h||!mobile(u))continue
    if(u.team!==h.team){
      if(b.burn&&within(h,u,270))api.damage(h,u,b.burn)
    }else if(u.kind==='creep'&&within(h,u,650)){
      if(b.creepAura){
        u.boost=Math.max(u.aura>0?u.boost||0:0,b.creepAura/100)
        u.aura=Math.max(u.aura||0,1.1)
      }
      if(b.creepRegen)u.hp=Math.min(u.maxHp,u.hp+b.creepRegen)
      if(b.creepShield)shield(s,u,b.creepShield,1.1)
    }
  }
}

// Roll deterministically using existing combat counters to preserve saved/replayed matches.
export function gearHit(s,h,v,amount,api){
  const b=h.gear
  if(!b||!mobile(v)||v.hp<=0||v.spawnUntil>s.time)return amount
  if(b.frost)v.slow=Math.max(v.slow||0,b.frost)
  if(b.pierce){
    const armor=Math.max(0,v.armor||0)
    amount*=(1+.055*armor)/(1+.055*Math.max(0,armor-b.pierce))
  }
  if(b.shock&&((h.swings||0)*37+h.id*17+s.seed)%100<b.shock){
    amount+=75
    v.slow=Math.max(v.slow||0,1.2)
    api.emit('skill',v,'Sét',h,{element:'lightning'})
  }
  if(b.splash)for(const u of s.units){
    if(u!==v&&u.team!==h.team&&u.hp>0&&mobile(u)&&within(v,u,215))api.damage(h,u,amount*b.splash/100)
  }
  if(b.leech&&h.hp<h.maxHp&&(v.shield||0)<amount)api.heal(h,h,Math.round(Math.min(v.hp,amount-(v.shield||0))*b.leech/100))
  return amount
}

const builds={
  tank:['I02J','I028','I01R','I01P','I02E','I02A'],
  support:['I02J','I02N','I017','I015','I01R','I028'],
  mage:['I02J','I02N','I028','I01H','I02C','I01S'],
  fighter:['I02H','I02E','I01P','I01R','I02A','I028'],
  archer:['I02H','I02P','I02E','I01H','I02A','I028'],
  assassin:['I02H','I026','I02E','I01H','I01S','I02A']
}
export function recommended(h){
  return [...(builds[roles.get(h.code||h.id)]||builds.fighter)]
}
function readyToUse(s,h,d){
  const x=d.active?.effect
  if(!x||h.gearCD?.[x])return false
  const hp=h.hp/h.maxHp
  if(x==='heal'||x==='prayer')return hp<.58
  if(x==='convert')return hp<.62&&h.mp>=145
  if(x==='mana')return h.mp/h.maxMp<.3
  if(x==='stone'||x==='protect'||x==='haste')return hp<.35
  if(x==='return')return hp<.16&&h.mode!=='guard'
  const threat=s.units.some(u=>u.team!==h.team&&u.hp>0&&mobile(u)&&within(h,u,x==='fury'?655:450))
  return threat
}
export function shopBot(s,h,issue,build){
  if(h.hp>0&&!h.stun){
    for(let i=0;i<h.items.length;i++){
      const d=items.get(h.items[i])
      if(d?.active&&readyToUse(s,h,d)){
        issue({type:'use',index:i,item:d.id})
        break
      }
    }
  }
  if(h.gold<80)return
  if(h.hp>0&&h.hp<h.maxHp*.28&&h.items.length<5&&h.gold>=90&&
      !h.gearCD?.heal&&!h.items.includes('hslv')&&!h.items.includes('hlst')){
    issue({type:'buy',item:'hslv'})
    return
  }
  const list=builds[build]||builds[roles.get(h.code)]||builds.fighter
  // Complete an existing recipe before switching builds, even at six occupied slots.
  for(const d of products){
    if(h.items.includes(d.id)||!d.recipe.parts.every(id=>h.items.includes(id)))continue
    if(affordable(h,d.recipe))issue({type:'craft',item:d.id})
    return
  }
  const space=6-h.items.length
  if(!space)return
  for(const id of list){
    if(h.items.includes(id))continue
    const d=items.get(id)
    // One pair of upgraded boots per Bot even when adapting to another role.
    if((id==='I02J'||id==='I02H')&&(h.items.includes('I02J')||h.items.includes('I02H')))continue
    const parts=d.recipe?.parts.filter(x=>!h.items.includes(x))
    if(parts&&parts.length<=space){
      for(const key of parts){
        const component=items.get(key)
        if(!affordable(h,component))continue
        issue({type:'buy',item:key})
        return
      }
      if(parts.length===1)return
    }else if(affordable(h,d)){
      issue({type:'buy',item:id})
      return
    }
  }
}
const products=Object.keys(forge).map(id=>items.get(id))
