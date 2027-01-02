import { rules as heroRules } from './heroData19.js'
// Runtime identities, ingredients and tier chains come directly from war3map.w3t and map.j.
// Prices, bonuses and action durations below are adjusted for independent Judgement matches.
import { HEROES, ITEMS } from './data.js'
import { BASES } from './world.js'
import { newGear, forge, chains } from './equipCatalog.js'
import { classicArticle, classicConflict, gearFamily, rateFromGear, revisedGear25 } from './classicGear21.js'
import { put25,slow25,stun25,cleanSlow25,armor25 } from './status25.js'
import { classicAtShop, gearSupply43, gearWait43, takeStock30, classicItems as shopItems, classicBuyError } from './classicShop19.js'
import { levelStats } from './heroStats19.js'
import { extraGear30, updateCharges30, activate30 } from './marketGear30.js'

const roles = new Map(HEROES.map(h => [h.id,h.role]))
const items = new Map()
const classicItems=new Map()
const heroRows=new Map(HEROES.map(h=>[h.id,h]))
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
  resist:v=>'Giảm '+v+'% sát thương phép',attackRate:v=>'+'+v+'% tốc đánh',
  hp:v=>'+'+v+' máu',mp:v=>'+'+v+' NL',damage:v=>'+'+v+' sát thương',armor:v=>'+'+v+' giáp',
  speed:v=>'+'+v+' tốc chạy',hpRegen:v=>'+'+v+' máu/giây',mpRegen:v=>'+'+v+' NL/giây',
  leech:v=>'Hút '+v+'% máu',burn:v=>'Đốt '+v+' sát thương/giây trong bán kính 270',
  frost:v=>'Làm chậm '+String(v).replace('.',',')+' giây',shock:v=>v+'% gây thêm sát thương sét và làm chậm',
  splash:v=>'Đánh lan '+v+'%',pierce:v=>'Xuyên '+v+' giáp',ward:v=>'Khiên '+v+' trong 5 giây mỗi 12 giây',
  creepAura:v=>'Lính gần tăng '+v+'% sát thương',creepRegen:v=>'Lính gần hồi '+v+' máu/giây',
  creepShield:v=>'Lính gần nhận khiên '+v,
  creepArmor:v=>'Lính gần tăng '+v+' giáp',creepSpeed:v=>'Lính gần tăng '+v+'% tốc chạy',
  creepRate:v=>'Lính gần tăng '+v+'% tốc đánh',creepRegenPct:v=>'Lính gần hồi '+v+'% máu tối đa/giây'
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
  for(const d of catalogue)classicItems.set(d.id,classicArticle(d,labels))
  for(const id of Object.keys(forge)){
    const d=classicItems.get(id)
    // Display the full path cost, including the scroll. The original sell
    // value is sometimes lower (Heart of Aszune) and stays in d.source.
    for(const k of ['gold','wood'])d[k]=d.recipe.parts.reduce((sum,key)=>sum+classicItems.get(key)[k],d.recipe[k])
  }
  return catalogue
}
prepareItems()
for(const d of extraGear30){
  items.set(d.id,d)
  classicItems.set(d.id,d)
}
export const inventoryItem30=id=>items.get(id)

