// JDay199b. Shop inventories come from w3u, prices and restock times from w3t.
// Unchanged item fields and AIxm, AInm, AIgm, AItm, AIe2, AImh use TFT Custom_V1.
import { HEROES } from './data.js'
import { hireWorker } from './classicRepair19.js'
import { inHeroHome } from './heroSpawn27.js'
import { BASES, LANES } from './world.js'
import { MAX_HERO_LEVEL, levelStats } from './heroStats19.js'
import { applyClassicUnit, applyClassicHandicap } from './events19.js'

const heroes=new Map(HEROES.map(d=>[d.id,d]))
const dragonTime=1755 // Trig_DdayWarning2 replaces ngme with ndrz/ndrk.
const list=[]
function offer(category,id,name,art,gold,wood,stock,regen,effect) {
  list.push({category,id,name,icon:'assets/equip/'+art+'.png',gold,wood,stock,regen,...effect})
}
const tome=(id,name,art,gold,wood,stats,late=false,stock=late?5:10,regen=3)=>
  offer('tomes',id,name,art,gold,wood,stock,regen,{stats,late})
const all={str:1,agi:1,int:1}
const elders={str:2,agi:2,int:2,xp:500}
tome('tst2','Sức mạnh +2','BTNTomeRed',350,0,{str:2})
tome('tdx2','Nhanh nhẹn +2','BTNTome',450,0,{agi:2})
tome('tin2','Trí tuệ +2','BTNTomeBrown',300,0,{int:2})
tome('tpow','Tri thức','BTNManual',400,0,all)
tome('manh','Sinh lực +50','BTNManual3',150,0,{hp:50})
tome('tgxp','Kinh nghiệm','BTNManual2',800,0,{xp:500})
tome('I00W','Trưởng lão','BTNManual2',1200,1,elders,false,10,15)
tome('tstr','Sức mạnh +2','BTNTomeRed',400,4,{str:2},true)
tome('tdex','Nhanh nhẹn +2','BTNTome',550,4,{agi:2},true)
tome('tint','Trí tuệ +2','BTNTomeBrown',350,3,{int:2},true)
tome('IC12','Tri thức','BTNManual',550,5,all,true,5,5)
tome('I013','Trưởng lão','BTNManual2',1500,5,elders,true,10,15)

offer('trade','I00G','Nhận 6 gỗ','BTNGLExchange',800,0,30,30,{lumber:6})
offer('trade','I00H','Nhận 800 vàng','BTNLGExchange',0,10,30,30,{coins:800})
offer('trade','I00V','Hồi sinh toàn trận','BTNResurrection',1000,10,1,400,{start:60,revive:true})

for(const team of [0,1]) {
  const dark=team===1
  offer('forces',dark?'oflg':'flag',dark?'Cờ Bóng Tối':'Cờ Ánh Sáng',
    dark?'BTNOrcCaptureFlag':'BTNHumanCaptureFlag',1000,20,1,2,{team,flag:true,start:dragonTime})
  offer('forces',dark?'u00I':'u00H','Pháo công thành','BTNFlakCannons',800,0,1,200,
    {team,unit:dark?'u00I':'u00H',cannon:true})
  offer('forces',dark?'I00F':'I007',dark?'Chỉ huy bóng tối':'Chỉ huy Huyết Elf',
    dark?'BTNSkeletalOrcChampion':'BTNBloodElfPeasant',2000,20,1,600,
    {team,unit:dark?'n001':'n00I',start:200})
  // These spells create three Player(12) creeps in Region 008/009.
  // Their original rawcodes govern stats. Use the closest available V19 meshes.
  offer('forces',dark?'I00A':'I004',dark?'3 Đồ tể':'3 Quỷ lửa',
    dark?'BTNAbomination':'BTNInfernal',300,3,3,300,
    {team,unit:dark?'u006':'n00E',model:dark?'uabo':'nmgd',neutral:true})
  offer('forces',dark?'I00E':'I006',dark?'3 Hư ảnh':'3 Chiến xa',
    dark?'BTNTrollBatRider':'BTNInfernalFlameCannon',500,5,2,400,
    {team,unit:dark?'n00J':'n00H',model:dark?'nowe':'umtw',neutral:true})
  offer('forces',dark?'I00D':'I005',dark?'3 Rồng băng':'3 Rồng hư không',
    dark?'BTNFrostWyrm':'BTNNetherDragon',800,5,1,500,
    {team,unit:dark?'u007':'n00G',model:dark?'nrwm':'ngrd',neutral:true})
}
for(const team of [0,1])
  offer('forces',team?'h00R':'hpea','Thợ sửa nhà','BTNBloodElfPeasant',400,0,3,30,{team,worker:true})
