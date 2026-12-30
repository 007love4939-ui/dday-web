// Rank previews use current hero stats, before the victim's armor and shields.
import { clamp, field, perk, radius, strength, summonPack, transform } from './abilities.js'
import { classicSkill } from './classicSkill19.js'

const num = n => String(Math.round(n*100)/100).replace('.', ',')
const pct = n => num(100*n)+'%'
const sec = n => num(n)+' s'
const amount = n => String(Math.round(n))
const damage = n => ['Sát thương',amount(n)]
const area = n => ['Bán kính',num(n)]
const stun = n => ['Choáng',sec(n)]
const slow = n => ['Làm chậm',sec(n)]
const time = n => ['Thời gian',sec(n)]
const odds = n => ['Xác suất',num(n)+'%']
const repeat = (n,count) => amount(n)+' × '+count

// Use the actual summoning code with a private queue and no existing minions.
// A full pack shows the maximum per cast, subject to the 14-unit owner cap.
function summonMetrics(d,h,r,n) {
  const k=d.type, units=[]
  const copy={...h,pendingSpells:[]}
  const cap=k==='raise' ? (d.id==='A07R'?r:6) : undefined
  summonPack({time:0,units:[]},copy,d,r,{
    snap:(x,y)=>({x,y}),
    summon:(_hero,_code,duration)=>{
      const unit={duration}
      units.push(unit)
      return unit
    }
  },copy,cap)
  const u=units[0], duration=time(u.duration)
  const hp=['Máu mỗi con',amount(u.maxHp)], attack=['Công mỗi con',amount(u.damage)]
  switch(k){
    case 'factory':return [['Máu xưởng',amount(u.maxHp)],['Ra lính mỗi',sec(copy.pendingSpells[0].interval)],
      ['Công lính',amount(h.damage*(.22+.06*r))],duration]
    case 'raise':return [['Tối đa',num(units.length)],['Máu khi đủ',hp[1]],['Công khi đủ',attack[1]],duration]
    case 'infernal':return [damage(n),stun(d.heroDuration??1.1+.45*r),hp,duration]
    case 'split':return [['Phân thân',num(units.length)],hp,attack,['Khiên',amount(145*r)]]
    case 'tuskarr':return [['Số lượng',num(units.length)],hp,['Hồi/con/giây',amount(35*r)],duration]
    case 'phoenix':case 'scout':return [d.classicRank?['Số lượng',num(units.length)]:hp,attack,
      k==='phoenix'?['Đốt/giây',amount(25*r)]:slow(.7),duration]
    default:return [['Số lượng',num(units.length)],hp,attack,duration]
  }
}

function auraMetrics(d,r) {
  const k=d.type
  const rad=['slowAura','darkAura','fearAura','disease'].includes(k)?555:610
  const usual=area(rad), active=['Vùng bật 6 s',num(rad*1.45)]
  const boosted=(label,value,format=pct)=>[[label,format(value)],['Khi bật',format(value*1.45)],usual,active]
  switch(k){
    case 'manaAura':{
      const regen=field(d,'Hab1',r,r)
      return [['MP/giây',amount(regen+1)],['MP/giây bật',amount(regen*1.45+1)],['MP tức thì',num(35*r)],active]
    }
    case 'serenity':return d.classicRank?[odds(d.chance),['Hồi khi trúng',amount(d.heal)],usual,active]:
      [odds(16),['Hồi khi trúng','6,5% máu'],['Hồi khi bật',num(65*r)],usual]
    case 'armorAura':return boosted('Giảm đòn đánh',.035*(2+r))
    case 'darkAura':return boosted('Tăng ST nhận',.04*(2+r))
    case 'fearAura':return boosted('Giảm công',.04*(1+r))
    case 'disease':return boosted('ST/giây',10+5*r,amount)
    case 'slowAura':return [slow(.55+.13*r),['Giảm tốc','45%'],usual,active]
    case 'speedAura':return [['Tăng tốc/nhịp',sec(.28+.15*r)],['Khi bật',sec(Math.min(1.1,(.28+.15*r)*1.45))],usual,active]
    case 'regenAura':return [['Hồi/giây',num(5*r)],['Hồi/giây bật',amount(5*r*1.45)],['Hồi tức thì',num(50*r)],usual]
    case 'command':return boosted('Tăng công',.06*r)
    case 'thorn':case 'vampire':return [k==='thorn'?['Phản đòn','20%']:['Hút máu','25%'],
      ['Tăng công',pct(.025*r)],['Công khi bật',pct(.025*r*1.45)],usual]
  }
}