const clamp=(x,min,max)=>Math.max(min,Math.min(x,max))
const within=(a,b,r)=>(a.x-b.x)**2+(a.y-b.y)**2<=r*r
const mobile=u=>u.kind==='creep'||u.kind==='hero'
// Trig_No2TP, war3map.w3t stwp, and AItp.acas. Keep the accelerated
// catalogue immutable since a client may switch rule sets in the same tab.
export function ruleItem(rules,d){
  return rules==='classic'?(classicItems.get(d?.id)||d):d
}
export function sellPrice(rules,d){
  const source=rules==='classic'&&d.source?.gold!=null?d.source:d
  return {gold:Math.floor(source.gold/2),wood:Math.floor(source.wood/2)}
}
const affordable=(h,d)=>h.gold>=d.gold&&h.wood>=d.wood
function priceError(h,d){
  if(h.gold<d.gold)return 'Thiếu '+(d.gold-h.gold)+' vàng'
  if(h.wood<d.wood)return 'Thiếu '+(d.wood-h.wood)+' gỗ'
}
function replace(h,indices,article,rules){
  updateCharges30(h,indices,article)
  const classic=rules==='classic'
  const alive=h.hp>0,beforeHp=h.hp,beforeMp=h.mp,oldMaxHp=h.maxHp,oldMaxMp=h.maxMp
  const legacy=classic&&!h.gearVersion
  // V21–24 used the accelerated carrier stats on the revised articles.
  // Remove those once, including on a sell before the first simulation tick.
  const old25=classic&&h.gearVersion===21
  const priorItem=id=>legacy||(old25&&revisedGear25(id))?items.get(id):classicItems.get(id)
  const fastest=(lookup=id=>classicItems.get(id))=>h.items.reduce((best,id)=>Math.max(best,lookup(id)?.speed||0),0)
  const oldSpeed=classic?(legacy?h.items.reduce((sum,id)=>sum+(id==='stwp'?0:items.get(id).speed),0):fastest(priorItem)):0
  // Apply one combined stat delta, preventing free HP from intermediate clamps.
  const delta={hp:0,mp:0,damage:0,armor:0,speed:0}
  const account=(d,dir)=>{for(const k in delta)delta[k]+=dir*(d[k]||0)}
  const slot=indices.length?Math.min(...indices):h.items.length
  if(legacy||old25)for(const id of h.items)account(priorItem(id),-1)
  for(const i of indices.sort((a,b)=>b-a)){
    const [id]=h.items.splice(i,1)
    if(!legacy&&!old25)account(ruleItem(rules,items.get(id)),-1)
  }
  if(article){h.items.splice(slot,0,article.id);if(!legacy&&!old25)account(article,1)}
  if(legacy||old25)for(const id of h.items)account(classicItems.get(id),1)
  if(classic)delta.speed=fastest()-oldSpeed
  h.maxHp+=delta.hp
  h.maxMp+=delta.mp
  if(h.hp>0)h.hp=clamp(h.hp+delta.hp,1,h.maxHp)
  h.mp=clamp(h.mp+delta.mp,0,h.maxMp)
  for(const k of ['damage','armor','speed'])h[k]=Math.round((h[k]+delta[k])*100)/100
  h.gearLevel=h.level
  const bonuses={},attributes={str:0,agi:0,int:0}
  for(const id of h.items){
    const part=classic?classicItems.get(id):traits[id]
    if(!classic&&id==='IC13')bonuses.hpRegen=Math.max(10,bonuses.hpRegen||0)
    if(classic){
      if(part.attributes)for(const key in attributes)attributes[key]+=part.attributes[key]
      for(const key in labels)if(!(key in delta)&&part[key])bonuses[key]=Math.max(bonuses[key]||0,part[key])
      continue
    }
    if(part)for(const k in part)bonuses[k]=Math.max(bonuses[k]||0,part[k])
  }
  if(classic){
    h.gearVersion=25
    if((h.gearAttributes||Object.values(attributes).some(Boolean))&&heroRows.has(h.code)){
      h.gearAttributes=attributes
      levelStats(h,heroRows.get(h.code))
      if(!Object.values(attributes).some(Boolean))delete h.gearAttributes
      h.hp=alive?clamp(beforeHp+h.maxHp-oldMaxHp,1,h.maxHp):0
      h.mp=clamp(beforeMp+h.maxMp-oldMaxMp,0,h.maxMp)
    }
    if(h.gear?.attackRate||bonuses.attackRate)h.attackFactor=rateFromGear({...h,gear:bonuses})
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
  if(s.rules==='classic'&&h.hexUntil>s.time)return 'Đang bị biến hình'
  if(h.portalAt>s.time)return 'Đang dịch chuyển'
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
      if(s.rules==='classic' && (h.root>0 || h.boltUntil>s.time || h.scrollLock25>s.time))return 'Chưa thể dịch chuyển'
      const [x0,y0]=BASES[h.team]
      point=api.snap(x0+(h.team?-360:360),y0)
      if(!point||within(h,point,125))return 'Đã ở gần nhà chính'
      break
    }
    case 'cyclone':case 'nuke':
      foes=enemies(x.effect==='nuke'?480:500)
      if(s.rules==='classic'&&x.effect==='cyclone')foes=foes.filter(u=>!protectedTarget(s,u))
      if(!foes.length)return 'Không có mục tiêu trong tầm'
      break
    case 'prayer': if(!allies().some(u=>u.hp<u.maxHp))return 'Đồng minh đã đầy máu';break
  }
  if(d.marketOnly){
    const err=activate30(s,h,d,api)
    if(err)return err
  }
  if(x.consume||x.charges>1&&h.charges30?.[index]===1)replace(h,[index],null,s.rules)
  else if(x.charges>1)h.charges30[index]--
  h.gearCD??={}
  h.gearCD[x.effect]=x.cd
  switch(x.effect){
    case 'heal':heal(h,320);break
    case 'mana':h.mp=Math.min(h.maxMp,h.mp+230);break
    case 'convert':h.mp-=95;heal(h,d.id==='I02N'?450:300);break
    case 'return':
      if(s.rules==='classic'){
        api.portal(h,point)
        break
      }
      Object.assign(h,point,{mode:'guard',target:0,scanAt:0})
      delete h.route;delete h.goal
      break
    case 'protect':for(const u of allies())shield(s,u,180,5);break
    case 'stone':
      if(s.rules==='classic')h.immuneUntil=Math.max(h.immuneUntil||0,s.time+30)
      else shield(s,h,700,4)
      break
    case 'roar':
      for(const u of allies()){
        if(s.rules==='classic')put25(s,u,'scrollRoar',h,6,{power:.2})
        else{u.aura=Math.max(u.aura||0,6);u.boost=Math.max(u.boost||0,.2)}
      }
      break
    case 'prayer':for(const u of allies())if(u.hp<u.maxHp)heal(u,260);break
    case 'haste':cleanSlow25(s,h);if(!h.gearHaste)h.speed+=90;h.gearHaste=s.rules==='classic'?15:5;break
    case 'fury':
      if(s.rules==='classic')put25(s,h,'fanaticism',h,40,{rate:1,speed:.3,taken:.3})
      else{h.buff=Math.max(h.buff||0,7);h.bonus=Math.max(h.bonus||0,d.id==='I02E'?.35:.25)}
      break
    case 'nuke':for(const u of foes)damage(u,350);break
    case 'cyclone':{
      const dist=u=>(u.x-h.x)**2+(u.y-h.y)**2
      const target=foes.reduce((a,b)=>dist(a)<=dist(b)?a:b)
      stun25(s,target,'cyclone',h,s.rules==='classic'&&target.kind==='creep'?5.6:1.5)
      api.emit('skill',target,'Lốc xoáy',h,{element:'ice'})
      break
    }
  }
  api.emit('skill',h,d.name,null,{itemId:d.id,element:x.effect==='nuke'?'fire':'holy'})
}
export function useAnkh30(s,h){
  const index=h.items.indexOf('ankh')
  if(index<0)return false
  replace(h,[index],null,s.rules)
  h.ankh30=true
  return true
}
export function transact(s,h,a,api,atCounter=false){
  if(a.type==='use'||a.type==='sell'){
    const i=a.index
    if(!Number.isInteger(i)||i<0||i>=h.items.length)return 'Ô trống'
    const d=ruleItem(s.rules,items.get(h.items[i]))
    if(!d||a.item!==undefined&&a.item!==d.id)return 'Trang bị đã thay đổi'
    if(a.type==='use')return trigger(s,h,d,i,api)
    replace(h,[i],null,s.rules)
    const refund=sellPrice(s.rules,d)
    h.gold+=refund.gold
    h.wood+=refund.wood
    return
  }
  if(!atCounter&&items.get(a.item)?.marketOnly)return 'Mua tại công trình bán vật phẩm'
  const plan=gearPlan30(s,h,a)
  if(typeof plan==='string')return plan
  const {d,bill,consume,craft}=plan
  // market30 already validated and will debit the same queue after success.
  if(s.rules==='classic'&&!atCounter)takeStock30(s,h.team,gearSupply43(h.team,d))
  h.gold-=bill.gold
  h.wood-=bill.wood
  replace(h,consume,d,s.rules)
  if(craft)api.emit('skill',h,'Ghép '+d.name,null,{element:'holy'})
}
export function gearError30(s,h,a){
  const plan=gearPlan30(s,h,a)
  if(typeof plan==='string')return plan
}
function gearPlan30(s,h,a){
  const d=ruleItem(s.rules,items.get(a.item))
  if(!d)return 'Vật phẩm không hợp lệ'
  const craft=a.type==='craft'
  if(!craft&&a.type!=='buy')return 'Lệnh không hợp lệ'
  if(!craft&&h.items.length>=6)return 'Đã đầy 6 ô trang bị'
  if(s.rules==='classic'&&d.id==='stwp'&&h.items.includes(d.id))return 'Chỉ được mang 1 cuộn dịch chuyển'
  if(s.rules==='classic'&&!craft){
    if(d.recipe)return 'Phải ghép đủ nguyên liệu tại căn cứ'
    if(d.tierOnly)return 'Trang bị này chỉ nâng khi tướng lên cấp'
  }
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
  if(s.rules==='classic'){
    const conflict=classicConflict(h.items.filter((_,i)=>!consume.includes(i)),d.id)
    if(conflict)return 'Không thể mang cùng '+items.get(conflict).name
  }
  const err=gearWait43(s,h.team,d)||priceError(h,bill)
  if(err)return err
  return {d,bill,consume,craft}
}

