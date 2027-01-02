// Economy for Classic only. sim.reward applies the phase handicap and tracks
// fractional experience. Capture the whole group before any hero levels up.
import { classicLoot, classicXp } from './classicLoot19.js'
import { summonUnits42 } from './summonData42.js'

export const CLASSIC_START = Object.freeze({ gold: 800, wood: 0 }) // Trig_HeroInit
const maxHero = classicXp.GrantHeroXP.length - 1
const range2 = classicXp.HeroExpRange ** 2

// Each victim has its own replay-stable dice stream. Rolling a bounty never
// consumes or alters a combat roll, even after a save, host handover or rejoin.
function bounty(s, u, [base, count, sides]) {
  let n = (s.seed ^ Math.imul(u.id, 0x9e3779b1) ^ Math.imul(u.deaths || 0, 0x85ebca6b)) >>> 0
  let gold = base
  for (let i = 0; i < count && sides; i++) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    gold += 1 + Math.floor(n / 4294967296 * sides)
  }
  return gold
}

function shareXp(s, u, killer, owner, nearby, reward, code, row) {
  // GlobalExperience=0, MaxLevelHeroesDrainExp=0, BuildingKillsGiveExp=0.
  const group = nearby.filter(h => h.hp > 0 && h.team === killer.team &&
    (h.x - u.x) ** 2 + (h.y - u.y) ** 2 <= range2)
  if (u.kind === 'hero') {
    for (const h of group) if (h !== owner) h.assists++
  }
  if (killer.kind === 'tower' || killer.kind === 'base') return
  const eligible = group.filter(h => h.level < maxHero)
  if (!eligible.length) return
  const table = u.kind === 'hero' || /^[A-Z]/.test(code) ? classicXp.GrantHeroXP : classicXp.GrantNormalXP
  const xp = table[u.level ?? row?.[4] ?? 0] || 0
  const summoned = u.owner && !u.hired
  const share = xp * (summoned ? classicXp.SummonedKillFactor : 1) / eligible.length
  if (!share) return
  for (const h of eligible) {
    // Player(12) is neutral hostile. The two armies are players 5 and 11.
    const factor = u.team === 2 ? (classicXp.HeroFactorXP[h.level - 1] || 0) / 100 : 1
    if (factor) reward(s, h, share * factor)
  }
}

export function classicKill(s, u, killer, owner, nearby, reward, emit) {
  if (killer.team === u.team || killer.team > 1 || u.illusion) return
  // Named wave variants reuse another mesh. For summons without a map ID
  // the model is only a visual stand-in, never a source of lane bounties.
  const code = u.mapCode || (u.owner ? '' : u.code)
  const row = u.worker ? [15,5,3,100,1] : classicLoot[code]??summonUnits42[code]?.loot
  shareXp(s, u, killer, owner, nearby, reward, code, row)
  if (!owner || owner.team !== killer.team) return

  // JASS Update_LeaderBoard_*_Add counts enemy army heroes as five.
  // The personal leaderboard is independent from PvP kills and account rank.
  const points = u.team<2 && s.ritual50!=null ? (u.kind==='hero'||u.illusion||/^[A-Z]/.test(code) ? 5 : 1) : 0
  if(points)owner.classicPoints=(owner.classicPoints||0)+points
  let gold = 0, wood = 0
  if (u.kind === 'hero') {
    // Trig_HeroBounty / Trig_HeroBounty2, switched by DdayWarning3 at 2355s.
    gold = 500 * (s.bounty || 1)
    wood = 5 * (s.bounty || 1)
  } else if (row) {
    gold = bounty(s, u, row)
    // GiveLumberGood/Evil only listen to deaths of players 11 and 5.
    if (u.team < 2 && !u.owner) wood = Math.max(0, row[3] - 99)
  }
  if (u.kind === 'creep' && (!u.owner || u.hired)) owner.farm++
  if (!gold && !wood) return
  owner.gold += gold
  owner.earned += gold
  owner.wood += wood
  const text = (gold ? '+' + gold : '') + (wood ? (gold ? ' · ' : '') + '+' + wood + ' gỗ' : '')
  const leader = points===5 && (u.giant50||code==='Ecen'||code==='Nmag')
  emit(s, 'gold', u, text, null, { team: owner.team, slot: owner.slot, gold, wood })
  if(leader)emit(s,'msg',u,owner.name+' nhận +'+gold+' vàng · +'+wood+' gỗ · +5 điểm',null,
    {team:owner.team,slot:owner.slot,points})
}