const catalog=new Map(list.map(d=>[d.id,d]))
export const classicItems=list
export const classicAvailable=(s,h,d)=>(d.team==null||h.team===d.team)&&
  (d.late==null||d.late===(s.time>=dragonTime))
export function classicAtShop(h) {
  const [x,y]=BASES[h.team]
  return h.hp<=0||(h.x-x)**2+(h.y-y)**2<=1250**2||inHeroHome(h)
}

export const classicFlagCount=(s,team)=>(s.flagCount?.[team]||0)+(s.tithe?1:0)
export const deadHeroes=s=>s.units.filter(u=>u.kind==='hero'&&u.hp<=0&&u.respawn>1)

// A single queue for each side and rawcode. Reading a preview never changes the state.
export function classicStock(s,team,d) {
  if(s.time<d.start)return {count:0,wait:Math.ceil(d.start-s.time)}
  const rec=s.classicStock?.[team]?.[d.stockKey||d.id]
  if(!rec)return {count:d.stock,wait:0}
  const refilled=Math.floor((s.time-rec.since)/d.regen)
  const count=Math.min(d.stock,rec.left+refilled)
  const since=count===d.stock?s.time:rec.since+refilled*d.regen
  return {count,since,wait:count===d.stock?0:Math.ceil(since+d.regen-s.time)}
}

export function takeStock30(s,team,d){
  const {count,since=s.time}=classicStock(s,team,d)
  s.classicStock??=[{},{}]
  s.classicStock[team][d.stockKey||d.id]={left:count-1,since}
}

// atCounter is only passed by the trusted market dispatcher after the
// owning side, distance and the active building's inventory were checked.
export function classicBuyError(s,h,d,atCounter=false) {
  if(!d||(!atCounter&&(s.rules!=='classic'||!classicAvailable(s,h,d)))||
      (d.team!=null&&d.team!==h.team))return 'Mặt hàng đã thay đổi'
  if(d.worker && s.noRepair)return 'Trận này cấm sửa nhà'
  if(!atCounter&&!classicAtShop(h))return 'Về gần nhà chính để mua'
  if(d.stats&&h.hp<=0)return 'Hồi sinh để đọc sách'
  if(d.id==='tgxp'&&h.level>=MAX_HERO_LEVEL)return 'Đã đạt cấp tối đa'
  if(d.flag&&classicFlagCount(s,h.team)>=5)return 'Đã đủ cờ'
  const {count,wait}=classicStock(s,h.team,d)
  if(!count)return 'Chờ '+wait+' giây'
  if(d.revive&&!deadHeroes(s).length)return 'Không ai còn chờ quá 1 giây'
  if(h.gold<d.gold)return 'Thiếu '+Math.ceil(d.gold-h.gold)+' vàng'
  if(h.wood<d.wood)return 'Thiếu '+(d.wood-h.wood)+' gỗ'
}

function readTome(h,stats,api) {
  const total=h.tomes??={}
  for(const k of ['str','agi','int','hp'])if(stats[k])total[k]=(total[k]||0)+stats[k]
  if(stats.hp){
    h.maxHp+=stats.hp
    h.hp+=stats.hp
  }
  if(stats.str||stats.agi||stats.int)levelStats(h,heroes.get(h.code))
  if(stats.xp)api.reward(h,stats.xp)
}