function protectedTarget(s,u){
  return u.invulnerable||u.judge||u.immuneUntil>s.time||u.spawnUntil>s.time||u.magicUntil>s.time||u.liftUntil>s.time
}

// JDay Units/AbilityData.slk has 900 for AIad, AIcd, AIae and 500 for AIgx.
// Player-owned summons have an owner id. Wave units are shared by each side.
function creepEffects25(s,h,u,b){
  if(u.owner&&u.owner!==h.id)return
  // Unit ids start at 1. A separate source allows the carrier's own hero
  // aura to remain active when the item is sold, in either refresh order.
  const source={id:-h.id}
  if(b.creepAura)put25(s,u,'command',source,1.1,{power:b.creepAura/100})
  if(b.creepArmor)put25(s,u,'devotion',source,1.1,{armor:b.creepArmor})
  if(b.creepSpeed)put25(s,u,'endurance',source,1.1,{speed:b.creepSpeed/100,rate:b.creepRate/100})
  if(b.creepRegenPct&&within(h,u,500))put25(s,u,'dragonHeart',source,1.1,{regen:b.creepRegenPct/100})
}
export function gearTick(s,h,dt,api){
  if(s.rules==='classic'&&h.gearVersion===21&&h.items.some(revisedGear25)){
    const level=h.gearLevel
    replace(h,[],null,s.rules)
    h.gearLevel=level
  }
  if(s.rules==='classic'&&h.gear?.attackRate)h.attackFactor=rateFromGear(h)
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
    if(s.rules==='classic'){
      // Trig_Uplevel_* checks the lowest eligible stage first and promotes
      // one copy per family per hero level, even if several copies are held.
      for(let level=prev+1;level<=h.level;level++)for(const chain of chains){
        const id=chain.find(k=>upgrade.get(k)?.level<=level&&h.items.includes(k))
        if(!id)continue
        const d=classicItems.get(upgrade.get(id).next)
        replace(h,[h.items.indexOf(id)],d,s.rules)
        api.emit('skill',h,'Nâng '+d.name,null,{element:'holy'})
      }
    }else if(h.level>prev)for(let i=0;i<h.items.length;i++){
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
  if(!b.burn&&!b.creepAura&&!b.creepShield&&!b.creepRegen&&!b.creepArmor&&!b.creepSpeed&&!b.creepRegenPct)return
  for(const u of s.units){
    if(u.hp<=0||u===h||!mobile(u))continue
    if(u.team!==h.team){
      if(b.burn&&within(h,u,s.rules==='classic'?250:270))api.damage(h,u,b.burn)
    }else if(u.kind==='creep'&&within(h,u,s.rules==='classic'?900:650)){
      if(s.rules==='classic'){creepEffects25(s,h,u,b);continue}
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
  const classic=s.rules==='classic'
  const eligible=!classic||!protectedTarget(s,v)
  if(b.frost&&eligible)slow25(s,v,'orbFrost',h,b.frost,.4,.25)
  if(b.pierce){
    const armor=Math.max(0,classic?armor25(v):v.armor||0)
    amount*=(1+heroRules.DefenseArmor*armor)/(1+heroRules.DefenseArmor*Math.max(0,armor-b.pierce))
  }
  if(b.shock&&eligible&&((h.swings||0)*37+h.id*17+s.seed)%100<b.shock){
    amount+=75
    // AIlp Prg1 = 5. Use one fifth of movement speed during the purge.
    slow25(s,v,'orbLightning',h,classic?3:1.2,.8)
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
const classicBuilds={
  tank:['I02J','I01P','I028','I01R','I02N','I016'],
  fighter:['I02H','I026','I02A','I02E','I01S','I028'],
  assassin:['I02H','I026','I02P','I02E','I02A','I028'],
  archer:['I02H','I02P','I01H','I02E','I02A','I028'],
  mage:['I02J','I028','I01H','I02C','I01S','I016'],
  support:['I02J','I017','I015','I028','I02N','I01R']
}
// Only the publicly drafted roster influences counter advice. Avoid reading
// a concealed hero's items, health or current location under fog of war.
export function counterGear(s,h){
  const team=s?.units?.filter(u=>u.kind==='hero'&&u.team===1-h.team&&!u.illusion)||[]
  const count=(...codes)=>team.filter(u=>codes.includes(roles.get(u.code))).length
  const armor=count('tank','fighter'), magic=count('mage','support'), burst=count('archer','assassin')
  if(armor&&armor>=magic&&armor>=burst)return {id:'I02P',why:'Gặp đội hình đỡ đòn, ưu tiên xuyên giáp.'}
  if(magic&&magic>=burst)return {id:'I01S',why:'Gặp đội hình thiên phép, ưu tiên kháng phép.'}
  if(burst)return {id:'I028',why:'Gặp sát thủ hoặc xạ thủ, tăng máu để chịu đòn.'}
}
const factionBoots=(h,id)=>id==='I02H'||id==='I02J'?(h.team?'I02J':'I02H'):id
export function recommended(h,s,role=roles.get(h.code||h.id)){
  const base=(s?.rules==='classic'?classicBuilds:builds)
  const list=(base[role]||base.fighter).map(id=>s?.rules==='classic'?factionBoots(h,id):id)
  const counter=counterGear(s,h)
  return [...new Set([list[0],...(counter?[counter.id]:[]),...list.slice(1)])].slice(0,6)
}

// A plan is a preview, never a transaction. Each press sends exactly one
// validated buy/craft command through the same channel as manual purchases.
export function purchasePlan(s,h,id){
  const classic=s?.rules==='classic'
  const get=k=>ruleItem(s?.rules,items.get(k))
  const goal=get(id)
  if(!goal)return {error:'Không có vật phẩm'}
  const bag=h.items.slice()
  const needs=[],pending=[],total={gold:0,wood:0}
  function charge(d){total.gold+=d.gold;total.wood+=d.wood}
  function ingredient(k){
    const i=bag.indexOf(k)
    if(i>=0){bag.splice(i,1);return}
    if(classic&&get(k).tierOnly){
      const chain=gearFamily(k),rank=chain.indexOf(k)
      const held=chain.slice(0,rank).reverse().find(v=>bag.includes(v))
      if(held)bag.splice(bag.indexOf(held),1)
      else{needs.push(get(chain[0]));charge(get(chain[0]))}
      pending.push({id:k,level:Math.max(rank*5,h.level+rank-(held?chain.indexOf(held):0))})
    }else{needs.push(get(k));charge(get(k))}
  }
  if(goal.recipe){
    for(const key of goal.recipe.parts)ingredient(key)
    charge(goal.recipe)
  }else ingredient(id)
  const result={goal,needs,pending,total}
  if(h.items.includes(id))return {...result,done:true}
  if(classic&&!goal.tierOnly&&!gearSupply43(h.team,goal))return {...result,error:'Quầy phe mình không bán món này'}
  const conflict=classic&&classicConflict(bag,id)
  if(conflict)return {...result,error:'Đã có '+get(conflict).name}
  if(classic&&pending.some(p=>p.level>heroRules.MaxHeroLevel))return {...result,error:'Không còn đủ cấp để nâng'}
  const candidate=needs.filter(d=>!classic||!classicConflict(h.items,d.id))
    .sort((a,b)=>Number(!!b.upgrade)-Number(!!a.upgrade)||a.gold-b.gold)
  const open=candidate.filter(d=>!gearWait43(s,h.team,d))
  const next=open.find(d=>affordable(h,d))||open[0]||candidate[0]
  if(needs.length&&!next)return {...result,error:'Xung đột nguyên liệu'}
  if(needs.length>6-h.items.length){
    if(!classic&&goal.recipe&&h.items.length<6)return {...result,action:{type:'buy',item:id},bill:goal,total:goal}
    return {...result,error:'Cần thêm '+(needs.length-6+h.items.length)+' ô trống'}
  }
  if(next){
    const error=gearWait43(s,h.team,next)
    return error?{...result,error}:{...result,action:{type:'buy',item:next.id},bill:next}
  }
  if(pending.length)return {...result,error:'Đợi nâng đồ ở cấp '+pending[0].level}
  const error=gearWait43(s,h.team,goal)
  return error?{...result,error}:{...result,action:{type:'craft',item:id},bill:goal.recipe}
}
const lumberOffer=shopItems.find(d=>d.id==='I00G')
function shopClassicBot(s,h,issue,build){
  if(!classicAtShop(h))return
  // At 800 initial gold a health stone is affordable even before the first
  // last hit. Keep one slot clear for forging a pair later in the match.
  if(!h.items.length&&h.gold>=300&&h.gold<850&&h.level===1&&!gearWait43(s,h.team,classicItems.get('hlst'))){
    issue({type:'buy',item:'hlst'})
    return
  }
  const plan=recommended(h,h.difficulty>=3?s:{rules:s.rules},build)
  const goals=[...new Set([...plan,...classicBuilds.fighter.map(id=>factionBoots(h,id)),'I016','I017','I019'])]
  const options=goals.map(id=>purchasePlan(s,h,id)).filter(p=>p.action)
  const ready=options.find(p=>p.action.type==='craft'&&affordable(h,p.bill))
  // Finish partially built items, without starving the build by repeatedly
  // buying one component from every recipe.
  const started=options.filter(p=>p.goal.recipe&&p.goal.recipe.parts.some(k=>
    h.items.includes(k)||gearFamily(k)?.some(x=>h.items.includes(x))))
  const next=ready||started.find(p=>affordable(h,p.bill))||options.find(p=>affordable(h,p.bill))
  if(next){
    issue(next.action)
    return
  }
  if(h.items.length>=5&&h.items.includes('hlst')){
    const free={...h,items:h.items.filter(k=>k!=='hlst')}
    if(goals.some(id=>{const p=purchasePlan(s,free,id);return p.action&&affordable(h,p.bill)})){
      issue({type:'sell',index:h.items.indexOf('hlst'),item:'hlst'})
      return
    }
  }
  const want=started[0]||options[0]
  if(want&&h.wood<want.bill.wood&&h.gold>=800+want.bill.gold&&!classicBuyError(s,h,lumberOffer)){
    issue({type:'classicShop',op:'buy',item:'I00G'})
    return
  }
  // Carry one paid scroll when equipment and crafting leave room.
  if(h.bot && !h.temporaryBot && h.hp>0 && h.items.length<5 &&
      !h.items.includes('stwp') && affordable(h,classicItems.get('stwp')) && !gearWait43(s,h.team,classicItems.get('stwp')))
    issue({type:'buy',item:'stwp'})
}
function readyToUse(s,h,d){
  const x=d.active?.effect
  if(!x||h.gearCD?.[x])return false
  const hp=h.hp/h.maxHp
  if(x==='heal'||x==='prayer')return hp<.58
  if(x==='convert')return hp<.62&&h.mp>=145
  if(x==='mana')return h.mp/h.maxMp<.3
  if(x==='stone'||x==='protect'||x==='haste')return hp<.35
  if(x==='return')return false // The travel decision checks safety and ownership.
  const threat=s.units.some(u=>u.team!==h.team&&u.hp>0&&mobile(u)&&within(h,u,x==='fury'?655:450))
  return threat
}
export function shopBot(s,h,issue,build,laning=false){
  if(h.hp>0&&!h.stun){
    for(let i=0;i<h.items.length;i++){
      const d=ruleItem(s.rules,items.get(h.items[i]))
      if(d?.active&&readyToUse(s,h,d)){
        issue({type:'use',index:i,item:d.id})
        break
      }
    }
  }
  if(s.rules==='classic')return shopClassicBot(s,h,issue,build)
  if(h.gold<80)return
  // In lane, buy a salve while there is time to use it before retreating.
  const needHeal=laning ? h.hp<h.maxHp*.53 && h.maxHp-h.hp>=245 : h.hp<h.maxHp*.28
  if(h.hp>0 && needHeal && h.items.length<5 && h.gold>=90 &&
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
