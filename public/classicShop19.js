// JDay199b. Shop inventories come from w3u, prices and restock times from w3t.
// Unchanged item fields and AIxm, AInm, AIgm, AItm, AIe2, AImh use TFT Custom_V1.
import { goods30, sites30 } from './marketData30.js'
import { HEROES } from './data.js'
import { hireWorker } from './classicRepair19.js'
import { inHeroHome } from './heroSpawn27.js'
import { BASES, LANES } from './world.js'
import { MAX_HERO_LEVEL, levelStats } from './heroStats19.js'
import { applyClassicUnit, applyClassicHandicap } from './events19.js'

const heroes=new Map(HEROES.map(d=>[d.id,d]))
const dragonTime=1755 // Trig_DdayWarning2 replaces ngme with ndrz/ndrk.
const list=[]
function offer(category,id,name,art,effect) {
  const {gold,wood,stock,regen,start,icon}=goods30[id]
  list.push({category,id,name,icon:art?'assets/equip/'+art+'.png':icon,gold,wood,stock,regen,
    start:effect.flag?dragonTime:start,...effect})
}
const tome=(id,name,art,stats,late=false)=>offer('tomes',id,name,art,{stats,late})
const all={str:1,agi:1,int:1}
const elders={str:2,agi:2,int:2,xp:500}
tome('tst2','Sức mạnh +2','BTNTomeRed',{str:2})
tome('tdx2','Nhanh nhẹn +2','BTNTome',{agi:2})
tome('tin2','Trí tuệ +2','BTNTomeBrown',{int:2})
tome('tpow','Tri thức','BTNManual',all)
tome('manh','Sinh lực +50','BTNManual3',{hp:50})
tome('tgxp','Kinh nghiệm','BTNManual2',{xp:500})
tome('I00W','Trưởng lão','BTNManual2',elders)
tome('tstr','Sức mạnh +2','BTNTomeRed',{str:2},true)
tome('tdex','Nhanh nhẹn +2','BTNTome',{agi:2},true)
tome('tint','Trí tuệ +2','BTNTomeBrown',{int:2},true)
tome('IC12','Tri thức','BTNManual',all,true)
tome('I013','Trưởng lão','BTNManual2',elders,true)

offer('trade','I00G','Nhận 6 gỗ','BTNGLExchange',{lumber:6})
offer('trade','I00H','Nhận 800 vàng','BTNLGExchange',{coins:800})
offer('trade','I00V','Hồi sinh toàn trận','BTNResurrection',{revive:true})

for(const team of [0,1]) {
  const dark=team===1
  offer('trade',dark?'I00B':'I008','Hồi máu tức thời',null,{team,heal:5000})
  offer('forces',dark?'oflg':'flag',dark?'Cờ Bóng Tối':'Cờ Ánh Sáng',
    dark?'BTNOrcCaptureFlag':'BTNHumanCaptureFlag',{team,flag:true})
  offer('forces',dark?'u00I':'u00H','Pháo công thành','BTNFlakCannons',
    {team,unit:dark?'u00I':'u00H',cannon:true})
  offer('forces',dark?'I00F':'I007',dark?'Chỉ huy bóng tối':'Chỉ huy Huyết Elf',
    dark?'BTNSkeletalOrcChampion':'BTNBloodElfPeasant',
    {team,unit:dark?'n001':'n00I'})
  // These spells create three Player(12) creeps in Region 008/009.
  // Their original rawcodes govern stats. Use the closest available V19 meshes.
  offer('forces',dark?'I00A':'I004',dark?'3 Đồ tể':'3 Quỷ lửa',
    dark?'BTNAbomination':'BTNInfernal',
    {team,unit:dark?'u006':'n00E',model:dark?'uabo':'nmgd',neutral:true})
  offer('forces',dark?'I00E':'I006',dark?'3 Hư ảnh':'3 Chiến xa',
    dark?'BTNTrollBatRider':'BTNInfernalFlameCannon',
    {team,unit:dark?'n00J':'n00H',model:dark?'nowe':'umtw',neutral:true})
  offer('forces',dark?'I00D':'I005',dark?'3 Rồng băng':'3 Rồng hư không',
    dark?'BTNFrostWyrm':'BTNNetherDragon',
    {team,unit:dark?'u007':'n00G',model:dark?'nrwm':'ngrd',neutral:true})
}
for(const team of [0,1])
  offer('forces',team?'h00R':'hpea','Thợ sửa nhà','BTNBloodElfPeasant',{team,worker:true})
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

