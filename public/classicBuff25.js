import { put25 } from './status25.js'

const num = n => String(n).replace('.', ',')
const pct = n => Math.round(100*n)+'%'
const sec = n => num(n)+' s'
const time = n => ['Thời gian',sec(n)]
const area = n => ['Bán kính',num(n)]
const attack = n => ['Tăng công','+'+num(n)]

// war3map.w3a contains only overrides. The old exporter drops lowercase
// bsk* and spl* fields, so those values are taken directly from the map.
// Inherited fields come from Units/AbilityData.slk embedded in the map.
export function applyBuffRank25(d,r){
  const i=r-1
  const data=d.levelData??{}
  const field=(name,fallback)=>data[name]?.[i]??fallback
  switch(d.id){
    case 'ANbr':
      d.radius=field('aare',650)
      d.buffSeconds=field('adur',30)
      d.flatBonus=field('Nbr1',10*r) // aub1 at each rank explicitly lists flat damage.
      d.desc='Gầm lên, tăng sát thương đánh thường cho bản thân và đồng minh ở gần.'
      d.metrics25=[attack(d.flatBonus),area(d.radius),time(d.buffSeconds)]
      break
    case 'A009':
      d.buffSeconds=field('ahdu',40)
      d.flatBonus=field('Nbr1',[110,130,150][i])
      d.desc='Tăng sát thương đánh thường của bản thân.'
      d.metrics25=[attack(d.flatBonus),time(d.buffSeconds)]
      break
    case 'A00I':
      // Trig_Ninja_NS_Actions casts A00H in addition to the short AHds immunity.
      d.protection=field('ahdu',1.5*r)
      d.buffSeconds=60
      d.desc='Tạm thời miễn sát thương khi thi triển. Tốc đánh và tốc chạy được tăng trong 60 giây.'
      d.metrics25=[['Tốc đánh','+100%'],['Tốc chạy','+100%'],time(d.buffSeconds),['Miễn ST',sec(d.protection)]]
      break
    case 'A00B':
      // Rank 1 inherits Absk movement, duration and cooldown. The map's
      // first tooltip confirms +35% attack speed and +50% damage taken.
      d.cd=field('acdn',30)
      d.buffSeconds=field('ahdu',12)
      d.rateBonus=field('bsk2',[.35,.40,.50,.60][i])
      d.speedBonus=field('bsk1',[.20,.30,.40,.50][i])
      d.takenBonus=field('bsk3',[.50,.40,.35,.30][i])
      d.desc='Tăng tốc đánh và tốc chạy. Trong lúc cuồng nộ, bản thân chịu thêm sát thương.'
      d.metrics25=[['Tốc đánh','+'+pct(d.rateBonus)],['Tốc chạy','+'+pct(d.speedBonus)],
        ['ST nhận','+'+pct(d.takenBonus)],time(d.buffSeconds)]
      break
    case 'A06J':
      // Trig_Voodoo_Shield_Actions casts A06F (ahdu and adur both 3).
      d.buffSeconds=field('ahdu',[10,15][i])
      d.stunTime=3
      d.desc='Làm choáng kẻ địch đánh thường vào bạn. Không tác dụng lên công trình.'
      d.metrics25=[time(d.buffSeconds),['Phản choáng',sec(d.stunTime)]]
      break
    case 'A064':
      d.allyTarget=true
      d.range=field('aran',500)
      d.radius=field('aare',500)
      d.buffSeconds=field('adur',[5,7,9,12][i])
      d.share=field('spl1',[.20,.30,.40,.50][i])
      d.targets=field('spl2',r+1)
      d.desc='Liên kết các đồng minh quanh mục tiêu. Khi một thành viên trúng đòn, những người còn lại chia nhau gánh một phần sát thương.'
      d.metrics25=[['Chia sát thương',pct(d.share)],['Số đơn vị',num(d.targets)],area(d.radius),time(d.buffSeconds)]
      break
    case 'AUfa':
      // Ufa2 is armor. The tooltip cites inherited Ufa1 for the shield's
      // lifetime and adur for the chill. These are separate timers.
      d.allyTarget=true
      d.range=field('aran',800)
      d.buffSeconds=field('Ufa1',45)
      d.chillSeconds=field('adur',5)
      d.armorBonus=field('Ufa2',[5,7,9,12][i])
      d.desc='Tạo giáp băng cho bản thân hoặc một đồng minh. Kẻ đánh cận chiến vào mục tiêu bị giảm tốc chạy và tốc đánh.'
      d.metrics25=[['Thêm giáp','+'+num(d.armorBonus)],time(d.buffSeconds),['Làm chậm',sec(d.chillSeconds)]]
      break
    case 'ANms':case 'A08U':
      // war3mapMisc.txt enables manual deactivation. Only rank 4 modifies
      // Nms1. Ranks 1–3 inherit the map's ANms.DataA values.
      d.absorption=field('Nms1',.5+.5*r)
      d.toggle=true
      d.drain=d.cost=d.cd=0
      d.desc='Bật để dùng năng lượng hấp thụ sát thương. Khiên tự tắt khi cạn năng lượng. Nhấn lần nữa để tắt.'
      d.metrics25=[['ST mỗi MP',num(d.absorption)],['Kiểu dùng','Bật/tắt']]
      break
  }
}

