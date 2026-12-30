// JDay 19.9b thresholds. The four combat slots stay separate from Attribute Bonus.
import { HEROES } from './data.js'

const normal = [1,3,5,7]
const serenity = [1,4,7,10]
const ultimate = [6,11,16,21].map((_,i,all) => all.slice(0,i+1))
const attributes = [4,6,8,10,12,14,16,18,20,22]
export { attributeStep } from './heroStats19.js'

// Cairne's source list puts the ultimate before War Stomp. Keep R for ultimates.
const heroes = new Map(HEROES.map(hero => {
  if (hero.id === 'Otch' && hero.skills[2].id === 'AOre') {
    [hero.skills[2],hero.skills[3]] = [hero.skills[3],hero.skills[2]]
  }
  return [hero.id,hero]
}))

function thresholds(h,index) {
  const hero = heroes.get(h.code)
  if (!hero || !Number.isInteger(index) || index < 0 || index > 4) return []
  if (index === 4) return attributes
  const skill = hero.skills[index]
  if (index < 3) return skill.id === 'A07Q' ? serenity : normal
  // A05G inherits the single rank of Robo-Goblin. Other missing alev values are 3.
  const max = skill.source?.alev ?? (skill.id === 'A05G' ? 1 : 3)
  return ultimate[max-1]
}

export function learning(h,index) {
  const levels = thresholds(h,index)
  const max = levels.length
  const rank = !max ? 0 : (index === 4 ? h.attributeRank : h.skillLevels?.[index]) ?? 0
  const need = levels[rank] ?? null
  const reason = !max ? 'Kỹ năng không hợp lệ'
    : need === null ? 'Đã đạt cấp tối đa'
    : h.level < need ? 'Cần tướng cấp ' + need
    : !(h.points > 0) ? 'Chưa có điểm kỹ năng' : ''
  return {rank,max,need,can:!reason,reason,levels}
}

export function pointBudget(h) {
  return Math.min(h.level,3*normal.length + thresholds(h,3).length + attributes.length)
}

// Old solo saves gave three free ranks and did not track Attribute Bonus.
// Keep legal choices, returning unspent points under the new budget just once.
export function migrateSkills(state) {
  for (const h of state.units) {
    if (h.kind !== 'hero' || h.attributeRank != null) continue
    h.attributeRank = 0
    delete h.aiUpgradeLevel
    if (h.code === 'Otch') {
      // Reincarnation and War Stomp switched slots, including their cooldowns.
      for (const list of [h.skillLevels,h.cd]) [list[2],list[3]] = [list[3],list[2]]
    }
    const budget = pointBudget(h)
    h.skillLevels = h.skillLevels.map((rank,i) =>
      Math.max(0,Math.min(rank,thresholds(h,i).filter(level => level <= h.level).length)))
    const spent = () => h.skillLevels.reduce((a,b) => a+b,0)
    if (spent() > budget) {
      // Release the old automatic first ranks before touching deliberate upgrades.
      for (let i=0; i<3; i++) if (h.skillLevels[i] === 1) h.skillLevels[i] = 0
      while (spent() > budget) h.skillLevels[h.skillLevels.indexOf(Math.max(...h.skillLevels))]--
    }
    for (let i=0; i<4; i++) if (!h.skillLevels[i]) {
      h.cd[i] = 0
      if (heroes.get(h.code)?.skills[i].id === 'AOre') delete h.reincarnate
    }
    h.points = budget - spent()
  }
  return state
}
