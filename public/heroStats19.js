import {armor25,attackDamage25} from './status25.js'
// One set of base stats for the roster, simulation, skill book and saved games.
import { attributes } from './abilityData.js'
import { combat, rules } from './heroData19.js'

export const MAX_HERO_LEVEL=rules.MaxHeroLevel
export const attributeStep=3
export const xpToNext=level=>rules.NeedHeroXP+(level-1)*rules.NeedHeroXPFormulaB
export const classicRate=time=>time<855 ? .6 : time<1755 ? .8 : 1
const round=n=>Math.round(n*100)/100
const armor=(d,agi)=>round(d.baseArmor+rules.AgiDefenseBase+agi*rules.AgiDefenseBonus)
const speed=(d,agi)=>round(d.baseSpeed+agi*rules.AgiMoveBonus)
const damage=(d,main)=>d.baseDamage+d.dice*(d.sides+1)/2+main*rules.StrAttackBonus
const gains=(base,gain,level,bonus)=>base+Math.floor((level-1)*gain+1e-6)+bonus

export function prepareStats(d) {
  const [primary,str,agi,int,strGain,agiGain,intGain,sourceMask]=attributes[d.id]
  Object.assign(d,combat[d.id],{primary,str,agi,int,strGain,agiGain,intGain,sourceMask})
  Object.assign(d,{hp:d.baseHp+str*rules.StrHitPointBonus,mp:d.baseMp+int*rules.IntManaBonus,
    damage:damage(d,d[primary]),armor:armor(d,agi),speed:speed(d,agi)})
}

// No equipment or temporary modifiers. Apply the full fractional gain before truncation.
export function heroStats(d,level=1,rank=0,tomes={}) {
  const bonus=rank*attributeStep
  const values={str:gains(d.str,d.strGain,level,bonus+(tomes.str||0)),
    agi:gains(d.agi,d.agiGain,level,bonus+(tomes.agi||0)),
    int:gains(d.int,d.intGain,level,bonus+(tomes.int||0))}
  const {str,agi,int}=values
  return {...values,primary:d.primary,maxHp:d.baseHp+str*rules.StrHitPointBonus,
    maxMp:d.baseMp+int*rules.IntManaBonus,damage:damage(d,values[d.primary]),
    armor:armor(d,agi),speed:speed(d,agi),range:d.range,
    hpRegen:round(d.baseHpRegen+str*rules.StrRegenBonus),
    mpRegen:round(d.baseMpRegen+int*rules.IntRegenBonus),
    attackFactor:1/Math.min(5,1+agi*rules.AgiAttackSpeedBonus)}
}
export function initStats(h,d) {
  Object.assign(h,heroStats(d,h.level,h.attributeRank,h.tomes))
  h.hp=h.maxHp
  h.mp=h.maxMp
  h.statsVersion=1
}

// Only intrinsic deltas change. Gear, forms, missing HP/MP and death survive the update.
export function levelStats(h,d) {
  const tomes=h.gearAttributes
    ? Object.fromEntries(['str','agi','int'].map(k=>[k,(h.tomes?.[k]||0)+(h.gearAttributes[k]||0)]))
    : h.tomes
  const next=heroStats(d,h.level,h.attributeRank,tomes)
  const health=(next.str-h.str)*rules.StrHitPointBonus
  const mana=(next.int-h.int)*rules.IntManaBonus
  h.maxHp+=health
  if(h.hp>0)h.hp+=health
  h.maxMp+=mana
  h.mp+=mana
  h.damage+=(next[d.primary]-h[d.primary])*rules.StrAttackBonus
  h.armor=round(h.armor+next.armor-armor(d,h.agi))
  h.speed=round(h.speed+next.speed-speed(d,h.agi))
  for(const k of ['str','agi','int','attackFactor','hpRegen','mpRegen'])h[k]=next[k]
}

// Mean ordinary hit for choosing a creep. Excludes random and triggered effects.
export function physicalHit(h,u){
  const amount=attackDamage25(h,h.damage)*(h.buff>0?1+h.bonus:1)*(h.aura>0?1+h.boost:1)
  const armor=armor25(u)
  return Math.max(1,Math.round(amount*(armor<0?2-(1-rules.DefenseArmor)**(-armor):1/(1+armor*rules.DefenseArmor))))
}

export function damageRange(d,mean=d.damage) {
  const spread=d.dice*(d.sides-1)/2
  return [mean-spread,mean+spread]
}
// Stateless dice rolls keep replay and network snapshots deterministic.
export function rollDamage(s,h,d) {
  let x=(s.seed^Math.imul(h.id,0x9e3779b1)^Math.imul(h.swings,0x85ebca6b))>>>0
  let value=h.damage-d.dice*(d.sides+1)/2
  for(let i=0;i<d.dice;i++){
    x=(Math.imul(x,1664525)+1013904223)>>>0
    value+=1+Math.floor(x/4294967296*d.sides)
  }
  return value
}

export function migrateStats(state,heroes,items) {
  for(const h of state.units){
    if(h.kind!=='hero'||h.statsVersion>=1)continue
    const d=heroes.get(h.code)
    if(!d)continue
    const hp=h.hp/h.maxHp,mp=h.mp/h.maxMp,progress=h.xp/h.nextXp
    h.level=Math.max(1,Math.min(MAX_HERO_LEVEL,h.level))
    initStats(h,d)
    for(const item of [...(h.items||[]).map(id=>items.get(id)),h.form]){
      if(!item)continue
      h.maxHp+=item.hp||0
      h.maxMp+=item.mp||0
      h.damage+=item.damage||0
      h.armor=round(h.armor+(item.armor||0))
      h.speed=round(h.speed+(item.speed||0))
    }
    if(h.gearHaste>0)h.speed=round(h.speed+90)
    if(h.form)h.range+=h.form.range||0
    h.hp=hp>0?Math.min(h.maxHp,Math.max(1,Math.round(hp*h.maxHp))):0
    h.mp=Math.max(0,Math.min(h.maxMp,Math.round(mp*h.maxMp)))
    h.nextXp=xpToNext(h.level)
    h.xp=h.level===MAX_HERO_LEVEL?h.nextXp:Math.min(h.nextXp-1,Math.floor(progress*h.nextXp))
  }
  return state
}