const distance2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const ally=(h,u)=>u&&u.hp>0&&u.team===h.team&&u.kind!=='tower'&&u.kind!=='base'&&!u.invulnerable&&!u.judge

function spiritLink(s,h,d,target){
  if(!ally(h,target)||target.mechanical||distance2(h,target)>d.range**2)return
  // Keep the target first, then select the nearest eligible allies. Break
  // ties by id so replay and live simulation choose the same group.
  const others=s.units.filter(u=>u!==target&&ally(h,u)&&!u.mechanical&&distance2(u,target)<=d.radius**2)
    .sort((a,b)=>distance2(a,target)-distance2(b,target)||a.id-b.id)
  if(!others.length)return
  const group=[target,...others.slice(0,d.targets-1)]
  const ids=group.map(u=>u.id)
  for(const u of group)u.link25={ids,fraction:d.share,until:s.time+d.buffSeconds,source:h.id}
}

// Return false to let the existing handler run for other skills. The caller
// supplies a Classic rank view and an already validated friendly target.
export function castBuff25(s,h,d,r,t,p,api){
  switch(d.id){
    case 'ANbr':
      for(const u of s.units){
        if(ally(h,u)&&distance2(h,u)<=d.radius**2)put25(s,u,'roar',h,d.buffSeconds,{damage:d.flatBonus})
      }
      break
    case 'A009':
      put25(s,h,'justice',h,d.buffSeconds,{damage:d.flatBonus})
      break
    case 'A00I':
      h.immuneUntil=Math.max(h.immuneUntil||0,s.time+d.protection)
      put25(s,h,'ninja',h,d.buffSeconds,{speed:1,rate:1})
      break
    case 'A00B':
      put25(s,h,'berserk',h,d.buffSeconds,{speed:d.speedBonus,rate:d.rateBonus,taken:d.takenBonus})
      break
    case 'A06J':
      put25(s,h,'voodoo',h,d.buffSeconds,{voodoo:d.stunTime})
      break
    case 'A064':
      spiritLink(s,h,d,t??h)
      break
    case 'AUfa':{
      const u=t??h
      if(ally(h,u)&&distance2(h,u)<=d.range**2)put25(s,u,'frostArmor',h,d.buffSeconds,{armor:d.armorBonus,frost:d.chillSeconds})
      break
    }
    case 'ANms':case 'A08U':
      if(h.shellUntil>s.time||!(h.mp>0)){
        delete h.shellUntil
        delete h.absorption
      }else{
        // Infinity does not survive the JSON save and network formats.
        h.shellUntil=Number.MAX_SAFE_INTEGER
        h.absorption=d.absorption
      }
      break
    default:return false
  }
  return true
}
