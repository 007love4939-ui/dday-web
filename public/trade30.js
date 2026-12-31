// Original map stores. Clients send just a store and an article code. Always
// resolve the actor from the authoritative simulation before entering here.
import { sites30, dragons30, goods30 } from './marketData30.js'
import { classicItems, classicStock, classicBuyError, buyClassicArticle, takeStock30 } from './classicShop19.js'
import { inventoryItem30, ruleItem, missingParts, transact, gearError30 } from './equipment.js'
import { forge } from './equipCatalog.js'
import { applyClassicUnit } from './events19.js'
import { inHeroHome } from './heroSpawn27.js'
import { LANES, BASES } from './world.js'

const oldOffers=new Map(classicItems.map(d=>[d.id,d]))
const late=sites30.map(site=>site.code==='ngme'||site.id==='ngme'?
  dragons30.find(store=>store.team===site.team):site)
const survival=sites30.filter(site=>site.team===0)
const empty=[]
export function shops30(s){
  if(s.rules==='training')return empty
  if(s.rules==='survival')return survival
  return s.rules==='classic'&&s.time>=1755?late:sites30
}
export function canReach30(h,site){
  return !!(h&&site&&h.team===site.team&&h.hp>0&&
    (inHeroHome(h)||(h.x-site.x)**2+(h.y-site.y)**2<=1000**2))
}
function findStore(s,team,id){
  if(typeof id!=='string')return
  return shops30(s).find(row=>row.team===team&&(row.id===id||row.code===id))
}

// There are two possible products for the I02B scroll. The matching ring
// component selects the product without trusting a client-provided recipe.
const scrolls=new Map()
for(const [item,recipe] of Object.entries(forge)){
  if(!scrolls.has(recipe.token))scrolls.set(recipe.token,[])
  scrolls.get(recipe.token).push(item)
}
function order(s,h,id){
  const choices=scrolls.get(id)
  const item=choices?.find(k=>!missingParts(h,ruleItem(s.rules,inventoryItem30(k))).length)||
    choices?.find(k=>h.items.includes(forge[k].parts[0]))||choices?.[0]||id
  return {type:choices?'craft':'buy',item}
}
const resource=id=>id==='I001'?'gold':id==='IC14'?'wood':null
const bundle=(s,team)=>s.classicStock?.[team]?.withdrawal
export function deposit30(s,h){
  // Only a permanent departure transfers funds, not a disconnected seat.
  if(!h||h.kind!=='hero'||h.deposited30||s.winner!=null||s.rules!=='classic')return
  s.classicStock??=[{},{}]
  const held=s.classicStock[h.team].withdrawal??={gold:0,wood:0}
  for(const key of ['gold','wood']){
    held[key]+=h[key]
    h[key]=0
  }
  h.deposited30=true
}

const isGuard=id=>id==='I010'||id==='I011'
const isChief=id=>id==='nhew'||id==='ncpn'
const isHeal=id=>id==='I008'||id==='I00B'
function quote(s,h,g){
  const old=oldOffers.get(g.id)
  // The B menu uses its accelerated worker and cannon supply. Do not read
  // those older queues with a different capacity and replenishment period.
  if(old)return {...old,stock:g.stock,regen:g.regen,start:Math.max(old.start||0,g.start||0),
    stockKey:old.stock!==g.stock||old.regen!==g.regen?'market_'+g.id:g.id}
  let bill
  if(!g.unit&&!isGuard(g.id)&&!isHeal(g.id)&&!resource(g.id)){
    const a=order(s,h,g.id)
    const item=ruleItem(s.rules,inventoryItem30(a.item))
    bill=a.type==='craft'?item?.recipe:item
  }
  return {...g,gold:bill?.gold??g.gold,wood:bill?.wood??g.wood,
    stock:Math.max(1,g.stock||1),regen:Math.max(1,g.regen||1)}
}
function error(s,h,site,d,stock){
  if(s.winner!=null)return 'Trận đã kết thúc'
  if(!h||h.team!==site.team)return 'Cửa hàng của phe địch'
  if(h.hp<=0)return 'Chờ hồi sinh'
  if(!canReach30(h,site))return 'Đến gần cửa hàng để mua'
  if(oldOffers.has(d.id))return classicBuyError(s,h,d,true)
  if(!stock.count)return 'Chờ '+stock.wait+' giây'
  if(isChief(d.id)&&s.noRepair)return 'Trận này cấm sửa nhà'
  if(isHeal(d.id)&&h.hp>=h.maxHp)return 'Máu đã đầy'
  const key=resource(d.id)
  if(key&&!bundle(s,h.team)?.[key])return 'Chưa có tài nguyên từ người rời trận'
  if(!key&&!d.unit&&!isGuard(d.id)&&!isHeal(d.id))return gearError30(s,h,order(s,h,d.id))
  if(h.gold<d.gold)return 'Thiếu '+Math.ceil(d.gold-h.gold)+' vàng'
  if(h.wood<d.wood)return 'Thiếu '+Math.ceil(d.wood-h.wood)+' gỗ'
}

