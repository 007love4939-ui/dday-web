// Classic only. JDay199b item fields (war3map.w3t) and ability overrides
// (war3map.w3a) are kept separate from the accelerated catalogue.
import { chains, forge } from './equipCatalog.js'
import { rules } from './heroData19.js'

// Each No* trigger counts a group across all six slots. Test the post-forge
// inventory so I002 + I00S can become I01R without conflicting with itself.
const exclusive=[
  ['stwp'],['I000','I02E'],['I002','I01R'],
  ['I00I','I00J','I00K','I00L','I00M','I00N','I01H','I01P','I026'],
  ['I00O','I00P','I00Q','I00R','I00S','I01R'],
  ['I01B','I018','I015'],['IC03','IC15','IC16','I02C','I02N','I02A'],
  ['I01S'],['I028']
]
export function classicConflict(ids,id){
  return exclusive.find(group=>group.includes(id)&&ids.some(other=>group.includes(other)))
    ?.find(other=>ids.includes(other))
}
const family=new Map()
for(const chain of chains)for(const id of chain)family.set(id,chain)
export const gearFamily=id=>family.get(id)
export const tierOnly=id=>family.has(id)&&family.get(id)[0]!==id

// STR, AGI, INT bonuses. JDay's increased STR/INT ratios are handled in
// levelStats alongside books and natural gains, including while dead.
const bonus={
  I00P:[5,0,0],I00Q:[0,0,10],I00R:[10,10,10],I00S:[20,20,20],
  I00I:[0,0,10],I00J:[10,0,0],I00K:[0,10,0],
  I00L:[10,10,10],I00N:[20,20,20],I00M:[30,30,30],
  I026:[20,20,20],I01P:[30,30,30],I01H:[40,40,40],I01R:[25,25,25],
  IC03:[5,30,30],IC15:[30,5,30],IC16:[30,30,5],
  I02C:[10,40,40],I02N:[40,10,40],I02A:[40,40,10]
}
const fixed={
  I00U:{speed:80},I00Y:{speed:80,damage:20},I00Z:{speed:80,damage:20},
  I02H:{speed:100,damage:35},I02J:{speed:100,damage:35},
  I00O:{armor:5,speed:60},I00P:{armor:5},I00Q:{armor:4,mpRegen:4},
  I00R:{armor:10},I00S:{armor:20},I002:{hp:500,armor:18,resist:25},
  I00I:{damage:30},I00J:{damage:40},I00K:{damage:50},
  I00L:{damage:70,frost:1},I00N:{damage:85,splash:20},I00M:{damage:80},
  I026:{damage:61,frost:1.5},I01P:{damage:70,burn:50},I01H:{damage:81,shock:40},
  I01R:{hp:750,armor:40},I01S:{damage:40,resist:44},I02P:{damage:24,pierce:7,ward:150},
  IC03:{},IC15:{},IC16:{},I02C:{armor:10},I02A:{armor:10},I02N:{},
  I028:{hp:1000,mp:1000,hpRegen:5,mpRegen:6},
  prvt:{hp:500},rhth:{hp:500,hpRegen:5},pmna:{mp:500,mpRegen:6},
  brac:{resist:25},modt:{leech:50,hpRegen:10},I02E:{leech:40,hpRegen:10,attackRate:65}
}
for(const [n,chain] of chains.entries())for(const [i,id] of chain.entries()){
  fixed[id]=[
    {damage:15+i*5},{burn:10+i*10},{damage:20+i*5,shock:20+i*5},
    {damage:15+i*5,splash:20+i*5},{damage:10+i*5,frost:1},
    {damage:[5,7,9,12][i],pierce:1+i*2}
  ][n]
}
// war3map.w3t iabi -> war3map.w3a. None of the seven nonhero,player
// auras grants the carrier the extra stats from the accelerated mode.
const revised={
  I01B:{creepAura:25,creepArmor:4},   // A04S, A04R
  I018:{creepAura:50,creepArmor:8},   // A04U, A04T
  I015:{creepAura:75,creepArmor:12},  // A04W, A04V
  I016:{creepAura:100},               // A04N
  I019:{creepArmor:18},               // A04M
  I01A:{creepSpeed:40,creepRate:25},  // A04Y
  I017:{creepRegenPct:1},             // A04O Oar1 = .01, using AIgx percent regeneration
  I000:{},I009:{}                     // AIxk, A014
}
Object.assign(fixed,revised)
export const revisedGear25=id=>Object.hasOwn(revised,id)
export function classicArticle(d,labels){
  const {id,source}=d
  const row={...d,gold:source.gold??d.gold,wood:source.wood??0}
  if(id==='sror')row.gold=400 // Inherited Custom_V1 price from ItemData.
  if(id==='shas')row.active={...row.active,desc:'Giải làm chậm và tăng 90 tốc chạy trong 15 giây.'}
  if(fixed[id]){
    for(const key in labels)delete row[key]
    Object.assign(row,{hp:0,mp:0,speed:0,armor:0,damage:0},fixed[id])
    if(id==='I02E')delete row.active
  }
  if(id==='I000')row.active={...row.active,cd:50,desc:'Tăng 100% tốc đánh và 30% tốc chạy, chịu thêm 30% sát thương trong 40 giây.'}
  if(id==='I009')row.active={...row.active,cd:90,desc:'Miễn sát thương trong 30 giây.'}
  if(id==='wcyc')row.active={...row.active,cd:10,desc:'Hất tung địch gần nhất trong bán kính 500. Kéo dài 1,5 giây trên tướng và 5,6 giây trên lính.'}
  if(bonus[id]){
    const [str,agi,int]=bonus[id]
    row.attributes={str,agi,int}
  }
  if(id==='stwp'){
    row.speed=0
    row.active={...row.active,desc:'Niệm 1 giây để về gần nhà chính. Di chuyển, bị choáng hoặc nhận sát thương sẽ ngắt phép.'}
  }
  if(forge[id])row.recipe={...forge[id],source:forge[id]}
  row.tierOnly=tierOnly(id)
  const tags=Object.entries(labels).filter(([k])=>row[k]).map(([k,fn])=>fn(row[k]))
  const conflicts=[]
  if(row.creepAura)conflicts.push('Command Aura')
  if(row.creepArmor)conflicts.push('Devotion Aura')
  if(row.creepSpeed)conflicts.push('Endurance Aura')
  if(conflicts.length)tags.push('Không cộng dồn với '+conflicts.join(' hoặc '))
  if(row.attributes)for(const [k,v] of Object.entries(row.attributes))if(v)tags.push('+'+v+' '+k.toUpperCase())
  row.desc=id==='stwp'?'Tối đa 1 cuộn trong hành trang.':tags.join(' · ').replace('bán kính 270','bán kính 250')
  row.category=row.active?'active':conflicts.length||row.creepRegenPct?'aura':
    row.speed>=60?'speed':row.damage||row.leech||row.burn?'attack':row.mp||row.attributes?.int>=30?'mana':'defense'
  return row
}

export function rateFromGear(h){
  return 1/Math.min(5,1+h.agi*rules.AgiAttackSpeedBonus+(h.gear?.attackRate||0)/100)
}
