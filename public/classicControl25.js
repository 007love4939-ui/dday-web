// JDay's war3map.w3a is sparse. Defaults below are from Units/AbilityData.slk
// and Units/MiscGame.txt embedded in JDay199b.w3x, including fourth ranks.
// Installed game tables can differ, e.g. AHbh.DataA1 is 15 here.
const num=n=>String(Math.round(n*100)/100).replace('.',',')
const sec=n=>num(n)+' s'
const pct=n=>num(100*n)+'%'
const durationRows=(d,label)=>[[label+' tướng',sec(d.heroDuration)],[label+' lính',sec(d.unitDuration)]]
const speeds=d=>['Giảm chạy/đánh',pct(d.moveSlow)+' / '+pct(d.attackSlow)]
const area=d=>['Bán kính',num(d.radius)]
const damage=d=>['Sát thương',num(d.fixedDamage)]

export function applyControlRank25(d,r){
  const get=(key,base)=>d.levelData[key]?.[r-1]??base
  // Read the raw overrides first. Earlier previews may already have filled
  // d.heroDuration with a computed default or the ordinary unit duration.
  const durations=(hero,unit=hero)=>{
    d.heroDuration=get('ahdu',hero)
    d.unitDuration=get('adur',unit)
  }
  switch(d.id){
    case 'A078':
      // The duration of AIfd's dummy is unrelated to Trig_Time_Stop.
      d.selfCast=true
      d.range=d.radius=d.fixedDamage=d.delay=0
      d.heroDuration=d.unitDuration=20
      d.desc='Dừng mọi đơn vị và công trình đang có trên bản đồ trừ bạn. Quân xuất hiện sau khi tung chiêu vẫn hoạt động.'
      d.metrics25=[['Phạm vi','Toàn bản đồ'],['Dừng thời gian',sec(d.heroDuration)]]
      break
    case 'A06G':
      d.fixedDamage=0
      d.delay=.3
      d.radius=425
      d.heroDuration=d.unitDuration=5+2*r
      d.desc='Tạo vùng dừng thời gian tại điểm chọn. Cả hai phe đều bị giữ lại khi đi vào, trừ bạn.'
      d.metrics25=[area(d),['Độ trễ',sec(d.delay)],['Dừng thời gian',sec(d.heroDuration)]]
      break
    case 'A011':case 'A09D':case 'AUim':
      durations([1,2,3,3][r-1],[2,3,4,4][r-1])
      d.range=get('aran',700)
      d.radius=get('aare',300)
      d.waveDistance=get('Uim1',600)
      d.desc='Phóng gai theo đường thẳng, gây sát thương và làm choáng những kẻ địch trúng đòn.'
      d.metrics25=[damage(d),...durationRows(d,'Choáng'),['Chiều dài',num(d.waveDistance)]]
      break
    case 'A081':case 'A087':case 'A05A':case 'A00L':
      // AHbh.HeroDur is 1 even where the map text only names Dur (2 s).
      durations(1,2)
      d.chance=get('Hbh1',[15,25,35,35][r-1])
      d.fixedDamage=get('Hbh3',25)
      d.desc='Đòn đánh thường có cơ hội gây thêm sát thương và làm choáng mục tiêu.'
      d.metrics25=[['Xác suất',num(d.chance)+'%'],['Thêm sát thương',num(d.fixedDamage)],...durationRows(d,'Choáng')]
      break
    case 'A02G':
      // Illidan's rank-three Demonic Shock inherits AHtb.Dur3.
      durations(3,5)
      break
    case 'T00F':case 'T00Z':case 'T00J':case 'T00S':case 'T00O':
      durations([2,3,4,4][r-1])
      d.range=get('aran',800)
      break
    case 'A03R':case 'A02M':case 'AOws':
      d.radius=get('aare',[250,300,350,350][r-1])
      break
    case 'AHtc':
      durations(3,5)
      d.radius=get('aare',[250,300,350,350][r-1])
      d.metrics25=[damage(d),speeds(d),['Tướng / lính',sec(d.heroDuration)+' / '+sec(d.unitDuration)],area(d)]
      break
    case 'A004':case 'A05I':
      durations([3,4,5,7][r-1])
      d.metrics25=[...durationRows(d,'Trói'),['ST/giây',num(d.damagePerSecond)]]
      break
    case 'A07E':
      // Entrapment_Ensnare casts single-rank A07F. Its adur is 7 while
      // ahdu inherits ACen.HeroDur1. A07E's own durations are both zero.
      d.heroDuration=5
      d.unitDuration=7
      d.desc='Trói chân kẻ địch trong vùng. Chúng vẫn có thể đánh và dùng kỹ năng tại chỗ.'
      d.metrics25=[...durationRows(d,'Trói'),area(d)]
      break
    case 'AHca':case 'ANfa':{
      const cold=d.id==='AHca'
      durations(cold?1:1.5,cold?6:5)
      const factor=[.3,.5,.7,.7][r-1]
      d.moveSlow=get('Hca2',factor)
      d.attackSlow=get('Hca3',factor)
      d.fixedDamage=get('Hca1',[5,10,15,15][r-1])
      d.range=get('aran',700)
      d.cost=get('amcs',cold?8:[10,10,10,7][r-1])
      d.desc='Bắn tên băng gây thêm sát thương, giảm tốc chạy và tốc đánh của mục tiêu.'
      d.metrics25=[['Thêm sát thương',num(d.fixedDamage)],speeds(d),...durationRows(d,'Chậm')]
      break
    }
    case 'AUfn':case 'A02E':case 'A099':case 'A02L':
      // Rank four inherits Dur4/HeroDur4=8 even though aub1.4 says 2.
      // Fire Blast, Fire Nova and Meteorite retain the AUfn buff Bfro.
      durations([4,6,8,8][r-1])
      d.moveSlow=.4
      d.attackSlow=.25
      d.radius=get('aare',200)
      d.desc=d.id==='A02L'?'Thiên thạch gây sát thương lên mục tiêu chính và làm chậm thoáng chốc trong vùng.':
        'Vụ nổ làm giảm tốc chạy và tốc đánh của kẻ địch trong vùng. Mục tiêu chính chịu thêm sát thương.'
      d.metrics25=[['ST ở tâm / lan',num(d.fixedDamage)+' / '+num(d.splashDamage)],speeds(d),['Làm chậm',sec(d.heroDuration)],area(d)]
      break
    case 'A07S':
      // Trig_Divine_Intervention casts A07W, also based on AUfn.
      d.moveSlow=.4
      d.attackSlow=.25
      d.metrics25=[['ST mỗi vụ nổ',num(d.fixedDamage)],['Số vụ nổ',num(d.ticks)],speeds(d),['Làm chậm',sec(d.slowTime)]]
      break
    case 'ANdh':
      durations(5,12)
      d.range=get('aran',550)
      d.moveSlow=d.runPenalty
      d.attackSlow=0
      d.metrics25=[['Đánh hụt',pct(d.missChance)],['Giảm chạy',pct(d.moveSlow)],...durationRows(d,'Say')]
      break
    case 'A07V':
      durations(10)
      d.range=get('aran',600)
      d.moveSlow=get('Cri1',.75)
      d.attackSlow=get('Cri2',.5)
      d.damagePenalty=get('Cri3',.5)
      d.desc='Gây sát thương theo máu đã mất của mục tiêu, đồng thời giảm tốc chạy, tốc đánh và sức đánh.'
      d.metrics25=[['ST theo máu mất',pct(d.missingHealth)],speeds(d),['Giảm công',pct(d.damagePenalty)],['Thời gian',sec(d.heroDuration)]]
      break
    case 'A02K':
      durations(15)
      d.radius=get('aare',500)
      d.damagePenalty=get('Roa1',.45)
      d.metrics25=[['Giảm công',pct(d.damagePenalty)],['Thời gian',sec(d.heroDuration)],area(d)]
      break
    case 'ANsi':
      durations([8,10,12,12][r-1],[16,20,24,24][r-1])
      d.range=get('aran',900)
      d.radius=get('aare',[200,275,350,350][r-1])
      d.metrics25=[['Câm lặng',sec(d.heroDuration)],area(d)]
      break
    case 'A071':case 'AOhx':case 'A07C':
      durations([4,5,6,6][r-1],[15,30,45,45][r-1])
      d.desc='Biến hình mục tiêu, khiến nó không thể tấn công hay dùng kỹ năng nhưng vẫn có thể di chuyển.'
      d.metrics25=durationRows(d,'Biến')
      if(d.id==='A071'){
        d.desc+=' Gây sát thương trong vùng quanh mục tiêu.'
        d.metrics25.push(damage(d),area(d))
      }
      break
    case 'AEsh':case 'A007':{
      durations(15.1)
      d.range=get('aran',300)
      d.moveSlow=get('Esh2',.5)
      d.attackSlow=get('Esh3',0)
      d.fixedDamage=get('Esh5',[75,150,225,225][r-1])
      d.tickDamage=get('Esh1',[10,30,45,45][r-1])
      // AEsh.aub1.4 references Cast4 for the tick interval. Esh4 is
      // Decay Power, a separate property (1 for A007, 3 for AEsh).
      d.interval=get('acas',3)
      d.ticks=Math.floor(d.heroDuration/d.interval)
      d.damagePerSecond=d.tickDamage/d.interval
      d.desc=d.id==='AEsh'?'Phi đao độc làm chậm bước chạy. Mục tiêu trúng độc tiếp tục mất máu sau mỗi 3 giây.':
        'Ném khiên gây sát thương, làm chậm bước chạy và thiêu đốt mục tiêu.'
      d.metrics25=[['ST ban đầu',num(d.fixedDamage)],['ST mỗi '+sec(d.interval),num(d.tickDamage)+' × '+d.ticks],
        ['Giảm chạy',pct(d.moveSlow)],['Thời gian',sec(d.heroDuration)]]
      break
    }
    case 'A02U':
      // Lowercase mls1 is omitted by the original abilityData generator.
      // Trig_Trapper_2_Actions waits 2 + .5 s before moving the target,
      // then .25 + .5 s more before returning Scrolls of Town Portal.
      durations(10,40)
      d.fixedDamage=0
      d.damagePerSecond=get('mls1',[110,130,150][r-1])
      d.pullDelay=2.5
      d.scrollLock=3.25
      d.desc='Bẫy gây sát thương mỗi giây và kéo mục tiêu về phía bạn sau 2,5 giây. Cuộn về nhà bị khóa tạm thời.'
      d.metrics25=[['ST/giây',num(d.damagePerSecond)],...durationRows(d,'Bẫy'),['Kéo sau',sec(d.pullDelay)]]
      break
  }
}