function description(s,h,g,d){
  if(isGuard(g.id))return 'Dựng trụ phòng thủ ở mỗi đường trong 180 giây.'
  if(isHeal(g.id))return 'Hồi ngay tối đa 5.000 máu cho tướng mua phép.'
  const key=resource(g.id)
  if(key)return 'Nhận '+(bundle(s,h.team)?.[key]||0)+(key==='gold'?' vàng':' gỗ')+' từ đồng đội đã rời trận.'
  if(d.worker||isChief(g.id))return 'Tự sửa nhà chính và trụ bị hư hại. Tiêu hao tài nguyên khi sửa.'
  if(d.flag)return 'Tăng 30% máu gốc của quân phe và công trình. Tối đa 5 lần.'
  if(d.revive)return 'Giảm thời gian chờ hồi sinh của tướng cả hai phe xuống 1 giây.'
  if(d.stats&&!g.unit)return Object.entries(d.stats).map(([k,v])=>'+'+v+' '+({hp:'máu',agi:'nhanh nhẹn',str:'sức mạnh',int:'trí tuệ',xp:'kinh nghiệm gốc'})[k]).join(' · ')
  if(d.neutral)return d.name+' trung lập ra trận ở đường giữa.'
  if(g.id==='nC09')return 'Trinh sát trên đường, mở tầm nhìn. Không chở quân trên bản web.'
  if(g.base==='ngsp')return 'Tiến đường giữa và tự phát nổ khi áp sát. Gây 750 sát thương phép lên công trình và 250 lên quân.'
  if(d.cannon||d.unit)return [d.name,g.stats?.hp&&g.stats.hp+' máu',g.stats?.armor&&g.stats.armor+' giáp',g.stats?.damage&&g.stats.damage+' sát thương','Tự tiến đường giữa'].filter(Boolean).join(' · ')
  if(d.lumber||d.coins)return d.name
  const choices=scrolls.get(g.id)
  if(choices)return choices.map(id=>inventoryItem30(id).name+' = '+forge[id].parts.map(k=>inventoryItem30(k).name).join(' + ')).join(' / ')
  const item=ruleItem(s.rules,inventoryItem30(g.id))
  return [item?.desc,item?.active?.desc].filter(Boolean).join(' · ')||g.desc||g.name
}
export function offers30(s,h,site){
  const found=site&&findStore(s,site.team,site.id)
  if(!found||!h)return []
  return [...found.items,...found.units].map(id=>{
    const g=goods30[id],d=quote(s,h,g),stock=classicStock(s,found.team,d)
    return {id,name:oldOffers.get(id)?.name||g.name,icon:g.icon,desc:description(s,h,g,d),
      gold:d.gold,wood:d.wood,count:stock.count,wait:stock.wait,error:error(s,h,found,d,stock)||''}
  })
}

function guards(s,h,api){
  // Trig_PowerGuardian_Holy / Damned use the centers of the lane rectangles.
  for(const lane of s.lanes){
    const [x,y]=LANES[lane].at(h.team?-1:0)
    const u=api.create('tower',h.team,h.team?'owtw':'hgtw',{x,y},lane,10000,304.5,1100,0,50)
    applyClassicUnit(s,u,h.team?'h018':'h017')
    u.expires=s.time+180
  }
}

// Raw codes retain the map's combat data. Render with the closest available
// mobile mesh when a hire has no dedicated model in this game.
const meshes={
  nfgb:'nsgb',nhrw:'nrel',ocat:'ebal',ngst:'nmgd',nftb:'ntrv',nfsp:'nnws',
  nogm:'njgb',zhyd:'nssn',nomg:'nwzd',nzep:'nbzd',nhew:'hhes',ncpn:'nfel',
  nsnp:'nssn',nnrg:'nskm',nrdk:'nrwm',ndqt:'ndqv',ngsp:'nplg',hrif:'hrif',
  nmrm:'ucry',nwgs:'ngrd',efdr:'ngrd',hdhw:'nbzd',echm:'ngrd',otbr:'nrwm',ugar:'nbzd'
}
function hire(s,h,g,api){
  const worker=isChief(g.id)
  const [x,y]=worker?BASES[h.team]:LANES[1].at(h.team?-1:0)
  const p=api.snap(x+(worker?(h.team?-190:190):0),y)||{x,y}
  const stats=g.stats||g,model=meshes[g.base]||meshes[g.id]||(h.team?'ugho':'hfoo')
  const u=api.create('creep',h.team,model,p,1,stats.hp||500,stats.damage||0,
    stats.range,stats.speed,stats.armor)
  Object.assign(u,{mapCode:g.id,name:g.name,hired:true,owner:h.id,mode:worker?'repair':'lane',waypoint:1,
    attackType:stats.attackType||'normal',armorType:stats.defenseType||'large',cooldown:stats.cooldown||1.5,
    acquisition:Math.max(stats.acquisition||0,u.range),level:stats.level||1,dice:stats.dice,sides:stats.sides,
    hpRegen:stats.hpRegen,mp:stats.mp,maxMp:stats.mp})
  if(stats.attackType==='siege')u.siege=true
  if(stats.flying||g.id==='nC09')u.flying=true
  if(worker)u.worker=true
  if(g.id==='nC09')u.scout30=true
  if(g.base==='ngsp')u.sapper30=true
  api.emit('msg',h,h.name+' thuê '+g.name)
}

export function market30(s,h,a,api){
  const site=findStore(s,h.team,a.site)
  if(!site)return 'Cửa hàng không còn khả dụng'
  if(!site.items.includes(a.item)&&!site.units.includes(a.item))return 'Cửa hàng không bán mặt hàng này'
  const g=goods30[a.item],d=quote(s,h,g)
  const err=error(s,h,site,d,classicStock(s,h.team,d))
  if(err)return err
  if(oldOffers.has(d.id))return buyClassicArticle(s,h,d,api,true)
  const key=resource(d.id)
  if(key||isGuard(d.id)||isHeal(d.id)||g.unit){
    h.gold-=d.gold
    h.wood-=d.wood
    if(key){
      const held=bundle(s,h.team)
      h[key]+=held[key]
      held[key]=0
    }else if(isGuard(d.id))guards(s,h,api)
    else if(isHeal(d.id))api.heal(h,h,5000)
    else hire(s,h,g,api)
  }else{
    const failure=transact(s,h,order(s,h,d.id),api,true)
    if(failure)return failure
  }
  takeStock30(s,h.team,d)
}
