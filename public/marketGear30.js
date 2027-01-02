import {clearHarm39} from './creepSkills39.js'
// New carryable goods live outside the existing B catalogue. All effects
// operate on the simulation's own targets. No client prices, stats or target
// objects are used when granting, equipping, invoking or selling an article.
import { goods30 } from './marketData30.js'
import { put25, stun25, cleanSlow25 } from './status25.js'
import { seenBy } from './vision22.js'

const active=(effect,cd,desc,charges=1)=>({active:{effect,cd,desc,charges,consume:charges===1}})
const extras={
  whwd:active('healingWard',30,'Hồi 2% máu tối đa mỗi giây cho đồng minh gần cọc trong 30 giây.',3),
  wneu:active('neutralize',7,'Giải làm chậm và trói chân cho tối đa 8 đồng minh gần nhất.',5),
  ankh:{desc:'Tự tiêu hao khi chết. Hồi sinh tại chỗ sau 3 giây, hồi tối đa 3.000 máu và 1.500 năng lượng.'},
  clsd:active('hide',20,'Ẩn thân 8 giây. Tấn công sẽ hiện hình.',0),
  sand:active('raise',30,'Gọi tối đa 4 lính từ xác quân gần đây trong 60 giây.'),
  wswd:active('sentry',10,'Đặt mắt trinh sát tại chỗ trong 600 giây.',3),
  IC13:{hpRegen:10,speed:80,desc:'+80 tốc chạy · +10 máu/giây',...active('hide',20,'Ẩn thân 8 giây. Tấn công sẽ hiện hình.',0)},
  tret:active('retrain',5,'Hoàn lại toàn bộ điểm kỹ năng và thuộc tính.'),
  wneg:active('dispel',8,'Giải làm chậm và trói chân cho đồng minh, gây 200 sát thương lên lính triệu hồi của địch trong bán kính 550.',3),
  wlsd:active('lightningShield',10,'Gây 20 sát thương mỗi giây lên kẻ địch trong bán kính 200 trong 20 giây.',3),
  I00X:active('spirits',30,'Gọi 4 chiến binh và 4 cung thủ linh hồn trong 120 giây.'),
  fgsk:active('skeletons',30,'Gọi 4 chiến binh và 4 cung thủ xương trong 120 giây.'),
  infs:active('infernal',80,'Gọi Quỷ lửa trong 100 giây. Kẻ địch dưới đất xung quanh chịu 200 sát thương và choáng 4 giây.',0),
  crys:active('reveal',60,'Soi sáng khu vực phía trước trong 10 giây.',0),
  desc:active('blink',15,'Dịch chuyển tới 600 đơn vị theo hướng đang nhìn.',0),
  spsh:{desc:'Chặn một lần sát thương phép mỗi 20 giây.'},
  ajen:{desc:'Hào quang tăng 13% tốc chạy và 9% tốc đánh cho đồng minh gần bên.'},
  lgdh:{desc:'Hào quang tăng 20% tốc chạy và hồi 1 máu/giây cho đồng minh gần bên.'},
  ward:{desc:'Hào quang tăng 15% sát thương đánh thường cho đồng minh gần bên.'},
  rre1:active('resurrection',50,'Hồi sinh tối đa 2 lính đồng minh gần đây trong 60 giây.',0),
  I014:active('shadowSpirit',60,'Gọi linh hồn bóng tối trong 60 giây.',3)
}
export const extraGear30=Object.entries(extras).map(([id,config])=>{
  const d=goods30[id],a=config.active
  return {id,name:d.name,icon:d.icon,marketOnly:true,source:d,gold:d.gold,wood:d.wood,
    category:a?'active':'defense',desc:'',...config,
    ...(a?{active:{...a,desc:a.desc+(a.charges>1?' Có '+a.charges+' lần dùng.':'')}}:{})}
})

// Charges follow the actual bag slot, even when selling an earlier article
// or combining two non-adjacent components at a full inventory.
export function updateCharges30(h,indices,d){
  if(!h.charges30&&!(d?.active?.charges>1))return
  const charges=h.charges30??h.items.map(()=>0)
  const slot=indices.length?Math.min(...indices):charges.length
  for(const i of [...indices].sort((a,b)=>b-a))charges.splice(i,1)
  if(d)charges.splice(slot,0,d.active?.charges>1?d.active.charges:0)
  if(charges.some(Boolean))h.charges30=charges
  else delete h.charges30
}

