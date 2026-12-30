// war3map.w3a contains sparse overrides. A hole is an inherited value, not
// a zero or a copy of the previous rank. Use JDay's own tooltips for the
// missing ranks they describe, and retain V19 values for unresolved fields.
import { spells } from './abilityData.js'
import { applyClassicRank20 } from './classicSkill20.js'

const centered = new Set(['clap','stomp','sacrifice','wrath','mine','knives','balance',
  'terror','starsphere','immolate','intervene','locust','whirl','stars','fate','tranquil'])
const singleHits = {wave:'Osh1',impale:'Uim3',swarm:'Ucs1',breath:'Ucs1',
  knives:'Efk1',stomp:'Wrs1',death:'Nfd3',fireline:'Uim3',burnMana:'Emb1'}
const cache = new WeakMap()
const originals = new WeakMap()

// Point-target missiles use the map's speed where supplied. The other
// records inherit the parent ability. V19 keeps a short cast lock so
// the current joystick order can resume without another touch.
const boltSpeed={AHtb:1000,TSFB:1000,TSHB:1000,A07N:1600,A07M:1100,A00V:900}


// This view is shared by the simulator, bots and previews. Never write rank
// values into the roster, which is shared by both teams and every game mode.
export function classicSkill(s,d,rank) {
  if(s?.rules!=='classic'||!d||!spells[d.id])return d
  const data=d.levelData??spells[d.id]
  const r=Math.max(1,Math.min(data.alev?.[0]??4,Math.trunc(rank)||1))
  if(d.classicRank===r)return d
  d=originals.get(d)??d
  const rows=cache.get(d)??[]
  if(rows[r])return rows[r]
  const field=(key,fallback)=>data[key]?.[r-1]??fallback
  const cost=field('amcs',d.cost)
  const cd=field('acdn',d.cd)
  const selfCast=centered.has(d.type)
  const range=selfCast?0:field('aran',d.range)
  const radius=field('aare',d.radius)
  const skill={...d,levelData:data,classicRank:r,cost,cd,range,radius,selfCast,
    heroDuration:field('ahdu',null),unitDuration:field('adur',null)}
  const hit=singleHits[d.type]
  if(hit&&field(hit,0)>0)skill.fixedDamage=field(hit)
  switch(d.type){
    case 'root':
      if(d.id==='T005'){
        skill.range=field('aran',data.aran[3])
        skill.heroDuration??=skill.unitDuration
        skill.fixedDamage=0
        skill.desc='Trói chân kẻ địch. Mục tiêu vẫn đánh thường và dùng kỹ năng tại chỗ được.'
      }else if(d.id==='A05I'){
        skill.heroDuration??=skill.unitDuration
        skill.damagePerSecond=field('Eer1')
        skill.desc='Trói chân, tước vũ khí và gây sát thương mỗi giây. Mục tiêu vẫn dùng được phép tại chỗ.'
      }
      break
    case 'hammer':case 'shard':
      skill.targetsStructures=true
      skill.missileSpeed=boltSpeed[d.id]??boltSpeed[data.base]??1100
      skill.range=field('aran',600)
      skill.fixedDamage=field('Htb1',field('Ctb1',[100,150,200,300][r-1]))
      skill.heroDuration??=r
      skill.unitDuration??=2*r
      break
    case 'stomp':
      // Trig_Ravage_Actions uses 16 A06E waves in all directions.
      if(d.id==='A06K'){
        skill.radius=[450,550,650][r-1]
        skill.fixedDamage=[550,650,750][r-1]
        skill.heroDuration=skill.unitDuration=[5,7,9][r-1]
      }
      break
    case 'knives':
      skill.radius=field('aare',535)
      break
    case 'silence':
      skill.heroDuration??=skill.unitDuration
      break
    case 'hex':
      skill.heroDuration??=6
      if(d.id==='A071'){
        // Trig_Enflame_1_Actions through Trig_Enflame_4_Actions in map.j.
        skill.fixedDamage=50*r
        skill.radius=300+50*r
        skill.desc='Biến hình một kẻ địch và gây sát thương lên những kẻ địch xung quanh mục tiêu.'
      }
      break
    case 'light':
      skill.heal=field('Hhb1',200*r)
      break
    case 'clap':case 'wrath':case 'sacrifice':
      if(data.base==='TSKB'||d.id==='AHtc'){
        skill.fixedDamage=field('Htc1',500)
        skill.radius=field('aare',data.base==='TSKB'?600:400)
        skill.moveSlow=field('Htc3',.5)
        skill.attackSlow=field('Htc4',.5)
        skill.heroDuration??=1.6+r*.5
        skill.unitDuration??=skill.heroDuration
        if(d.id==='T00H'||d.id==='T008'){
          // map.j Trig_Kaboom_Detect_{Bad,Good}_Actions.
          skill.pause=3
          skill.targetsStructures=true
          skill.desc='Nổ quanh bản thân, giảm tốc chạy và tốc đánh của địch. Sau khi nổ, bạn bất động trong 3 giây.'
        }
      }
      break
    case 'mine':
      // T007 aub1, arut and Hwe1.4 -> n00X -> A028 (death explosion).
      // Amin.Min1 is the arming delay, distinct from the mine's lifetime.
      skill.fixedDamage=[200,300,400,500][r-1]
      skill.armTime=3
      skill.unitDuration??=60
      skill.triggerRadius=field('aare',200)
      skill.radius=400
      skill.desc='Đặt một quả mìn tại chân. Sau 3 giây, mìn có thể phát nổ khi địch đến gần. Mìn tồn tại tối đa 60 giây.'
      break
    case 'cloak':
      if(data.base==='AOwk'){
        // Use the other map variants' descriptions where AOwk only has
        // references to parent SLK fields. These missing values are estimates.
        skill.windSpeed=field('Owk2',[.1,.4,.5,.7][r-1])
        skill.ambushDamage=field('Owk3',[50,75,100,125][r-1])
        skill.desc='Ẩn thân và tăng tốc chạy. Tấn công hoặc dùng kỹ năng sẽ hiện hình.'
        if(skill.ambushDamage)skill.desc+=' Đòn đánh phá ẩn thân gây thêm sát thương.'
        if(d.id==='A07K'){
          skill.radius=550
          skill.fixedDamage=80*r
          skill.desc='Gây sát thương quanh bạn trước khi ẩn thân. '+skill.desc
        }
      }
      break
    case 'cleave':
      // nca1 is lowercase and omitted by tools/ability_build.py.
      skill.splash=[.15,.30,.45,.60][r-1]
      break
    case 'bash':
      if(d.id==='A081')skill.heroDuration??=skill.unitDuration
      break
    case 'avatar':
      if(data.base==='AHav'){
        skill.heroDuration??=60
        skill.cd=field('acdn',spells.AHav.acdn[r-1])
      }
      break
    case 'rebirth':
      skill.cd=field('acdn',240)
      break
    case 'immolate':
      skill.toggle=true
      skill.cost=field('amcs',0)
      skill.cd=field('acdn',0)
      skill.damagePerSecond=field('Eim1')
      skill.drain=field('Eim2')
      skill.desc='Bật hoặc tắt ngọn lửa quanh người. Lửa gây sát thương mỗi giây cho tới khi bạn tắt hoặc cạn mana.'
      break
    case 'jump':
      skill.desc='Dịch chuyển đến vị trí có thể đi được trong tầm '+skill.range+'.'
      break
    case 'burnMana':
      if(skill.fixedDamage)skill.desc='Đốt năng lượng và gây sát thương bằng lượng mana đã đốt.'
      break
  }
  applyClassicRank20(skill,r,field)
  if(skill.fixedDamage!=null)skill.power=skill.fixedDamage
  rows[r]=Object.freeze(skill)
  originals.set(skill,d)
  cache.set(d,rows)
  return rows[r]
}