// V30–40 saves may contain a second market_ queue. Preserve outstanding
// orders within the new capacity, without mutating a preview or the other team.
function sharedRecord(s,team,d) {
  const pool=s.classicStock?.[team],rec=pool?.[d.id]
  const item=catalog.get(d.id)
  if(s.rules!=='classic')return rec??pool?.['market_'+d.id]
  if(rec?.shared43||!(item?.worker||item?.cannon))return rec
  const previous=pool?.['market_'+d.id]
  if(!rec)return previous
  if(item.worker){
    // Earlier B purchases cannot move the map's initial 05:00 release.
    return rec.since>=d.start&&rec.since>(previous?.since??-1)?{left:0,since:rec.since}:previous
  }
  // Merge at the newer of the two recorded queue starts, independent of
  // the time of the first preview. Thereafter only one recharge clock runs.
  if(!previous)return {left:d.stock-1,since:rec.since}
  if(rec.since+d.regen<=previous.since)return previous
  const gained=Math.floor((rec.since-previous.since+1e-8)/d.regen)
  const left=Math.min(d.stock,previous.left+Math.max(0,gained))
  return {left:Math.max(0,left-1),since:left===d.stock?rec.since:
    Math.min(rec.since,previous.since+Math.max(0,gained)*d.regen)}

}

// A single queue for each side and rawcode. Reading a preview never changes the state.
export function classicStock(s,team,d) {
  if(s.time<d.start)return {count:0,wait:Math.ceil(d.start-s.time)}
  const rec=sharedRecord(s,team,d)
  if(!rec)return {count:d.stock,wait:0}
  const refilled=Math.floor((s.time-rec.since+1e-8)/d.regen)
  const count=Math.min(d.stock,rec.left+refilled)
  const since=count===d.stock?s.time:rec.since+refilled*d.regen
  return {count,since,wait:count===d.stock?0:Math.ceil(since+d.regen-s.time-1e-8)}
}

export function takeStock30(s,team,d){
  const {count,since=s.time}=classicStock(s,team,d)
  s.classicStock??=[{},{}]
  const pool=s.classicStock[team]
  pool[d.id]={left:count-1,since}
  if(s.rules==='classic'&&(catalog.get(d.id)?.worker||catalog.get(d.id)?.cannon)){
    pool[d.id].shared43=true
    delete pool['market_'+d.id]
  }
}

// The equipment stalls persist when the tome shop changes at 29:15.
// A recipe consumes the scroll's stock, including both variants of I02B.
const stockedGear=[0,1].map(team=>new Set(sites30.filter(site=>site.team===team)
  .flatMap(site=>site.items).filter(id=>!catalog.has(id))))
export function gearSupply43(team,d){
  const key=d?.recipe?.token||d?.id
  return stockedGear[team]?.has(key)?goods30[key]:undefined
}
export function gearWait43(s,team,d){
  if(s.rules!=='classic')return ''
  const supply=gearSupply43(team,d)
  if(!supply)return 'Quầy phe mình không bán món này'
  const {count,wait}=classicStock(s,team,supply)
  return count?'':'Chờ '+wait+' giây'
}

// atCounter is only passed by the trusted market dispatcher after the
// owning side, distance and the active building's inventory were checked.
export function classicBuyError(s,h,d,atCounter=false) {
  if(!d||(!atCounter&&(s.rules!=='classic'||!classicAvailable(s,h,d)))||
      (d.team!=null&&d.team!==h.team))return 'Mặt hàng đã thay đổi'
  if(d.worker && s.noRepair)return 'Trận này cấm sửa nhà'
  if(!atCounter&&!classicAtShop(h))return 'Về gần nhà chính để mua'
  if(d.heal&&(h.hp<=0||h.hp>=h.maxHp))return h.hp<=0?'Chờ hồi sinh':'Máu đã đầy'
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
    applyClassicUnit(s.rules==='classic'?s:{rules:'classic',statsOnly:true,time:s.time},u,d.unit)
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
  else if(d.heal)api.heal(h,h,d.heal)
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