const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2
const mobile=u=>u.kind==='hero'||u.kind==='creep'&&!u.vendor
function deploy(s,h,api,code,duration,hp,damage,range,armor,speed=300,at=h){
  const angle=(s.uid%8)*Math.PI/4
  const point=api.snap(at.x+Math.cos(angle)*110,at.y+Math.sin(angle)*110)||at
  const u=api.create('creep',h.team,code,point,h.lane,hp,damage,range,speed,armor)
  Object.assign(u,{owner:h.id,expires:s.time+duration,mode:'stop'})
  if(speed)api.advance(u,h.lane)
  return u
}
export function activate30(s,h,d,api){
  const near=(u,r)=>distance(h,u)<=r*r
  const nearest=(a,b)=>distance(h,a)-distance(h,b)||a.id-b.id
  const foes=r=>s.units.filter(u=>u.hp>0&&u.team!==h.team&&mobile(u)&&near(u,r)&&
    !u.invulnerable&&!(u.cloakUntil>s.time)&&seenBy(s,h.team,u)).sort(nearest)
  const effect=d.active.effect
  switch(effect){
    case 'retrain':{
      const used=h.skillLevels.reduce((sum,n)=>sum+n,h.attributeRank)
      if(!used)return 'Chưa có điểm đã học'
      h.points+=used
      h.skillLevels.fill(0)
      h.attributeRank=0
      api.retrain(h)
      break
    }
    case 'hide':
      h.hide30=s.time+8
      h.cloakUntil=Math.max(h.cloakUntil||0,h.hide30)
      break
    case 'neutralize':case 'dispel':{
      const targets=s.units.filter(u=>u.team===h.team&&mobile(u)&&u.hp>0&&near(u,550)&&(u.root>0||u.slow>0)).sort(nearest)
      const summons=effect==='dispel'?foes(550).filter(u=>u.owner&&!u.hired):[]
      if(!targets.length&&!summons.length)return 'Không có mục tiêu cần giải hiệu ứng'
      for(const u of summons)api.damage(h,u,200)
      for(const u of targets.slice(0,effect==='neutralize'?8:targets.length)){
        cleanSlow25(s,u)
        u.root=0
        clearHarm39(u)
      }
      break
    }
    case 'healingWard':case 'sentry':case 'reveal':{
      const reveal=effect==='reveal'
      const position=reveal?api.snap(h.x+Math.cos(h.facing)*1200,h.y+Math.sin(h.facing)*1200)||h:h
      const u=deploy(s,h,api,'hmpr',reveal?10:effect==='sentry'?600:30,100,0,0,0,0,position)
      if(reveal){u.invulnerable=true;u.flying=true}
      if(effect==='healingWard')u.healingWard30=true
      break
    }
    case 'lightningShield':h.lightning30=s.time+20;break
    case 'blink':{
      if(h.root>0||h.boltUntil>s.time)return 'Đang bị trói chân'
      let point
      for(let n=600;n>=120&&!point;n-=40)
        point=api.snap(h.x+Math.cos(h.facing)*n,h.y+Math.sin(h.facing)*n,0)
      if(!point)return 'Không thể đáp tại đây'
      api.blink(h,point)
      break
    }
    case 'raise':case 'resurrection':{
      const allied=effect==='resurrection'
      const corpses=(s.corpses30||[]).filter(u=>u.until>s.time&&near(u,900)&&(!allied||u.team===h.team))
        .sort(nearest).slice(0,allied?2:4)
      if(!corpses.length)return 'Không có xác lính trong tầm'
      for(const v of corpses)deploy(s,h,api,v.code,60,v.hp,v.damage,v.range,v.armor,v.speed,v)
      s.corpses30=s.corpses30.filter(v=>!corpses.includes(v))
      break
    }
    case 'spirits':case 'skeletons':{
      const light=effect==='spirits'
      for(let i=0;i<4;i++){
        deploy(s,h,api,light?'hfoo':'ugho',120,400,25,100,2)
        deploy(s,h,api,light?'earc':'uskm',120,650,33,600,1)
      }
      break
    }
    case 'shadowSpirit':deploy(s,h,api,'nowe',60,1000,90,500,7,330);break
    case 'infernal':{
      const targets=foes(420)
      for(const u of targets){
        if(u.flying||u.judge||u.magicUntil>s.time||u.immuneUntil>s.time||u.spawnUntil>s.time)continue
        api.damage(h,u,200)
        stun25(s,u,'infernal',h,4)
      }
      deploy(s,h,api,'nmgd',100,1500,56,100,6,320)
      break
    }
    default:return 'Không thể kích hoạt'
  }
}
export function recordCorpse30(s,u){
  if(u.kind!=='creep'||u.owner||u.vendor||u.boss||u.judge||!u.speed||!u.damage)return
  // Share the ledger between scrolls, Cannibalize and Meat Wagons.
  if(!s.units.some(v=>v.troop39&&['uabo','u004','u002','ugho','u006','umtw'].includes(v.mapCode)||v.kind==='hero'&&(v.items.includes('sand')||v.items.includes('rre1'))))return
  const {id,team,x,y,code,damage,range,speed,armor}=u
  s.corpses30=(s.corpses30||[]).filter(v=>v.until>s.time).slice(-39)
  s.corpses30.push({id,team,x,y,code,mechanical:u.mechanical,organic39:u.corpse39!==false&&!u.mechanical,damage,range,speed,armor,hp:u.maxHp,until:s.time+30})
}
export function pulse30(s,h,api){
  const lightning=h.lightning30>s.time,ward=h.healingWard30
  const endurance=h.items?.includes('ajen'),unholy=h.items?.includes('lgdh'),command=h.items?.includes('ward')
  if(!lightning&&!ward&&!endurance&&!unholy&&!command)return
  const source={id:-h.id}
  for(const u of s.units){
    if(u.hp<=0||!mobile(u))continue
    const dist=distance(h,u)
    if(u.team!==h.team){
      if(lightning&&dist<=200**2)api.damage(h,u,20)
      continue
    }
    if(ward&&dist<=500**2&&u.hp<u.maxHp)api.heal(h,u,u.maxHp*.02)
    if(dist>900**2)continue
    if(endurance)put25(s,u,'endurance',source,1.1,{speed:.13,rate:.09})
    if(unholy)put25(s,u,'unholy',source,1.1,{speed:.2,unholy:1})
    if(command)put25(s,u,'command',source,1.1,{power:.15})
  }
}
