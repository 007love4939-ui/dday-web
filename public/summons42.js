// The skill pack is resolved once per rank. Keep static tables out of snapshots.
import {packs42,summonUnits42} from './summonData42.js'

const descriptions={
  AHwe:'Tinh linh băng đánh lan trên mặt đất. Cầu Băng cộng 10 sát thương và làm chậm mục tiêu chính 1 giây nếu mục tiêu chịu phép.',
  A02B:'Gọi kỵ binh Garithos cận chiến cùng đẩy đường.',
  A02F:'Gọi hai Tuskarr. Bậc 1 hồi máu và giải phép, bậc 2 cận chiến, bậc 3 đánh xa, bậc 4 đánh xa và quăng lưới.',
  T001:'Gọi tinh linh lửa cận chiến, miễn phép và thiêu đốt kẻ địch xung quanh.',
  A05J:'Gọi những Nightmare Clone có máu và đòn đánh riêng.',
  A02P:'Triệu hồi các rương Mimic có máu và đòn đánh riêng.',
  A03Q:'Triệu hồi Nemesis đánh xa. Thời gian tồn tại tăng theo cấp.',
  AOsw:'Cắm trụ rắn miễn phép. Trụ đứng yên và bắn địch trong tầm.',
  A073:'Gọi chiến binh Tauren. Từ bậc 2, đòn đánh có thể gây sát thương lan.',
  AOsf:'Gọi sói chiến đấu. Từ bậc 2, đòn đánh có thể chí mạng.',
  ACs8:'Gọi linh thú cận chiến. Bậc cuối gọi thêm một con.',
  T006:'Gọi chiến binh cây. Số lượng và sức mạnh tăng theo bậc.',
  T00V:'Gọi chiến binh cây hắc ám. Số lượng và sức mạnh tăng theo bậc.'
}

export function summonRank42(d,rank){
  const pack=packs42[d.id]?.[rank-1]
  if(!pack||d.kind!=='summon')return
  const [mapCode,count,lifetime,cost,cd]=pack
  const [hp,,,,base,dice,sides,range]=summonUnits42[mapCode].combat
  const min=base+dice,max=base+dice*sides
  Object.assign(d,{summonCode42:mapCode,count,lifetime,cost,cd})
  if(d.type!=='infernal')d.unitDuration=lifetime
  d.desc=descriptions[d.id]??d.desc
  d.desc+=' Tầm đánh '+range+'.'
  if(d.type!=='infernal')d.metrics25=[['Số lượng',String(count)],['Máu mỗi con',String(hp)],
    ['Công cơ bản',min===max?String(min):min+'–'+max],['Thời gian',lifetime+' s']]
}

export function setupSummon42(u,d){
  const mapCode=d.summonCode42
  const [hp,armor,speed,hpRegen,base,dice,sides,range,cooldown,acquire,attackType,armorType]=summonUnits42[mapCode].combat
  Object.assign(u,{mapCode,spawn39:true,maxHp:hp,hp,armor,speed,hpRegen,damage:base+dice*(sides+1)/2,
    dice,sides,range,cooldown,acquisition:Math.max(acquire,range),attackType,armorType})
  if(!speed){u.mode='guard';u.acquisition=range;delete u.waypoint}
}

// Splash is one physical hit against each secondary target, never another
// basic attack. In particular the frost orb only chills the primary target.
export function splash42(s,u,target,amount,api){
  const spread=summonUnits42[u.mapCode]?.splash
  if(!spread)return
  const [inner,mid,outer,half,quarter,targets]=spread
  for(const v of s.units.slice()){
    if(v===target||v===u||v.team===u.team||v.hp<=0||v.invulnerable||v.spawnUntil>s.time||v.immuneUntil>s.time||v.liftUntil>s.time)continue
    const kind=v.kind==='tower'||v.kind==='base'?'structure':v.flying&&!(v.net39>s.time)?'air':'ground'
    if(!targets.includes(kind))continue
    const dist=(target.x-v.x)**2+(target.y-v.y)**2
    if(dist>outer**2)continue
    const portion=dist<=inner**2?1:dist<=mid**2?half:quarter
    if(portion>0)api.physical(u,v,amount*portion)
  }
}

// A V40 save can still contain the retired wave-only deadlines. Judge and
// summoned, hired or transported units use their own lifetime contracts.
export function migrateWaves42(s){
  if(s.rules!=='classic')return
  for(const u of s.units){
    if(u.kind==='creep'&&!u.owner&&!u.judge&&(u.regular||u.special||u.invasion))delete u.expires
  }
}
