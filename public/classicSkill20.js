// Classic data shared by the simulation and skill previews. Numeric object
// overrides come from war3map.w3a. Scripted skills are keyed by rawcode since
// their base abilities often have intentionally empty or zero-valued fields.
import {summonRank42} from './summons42.js'
export function applyClassicRank20(d,r,get){
  switch(d.type){
    case 'chain':case 'chainHeal':case 'fork':{
      const heal=d.type==='chainHeal'
      d.fixedDamage=get('Ocl1',100*r)
      d.targets=get('Ocl2',heal?2*r:d.type==='fork'?2+r:d.id==='A012'?6:2+2*r)
      d.bounceRange=get('aare',490)
      break
    }
    case 'nova':case 'frost':case 'meteor':
      if(d.id==='A02Q'){
        d.fixedDamage=d.splashDamage=get('Uin1',100*r)
        d.desc='Giáng lửa xuống vùng chọn, gây sát thương lên tất cả kẻ địch trong vùng.'
      }
      // Ufn1 hits the area, Ufn2 is the extra hit on the primary target.
      if(d.levelData.base==='AUfn'){
        d.splashDamage=get('Ufn1',0)
        d.fixedDamage=d.splashDamage+get('Ufn2',100)
        if(d.type==='frost')d.heroDuration??=2
        if(d.type==='meteor')d.desc='Thiên thạch giáng xuống một mục tiêu. Sát thương tập trung tại tâm.'
      }
      break
    case 'knives':case 'swarm':
      d.damageCap=get(d.type==='knives'?'Efk2':'Ucs2',null)
      break
    case 'haze':
      d.missChance=get('Nsi2',.15+.1*r)
      d.runPenalty=get('Nsi3',.5)
      d.heroDuration??=12
      d.unitDuration??=12
      d.radius=get('aare',200)
      d.desc='Tạt rượu vào vùng quanh mục tiêu, làm chậm và khiến đòn đánh có thể trượt. Phun lửa vào kẻ đang say để đốt cháy.'
      break
    case 'breath':
      d.burn=get('Nbf5',7*r)
      d.burnTicks=5
      d.requiresHaze=d.id!=='A01N'
      d.desc=d.requiresHaze?'Phun lửa theo hình quạt. Kẻ địch đang say còn bị thiêu đốt mỗi giây trong 5 giây.':
        'Phun lửa theo hình quạt và thiêu đốt kẻ trúng đòn mỗi giây trong 5 giây.'
      break
    case 'brawler':
      d.evasion=get('Ocr4',.07)
      break
    case 'divine':
      d.protection=d.heroDuration??(1+.65*r)
      break
    case 'manaShield':
      d.absorption=get('Nms1',.5+.5*r)
      break
    case 'whirl':
      d.fixedDamage=get('Oww1',100+30*r)
      d.ticks=d.unitDuration??15
      break
    case 'starsphere':
      d.orbs=get('Hwe2',10)
      d.desc='Gọi nhiều quả cầu lần lượt bắn vào kẻ địch ở gần. Số cầu tăng theo bậc kỹ năng.'
      break
    case 'ambush':
      d.selfCast=true
      d.range=0
      d.fixedDamage=get('Htc1',300+200*r)
      d.runPenalty=get('Htc3',.5)
      d.attackPenalty=get('Htc4',.5)
      d.protection=1+r
      d.desc='Đập đất kéo địch về phía bạn, gây sát thương và làm chậm di chuyển, tốc đánh. Bản thân tạm thời miễn sát thương.'
      break
    case 'intervene':
      // Trig_Divine_Intervention spawns 5 groups of 5 A07W blasts.
      d.fixedDamage=[105,225,375][r-1]
      d.ticks=25
      d.interval=.1
      d.radius=200
      d.slowTime=9
      d.desc='Triệu hồi 5 đợt, mỗi đợt 5 vụ nổ tại các vị trí ngẫu nhiên xung quanh bạn. Kẻ địch trúng nổ bị làm chậm.'
      break
    case 'tranquil':
      d.fixedDamage=get('Etq1',50*r)
      break
    case 'infernal':
      d.fixedDamage=get('Uin1',100+100*r)
      d.lifetime=get('Uin2',180)
      break
    case 'guard':case 'clone':case 'phoenix':case 'elemental':case 'fireling':
    case 'tuskarr':case 'scout':case 'satellite':case 'wards':
      d.count=get('Hwe2',1)
      break
    case 'pair':case 'trees':
      d.count=get('Osf2',2)
      break
    case 'spikes':case 'armor':
      d.armorBonus=get('Uts3',3*r)
      d.reflect=get('Uts1',[.15,.2,.3,.35][r-1])
      break
    case 'root':
      if(d.id==='A004'){
        // AEer has separate, inherited hero durations. The long adur field
        // on this map applies to regular units only.
        d.heroDuration??=[3,4,5,6][r-1]
        d.damagePerSecond=get('Eer1',15)
        d.desc='Trói chân và tước vũ khí, gây sát thương mỗi giây. Hiệu lực trên lính dài hơn trên tướng.'
      }
      break
  }
  if(d.kind==='summon'&&d.type!=='infernal'&&d.unitDuration>0)d.lifetime=d.unitDuration
  if(d.kind==='summon')summonRank42(d,r)
  switch(d.id){
    // Trig_Plunder_{1..4}, Fulmination, Oscillation, Impaler (dummy A080),
    // Deadfall, Sagacity and Serenity_Aura in map.j.
    case 'A07J':
      d.chance=1+2*r
      d.goldMin=[1,5,10,15][r-1]
      d.goldMax=10*r
      break
    case 'A07L':case 'A09C':
      d.chance=d.id==='A07L'?5*r:15
      d.fixedDamage=(d.id==='A07L'?25:30)*r
      d.radius=d.id==='A07L'?550:300
      d.procCooldown=.25
      break
    case 'A07Z':
      d.chance=2*r
      d.fixedDamage=50*r
      d.procCooldown=.5
      d.stunTime=.7
      break
    case 'A07X':
      d.chance=3*r
      d.fixedDamage=25*r
      d.dragDistance=250
      d.desc='Khi đánh thường có cơ hội kéo kẻ địch về cách bạn 250 và gây thêm sát thương.'
      break
    case 'A08S':
      d.chance=4*r
      d.fixedDamage=25*r
      d.manaRegen=get('Hab1',.75*r)
      d.desc='Tăng hồi năng lượng, có thể đốt mana và gây sát thương lên kẻ tấn công kể cả khi nó cạn mana.'
      break
    case 'A07Q':
      d.chance=3*r
      d.heal=20*r
      d.desc='Đồng minh trong hào quang có cơ hội hồi máu khi bị đánh. Kích hoạt để mở rộng vùng trong 6 giây.'
      break
    // Entrapment_Loop uses A07F. Dark_Triumph uses A07H at the caster's
    // level. A082 and A07G's parent fields alone omit the entire effect.
    case 'A07E':
      d.radius=100*r
      d.heroDuration=d.unitDuration=7
      d.desc='Trói chân địch trong vùng 7 giây. Chúng vẫn có thể đánh và dùng kỹ năng tại chỗ.'
      break
    case 'A07G':
      d.radius=1000
      d.heal=200*r
      d.fixedDamage=100*r
      d.desc='Đánh tối đa 3 địch và hồi máu tối đa 3 đồng minh trong vùng. Ưu tiên đơn vị ít máu.'
      break
    case 'A082':
      d.radius=600
      d.range=0
      d.selfCast=true
      d.manaBurn=80*r
      d.fixedDamage=0
      d.desc='Đốt mana của kẻ địch quanh Califax. Chiêu này không gây sát thương lên máu.'
      break
    case 'A007':
      d.fixedDamage=get('Esh5',100*r)
      d.damagePerSecond=get('Esh1',5)
      d.desc='Ném khiên, gây sát thương ban đầu, làm chậm và đốt máu mỗi giây.'
      break
    case 'A07V':
      d.missingHealth=.2*r
      d.heroDuration??=d.unitDuration
      d.desc='Gây sát thương theo lượng máu mục tiêu đã mất và làm chậm mục tiêu.'
      break
    case 'A03I':
      d.fixedDamage=50+100*r
      d.range=get('aran',550)
      d.desc='Dịch chuyển đến một kẻ địch và giáng một đòn mạnh lên mục tiêu.'
      break
    case 'A02W':
      d.minDamage=100*r-50
      d.maxDamage=r===4?500:d.minDamage+100
      d.range=get('aran',300)
      d.desc='Lao đến một kẻ địch và gây sát thương ngẫu nhiên theo bậc kỹ năng.'
      break
    case 'A094':
      // Trig_Blink_Storm_Fast_JASS includes one opener before its loop.
      d.slashes=2+5*r
      d.radius=500
      d.interval=.2
      d.desc='Chém mục tiêu mở đầu, sau đó liên tục lướt tới kẻ địch ngẫu nhiên ở gần. Sát thương tăng theo cấp tướng.'
      break
    case 'A07Y':
      d.fixedDamage=450+100*r
      d.delay=3.5
      d.desc='Sau 3,5 giây, gọi sét đánh toàn bộ tướng địch trên khu vực ba đường, kể cả tướng ẩn thân.'
      break
  }
}
