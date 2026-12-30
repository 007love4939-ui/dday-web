// JDay 19.9b. No frame timers, object references or RNG in saved game state.
import { attributes, spells } from './abilityData.js'
import { BASES } from './world.js'

const groups = new Map()
function group(keys,type,kind,element,desc) {
  for (const id of keys.split(' ')) {
    if(groups.has(id)) throw Error('Duplicate ability '+id)
    groups.set(id,{type,kind,element,desc})
  }
}
group('AHtc','clap','aoe','lightning','Đập đất, đánh chậm và làm chậm bước chạy quanh người.')
group('AHtb A096 A07N','hammer','stun','lightning','Ném búa sét gây sát thương và choáng một mục tiêu.')
group('A02G A03A','hammer','stun','shadow','Dùng ma lực làm choáng và gây sát thương mục tiêu.')
group('T000 T00K T00O','hammer','stun','physical','Ném vật nặng vào kẻ địch và làm choáng.')
group('T00F T00J T00S T00Z','hammer','stun','fire','Phóng đạn lửa vào một kẻ địch và làm choáng.')
group('A07M','shard','stun','fire','Ném đá núi lửa gây choáng và sát thương tăng theo cấp tướng.')
group('A007','burn','slow','holy','Ném khiên làm chậm và đốt mục tiêu trong 3 giây.')
group('A00V','hammer','stun','shadow','Ánh mắt ma quái khiến nạn nhân sợ hãi và choáng.')
group('A081 A087 A05A A00L','bash','passive','physical','Đánh thường có xác suất gây choáng và thêm sát thương.')
group('AHav A074 A075 A076 A02S','avatar','buff','holy','Hóa khổng lồ, tăng máu, giáp, sức đánh và miễn sát thương phép.')
group('T00W','morph','buff','physical','Thu nhỏ để tăng tốc đánh và nhận thêm máu tạm thời.')
group('T002 T00T','morph','buff','nature','Hóa thú, tăng máu và sức đánh tạm thời.')
group('T00P T00M T00R T00U T012','morph','buff','shadow','Biến hình, nhận thêm máu và tăng tốc đánh tạm thời.')
group('TSRM T00X AEvi','ranged','buff','shadow','Biến hình, tăng máu và chuyển sang đánh xa.')
group('T00Q','avatar','buff','shadow','Hóa thân nguyên tố, tăng tốc đánh và miễn sát thương phép.')
group('A05G','robot','buff','physical','Hóa người máy, tăng giáp và gây thêm sát thương lên công trình.')
group('A00B A009','rage','buff','physical','Tăng sức mạnh và tốc độ đánh. Cuồng nộ khiến bản thân nhận thêm sát thương.')
group('A00I','haste','buff','physical','Dùng nhẫn thuật để tăng tốc đánh và tốc độ di chuyển.')
group('A000','fury','dash','lightning','Lao đến kẻ địch, gây choáng rồi tăng tốc đánh.')
group('AHbz','blizzard','aoe','ice','Mưa băng gây sát thương và làm chậm theo từng đợt.')
group('A003','storm','aoe','lightning','Gọi bão sét liên tiếp đánh vào một vùng.')
group('A03V A010 A07I','storm','aoe','fire','Dội nhiều đợt lửa lên vùng đã chọn.')
group('A09E','cluster','aoe','physical','Tên lửa nổ thành 18 mảnh đạn dội xuống vùng chọn.')
group('A05D','rockets','aoe','fire','Loạt tên lửa gây sát thương liên tiếp và choáng ngắn.')
group('AHfs A00X A005 A01S','firefield','aoe','fire','Tạo vùng lửa gây sát thương khi nổ và thiêu đốt mỗi giây.')
group('A03M','wounds','aoe','shadow','Xé mặt đất, sát thương tăng khi bản thân mất nhiều máu.')
group('A02Q A099 A02E','nova','aoe','fire','Bùng lửa quanh mục tiêu. Kẻ ở tâm vụ nổ chịu thêm sát thương.')
group('AUfn','frost','aoe','ice','Nổ băng gây sát thương và làm chậm. Tâm vụ nổ chịu thêm sát thương.')
group('A02L','meteor','aoe','fire','Thiên thạch đập mạnh ở tâm, gây choáng ngắn xung quanh.')
group('AEsb A09H','stars','aoe','holy','Mưa sao quanh tướng gây sát thương nhiều đợt, tăng theo AGI.')
group('A033','stars','aoe','fire','Gọi mưa thiên thạch quanh tướng, đánh mỗi giây.')
group('AHab','manaAura','aura','holy','Hồi năng lượng cho đồng đội lân cận. Kích hoạt để hồi ngay thêm năng lượng.')
group('AEar A058','command','aura','physical','Tăng sức đánh cho đồng minh quanh tướng. Kích hoạt để tăng hiệu lực.')
group('AOae A02X','speedAura','aura','nature','Tăng tốc di chuyển và tốc đánh của đồng đội. Kích hoạt để tăng hiệu lực.')
group('A08V AHad','armorAura','aura','holy','Tăng giáp cho đồng đội gần tướng. Kích hoạt để tăng hiệu lực.')
group('A03T AEah','thorn','aura','nature','Đồng đội phản sát thương cận chiến. Kích hoạt để tăng hiệu lực.')
group('AUav','vampire','aura','shadow','Đồng đội hút máu khi đánh thường. Kích hoạt để tăng hiệu lực.')
group('AUau','regenAura','aura','nature','Hồi máu định kỳ và tăng tốc chạy đồng đội. Kích hoạt để hồi máu ngay.')
group('A07Q','serenity','aura','holy','Đồng đội có cơ hội tự hồi máu khi bị đánh. Kích hoạt để hồi máu ngay.')
group('A08T','fearAura','aura','shadow','Giảm sức đánh của địch xung quanh. Kích hoạt để tăng hiệu lực.')
group('A065','darkAura','aura','shadow','Giảm giáp của địch xung quanh. Kích hoạt để tăng hiệu lực.')
group('A08M','slowAura','aura','nature','Làm chậm kẻ địch xung quanh. Kích hoạt để tăng phạm vi.')
group('TSPA','disease','aura','nature','Gây bệnh cho địch xung quanh. Kích hoạt để tăng sát thương.')
group('A00F A085 A084 A083 A086 A01V AOmi','mirror','summon','holy','Giải hiệu ứng bất lợi và tạo ảo ảnh dùng cùng kiểu đánh với tướng.')
group('A05J A02P','clone','summon','shadow','Triệu hồi bản sao mang một phần máu và sức đánh của tướng.')
group('AHwe','elemental','summon','ice','Gọi tinh linh băng đánh xa. Ở cấp cuối triệu hồi thêm một tinh linh.')
group('T001 A024','fireling','summon','fire','Gọi tinh linh lửa đánh xa hỗ trợ đẩy đường.')
group('A073 AOsf ACs8','pair','summon','nature','Gọi hai linh thú đồng hành tấn công kẻ địch trên đường.')
group('T00V T006','trees','summon','nature','Gọi hai chiến binh cây hỗ trợ đẩy đường.')
group('ANsg A01P A02B A02V A03Q T009','guard','summon','nature','Gọi vệ binh cận chiến có sức chống chịu cao.')
group('A02F','tuskarr','summon','ice','Gọi hai Tuskarr định kỳ hồi máu cho đồng đội gần nhất.')
group('AHpx','phoenix','summon','fire','Triệu hồi phượng hoàng đánh xa và thiêu đốt các kẻ địch bên cạnh.')
group('AEsv','vengeance','summon','shadow','Gọi linh hồn báo thù cùng các chiến binh hộ vệ.')
group('A01Z A05K','satellite','summon','fire','Triệu hồi nhiều quả cầu năng lượng tấn công từ xa.')
group('AEst A06H','scout','summon','nature','Gọi cú trinh sát nhanh, tấn công từ xa và làm chậm địch gần nó.')
group('A05E','factory','summon','physical','Dựng xưởng đứng yên tự sản xuất lính máy theo chu kỳ.')
group('AOsw','wards','summon','nature','Cắm trụ rắn đứng yên bắn địch từ xa.')
group('AUcb T010 T00A','horde','summon','shadow','Gọi một bầy chiến binh nhỏ, số lượng tăng theo cấp.')
group('A039 AUan A09B A07R','raise','summon','shadow','Gọi quân từ xác lính quanh tướng. Nếu không có xác sẽ gọi một linh hồn.')
group('AUin A01T','infernal','summon','fire','Thả quái vật xuống cạnh tướng, gây sát thương và choáng trong vùng đáp.')
group('A02R ANef','split','summon','nature','Gọi các phân thân nguyên tố với tầm đánh khác nhau và tạo khiên.')
group('AHfa','flame','bolt','fire','Bắn mũi tên lửa, tăng sát thương theo sức đánh cơ bản.')
group('ANba','blackarrow','bolt','shadow','Đánh dấu bằng tên đen. Nếu địch chết trong 5 giây, gọi một bộ xương.')
group('ANdo','doom','bolt','shadow','Nguyền rủa, cấm dùng phép và gây sát thương mỗi giây. Gọi quỷ nếu mục tiêu chết.')
group('T00D','death','bolt','shadow','Tập trung ma lực, gây sát thương lớn lên một đơn vị.')
group('A07V','oxidize','bolt','fire','Thiêu đốt và làm chậm. Sát thương tăng theo máu mục tiêu đã mất.')
group('A02Y','soul','bolt','shadow','Đoạt linh hồn gây sát thương và hồi máu cho bản thân.')
group('AUdc A00T','coil','bolt','shadow','Phóng năng lượng hắc ám gây sát thương và hút sinh lực.')
group('AHca ANfa','chill','slow','ice','Tên băng làm chậm và trì hoãn đòn đánh kế tiếp của địch.')
group('AEsh','venom','slow','nature','Phi đao độc làm chậm và tiếp tục gây sát thương theo thời gian.')
group('ANdh','haze','slow','nature','Tạt rượu làm chậm, khiến địch đánh hụt và dễ bắt lửa.')
group('A082','manaBlast','aoe','holy','Đốt năng lượng của kẻ địch quanh mục tiêu, chuyển thành sát thương.')
group('AEmb A00G','burnMana','bolt','shadow','Đốt năng lượng của mục tiêu và gây sát thương theo lượng đã đốt.')
group('AHdr','siphon','bolt','holy','Hút năng lượng định kỳ từ kẻ địch khi còn ở gần.')
group('A004 T005 A05I','root','stun','nature','Trói và gây sát thương theo thời gian, giữ chân kẻ địch.')
group('A07E','net','aoe','nature','Giam kẻ địch trong vùng bẫy, ngăn chúng hành động trong chốc lát.')
group('ANsi','silence','aoe','shadow','Khiến kẻ địch trong vùng không thể dùng kỹ năng.')
group('A078 A06G','freeze','aoe','ice','Ngưng thời gian khiến kẻ địch trong vùng choáng.')
group('A029','cyclone','stun','nature','Hất tung mục tiêu. Địch bị cô lập và miễn sát thương trong lúc bay.')
group('AUsl','sleep','stun','shadow','Ru ngủ kẻ địch. Sát thương sẽ đánh thức nạn nhân.')
group('A071 AOhx A07C','hex','stun','nature','Biến nhỏ mục tiêu, khiến nó không thể di chuyển hay đánh.')
group('A02U','trap','stun','lightning','Kéo đối thủ về phía tướng theo từng nhịp và gây sát thương.')
group('AOcl A012','chain','aoe','lightning','Tia sét nảy qua nhiều kẻ địch. Mỗi lần nảy giảm sát thương.')
group('ANfl A045 A09F','fork','aoe','lightning','Phóng các tia sét theo hình quạt về phía mục tiêu.')
group('A00C AOsh A00E A00K A015 A01U A046 A049 A093 A040','wave','aoe','physical','Phóng sóng xuyên qua các kẻ địch đứng cùng một đường.')
group('A09G','wave','aoe','ice','Sóng thần cuốn dọc đường thẳng và làm chậm kẻ địch.')
group('A011 AUim A09D','impale','aoe','physical','Gai nhọn đánh và hất tung nhiều kẻ địch theo đường thẳng.')
group('AUcs A036','swarm','aoe','shadow','Phóng đàn sinh vật đánh các mục tiêu trong hình quạt.')
group('ANbf A08K A01N','breath','aoe','fire','Phun lửa hình quạt. Kẻ bị tạt rượu sẽ cháy lâu hơn.')
group('AEfk A08Q A01M','knives','aoe','physical','Phóng nhiều lưỡi dao vào các đối thủ gần tướng.')
group('A07G','balance','aoe','holy','Phóng ba tia đánh địch và ba tia hồi máu cho đồng đội yếu nhất.')
group('A03R A01X AOws A07B A06K A02M','stomp','aoe','physical','Giậm đất gây sát thương và làm choáng xung quanh.')
group('A02K','terror','aoe','shadow','Gầm lên khiến các kẻ địch lân cận giảm sức đánh.')
group('T00I','wrath','aoe','nature','Gọi sức mạnh thiên nhiên gây sát thương quanh người.')
group('T008 T00H A02Z','sacrifice','aoe','fire','Đổi một phần máu hiện tại lấy vụ nổ lớn gây chậm quanh tướng.')
group('A07Y','fate','aoe','lightning','Giáng sét vào mọi tướng địch còn sống trên chiến trường.')
group('A051','radial','aoe','lightning','Bắn mục tiêu rồi tỏa sóng gây sát thương xung quanh điểm trúng.')
group('A020','starsphere','aoe','lightning','Gọi mười quả cầu lần lượt bắn vào các mục tiêu gần tướng.')
group('A04A A079','locust','aoe','shadow','Thả bầy linh hồn liên tục hút máu quanh tướng.')
group('A07S','intervene','aoe','holy','Gọi nhiều vụ nổ quanh tướng và hồi máu cho đồng minh ở gần.')
group('T007','mine','aoe','fire','Đặt mìn sau một giây. Kẻ địch giẫm vào sẽ kích nổ cả vùng.')
group('AEim','immolate','aoe','fire','Thiêu đốt địch quanh người cho tới khi hết năng lượng hoặc hết thời gian.')
group('AUdd','decay','aoe','shadow','Ăn mòn một vùng theo phần trăm máu tối đa, kể cả công trình.')
group('S002 S003','quake','aoe','physical','Rung chuyển đất, làm chậm lính và tướng, gây sát thương cho công trình.')
group('A08N','whirl','aoe','shadow','Xoay kiếm liên tục sát thương quanh người và miễn sát thương phép.')
group('A03K A09N','fireline','dash','fire','Lao dọc một đường lửa, thiêu đốt kẻ địch trên đường.')
group('A03I A02W','leap','dash','physical','Nhảy đến mục tiêu và tung đòn đánh mạnh vào vùng đáp.')
group('A05S','ambush','dash','physical','Lao vào giữa địch, kéo chúng lại và tạm thời miễn sát thương.')
group('A094','omni','dash','physical','Lướt giữa những đối thủ lân cận và chém liên tiếp bảy lần.')
group('AEbl A072 A03E','jump','blink','holy','Dịch chuyển đến điểm có thể đi được trong tầm 620.')
group('A035','portal','buff','holy','Dịch chuyển tức thì về nhà chính phe mình.')
group('AOwk A088 A089 A07O A00W A01W A03L A04Z A07K','cloak','buff','shadow','Ẩn mình để né đòn đánh và tăng tốc di chuyển. Đánh từ trạng thái ẩn gây thêm sát thương.')
group('AHhb','light','heal','holy','Hồi máu tức thì cho tướng đồng minh.')
group('AOhw A092','chainHeal','heal','holy','Làn sóng hồi máu truyền từ đồng minh bị thương sang đồng đội bên cạnh.')
group('AEtq','tranquil','heal','nature','Hồi máu định kỳ cho đồng đội và lính quanh tướng.')
group('T00C A02O','renew','heal','nature','Hồi máu theo từng giây. RegenX hồi cả năng lượng cho bản thân.')
group('A03G','healingWard','heal','nature','Tạo vùng hồi máu cố định cho đồng minh ở gần.')
group('T00G','consume','heal','nature','Hồi máu cho bản thân, tăng gấp đôi nếu ăn được xác lính ở gần.')
group('A02D','rest','heal','shadow','Ẩn mình ngắn hạn, hồi máu và năng lượng cho bản thân.')
group('A09A A00M A03F A07D','divine','shield','holy','Tạo lớp bảo hộ miễn sát thương trong thời gian ngắn.')
group('AUfa','frostArmor','shield','ice','Tạo khiên băng, làm chậm kẻ tấn công cận chiến.')
group('A08U ANms','manaShield','shield','ice','Dùng năng lượng hấp thu một phần sát thương nhận vào.')
group('A06J','voodoo','shield','shadow','Dựng khiên làm choáng những kẻ tấn công tướng.')
group('A038','burrow','shield','nature','Đào hang, ẩn mình, hồi máu và tạo các xúc tu canh gác.')
group('A064','link','shield','holy','Tạo khiên cho bản thân và đồng đội gần nhất.')
group('ANbr','roar','buff','nature','Gầm lên tăng sát thương cho đồng minh xung quanh.')
group('AOre','rebirth','passive','holy','Tự hồi sinh trong ba giây sau khi chết nếu kỹ năng sẵn sàng.')
group('AEev A077','evasion','passive','physical','Có xác suất né hoàn toàn đòn đánh thường.')
group('AOcr A05O A04G A006','crit','passive','physical','Đánh thường có xác suất gây thêm sát thương chí mạng.')
group('ANdb','brawler','passive','physical','Có cơ hội đánh chí mạng và né đòn đánh thường.')
group('ANca A02I','cleave','passive','physical','Đòn đánh lan sang những kẻ địch kề mục tiêu.')
group('AUts A02H A00Z A041 A050','spikes','passive','physical','Giảm sát thương đòn đánh và phản sát thương cận chiến.')
group('A008','armor','passive','physical','Giáp công lý giảm sát thương đòn đánh nhận vào.')
group('A05F','engineering','passive','physical','Tăng sức đánh và cường hóa tên lửa và xưởng máy.')
group('A07J','plunder','passive','physical','Có cơ hội nhận thêm vàng khi trúng đòn.')
group('A07L A09C','burst','passive','fire','Có cơ hội gây sát thương lên địch xung quanh khi bị đánh.')
group('A08S','sagacity','passive','holy','Tăng hồi năng lượng. Có cơ hội đốt năng lượng kẻ tấn công.')
group('A07Z','counter','passive','physical','Có xác suất phản đòn bằng gai nhọn làm choáng kẻ tấn công.')
group('A07X','drag','passive','shadow','Đòn đánh có cơ hội kéo kẻ địch về gần tướng.')