function deploy(s,h,d,api) {
  const origin=d.neutral?(h.team?[-1520,-1952]:[1776,-1920]):LANES[1].at(h.team?-1:0)
  const count=d.neutral?3:1
  for(let i=0;i<count;i++){
    const formation=(i-(count-1)/2)*110
    const point=api.snap(origin[0],origin[1]+formation)||{x:origin[0],y:origin[1]}
    const u=api.create('creep',d.neutral?2:h.team,d.model||d.unit,point,1,1,1,1,1,0)
    if(d.neutral)u.marchTeam=h.team
    else u.owner=h.id
    Object.assign(u,{mode:'lane',formation,waypoint:d.neutral?5:1,hired:true})
    if(d.cannon)u.siege=true
    applyClassicUnit(s.rules==='classic'?s:{rules:'classic',time:s.time},u,d.unit)
  }
}

export function transferError(s,h,a) {
  const {target,gold=0,wood=0}=a
  if(!Number.isInteger(target)||!s.units.some(u=>u.kind==='hero'&&u.slot===target&&
      u.team===h.team&&target!==h.slot))return 'Chọn đồng đội'
  if(!Number.isSafeInteger(gold)||!Number.isSafeInteger(wood)||gold<0||wood<0||!(gold||wood))
    return 'Nhập số vàng hoặc gỗ'
  if(gold>h.gold||wood>h.wood)return 'Không đủ tài nguyên'
}

// Only trusted catalog entries are executed. Receive the actor from the simulation.
export function classicShop(s,h,a,api) {
  if(s.rules!=='classic')return 'Chỉ dùng trong Cổ điển'
  if(a.op==='transfer'){
    const error=transferError(s,h,a)
    if(error)return error
    const ally=s.units.find(u=>u.kind==='hero'&&u.slot===a.target)
    const {gold=0,wood=0}=a
    h.gold-=gold
    h.wood-=wood
    ally.gold+=gold
    ally.wood+=wood
    const amount=[gold&&gold+' vàng',wood&&wood+' gỗ'].filter(Boolean).join(' và ')
    api.emit('msg',ally,h.name+' gửi '+amount+' cho '+ally.name)
    return
  }
  if(a.op!=='buy')return 'Giao dịch không hợp lệ'
  if(a.item==='nr19'){
    // Trig_nr_mode. Slots 0 and 5 are the first players of the two V19 sides.
    if(s.time>=15 || s.noRepair || ![0,5].includes(h.slot))return 'Không thể bật cấm sửa nhà'
    s.noRepair=true
    api.emit('announce',h,'Đã cấm sửa nhà cho cả hai phe')
    return
  }
  if(a.item==='wr19'){
    if(s.noRepair || !s.units.some(u=>u.worker&&u.owner===h.id&&u.hp>0))return 'Không có thợ'
    h.pauseRepairs=!h.pauseRepairs
    return
  }
  return buyClassicArticle(s,h,catalog.get(a.item),api)
}

export function buyClassicArticle(s,h,d,api,atCounter=false){
  const error=classicBuyError(s,h,d,atCounter)
  if(error)return error
  takeStock30(s,h.team,d)
  h.gold-=d.gold
  h.wood-=d.wood
  if(d.worker)hireWorker(s,h,d,api)
  else if(d.stats)readTome(h,d.stats,api)
  else if(d.lumber)h.wood+=d.lumber
  else if(d.coins)h.gold+=d.coins
  else if(d.revive){
    for(const u of deadHeroes(s))u.respawn=1
    api.emit('announce',h,h.name+' dùng phép hồi sinh cho cả hai phe')
  } else if(d.flag){
    s.flagCount??=[0,0]
    s.flagCount[h.team]++
    // JASS BuyFlag checks <5 again AFTER executing Tithe. The last flag refunds lumber.
    if(classicFlagCount(s,h.team)===5)h.wood+=d.wood
    applyClassicHandicap(s,h.team)
    api.emit('msg',h,d.name+' · +30% máu lính và công trình')
  } else if(d.unit){
    deploy(s,h,d,api)
    api.emit('msg',h,h.name+' gọi '+d.name+' ở đường giữa')
  }
}