// Return a stable set of rows for all ranks of a given skill. Rank zero has no effect.
export function skillMetrics(d,h,r,state) {
  if(!(r>0))return []
  if(state||d.classicRank)d=classicSkill(state??{rules:'classic'},d,r)
  if(d.metrics25)return d.metrics25
  const k=d.type
  const value=(key,fallback)=>field(d,key,r,fallback)
  const duration=(fallback,min,max)=>clamp(value('ahdu',fallback),min,max)
  if(d.kind==='aura')return auraMetrics(d,r)
  const n=strength(h,d,r), rad=radius(d,r)
  if(d.kind==='summon')return summonMetrics(d,h,r,n)
  if(d.classicRank){
    switch(k){
      case 'chain':case 'chainHeal':return [[k==='chainHeal'?'Hồi lần đầu':'ST lần đầu',amount(n)],['Mục tiêu',num(d.targets)],['Mỗi lần nảy','−18%'],['Tầm nảy',num(d.bounceRange)]]
      case 'fork':return [damage(n),['Mục tiêu',num(d.targets)]]
      case 'burst':return [odds(d.chance),damage(n),area(rad),['Hồi nội tại',sec(d.procCooldown)]]
      case 'counter':return [odds(d.chance),damage(n),stun(d.stunTime),['Hồi nội tại',sec(d.procCooldown)]]
      case 'sagacity':return [['MP/giây',num(d.manaRegen)],odds(d.chance),['Đốt tối đa',num(n)+' MP'],damage(n)]
      case 'plunder':return [odds(d.chance),['Thêm vàng',d.goldMin+'–'+d.goldMax]]
      case 'drag':return [odds(d.chance),damage(n),['Kéo về cách',num(d.dragDistance)]]
      case 'armor':return [['Thêm giáp',num(d.armorBonus)]]
      case 'spikes':return [['Thêm giáp',num(d.armorBonus)],['Phản cận chiến',pct(d.reflect)]]
      case 'brawler':return [odds(value('Ocr1',7)),['Chí mạng','× '+num(value('Ocr2',1.25))],['Né đòn',pct(d.evasion)]]
      case 'net':return [['Trói chân',sec(d.heroDuration)],area(rad)]
      case 'balance':return [damage(n),['Hồi máu',amount(d.heal)],['Mỗi bên','3'],area(rad)]
      case 'manaBlast':return [['Đốt tối đa',num(d.manaBurn)+' MP'],area(rad)]
      case 'burn':return [['ST ban đầu',amount(n)],['ST/giây',amount(d.damagePerSecond)],slow(d.heroDuration)]
      case 'oxidize':return [['ST theo HP mất',pct(d.missingHealth)],slow(d.heroDuration)]
      case 'haze':return [['Đánh hụt',pct(d.missChance)],['Giảm chạy',pct(d.runPenalty)],time(d.heroDuration),area(rad)]
      case 'breath':return [damage(n),[d.requiresHaze?'Đốt khi say':'Đốt thêm',repeat(d.burn,d.burnTicks)],['Mỗi nhịp',sec(1)]]
      case 'intervene':return [['ST mỗi vụ nổ',amount(n)],['Số vụ nổ',num(d.ticks)],slow(d.slowTime),area(rad)]
      case 'ambush':return [damage(n),['Giảm chạy/đánh',pct(d.runPenalty)+' / '+sec(d.heroDuration)],['Miễn ST',sec(d.protection)],area(rad)]
      case 'fate':return [damage(n),['Gọi sét sau',sec(d.delay)],['Phạm vi','Ba đường']]
      case 'leap':return d.fixedDamage!=null?[damage(n)]:[['Sát thương',d.minDamage+'–'+d.maxDamage]]
      case 'omni':{
        const bonus=h.level*2
        return [['Nhát đầu',(300+bonus)+'–'+(350+bonus)],['Nhát sau',(250+bonus)+'–'+(300+bonus)],
          ['Số nhát sau',num(d.slashes)],['Mỗi nhát',sec(d.interval)]]
      }
      case 'whirl':return [['ST/giây',amount(n)],['Miễn phép',sec(d.ticks)],area(rad)]
      case 'divine':return [['Miễn ST',sec(d.protection)]]
      case 'manaShield':return [['Hấp thụ','65%'],['ST mỗi MP',num(d.absorption)],time(7+r)]
      case 'knives':case 'swarm':{
        const cap=['Tổng tối đa',d.damageCap?amount(d.damageCap):'—']
        return k==='knives'?[damage(n),['Mục tiêu',num(value('Efk3',3+r))],cap,area(rad)]:
          [damage(n),cap,['Chiều dài',num(value('Ucs3',880))]]
      }
    }
    if(d.splashDamage!=null){
      const rows=[['ST ở tâm',amount(n)],['ST lan',amount(d.splashDamage)],area(rad)]
      if(k==='frost')rows.push(slow(d.heroDuration))
      return rows
    }
    if(d.id==='A004')return [['Trói tướng',sec(d.heroDuration)],['Trói lính',sec(d.unitDuration)],['ST/giây',amount(d.damagePerSecond)]]
    if(d.id==='T005')return [['Trói tướng',sec(d.heroDuration)],['Trói lính',sec(d.unitDuration)],damage(0)]
    if(d.id==='A05I')return [['Trói và tước vũ khí',sec(d.heroDuration)],['ST/giây',amount(d.damagePerSecond)]]
    if(d.id==='A071')return [['Biến tướng',sec(d.heroDuration)],['Biến lính',sec(d.unitDuration)],damage(n),area(rad)]
    if(d.moveSlow!=null)return [damage(n),['Giảm chạy/đánh',pct(d.moveSlow)+' / '+pct(d.attackSlow)],slow(d.heroDuration),area(rad)]
    if(d.windSpeed!=null){
      const rows=[['Ẩn thân',sec(d.unitDuration)],['Tốc chạy','+'+pct(d.windSpeed)],['Đòn đầu thêm',num(d.ambushDamage)]]
      if(d.id==='A07K')rows.push(['ST khi bật',amount(n)])
      return rows
    }
    if(d.splash)return [['Đánh lan',pct(d.splash)],area(rad)]
    if(k==='mine')return [damage(n),['Gài sau',sec(d.armTime)],['Kích nổ',num(d.triggerRadius)],area(rad)]
    if(k==='immolate')return [['ST/giây',amount(d.damagePerSecond)],['MP/giây',num(d.drain)],area(rad)]
    if(k==='impale')return [damage(n),['Choáng tướng',sec(d.heroDuration??d.unitDuration)],['Choáng lính',sec(d.unitDuration)],['Bề rộng','314']]
    if(k==='hammer'||k==='shard')return [damage(n),['Choáng tướng',sec(d.heroDuration)],['Choáng lính',sec(d.unitDuration)]]
    if(k==='rebirth')return [['Hồi sinh sau',sec(3)],['Chờ tái sinh',sec(d.cd)]]
    if(k==='death'&&d.fixedDamage!=null)return [damage(n)]
    if(k==='burnMana'&&d.fixedDamage!=null)return [['Đốt tối đa',amount(n)+' MP'],['ST tối đa',amount(n)]]
    if(k==='stomp')return [damage(n),stun(d.heroDuration??duration(.9+.35*r,.75,3.35)),area(rad)]
  }
  switch(k){
    case 'bash':return [odds(value('Hbh1',8+4*r)),['Thêm ST',amount(value('Hbh3',15*r))],stun(d.heroDuration??duration(.35*r,.2,2))]
    case 'crit':case 'brawler':{
      const out=[odds(value('Ocr1',12+2*r))]
      if(d.levelData.Ocr3)out.push(['Thêm ST',num(value('Ocr3',0))])
      else out.push(['Chí mạng','× '+num(value('Ocr2',1+r*.45)||1)])
      if(k==='brawler')out.push(['Né đòn',pct(value('Eev1',.05*r+.04))])
      return out
    }
    case 'evasion':return [['Né đòn',pct(value('Eev1',.05*r+.04))]]
    case 'engineering':return [['Thêm công',num(value('Neg2',13*r))],['Tên lửa',pct(.38+.055*r)],['Ra lính mỗi',sec(Math.max(2,5-r*.5))]]
    case 'cleave':return [['Đánh lan',pct(.05+.1*r)],area(205)]
    case 'drag':return [odds(8*r),['Kéo tối đa','380']]
    case 'spikes':return [['Giảm đòn đánh',pct(.045*r)],['Phản cận chiến',pct(.08+.07*r)]]
    case 'armor':return [['Giảm đòn đánh',pct(.07*r)]]
    case 'counter':return [odds(7+4*r),damage(28*r),stun(.45+.15*r)]
    case 'plunder':return [odds(15),['Thêm vàng',num(8*r)]]
    case 'sagacity':return [['MP/giây',num(4*r)],odds(18),['Đốt tối đa',num(35*r)+' MP'],['ST tối đa',num(35*r)]]
    case 'burst':return [odds(12+3*r),damage(24*r),area(330)]
    case 'rebirth':return [['Hồi sinh sau',sec(3)],['Chờ tái sinh',sec(75)]]
    case 'avatar':case 'morph':case 'ranged':case 'robot':{
      const copy={...h}
      transform({time:0},copy,d,r)
      const f=copy.form
      const seconds=d.classicRank&&d.heroDuration>0?d.heroDuration:f.until
      return [['Thêm máu',amount(f.hp)],['Thêm giáp',num(f.armor)],['Thêm công',num(f.damage)],time(seconds)]
    }
    case 'fury':return [damage(n),stun(1),['Tăng công',pct(.13*r)],time(5+r)]
    case 'rage':return [['Tăng công',pct(.13*r)],['ST nhận','+12%'],time(5+r)]
    case 'haste':return [['Tăng công','8%'],['Tốc chạy','+17%'],time(5+r)]
    case 'portal':return [['Điểm đến','Nhà chính']]
    case 'jump':return [['Di chuyển','Tức thì']]
    case 'cloak':return [['Ẩn thân',sec(3+r)],['Đòn đầu thêm',num(value('Owk3',25*r))],['Tăng công',pct(.04*r)]]
    case 'roar':return [['Tăng công',pct(.12*r)],area(700),time(7)]
    case 'omni':return [['Mỗi nhát',amount(n*.38)],['Số nhát','7'],['Miễn ST',sec(1.5)],area(480)]
    case 'ambush':return [damage(n),slow(2.5),['Miễn ST',sec(1.8)],area(440)]
    case 'leap':return [damage(n),area(230)]
    case 'hammer':case 'shard':return [damage(k==='shard'?n+h.level*7:n),stun(duration(.75+.25*r,.35,3))]
    case 'burn':case 'venom':case 'oxidize':case 'root':case 'trap':{
      const out=[['ST ban đầu',amount(n*(k==='root'?.25:.65))],['ST tiếp',repeat(n*.19,k==='trap'?5:3)],
        k==='root'||k==='trap'?stun(1.5+.4*r):slow(2+r*.6)]
      if(k==='oxidize')out.push(['Thêm theo','12% HP mất'])
      if(k==='trap')out.push(['Kéo/nhịp','115'])
      return out
    }
    case 'flame':return [damage(n+.6*h.damage)]
    case 'death':return [damage(n+225*r)]
    case 'doom':return [damage(n),['ST tiếp',repeat(n*.1,10)],['Câm lặng',sec(5)],['Quỷ tồn tại',sec(12+2*r)]]
    case 'blackarrow':return [damage(n),['Đánh dấu',sec(5)],['Công xương',amount(h.damage*(.22+.06*r))],['Tồn tại',sec(12+2*r)]]
    case 'soul':case 'coil':return [damage(n),['Hút máu',k==='soul'?'80%':'35%']]
    case 'chill':return [damage(n),slow(1.5+.55*r),['Hoãn đánh',sec(1.2)]]
    case 'haze':return [slow(2+r),['Đánh hụt','32%'],['Say',sec(4+r)]]
    case 'manaBlast':case 'burnMana':{
      const out=[['Đốt tối đa',num(n)+' MP'],['ST tối thiểu',amount(n*.3)],['ST tối đa',amount(n+n*.3)]]
      if(k==='manaBlast')out.push(area(rad))
      return out
    }
    case 'siphon':return [['Hút tối đa',repeat(20*r,5)+' MP'],['ST tối đa',repeat(16*r+7,5)],['Mỗi nhịp',sec(.6)]]
    case 'cyclone':case 'sleep':case 'hex':return [[{cyclone:'Hất tung',sleep:'Ngủ tối đa',hex:'Biến hình'}[k],sec(d.heroDuration??duration(1+.5*r,1,4))]]
    case 'net':case 'freeze':return [stun(.7+.48*r),area(rad)]
    case 'silence':return [['Câm lặng',sec(d.heroDuration??(2+r))],area(rad)]
    case 'chain':case 'chainHeal':return [[k==='chainHeal'?'Hồi lần đầu':'ST lần đầu',amount(n)],['Mục tiêu',num(r+2)],['Mỗi lần nảy','−18%'],['Tầm nảy','490']]
    case 'wave':return d.id==='A09G'?[damage(n),slow(2),['Bề rộng','314']]:[damage(n),['Bề rộng','314']]
    case 'fork':return [damage(n),['Mục tiêu',num(2+r)]]
    case 'impale':return [damage(n),stun(.7+.23*r),['Bề rộng','314']]
    case 'swarm':return [damage(n),['Chiều dài','880']]
    case 'breath':case 'fireline':return [damage(n),['Đốt thêm',repeat(n*.16,3)],['Khi say',repeat(n*.16,6)]]
    case 'nova':case 'frost':case 'meteor':case 'radial':{
      const out=[['ST ở tâm',amount(n+value('Ufn1',n*.37))],['ST lan',amount(k==='meteor'?.4*n:n)],area(rad)]
      if(k==='frost')out.push(slow(2+.5*r))
      if(k==='meteor'||k==='radial')out.push(stun(.6))
      return out
    }
    case 'fate':return [damage(n),['Phạm vi','Toàn bản đồ']]
    case 'terror':return [['Giảm công',pct(value('Roa1',.12+.05*r))],area(540),time(6+r)]
    case 'clap':case 'sacrifice':return [damage(n),slow(1.6+.5*r),area(Math.max(rad,370)),
      k==='clap'?['Hoãn đánh',sec(1.35)]:['Mất máu','28% HP']]
    case 'stomp':return [damage(n),stun(duration(.9+.35*r,.75,3.35)),area(Math.max(rad,370))]
    case 'wrath':return [damage(n),area(Math.max(rad,370))]
    case 'knives':return [damage(n),['Mục tiêu',num(value('Efk3',3+r))],area(d.classicRank?rad:535)]
    case 'balance':return [damage(n),['Hồi máu',amount(.65*n)],['Mỗi bên','3'],area(535)]
    case 'starsphere':return [['ST mỗi cầu',amount(n*.26)],['Số cầu',num(d.orbs??10)],area(720)]
    case 'mine':return [damage(n*1.55),['Sẵn sàng sau',sec(1)],area(230)]
    case 'quake':return [['ST công trình',repeat(40*r,8)],['Chậm/nhịp',sec(1.25)],area(400)]
    case 'decay':return [['HP/giây',pct(.025*r)],['Nhà/giây','0,6%'],['Giới hạn/giây',num(100*r)],time(8)]
    case 'wounds':return [['ST đầy máu',amount(n)],['ST hiện tại',amount(n*(2-h.hp/h.maxHp))],area(rad)]
    case 'blizzard':case 'storm':case 'cluster':case 'rockets':case 'firefield':{
      const factor={storm:.75,cluster:.13,rockets:.38+.055*perk(h,'engineering'),blizzard:.55,firefield:.95}[k]
      const out=[['ST mỗi đợt',amount(n*factor)],['Số đợt',num(k==='cluster'?18:k==='storm'?6:4)],area(rad)]
      if(k==='rockets')out.push(stun(.65))
      if(k==='blizzard')out.push(['Chậm đầu',sec(2)])
      return out
    }
    case 'stars':case 'locust':case 'intervene':case 'immolate':case 'whirl':{
      const hit=k==='stars'?n+h.agi*.5:k==='whirl'?n:n*.35
      const out=[['ST mỗi đợt',amount(hit)],['Số đợt',num(k==='immolate'?10:6)],area(rad)]
      if(k==='whirl')out.push(['Miễn phép',sec(5)])
      if(k==='locust')out.push(['Hồi/địch',amount(hit*.23)])
      if(k==='intervene')out.push(['Hồi/đợt',amount(hit*.5)])
      if(k==='immolate')out.push(['MP mỗi đợt','5'])
      return out
    }
    case 'light':return [['Hồi máu',amount(d.heal??(n*1.6))]]
    case 'tranquil':case 'healingWard':case 'renew':{
      const out=[['Hồi/giây',amount(k==='tranquil'?n:n*.38)],time(6)]
      if(k!=='renew')out.push(area(480))
      if(d.id==='A02O')out.push(['MP/giây',num(15*r)])
      return out
    }
    case 'consume':return [['Hồi máu',amount(n)],['Có xác',amount(n*2)],area(500)]
    case 'rest':return [['Hồi máu',num(300*r)],['Hồi MP',num(100*r)],['Ẩn thân',sec(2)]]
    case 'divine':return [['Miễn ST',sec(d.id==='A03F'?.3*r:1+.65*r)]]
    case 'manaShield':return [['Hấp thụ','65%'],['ST mỗi MP',num(1.1+.4*r)],time(7+r)]
    case 'voodoo':return [['Khiên',amount(n)],['Khiên tối đa',sec(5)],stun(.7),['Phản choáng',sec(4+r)]]
    case 'frostArmor':return [['Khiên',amount(n*1.35)],['Khiên tối đa',sec(5)],slow(1.35),['Giáp băng',sec(6+r)]]
    case 'burrow':return [['Ẩn thân',sec(4)],['Hồi máu',repeat(n*.25,6)],['Hồi MP',repeat(15*r,6)],['Xúc tu','5']]
    case 'link':return [['Khiên/người',amount(n)],['Mục tiêu','2'],area(600),time(5)]
    default:return []
  }
}