const defs = new Map()
export function prepareHeroes(heroes) {
  for (const hero of heroes) {
    const [primary,str,agi,int,strGain,agiGain,intGain,sourceMask] = attributes[hero.id]
    Object.assign(hero,{primary,str,agi,int,strGain,agiGain,intGain,sourceMask,mp:170+int*15})
    defs.set(hero.id,hero)
    for (let i=0;i<hero.skills.length;i++) {
      const d=hero.skills[i], rule=groups.get(d.id)
      if (!rule) throw Error('Unmapped ability '+d.id)
      Object.assign(d,rule)
      d.levelData=spells[d.id]
      if (d.kind==='passive') {
        d.cd=d.cost=0
        const odds=d.levelData.Hbh1||d.levelData.Ocr1||d.levelData.Eev1
        if(odds?.[0]) d.desc+=' Xác suất ban đầu '+Math.round(odds[0]*(odds[0]<1?100:1))+'%.'
      } else if (!d.cd) {
        d.cd=9;d.cost=55;d.power=145
      }
      d.range=['blink','dash'].includes(d.kind)?620:['summon','buff','shield','aura','passive'].includes(d.kind)?0:800
      d.radius=radius(d,1)
      if (d.type==='portal') d.cd=30
    }
  }
}
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n))
function field(d,k,r,fallback) {
  const data=d.levelData[k]
  return data?.[r-1] ?? (data?.length && r>data.length ? data[data.length-1] : undefined) ?? fallback
}
function radius(d,r) {
  if(['aura','passive'].includes(d.kind)) return 610
  if(!['aoe','dash'].includes(d.kind))return 0
  return clamp(field(d,'aare',r,335)||335,175,720)
}
function stats(h,d) {
  for(const stat of ['str','agi','int']) h[stat]=d[stat]+Math.floor((h.level-1)*d[stat+'Gain']+1e-6)
  h.attackFactor=Math.max(.62,1/(1+Math.max(0,h.agi-12)*.007))
}
export function initStats(h,d) {
  h.primary=d.primary
  h.str=d.str;h.agi=d.agi;h.int=d.int
  h.weapon=h.range>=300?(d.role==='archer'?'bow':'magic'):(d.role==='tank'?'hammer':'blade')
  stats(h,d)
}
export function levelStats(h,d) {
  const {str,int,agi}=h, primary=h[h.primary]
  stats(h,d)
  const health=32+(h.str-str)*25, mana=(h.int-int)*15
  h.maxHp+=health;h.hp+=health;h.maxMp+=mana;h.mp+=mana
  h.damage+=3+h[h.primary]-primary
  h.armor+=Math.floor(h.agi*.12)-Math.floor(agi*.12)
}

const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const building=u=>u.kind==='tower'||u.kind==='base'
const live=(h,u)=>u.hp>0&&!building(u)&&u.team!==h.team&&!u.invulnerable
const near=(s,h,p,r)=>s.units.filter(u=>live(h,u)&&sq(u,p)<=r*r)
const team=(s,h,p,r)=>s.units.filter(u=>u.hp>0&&u.team===h.team&&!building(u)&&sq(u,p)<=r*r)
const spent=(s,h,k,t)=>h[k]=(s.time+t)
const mana=(h,n)=>{if(h.kind==='hero')h.mp=clamp(h.mp+Math.round(n),0,h.maxMp)}
const limit=(u,k,n)=>{if(u.hp>0)u[k]=Math.max(u[k]||0,n)}
const perk=(h,type)=>{
  const def=defs.get(h.code)
  if(def)for(let i=0;i<4;i++)if(def.skills[i].type===type)return h.skillLevels[i]
  return 0
}
function relocate(h,p) {
  if(!p)return
  h.x=p.x;h.y=p.y;h.target=0;h.recall=0;h.scanAt=0
  if(h.kind==='hero')h.mode='guard'
  delete h.route;delete h.goal
}
function pull(h,u,api,step=165) {
  if(building(u))return
  const d=Math.sqrt(sq(h,u))
  if(d<=65)return
  const f=Math.min(step,d-65)/d
  relocate(u,api.snap(u.x+(h.x-u.x)*f,u.y+(h.y-u.y)*f))
}
function shield(s,u,n,t=5) {
  u.shield=Math.max(u.shield||0,Math.round(n))
  u.shieldUntil=Math.max(u.shieldUntil||0,s.time+t)
}
function strength(h,d,r) {
  const source={hammer:'Htb1',clap:'Htc1',wave:'Osh1',stomp:'Wrs1',chain:'Ocl1',fork:'Ocl1',
    impale:'Uim3',swarm:'Ucs1',breath:'Ucs1',knives:'Efk1',infernal:'Uin1',meteor:'Ufn2',sacrifice:'Wrs1',
    coil:'Udc1',burnMana:'Emb1',frost:'Ufn2',stars:'Esf1',whirl:'Oww1',chainHeal:'Ocl1',ambush:'Htc1',
    tranquil:'Etq1',fireline:'Uim3',storm:'Hbz2',firefield:'Hfs1',immolate:'Eim1'}[d.type]
  const power=source&&field(d,source,r,null)
  const base=power>2?power:d.power*(1+.45*(r-1))
  return Math.round(base+(h.level-1)*4+h.int*.45)
}
function undo(h) {
  const form=h.form
  if(!form)return
  h.maxHp-=form.hp
  if(h.hp>0)h.hp=Math.max(1,h.hp-form.hp)
  h.damage-=form.damage;h.armor-=form.armor;h.range-=form.range
  delete h.form;delete h.formScale
}
export function clearAbilities(h){
  undo(h)
  delete h.pendingSpells
  for(const k of ['magicUntil','immuneUntil','cloakUntil','shellUntil','voodooUntil','frostUntil','rageUntil',
    'hazeUntil','weakUntil','auraArmorUntil','silenceUntil','sleepUntil','liftUntil','hasteUntil','hexUntil',
    'serenityUntil','roarUntil','assaultUntil','swiftUntil','armorCutUntil','permaCloakUntil'])if(h[k])delete h[k]
}
function transform(s,h,d,r) {
  undo(h)
  const armored=d.type==='avatar',mech=d.type==='robot', ranged=d.type==='ranged'
  const hp=Math.round(field(d,'Hav2',r,field(d,'Eme5',r,250+125*r)))
  const armor=field(d,'Hav1',r,mech?5+3*r:2*r)
  const damage=field(d,'Hav3',r,16+10*r), range=ranged?Math.max(0,525-h.range):0
  const seconds=Math.min(24,Math.max(9,field(d,'ahdu',r,12+3*r)))
  h.form={id:d.id,hp,armor,damage,range,mech,until:s.time+seconds}
  h.formScale=d.id==='T00W'?.75:1.25
  h.hp+=hp;h.maxHp+=hp;h.armor+=armor;h.damage+=damage;h.range+=range
  if(armored)spent(s,h,'magicUntil',seconds)
  h.buff=seconds;h.bonus=.05*r
}
function summonPack(s,h,d,r,api,p=h,override) {
  const mirror=['mirror','clone'].includes(d.type)
  const codes={guard:'nowe',tuskarr:'ntks',phoenix:'ngrd',fireling:'nrel',elemental:'ntrd',trees:'nplg',pair:'nplg',
    split:'nmgd',horde:'nane',factory:'h005',wards:'n018',scout:'ndrz',blackarrow:'uskm',doom:'ugho',raise:'uskm',
    vengeance:'nrel',infernal:d.id==='A01T'?'nplg':'nmgd',satellite:'uskm',burrow:'nnws'}
  const counts={mirror:field(d,'Omi1',r,r>=3?2:1),tuskarr:2,elemental:field(d,'Hwe2',r,1),trees:2,pair:field(d,'Osf2',r,2),split:d.id==='A02R'?4:3,
      horde:r+1,satellite:field(d,'Hwe2',r,r+1),wards:2+Math.floor(r/2),burrow:5,vengeance:3}
  const count=Math.min(10,(override??counts[d.type]??1)),fixed=['burrow','factory','wards'].includes(d.type)
  let room=14
  for(const u of s.units)if(u.owner===h.id&&u.hp>0)room--
  const dur=clamp(field(d,'adur',r,17+2*r)||20,8,40)
  for(let i=0;i<Math.min(count,room);i++){
    const angle=h.facing+Math.PI*2*i/count
    const spot=api.snap(p.x+Math.cos(angle)*125,p.y+Math.sin(angle)*125)||p
    const code=mirror?h.code:d.type==='split'?['nmgd','nplg','ntrd','nrel'][i%4]:codes[d.type]
    const unit=api.summon(h,code,dur,.45)
    if(!unit)break
    unit.x=spot.x;unit.y=spot.y
    unit.summonedBy=d.id
    unit.maxHp=unit.hp=Math.round(h.maxHp*(mirror?1/Math.max(1,field(d,'Omi3',r,2)):(.36+.065*r)/Math.sqrt(count)))
    unit.damage=Math.round(h.damage*(mirror?field(d,'Omi2',r,.25+.06*r):(.38+.12*r)/Math.sqrt(count)))
    if(mirror)unit.illusion=true
    else unit.range=fixed||['tuskarr','satellite','elemental','fireling','phoenix','blackarrow','raise','scout'].includes(d.type)||code==='ntrd'?495:145
    if(fixed){unit.mode='guard';unit.speed=0}
    if(d.type==='factory'){unit.mode='stop';unit.damage=0}
    if(d.type==='scout')unit.speed=480
    if(['phoenix','tuskarr','scout','factory'].includes(d.type))queue(s,h,d,r,unit,15,1,d.type==='factory'?Math.max(2,5-perk(h,'engineering')*.5):1)
  }
}
function aura(s,h,d,r,api,cast=false){
  const active=cast||h.activeAura===d.id&&h.activeAuraUntil>s.time
  const n=active?1.45:1
  if(cast){h.activeAura=d.id;h.activeAuraUntil=s.time+6}
  const allies=!['slowAura','darkAura','fearAura','disease'].includes(d.type)
  const targets=allies?team(s,h,h,610*n):near(s,h,h,555*n)
  for(const v of targets){
    switch(d.type){
      case 'manaAura': mana(v,cast?35*r:field(d,'Hab1',r,r)*n+1);break
      case 'serenity':spent(s,v,'serenityUntil',1.2);if(cast)api.heal(h,v,65*r);break
      case 'armorAura':spent(s,v,'auraArmorUntil',1.2);v.auraDefense=.035*(2+r)*n;break
      case 'darkAura':spent(s,v,'armorCutUntil',1.2);v.armorCut=.04*(2+r)*n;break
      case 'fearAura':spent(s,v,'weakUntil',1.2);v.weak=.04*(1+r)*n;break
      case 'disease':api.damage(h,v,(10+5*r)*n);break
      case 'slowAura':limit(v,'slow',.55+.13*r);break
      case 'speedAura':case 'regenAura':
        if(d.type==='regenAura')api.heal(h,v,cast?50*r:5*r*n)
        // The shared clock cools buff even on creeps. Never overwrite stronger forms.
        if(v.speed>0&&!(v.buff>1)){
          v.buff=clamp((.28+.15*r)*n,.3,1.1)
          v.bonus=0
        }
        break
      default:
        v.aura=1.2;v.boost=(d.type==='command'?.06*r:.025*r)*n
        v.auraId=d.type==='thorn'?'AEah':d.id
    }
  }
}
function queue(s,h,d,r,p,n,amount,interval,extra={}) {
  const queue=h.pendingSpells??=[]
  if(queue.length>=36)queue.shift()
  queue.push({id:d.id,type:d.type,r,x:p.x,y:p.y,unit:p.id||0,n,amount,interval,next:s.time+interval,...extra})
}
function pulse(s,h,e,api) {
  const v=e.unit?s.units.find(u=>u.id===e.unit&&u.hp>0):null
  const n=e.amount,r=e.r
  function minion(code) {
    let count=0
    for(const u of s.units)if(u.owner===h.id&&u.hp>0)count++
    if(count>=14)return
    const m=api.summon(h,code,12+2*r,.22+.06*r)
    if(m&&v){m.x=v.x;m.y=v.y}
  }
  switch(e.type){
    case 'blackarrow':case 'doom':
      if(!v){minion(e.type==='doom'?'nmgd':'uskm');return false}
      if(e.type==='doom')api.damage(h,v,n)
      if(v.hp<=0){minion(e.type==='doom'?'nmgd':'uskm');return false}
      break
    case 'siphon':case 'trap':case 'burn':case 'root':case 'venom':case 'oxidize':
      if(!v||sq(h,v)>1350**2)return false
      if(e.type==='siphon'){const amount=Math.min(v.mp||0,20*r);mana(v,-amount);mana(h,amount);api.damage(h,v,amount*.8+7)}
      else {if(e.type==='trap')pull(h,v,api,115);api.damage(h,v,n)}
      break
    case 'renew':case 'burrow':
      if(!v)return false
      api.heal(h,v,n);if(e.id==='A02O'||e.type==='burrow')mana(v,15*r);break
    case 'scout':case 'tuskarr':case 'phoenix':case 'factory':
      if(!v)return false
      if(e.type==='tuskarr'){
        const weak=team(s,h,v,500).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp)[0]
        if(weak)api.heal(h,weak,35*r)
      }else if(e.type==='factory')minion('hfoo')
      else for(const u of near(s,h,v,265)){
        if(e.type==='scout')limit(u,'slow',.7)
        else api.damage(h,u,25*r)
      }
      break
    case 'healingWard':case 'tranquil':
      for(const u of team(s,h,e.type==='tranquil'?h:e,480))api.heal(h,u,n)
      break
    case 'mine':{
      const enemies=near(s,h,e,230)
      if(enemies.length){for(const u of enemies)api.damage(h,u,n);return false}
      break
    }
    case 'quake':case 'decay':
      for(const u of s.units)if(u.team!==h.team&&u.hp>0&&sq(u,e)<400**2){
        if(e.type==='quake'){if(!building(u))limit(u,'slow',1.25);else api.damage(h,u,40*r)}
        else api.damage(h,u,Math.min(100*r,u.maxHp*(building(u)?.006:.025*r)))
      }break
    case 'omni':case 'starsphere':{
      const options=near(s,h,h,e.type==='omni'?480:720)
      if(!options.length)return e.type==='starsphere'
      const target=options[e.n%options.length]
      if(e.type==='omni')relocate(h,api.snap(target.x+45,target.y))
      api.damage(h,target,n);break
    }
    default:{
      if(e.type==='immolate'){
        if(h.mp<5)return false
        mana(h,-5)
      }
      const around=e.follow?h:e
      const enemies=near(s,h,around,e.radius||345)
      for(const u of enemies){
        api.damage(h,u,n)
        if(e.type==='blizzard')limit(u,'slow',1.2)
        if(e.type==='locust')api.heal(h,h,n*.23)
      }
      if(e.type==='intervene')for(const a of team(s,h,h,460))api.heal(h,a,n*.5)
    }
  }
  return true
}
export function abilityTick(s,h,dt,api) {
  if(h.form?.until<=s.time)undo(h)
  if(h.pendingSpells?.length){
    for(let i=h.pendingSpells.length-1;i>=0;i--){
      const e=h.pendingSpells[i]
      if(s.time+1e-6<e.next)continue
      const keep=pulse(s,h,e,api)
      if(!h.pendingSpells)return
      if(!keep||--e.n<=0)h.pendingSpells.splice(i,1)
      else e.next+=e.interval
    }
  }
  if(h.abilityScan>s.time)return
  h.abilityScan=s.time+1
  const skills=defs.get(h.code)?.skills
  if(!skills)return
  for(let i=0;i<4;i++) {
    const d=skills[i],r=h.skillLevels[i]
    if(!r)continue
    if(d.kind==='aura')aura(s,h,d,r,api)
    if(d.type==='rebirth'&&h.cd[i]<=0)h.reincarnate=s.time+1.2
    if(d.type==='sagacity')mana(h,4*r)
  }
}
function proc(s,h,chance) {
  // Stateless across matches. The seed and the hero's proc count travel with saves.
  h.rolls=(h.rolls||0)+1
  let v=Math.imul((s.seed||19)^h.id*131^h.rolls,0x45d9f3b)
  v=Math.imul(v^(v>>>16),0x45d9f3b)
  return ((v^(v>>>16))>>>0)%10000<100*chance
}
export function passiveHit(s,h,v,n,api){
  const def=defs.get(h.code)
  if(!def)return n
  if(h.cloakUntil>s.time){
    n+=h.ambushDamage||0
    if(!(h.permaCloakUntil>s.time))h.cloakUntil=0
    h.ambushDamage=0
  }
  if(h.form?.mech&&building(v))n*=1.55
  for(let i=0;i<4;i++){
    const d=def.skills[i],r=h.skillLevels[i]
    if(!r||d.kind!=='passive')continue
    switch(d.type){
      case 'bash':
        if(!building(v)&&proc(s,h,field(d,'Hbh1',r,8+4*r))){
          limit(v,'stun',clamp(field(d,'ahdu',r,.35*r),.2,2))
          n+=field(d,'Hbh3',r,15*r)
        }break
      case 'crit':case 'brawler':
        if(!building(v)&&proc(s,h,field(d,'Ocr1',r,12+2*r))){
          n=n*(field(d,'Ocr2',r,1+r*.45)||1)+field(d,'Ocr3',r,0)
          api.emit('skill',h,'Chí mạng',h,{x:v.x,y:v.y,element:'physical',skillId:d.id})
        }break
      case 'engineering':n+=field(d,'Neg2',r,13*r);break
      case 'cleave':
        for(const u of near(s,h,v,205))if(u!==v)api.damage(h,u,n*(.05+.1*r))
        break
      case 'drag':if(!building(v)&&proc(s,h,8*r))pull(h,v,api,380);break
    }
  }
  return n
}
export function defendHit(s,u,h,n,api) {
  const def=defs.get(h.code)
  if(!def)return n
  if(h.cloakUntil>s.time||h.immuneUntil>s.time||h.liftUntil>s.time)return 0
  if(u.hazeUntil>s.time&&proc(s,h,32))return 0
  if(h.voodooUntil>s.time&&!building(u))limit(u,'stun',.7)
  if(h.frostUntil>s.time&&u.range<=300)limit(u,'slow',1.35)
  if(h.serenityUntil>s.time&&proc(s,h,16))api.heal(h,h,.065*h.maxHp)
  for(let i=0;i<4;i++){
    const d=def.skills[i],r=h.skillLevels[i]
    if(!r||d.kind!=='passive')continue
    switch(d.type){
      case 'brawler':case 'evasion':if(proc(s,h,field(d,'Eev1',r,.05*r+.04)*100))return 0;break
      case 'spikes':
        if(u.range<=300&&!building(u))api.damage(h,u,n*(.08+.07*r))
        n*=1-.045*r;break
      case 'armor':n*=1-.07*r;break
      case 'counter':
        if(!building(u)&&proc(s,h,7+4*r)){limit(u,'stun',.45+.15*r);api.damage(h,u,28*r)}break
      case 'plunder':
        if(proc(s,h,15)){h.gold+=8*r;h.earned=(h.earned||0)+8*r}break
      case 'sagacity':
        if(u.kind==='hero'&&proc(s,h,18)){const burn=Math.min(35*r,u.mp);mana(u,-burn);api.damage(h,u,burn)}
        break
      case 'burst':
        if(proc(s,h,12+3*r))for(const v of near(s,h,h,330))api.damage(h,v,24*r)
        break
    }
  }
  return n
}
export function incoming(s,from,v,n,magic) {
  if(v.immuneUntil>s.time||v.liftUntil>s.time||magic&&v.magicUntil>s.time)return 0
  if(v.sleepUntil>s.time){v.stun=0;v.sleepUntil=0}
  if(v.rageUntil>s.time)n*=1.12
  if(!magic){
    if(from?.weakUntil>s.time)n*=1-from.weak
    if(from?.roarUntil>s.time)n*=1+from.roar
    if(v.auraArmorUntil>s.time)n*=1-v.auraDefense
    if(v.armorCutUntil>s.time)n*=1+v.armorCut
  }
  if(v.shellUntil>s.time&&v.mp>0){
    const spent=Math.min(v.mp,Math.ceil(n*.65/v.absorption))
    v.mp-=spent;n=Math.max(0,n-spent*v.absorption)
  }
  return n
}


function line(s,h,d,r,p,n,api) {
  const angle=Math.atan2(p.y-h.y,p.x-h.x),dx=Math.cos(angle),dy=Math.sin(angle)
  const cone=['fork','swarm','breath'].includes(d.type)
  let hits=0
  for(const u of s.units){
    if(!live(h,u))continue
    const x=u.x-h.x,y=u.y-h.y,along=x*dx+y*dy
    if(along< -35||along>880||Math.abs(x*dy-y*dx)>(cone?85+along*.45:157))continue
    if(d.type==='fork'&&hits>=2+r)break
    hits++
    api.damage(h,u,n)
    if(d.type==='impale')limit(u,'stun',.7+.23*r)
    if(d.id==='A09G')limit(u,'slow',2)
    if(d.type==='fireline'||d.type==='breath')queue(s,h,d,r,u,u.hazeUntil>s.time?6:3,n*.16,1,{type:'burn'})
  }
}
function chain(s,h,d,r,p,n,api,heal){
  const seen=new Set()
  let origin=p
  for(let i=0;i<r+2;i++){
    const units=heal?team(s,h,origin,490):near(s,h,origin,490)
    let best,dist=Infinity
    for(const u of units)if(!seen.has(u.id)){
      const cost=sq(u,origin)
      if(cost<dist&&(!heal||u.hp<u.maxHp||!i)){best=u;dist=cost}
    }
    if(!best)break
    seen.add(best.id)
    if(heal)api.heal(h,best,n)
    else api.damage(h,best,n)
    api.emit('shot',best,'',i?origin:h,{team:h.team,element:d.element,skillId:d.id,source:i?origin.id:h.id,target:best.id})
    origin=best;n*=.82
  }
}
export function afterSpell(s,h,d,r,t,p,api) {
  const n=strength(h,d,r),rad=radius(d,r),k=d.type
  if(d.kind==='aura'){aura(s,h,d,r,api,true);return}
  if(d.kind==='summon'){
    if(k==='infernal')for(const v of near(s,h,h,390)){api.damage(h,v,n);limit(v,'stun',1.1+.45*r)}
    if(k==='split')shield(s,h,145*r)
    if(k==='mirror')h.slow=h.stun=h.silenceUntil=h.hazeUntil=h.weakUntil=0
    let count
    if(k==='raise'){
      const corpses=s.units.filter(v=>v.kind==='creep'&&v.hp<=0&&sq(v,h)<700**2&&!v.consumed)
      count=Math.max(1,Math.min(d.id==='A07R'?r:6,corpses.length))
      for(const v of corpses.slice(0,count))v.consumed=true
    }
    summonPack(s,h,d,r,api,h,count)
    return
  }
  switch(k){
    case 'avatar':case 'morph':case 'ranged':case 'robot':transform(s,h,d,r);break
    case 'rage':case 'haste':case 'fury':
      if(k==='fury'){
        relocate(h,p)
        for(const v of near(s,h,h,255)){api.damage(h,v,n);limit(v,'stun',1)}
      }
      if(k==='rage')spent(s,h,'rageUntil',5+r)
      h.buff=5+r;h.bonus=k==='haste'?.08:.13*r;break
    case 'portal':{const b=BASES[h.team];relocate(h,api.snap(b[0],b[1]));break}
    case 'cloak':
      h.cloakUntil=s.time+3+r;h.ambushDamage=field(d,'Owk3',r,25*r)
      if(d.id==='A03L')h.permaCloakUntil=h.cloakUntil
      h.buff=3+r;h.bonus=.04*r
      break
    case 'roar':
      for(const v of team(s,h,h,700)){spent(s,v,'roarUntil',7);v.roar=.12*r}
      break
    case 'jump':relocate(h,p);break
    case 'fireline':line(s,h,d,r,p,n,api);relocate(h,p);break
    case 'leap':case 'ambush':case 'omni':
      relocate(h,p)
      if(k==='omni'){spent(s,h,'immuneUntil',1.5);queue(s,h,d,r,h,7,n*.38,.2);break}
      if(k==='ambush')spent(s,h,'immuneUntil',1.8)
      for(const v of near(s,h,h,k==='ambush'?440:230)){
        api.damage(h,v,n)
        if(k==='ambush'&&v.hp>0){pull(h,v,api,330);limit(v,'slow',2.5)}
      }
      break
    case 'hammer':case 'shard':
      api.damage(h,t,k==='shard'?n+h.level*7:n)
      limit(t,'stun',clamp(field(d,'ahdu',r,.75+.25*r),.35,3));break
    case 'burn':case 'venom':case 'oxidize':case 'root':case 'trap':
      api.damage(h,t,n*(k==='root'?.25:.65)+(k==='oxidize'?.12*(t.maxHp-t.hp):0))
      if(k==='root'||k==='trap')limit(t,'stun',1.5+.4*r)
      else limit(t,'slow',2+r*.6)
      queue(s,h,d,r,t,k==='trap'?5:3,n*.19,k==='trap'?.6:1)
      break
    case 'flame':api.damage(h,t,n+h.damage*.6);break
    case 'death':api.damage(h,t,n+225*r);break
    case 'doom':case 'blackarrow':
      if(k==='doom')spent(s,t,'silenceUntil',5)
      api.damage(h,t,n)
      queue(s,h,d,r,t,10,n*.1,.5);break
    case 'soul':case 'coil':
      {const old=t.hp;api.damage(h,t,n);api.heal(h,h,(old-t.hp)*(k==='soul'?.8:.35))}break
    case 'chill':
      api.damage(h,t,n);limit(t,'slow',1.5+.55*r);limit(t,'attackAt',s.time+1.2);break
    case 'haze':limit(t,'slow',2+r);spent(s,t,'hazeUntil',4+r);break
    case 'manaBlast':case 'burnMana':
      for(const u of k==='burnMana'?[t]:near(s,h,p,rad)){
        const burn=Math.min(u.mp||0,n)
        mana(u,-burn);api.damage(h,u,burn+n*.3)
      }break
    case 'siphon':queue(s,h,d,r,t,5,0,.6);break
    case 'cyclone':case 'sleep':case 'hex':{
      const time=clamp(field(d,'ahdu',r,1+r*.5),1,4)
      limit(t,'stun',time)
      spent(s,t,k==='sleep'?'sleepUntil':k==='cyclone'?'liftUntil':'hexUntil',time)
      break
    }
    case 'net':case 'freeze':case 'silence':
      for(const v of near(s,h,p,rad)){
        if(k==='silence')spent(s,v,'silenceUntil',2+r)
        else limit(v,'stun',.7+r*.48)
      }break
    case 'chain':chain(s,h,d,r,p,n,api,false);break
    case 'chainHeal':chain(s,h,d,r,t,n,api,true);break
    case 'wave':case 'fork':case 'impale':case 'swarm':case 'breath':line(s,h,d,r,p,n,api);break
    case 'nova':case 'frost':case 'meteor':case 'radial':{
      const targets=near(s,h,p,rad).sort((a,b)=>sq(a,p)-sq(b,p))
      for(const u of targets){
        const bonus=u===targets[0]?field(d,'Ufn1',r,n*.37):0
        api.damage(h,u,(k==='meteor'&&u!==targets[0]?.4:1)*n+bonus)
        if(k==='frost')limit(u,'slow',2+.5*r)
        if(k==='meteor'||k==='radial')limit(u,'stun',.6)
      }break
    }
    case 'fate':for(const u of s.units)if(live(h,u)&&u.kind==='hero')api.damage(h,u,n);break
    case 'terror':
      for(const u of near(s,h,h,540)){spent(s,u,'weakUntil',6+r);u.weak=field(d,'Roa1',r,.12+.05*r)}
      break
    case 'clap':case 'stomp':case 'sacrifice':case 'wrath':case 'knives':case 'balance':
      if(k==='sacrifice')h.hp=Math.max(1,Math.ceil(.72*h.hp))
      for(const u of near(s,h,h,k==='knives'||k==='balance'?535:Math.max(rad,370))
        .sort((a,b)=>sq(a,h)-sq(b,h)).slice(0,k==='balance'?3:k==='knives'?field(d,'Efk3',r,3+r):Infinity)){
        api.damage(h,u,n)
        if(k==='stomp')limit(u,'stun',clamp(field(d,'ahdu',r,.9+.35*r),.75,3.35))
        if(k==='clap'||k==='sacrifice'){limit(u,'slow',1.6+r*.5);limit(u,'attackAt',s.time+1.35)}
      }
      if(k==='balance')for(const a of team(s,h,h,535).sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp).slice(0,3))api.heal(h,a,n*.65)
      break
    case 'starsphere':queue(s,h,d,r,h,10,n*.26,.3);break
    case 'mine':queue(s,h,d,r,p,48,n*1.55,.25,{next:s.time+1});break
    case 'quake':case 'decay':queue(s,h,d,r,p,8,0,1);break
    case 'wounds':
      for(const v of near(s,h,p,rad))api.damage(h,v,n*(2-h.hp/h.maxHp));break
    case 'blizzard':case 'storm':case 'cluster':case 'rockets':case 'firefield':
      {const damage=k==='firefield'?n*.95:k==='storm'?n*.75:k==='cluster'?n*.13:k==='rockets'?n*(.38+.055*perk(h,'engineering')):n*.55
      for(const v of near(s,h,p,rad)){
        api.damage(h,v,damage)
        if(k==='rockets')limit(v,'stun',.65)
        if(k==='blizzard')limit(v,'slow',2)
      }
      queue(s,h,d,r,p,k==='cluster'?17:k==='storm'?5:3,damage,k==='cluster'?.14:.8,{radius:rad})}
      break
    case 'stars':case 'locust':case 'intervene':case 'immolate':case 'whirl':
      if(k==='whirl')spent(s,h,'magicUntil',5)
      queue(s,h,d,r,h,k==='immolate'?10:6,k==='stars'?n+h.agi*.5:k==='whirl'?n:n*.35,.85,{follow:true,radius:rad})
      break
    case 'light':api.heal(h,t,n*1.6);break
    case 'renew':case 'tranquil':case 'healingWard':
      queue(s,h,d,r,d.id==='A02O'||k==='tranquil'?h:t,6,k==='tranquil'?n:n*.38,1)
      break
    case 'consume':{
      const dead=s.units.find(v=>v.kind==='creep'&&v.hp<=0&&!v.consumed&&sq(h,v)<500**2)
      if(dead)dead.consumed=true
      api.heal(h,h,n*(dead?2:1));break
    }
    case 'rest':api.heal(h,h,300*r);mana(h,100*r);spent(s,h,'cloakUntil',2);break
    case 'divine':spent(s,h,'immuneUntil',d.id==='A03F'?.3*r:1+.65*r);break
    case 'manaShield':spent(s,h,'shellUntil',7+r);h.absorption=1.1+.4*r;break
    case 'voodoo':spent(s,h,'voodooUntil',4+r);shield(s,h,n);break
    case 'frostArmor':spent(s,h,'frostUntil',6+r);shield(s,h,n*1.35);break
    case 'burrow':
      spent(s,h,'cloakUntil',4)
      queue(s,h,d,r,h,6,n*.25,1)
      summonPack(s,h,d,r,api);break
    case 'link':{
      shield(s,h,n)
      const other=team(s,h,h,600).filter(u=>u!==h).sort((a,b)=>sq(a,h)-sq(b,h))[0]
      if(other)shield(s,other,n)
      break
    }
    default:throw Error('Unhandled spell '+d.id+' ('+d.type+')')
  }
}

