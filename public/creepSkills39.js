import {night45} from './day45.js'
import {troops39 as roster39,spells39,tech39 as tech} from './creepData39.js'
import {summonUnits42} from './summonData42.js'
import {splash42} from './summons42.js'
import {put25,slow25,stun25,cleanSlow25,removeMods39} from './status25.js'
import {concealed36} from './guardPosts36.js'
import {seenBy} from './vision22.js'
import {groves} from './terrainData.js'
import {cancelAttack} from './classicAttack19.js'

// Static profiles are shared across all entities. Only state that changes during
// combat travels in the snapshot. All deadlines use the simulation clock.
const round=n=>Math.round(n*1e6)/1e6
const dist=(u,v)=>(u.x-v.x)**2+(u.y-v.y)**2
const building=u=>u.kind==='tower'||u.kind==='base'
const hero=u=>u.kind==='hero'||u.commander||u.giant50||!!u.troop39&&/^[A-Z]/.test(u.mapCode)
const duration=(d,v)=>hero(v)||v.resistant39?d.hero:d.duration
const invalid=(s,v)=>!v||v.hp<=0||v.invulnerable||v.spawnUntil>s.time||v.immuneUntil>s.time||v.liftUntil>s.time
const muted=(s,u)=>u.liftUntil>s.time||u.sleepUntil>s.time||u.silenceUntil>s.time||u.hexUntil>s.time||u.stun>0||u.doom39
const has=(u,id)=>!!u.troop39&&profiles[u.mapCode]?.list.includes(id)
const near=(u,v,r)=>dist(u,v)<=r*r
const ready=(s,u,k)=>!(u.ready39?.[k]>s.time)&&u.mp>=spells[k].cost
const timed=(s,v,k)=>v.mod25?.some(e=>e.key===k&&e.until>s.time)||v.control25?.some(e=>e.key===k&&e.until>s.time)
export const autoOrder='AChv Ahea Arpl Anh1 ACde ACdm Adsm Adis AEtq ACdv Awrs Awrh ACtc ANin ACwe ACtb ACcb T00N T00L ANdo AEer ACcr ACss ACen ACfl ACbf ACc2 ACcv ANrf ACrf ANht ACff ACcs Aslo ACsw Amfl AEfn Absk ACif Ainf ACbl ACbb Ablo'.split(' ')
const pulses=['ACav','ACba','AEah','ANpi','Aap1','A023']
const immune=['ACmi','ACm3','AImx','Amim']
// Include summoned units in the same tactical loop, even after the caster
// dies. V39 already has full profiles for the shared ninf and efon units.
const troops39={...Object.fromEntries(Object.entries(summonUnits42).map(([k,d])=>[k,d.troop])),...roster39}
const spells={...spells39,
  AIob:{...spells39.Afra,A:10,duration:1,hero:1,targets:'ground,air,ward'},
  ANbh:{...spells39.ACbh,A:25,hero:1},
  A097:{...spells39.ACpv,A:25,B:50,C:250,D:350},
  A023:{...spells39.ANpi,A:30},
  Apxf:{targets:'ground,air,enemy',cd:.5,area:600,A:20,B:2,duration:10,hero:7},
  A03S:{targets:'air,ground,structure,enemy,neutral',cd:2,area:900,C:3}
}
const profiles=Object.fromEntries(Object.entries(troops39).map(([code,t])=>{
  const list=t.skills.concat(t.learn||[]).filter(k=>spells[k])
  return [code,{list,active:autoOrder.filter(k=>list.includes(k)),pulse:pulses.filter(k=>list.includes(k))}]
}))
export function unlocked39(u,k){
  const req=spells[k].requires
  if(!req||!spells[k].check)return true
  const player=u.team===2?12:u.hired?(u.team?6:0):(u.team?11:5)
  return (tech[player]?.[req]||0)>=(spells[k].requiresLevel||1)
}
export function initTroop39(s,u){
  if(s.rules!=='classic'||u.kind!=='creep'||u.commander||u.dummy||u.illusion||u.vendor||u.owner&&!u.hired&&!u.spawn39)return
  const code=u.mapCode||u.code,t=troops39[code]
  if(!t||u.troop39===code)return
  if(u.troop39){
    delete u.order39
    delete u.channel39
    delete u.ready39
    delete u.last39
    const old=troops39[u.troop39]
    if(old.flying&&!t.flying)delete u.flying
    if(old.mechanical&&!t.mechanical)delete u.mechanical
    if(old.undead&&!t.undead)delete u.undead
    if(old.skills.some(k=>immune.includes(k))){delete u.magicUntil;delete u.spellImmune39}
    delete u.resistant39
  }
  u.mapCode=code
  u.troop39=code
  u.maxMp=t.mana
  u.mp=t.initial
  u.mpRegen=t.regen
  u.corpse39=t.corpse
  if(t.vision)u.sight39=t.vision[0]
  if(t.flying)u.flying=true
  if(t.skills.includes('Asds'))u.sapper30=true
  if(t.skills.includes('Sch3'))u.scout30=true
  if(t.mechanical)u.mechanical=true
  if(t.undead)u.undead=true
  if(t.skills.some(k=>immune.includes(k))){u.spellImmune39=true;u.magicUntil=u.expires??1e9}
  if(has(u,'ACrk')||has(u,'ACsk'))u.resistant39=true
  if(has(u,'Apiv'))u.fade39=s.time+spells.Apiv.duration
  if(u.judge){
    for(const [k,name] of [['Awrg','stompAt'],['A042','entangleAt'],['A044','chainAt']])
      if(u[name]>s.time)(u.ready39??={})[k]=u[name]
  }
}
export const labels39={
 AIob:'Cầu Băng',ANbh:'Đánh choáng',A097:'Nghiền nát',A023:'Lửa thiêu',Apxf:'Lửa phượng hoàng',A03S:'Bắn nhiều mục tiêu',
 Achd:'Rơi khỏi tàu',Acoa:'Ghép thú cưỡi',Adro:'Thả quân',Advc:'Dạ dày',Aexh:'Đào xác',
 Ahrl:'Thu gom gỗ',Ahrp:'Sửa chữa',Aihn:'Túi đồ',Aion:'Túi đồ',Aiun:'Túi đồ',
 Alit:'Đòn sét',Aloa:'Chở quân',Amed:'Thả xác',Amel:'Nhặt xác',Aren:'Phục hồi',
 Arst:'Tái tạo',Ashm:'Ẩn mình',Ault:'Tầm nhìn đêm',Sbsk:'Đổi thành Berserker',
 Sch2:'Kho xác',Sch3:'Khoang chở quân',
 A030:'Mưa sao',A042:'Dây trói',A044:'Sét phán xét',ACav:'Hào quang giáp',ACba:'Hồi năng lượng',
 ACbf:'Hơi thở băng giá',ACbb:'Khát máu',ACbl:'Khát máu',ACbh:'Đánh choáng',ACc2:'Sóng xung kích',ACcb:'Búa sét',
 ACce:'Đánh lan',ACcr:'Suy nhược',ACcs:'Nguyền rủa',ACct:'Chí mạng',ACcv:'Sóng xung kích',ACcw:'Tên băng',
 ACde:'Nuốt phép',ACdm:'Xóa phép',ACdv:'Nuốt chửng',ACen:'Quăng lưới',ACev:'Né tránh',ACff:'Lửa tiên',
 ACfl:'Sét chùm',AChv:'Sóng hồi máu',ACif:'Nội hỏa',ACpv:'Nghiền nát',ACrf:'Mưa lửa',ACsa:'Tên lửa',
 ACss:'Ám kích',ACsw:'Làm chậm',ACtb:'Sét choáng',ACtc:'Dậm sét',ACvs:'Lao độc',ACwe:'Gọi thủy quái',
 AEah:'Hào quang gai',AEer:'Rễ trói',AEfn:'Gọi cây',AEtq:'Thanh bình',ANca:'Đánh lan',ANdo:'Diệt vong',
 ANht:'Tiếng gầm',ANin:'Thiên thạch',ANpi:'Lửa thiêu',ANrf:'Mưa lửa',ANt2:'Giáp gai',Ablo:'Khát máu',
 Absk:'Cuồng nộ',Adis:'Giải phép',Adsm:'Giải phép',Afra:'Đóng băng',Ahea:'Hồi máu',Ainf:'Nội hỏa',
 Anh1:'Hồi máu',Arpl:'Tiếp máu',Aslo:'Làm chậm',Aspo:'Độc chậm',A095:'Độc chậm',Assp:'Nhện con',
 Awrg:'Địa chấn',Awrh:'Địa chấn',Awrs:'Địa chấn',T00N:'Bắn tỉa',T00L:'Nhảy kích',Amfl:'Phản phép',
 Adef:'Phòng thủ',Acan:'Ăn xác',Acn2:'Ăn xác',Aap1:'Dịch bệnh',Apts:'Ném dịch bệnh',
 Aimp:'Xuyên phá',Aliq:'Lửa lỏng',Acor:'Hơi thở ăn mòn',Abof:'Đạn lửa',Asds:'Phát nổ',Apiv:'Tàng hình',
 ACmi:'Miễn phép',ACm3:'Miễn phép',AImx:'Miễn phép',Amim:'Miễn phép',ACsk:'Kháng hiệu ứng',ACrk:'Kháng hiệu ứng'
}
function art(s,u,v,k,api,passive=false){
  const element=/^(ACbf|Afra|ACcw)$/.test(k)?'ice':/^(ANin|ANpi|ANrf|ACrf|ACsa|Absk|ACbf|Acor|Aliq)$/.test(k)?'fire':
    /^(AChv|ACif|Ahea|Anh1|Arpl|AEtq|ACwe|Adis|ACdm|Adsm)$/.test(k)?'holy':/^(A044|ACfl|ACtb|ACcb|T00N|T00L|ACtc|ACbh)$/.test(k)?'lightning':
    /^(Awrs|Awrh|Awrg|ACpv|ACdv|ACc2|ACcv)$/.test(k)?'earth':'nature'
  api.emit('skill',v,labels39[k]||k,u,{team:u.team,source:u.id,target:v.id,skillId:k,element,
    passive,skill:spells[k].area?'aoe':'bolt',radius:spells[k].area})
}
function spend(s,u,k){
  const d=spells[k]
  u.mp=round(u.mp-d.cost)
  if(d.cd)(u.ready39??={})[k]=round(s.time+d.cd)
  u.last39=k
}
function legal(s,u,v,d,positive=false){
  if(invalid(s,v)||positive!==(u.team===v.team))return false
  const t=d.targets
  if(v.dummy||v.vendor||v.scout30&&t.includes('organic'))return false
  if(building(v))return t.includes('structure')&&!(v.magicUntil>s.time)
  if(t.includes('nonhero')&&hero(v)||t.includes('organic')&&v.mechanical)return false
  if(t.includes('player')&&(u.owner||0)!==(v.owner||0))return false
  if(t!=='_'&&!t.includes(v.flying&&!(v.net39>s.time)?'air':'ground'))return false
  return !(v.magicUntil>s.time)||d.engine==='Aens'
}
function foe(s,u,v,d){
  return legal(s,u,v,d)&&!concealed36(s,u.team,v)&&(!s.fog||seenBy(s,u.team,v))
}
function closest(u,arr){
  return arr.sort((a,b)=>dist(u,a)-dist(u,b)||a.id-b.id)[0]
}
const healing=['AChv','Arpl','Anh1','Ahea']
const cures=['Adis','ACdm','ACde','Adsm']
const good=['inner39','blood39','Absk']
const bad=['ACff','ACcr','ANht','ACcs']
function dispellable(s,u,v){
  return u.team===v.team?v.slow>0||v.root>0||bad.some(k=>timed(s,v,k)):
    v.spawn39||v.owner&&!v.hired||good.some(k=>timed(s,v,k))||v.buff>0
}
function choose(s,u,k,lock){
  const d=spells[k],r=d.range||d.area||u.acquisition||600
  const candidates=lock==null?s.units:s.units.filter(t=>t.id===lock)
  if(healing.includes(k)||k==='AEtq'){
    const targets=(k==='AEtq'?s.units:candidates).filter(v=>v.hp<v.maxHp&&near(u,v,k==='Arpl'?d.area:r)&&legal(s,u,v,d,true))
    if(k==='AEtq')return targets.some(v=>v.hp<v.maxHp*.7)||targets.length>=2?u:null
    return targets.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.id-b.id)[0]
  }
  if(cures.includes(k))return closest(u,candidates.filter(v=>near(u,v,r)&&!building(v)&&!invalid(s,v)&&dispellable(s,u,v)&&
    (v.team===u.team||foe(s,u,v,d))))
  if(['ACif','Ainf','ACbl','ACbb','Ablo'].includes(k)){
    const key=d.engine==='Ainf'?'inner39':'blood39'
    if(!s.units.some(v=>v.team!==u.team&&near(u,v,900)&&!invalid(s,v)&&!concealed36(s,u.team,v)&&seenBy(s,u.team,v)))return
    return candidates.filter(v=>near(u,v,r)&&legal(s,u,v,d,true)&&!timed(s,v,key))
      .sort((a,b)=>b.damage-a.damage||a.id-b.id)[0]
  }
  if(k==='ACdv'&&u.full39!=null)return
  if(k==='AEfn'||k==='Absk'||k==='ACwe'||k==='Amfl'){
    if(!s.units.some(v=>v.team!==u.team&&near(u,v,k==='ACwe'?800:k==='Amfl'?d.area:r)&&!invalid(s,v)&&
        (k!=='Amfl'||v.maxMp>0)&&!concealed36(s,u.team,v)&&seenBy(s,u.team,v)))return
    if(k==='AEfn')return treeCluster(s,u,d)[0]
    return u
  }
  return closest(u,candidates.filter(v=>near(u,v,r)&&foe(s,u,v,d)&&
    !(k==='ACdv'&&(troops39[v.mapCode]?.level??v.level??1)>d.A)&&
    !(k==='ANdo'&&v.doom39)&&!(k==='ACen'&&v.root>0)&&
    !timed(s,v,k)&&!(d.engine==='Aslo'&&v.slow>0)))
}
function treeCluster(s,u,d){
  const trees=[]
  for(let i=0;i<groves.length;i++){
    const [x,y]=groves[i]
    if(!s.trees39?.[i]&&near(u,{x,y},d.range))trees.push({i,x,y})
  }
  const a=closest(u,trees)
  return a?trees.filter(b=>near(a,b,d.area)).slice(0,d.A):[]
}
function source(u){
  return {id:u.id,code:u.code,kind:'creep',owner:u.owner,team:u.team,x:u.x,y:u.y}
}
function dot(s,u,v,k,n,seconds,period=1){
  if(!n||v.hp<=0||seconds<period)return
  const dots=v.dots39??={}
  const old=dots[k]
  dots[k]={src:source(u),n,period,at:old?.at??round(s.time+period),end:round(s.time+seconds)}
}
function summon(s,u,code,p,seconds,api,index=0){
  const t=troops39[code]
  if(!t?.stats)return
  const [hp,base,dice,sides,range,speed,armor,cooldown,attackType,armorType,hpRegen]=t.stats
  const model={ninf:'n00U',nspd:'nnws',nsel:'ntrv',efon:'nrel',nba2:'n01Z'}[code]
  const point=api.snap(p.x+(index%2?55:-55),p.y+35)||api.snap(p.x,p.y)||u
  const a=api.create('creep',u.team,model,point,u.lane??1,hp,base+dice*(sides+1)/2,range,speed,armor)
  Object.assign(a,{mapCode:code,spawn39:true,owner:u.owner||u.id,level:t.level,mode:u.mode==='lane'?'lane':'guard',
    waypoint:u.waypoint??1,marchTeam:u.marchTeam??(u.team===2?0:u.team),dice,sides,cooldown,attackType,armorType,hpRegen})
  if(seconds)a.expires=round(s.time+seconds)
  initTroop39(s,a)
}
function chain(s,u,v,k,api){
  const d=spells[k],used=new Set(),heal=k==='AChv'
  for(let i=0;v&&i<d.B;i++){
    used.add(v.id)
    const n=d.A*(1-d.C)**i
    if(heal)api.heal(u,v,n)
    else api.damage(u,v,n)
    if(i+1>=d.B)break
    const prev=v
    v=closest(prev,s.units.filter(t=>!used.has(t.id)&&near(prev,t,d.area)&&
      (heal?t.hp<t.maxHp&&legal(s,u,t,d,true):foe(s,u,t,d))))
    if(v)api.emit('shot',v,'',prev,{team:u.team,source:u.id,target:v.id,element:heal?'holy':'lightning'})
  }
}
function wave(s,u,v,d,api){
  const len=Math.hypot(v.x-u.x,v.y-u.y)||1,dx=(v.x-u.x)/len,dy=(v.y-u.y)/len
  let budget=d.B
  for(const t of s.units.filter(t=>legal(s,u,t,d)).sort((a,b)=>dist(u,a)-dist(u,b)||a.id-b.id)){
    const x=t.x-u.x,y=t.y-u.y,z=x*dx+y*dy
    if(z<0||z>d.C||Math.abs(x*dy-y*dx)>d.area+(d.D-d.area)*z/d.C)continue
    api.damage(u,t,Math.min(budget,d.A))
    if(d.engine==='ACbf'&&t.hp>0)dot(s,u,t,'ACbf',d.E,duration(d,t))
    if((budget-=d.A)<=0)break
  }
}
function purge(s,u,v,k,api){
  const d=spells[k]
  let count=0
  for(const t of s.units.slice()){
    if(invalid(s,t)||building(t)||!(d.area?near(v,t,d.area):t===v)||!dispellable(s,u,t))continue
    count++
    if(t.team===u.team){
      cleanSlow25(s,t)
      if(t.root>0)t.root=0
      clearHarm39(t)
    }else{
      removeMods39(t,good)
      t.buff=0
      if(t.spawn39||t.owner&&!t.hired)api.damage(u,t,k==='ACde'?d.E:d.B)
    }
  }
  if(k==='ACde'&&count){
    api.heal(u,u,d.A*count)
    u.mp=Math.min(u.maxMp,u.mp+d.B*count)
  }
}
function bind(s,u,v,k,d,sec,api){
  v.root=Math.max(v.root||0,sec)
  if(k==='ACen'){v.net39=round(s.time+sec);return}
  v.bind39=round(s.time+sec)
  cancelAttack(v)
  api.damage(u,v,d.A)
  dot(s,u,v,k,d.A,sec-1)
}
function swallow(s,u,v){
  cancelAttack(v)
  u.full39=v.id
  delete v.order39
  delete v.channel39
  v.target=0
  const index=s.units.indexOf(v)
  if(index<0)return
  // Keep the victim out of all attack, aura, fog and targeting loops.
  s.units.splice(index,1)
  ;(s.gulps39??=[]).push({host:u.id,victim:v,at:round(s.time+1),src:source(u)})
}
// A cast is a pending order until its animation reaches Castpoint.
// Recheck visibility, range, mana, buffs and target life on release.
function prepare(s,u,k,v,api){
  const point=troops39[u.mapCode].castPoint
  if(!point)return discharge(s,u,k,v,api)
  u.order39={k,at:round(s.time+point)}
  if(v.id!=null)u.order39.target=v.id
  if(v.i!=null)u.order39.tree=v.i
  u.anim='spell'
  u.animUntil=u.order39.at
  if(u!==v)u.facing=Math.atan2(v.y-u.y,v.x-u.x)
  cancelAttack(u)
}
function release(s,u,api){
  const {k,target,tree,at}=u.order39
  if(muted(s,u)||u.bind39>s.time||u.mode==='stop'||!ready(s,u,k)){
    delete u.order39
    u.anim='stand'
    return
  }
  if(at>s.time)return
  delete u.order39
  const v=choose(s,u,k,target)
  if(!v||v.id!==target||v.i!==tree){
    u.anim='stand'
    return
  }
  discharge(s,u,k,v,api)
  if(k==='Amfl')s.flare39=true
}
function wagon(s,u,api){
  const d=spells.Sch2
  const load=u.bodies39??=[]
  if(unlocked39(u,'Aexh')){
    u.exhume39??=s.time+spells.Aexh.duration
    if(s.time>=u.exhume39){
      u.exhume39=round(s.time+spells.Aexh.duration)
      if(load.length<Math.min(d.A,spells.Aexh.A))load.push({code:'ugho',team:u.team,organic39:true,
        damage:12,range:90,speed:270,armor:0,hp:340})
    }
  }
  const eater=s.units.find(v=>v.team===u.team&&v.hp>0&&v.hp<v.maxHp&&!v.channel39&&near(u,v,spells.Acan.range)&&
    (has(v,'Acan')&&unlocked39(v,'Acan')||has(v,'Acn2')&&unlocked39(v,'Acn2')))
  if(load.length&&eater){
    dropBodies(s,u,api,1)
    return
  }
  if(!s.corpses30||load.length>=d.A||u.cargoAt39>s.time)return
  const corpse=closest(u,s.corpses30.filter(p=>p.until>s.time&&p.organic39!==false&&near(u,p,spells.Amel.range)))
  if(!corpse||eater)return
  load.push(corpse)
  s.corpses30.splice(s.corpses30.indexOf(corpse),1)
  u.cargoAt39=round(s.time+d.duration)
  art(s,u,u,'Amel',api)
}
function dropBodies(s,u,api,count){
  if(!u.bodies39?.length)return
  for(const p of u.bodies39.splice(0,count)){
    ;(s.corpses30??=[]).push({...p,x:u.x,y:u.y,until:round(s.time+30)})
  }
  u.cargoAt39=s.time+3
  art(s,u,u,'Amed',api)
}
function meal(s,u,k,api){
  if(!s.corpses30?.length||u.hp>=u.maxHp||u.channel39||!unlocked39(u,k)||!ready(s,u,k))return false
  const d=spells[k]
  const v=closest(u,s.corpses30.filter(t=>t.until>s.time&&t.organic39!==false&&!t.mechanical&&near(u,t,d.range)))
  if(!v)return false
  s.corpses30.splice(s.corpses30.indexOf(v),1)
  spend(s,u,k)
  art(s,u,u,k,api)
  u.channel39={k,at:round(s.time+1),end:round(s.time+d.duration),remaining:d.B}
  u.anim='spell';u.animUntil=u.channel39.end
  return true
}
export {unload as unload39}
export function cargoSize44(u){
  return troops39[u.troop39||u.mapCode||u.code]?.cargo??1
}
function unload(s,carrier,p,api){
  const passengers=carrier.cargo39||[]
  for(const [i,v] of passengers.entries()){
    if(v.expires<=s.time)continue
    const at=api.snap(p.x+(i%2?1:-1)*(45+i*14),p.y+30)||api.snap(p.x,p.y)||{x:v.x,y:v.y}
    v.x=at.x;v.y=at.y
    if(v.mode==='lane'&&v.lane!==carrier.lane){
      // The middle road is shorter. Never copy a side-road index onto it.
      v.mode='stop'
      api.advance(v,v.lane)
    }else if(v.mode==='lane')v.waypoint=carrier.waypoint??v.waypoint
    delete v.route
    if(carrier.hp<=0){
      v.hp=Math.max(1,v.hp*(1-spells.Achd.A/100))
      stun25(s,v,'Achd',carrier,duration(spells.Achd,v))
    }
    s.units.push(v)
  }
  delete carrier.cargo39
  if(passengers.length)art(s,carrier,carrier,'Adro',api)
}
// Pick up friendly lane troops at the start of a march. Drop them beside
// the first visible contact. Heroes and player-controlled units stay outside.
function transport(s,u,api){
  const d=spells.Sch3
  if(u.unload39>s.time)return
  if(u.cargo39?.length){
    if(u.drop39<=s.time||s.units.some(v=>v.team!==u.team&&!invalid(s,v)&&near(u,v,550)&&seenBy(s,u.team,v))){
      unload(s,u,u,api)
      u.unload39=s.time+8
    }
    return
  }
  if(s.units.some(v=>v.team!==u.team&&!invalid(s,v)&&near(u,v,700)&&seenBy(s,u.team,v)))return
  let space=d.A
  for(const v of s.units.slice()){
    const cost=troops39[v.troop39]?.cargo
    if(!cost||cost>space||v.team!==u.team||v.owner||v.mode!=='lane'||v.lane!==u.lane||v.hp<=0||
      v.flying||v.judge||v.boss||hero(v)||v.channel39||v.full39||v.sapper30||v.doom39||v.dots39||!near(u,v,spells.Aloa.range))continue
    cancelAttack(v)
    v.target=0
    delete v.order39
    s.units.splice(s.units.indexOf(v),1)
    ;(u.cargo39??=[]).push(v)
    space-=cost
  }
  if(u.cargo39?.length){
    u.drop39=s.time+8
    art(s,u,u,'Aloa',api)
  }
}
export function detonate39(s,u,api){
  const d=spells.Asds
  if(muted(s,u)||u.mode==='stop'||!ready(s,u,'Asds'))return false
  const victims=s.units.filter(v=>!invalid(s,v)&&v.team!==u.team&&!v.flying&&near(u,v,d.A))
  if(!victims.some(v=>near(u,v,building(v)?190:90)&&!concealed36(s,u.team,v)))return false
  spend(s,u,'Asds')
  api.emit('skill',u,labels39.Asds,u,{source:u.id,skillId:'Asds',element:'fire',radius:d.A})
  for(const v of victims)api.damage(u,v,d.B*(building(v)?d.E:1))
  u.hp=0
  u.removeAt=s.time+.3
  u.anim='death'
  onDeath39(s,u,api)
  return true
}
function artillery(s,u,v,amount,api){
  const [length,radius,loss]=troops39[u.mapCode].spill
  const distance=Math.sqrt(dist(u,v))||1
  const dx=(v.x-u.x)/distance,dy=(v.y-u.y)/distance
  for(const t of s.units.slice()){
    if(t===v||invalid(s,t)||t.flying||u.team===t.team||building(t))continue
    const forward=(t.x-v.x)*dx+(t.y-v.y)*dy
    // A zero spill distance in Custom_V1 does not extend the impact point.
    const z=Math.max(0,Math.min(length,forward))
    if(near(t,{x:v.x+z*dx,y:v.y+z*dy},radius))api.physical(u,t,amount*(1-loss))
  }
}
function plague(s,u,p){
  const d=spells.Aap1
  for(const t of s.units){
    if(t.undead||!legal(s,u,t,d)||!near(p,t,d.area))continue
    dot(s,u,t,'Aap1',d.B,d.A)
  }
}
function clearHarm39(v){
  removeMods39(v,bad)
  if(v.dots39)for(const k of ['AEer','A042','ACss','ACvs','Aspo','A095'])delete v.dots39[k]
  delete v.bind39
  delete v.net39
}
export {clearHarm39}
function discharge(s,u,k,v,api){
  const d=spells[k],sec=duration(d,v)
  spend(s,u,k)
  cancelAttack(u)
  u.anim='spell'
  u.animUntil=round(s.time+troops39[u.mapCode].backswing)
  u.castAt=u.animUntil
  if(u!==v)u.facing=Math.atan2(v.y-u.y,v.x-u.x)
  if(u.fade39){u.cloakUntil=0;u.fade39=s.time+spells.Apiv.duration}
  art(s,u,['AOws','ACtc','ANht'].includes(d.engine)?u:v,k,api)
  if(cures.includes(k))purge(s,u,v,k,api)
  else switch(d.engine){
    case 'Ahea':case 'Anhe':api.heal(u,v,d.A);break
    case 'Arpl':{
      const allies=s.units.filter(t=>t.hp<t.maxHp&&near(u,t,d.area)&&legal(s,u,t,d,true))
      allies.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.id-b.id)
      for(const t of allies.slice(0,d.E))api.heal(u,t,d.A)
      break
    }
    case 'AOhw':case 'AOcl':chain(s,u,v,k,api);break
    case 'Ainf':put25(s,v,'inner39',u,sec,{power:d.A,armor:d.B});break
    case 'Ablo':put25(s,v,'blood39',u,sec,{rate:d.A,speed:d.B});break
    case 'Absk':put25(s,u,k,u,d.duration,{rate:d.B,speed:d.A,taken:d.C});break
    case 'Afae':put25(s,v,k,u,sec,{armor:-d.A,reveal39:1});break
    case 'Acri':slow25(s,v,k,u,sec,d.A,d.B);put25(s,v,k,u,sec,{penalty:d.C});break
    case 'Acrs':put25(s,v,k,u,sec,{miss39:d.A});break
    case 'Aslo':slow25(s,v,k,u,sec,d.A,d.B);break
    case 'Aens':case 'AEer':bind(s,u,v,k,d,sec,api);break
    case 'ACtb':case 'AHtb':case 'ANfb':
      api.damage(u,v,d.A)
      if(!building(v))stun25(s,v,k,u,sec)
      break
    case 'AEsh':
      api.damage(u,v,d.E)
      slow25(s,v,k,u,sec,d.B,d.C)
      dot(s,u,v,k,d.A,sec,d.cast)
      break
    case 'AUcs':case 'ACbf':wave(s,u,v,d,api);break
    case 'ANfl':{
      const targets=s.units.filter(t=>near(v,t,d.D)&&near(u,t,d.C)&&foe(s,u,t,d))
      targets.sort((a,b)=>dist(v,a)-dist(v,b)||a.id-b.id)
      for(const t of targets.slice(0,d.B)){
        api.emit('shot',t,'',u,{element:'lightning',source:u.id,target:t.id,team:u.team})
        api.damage(u,t,d.A)
      }
      break
    }
    case 'AOws':case 'ACtc':case 'ANht':case 'ANin':{
      const p=k==='ANin'?v:u
      for(const t of s.units.slice()){
        if(!near(p,t,d.area)||!legal(s,u,t,d))continue
        const time=duration(d,t)
        if(k==='ANht'){put25(s,t,k,u,time,{penalty:d.A});continue}
        api.damage(u,t,d.A)
        if(k==='ACtc')slow25(s,t,k,u,time,d.C,d.D)
        else if(!building(t))stun25(s,t,k,u,time)
      }
      if(k==='ANin')summon(s,u,d.unit,p,d.B,api)
      break
    }
    case 'ACdv':swallow(s,u,v);break
    case 'AHwe':summon(s,u,d.unit,u,d.duration,api);break
    case 'AEfn':
      for(const tree of treeCluster(s,u,d)){
        (s.trees39??={})[tree.i]=true
        summon(s,u,d.unit,tree,d.duration,api)
      }
      break
    case 'ANdo':
      v.doom39={...source(u),lane:u.lane,mode:u.mode,waypoint:u.waypoint,marchTeam:u.marchTeam}
      dot(s,u,v,k,d.A,1e8,d.B)
      break
    case 'AEtq':case 'ANrf':case 'Amfl':
      u.channel39={k,x:v.x,y:v.y,at:round(s.time+(k==='AEtq'?d.B:d.cast)),left:k==='AEtq'?Math.floor(d.duration/d.B):d.A,
        end:round(s.time+d.duration)}
      break
    default:throw Error('Missing creep spell '+k)
  }
  manaFlare39(s,u,d.cost,api)
}
export function manaFlare39(s,u,cost,api){
  if(!cost||!s.flare39)return
  const d=spells.Amfl
  for(const t of s.units){
    if(t.channel39?.k!=='Amfl'||t.hp<=0||t.team===u.team||muted(s,t)||!near(t,u,d.area)||t.flareAt39>s.time)continue
    t.flareAt39=s.time+d.F
    api.damage(t,u,Math.min(hero(u)?d.D:d.C,cost*(hero(u)?d.B:d.A)))
  }
}
function channel(s,u,api){
  const q=u.channel39,d=spells[q.k]
  if(muted(s,u)||u.mode==='stop'||u.bind39>s.time){delete u.channel39;return}
  if(d.engine==='Acan'){
    if(s.time>q.end||u.hp>=u.maxHp||!q.remaining){delete u.channel39;return}
    if(s.time>=q.at){
      q.at=round(q.at+1)
      q.remaining-=api.heal(u,u,Math.min(d.A,q.remaining))
    }
    return
  }
  if(q.k==='Amfl'){
    if(s.time>=q.end)delete u.channel39
    return
  }
  if(s.time<q.at)return
  const heal=q.k==='AEtq'
  const targets=s.units.filter(v=>near(heal?u:q,v,d.area)&&legal(s,u,v,d,heal))
  for(const v of targets){
    if(heal)api.heal(u,v,d.A)
    else{
      api.damage(u,v,Math.min(d.B,d.F?d.F/targets.length:d.B))
      if(d.E)dot(s,u,v,q.k,d.E,d.duration)
    }
  }
  q.at=round(q.at+(heal?d.B:d.cast))
  if(--q.left<=0)delete u.channel39
}
function pulse(s,u,api){
  for(const k of profiles[u.mapCode].pulse){
    if(!unlocked39(u,k))continue
    const d=spells[k]
    for(const v of s.units){
      if(!near(u,v,d.area))continue
      if(k==='ANpi'||k==='A023'||k==='Aap1'){
        if(!legal(s,u,v,d))continue
        if(k!=='Aap1')api.damage(u,v,d.A)
        else if(!v.undead)dot(s,u,v,k,d.B,d.A)
      }else if(!building(v)&&u.team===v.team&&v.hp>0){
        if(k==='ACba'){
          if(v.maxMp>0)put25(s,v,'brilliance',u,1.1,{brilliance:d.A})
        }else put25(s,v,k==='ACav'?'devotion':'thorns',u,1.1,k==='ACav'?{armor:d.A}:{reflect:d.A})
      }
    }
  }
}
export function judgeCast39(s,u,api){
  initTroop39(s,u)
  if(muted(s,u)||s.time<u.powerAt||u.castAt>s.time)return
  for(const k of ['Awrg','A044','A042']){
    if(!ready(s,u,k))continue
    const v=choose(s,u,k)
    if(!v)continue
    discharge(s,u,k,v,api)
    u.powerAt=s.time+1
    return
  }
}
// Run before building the initiative list so swallowed or summoned units
// cannot shift its indices mid-turn. A resumed game restores plain JSON.
export function troopTick39(s,api){
  if(s.gulps39?.length){
    s.gulps39=s.gulps39.filter(g=>{
      const u=s.units.find(v=>v.id===g.host&&v.hp>0),v=g.victim
      if(v.expires<=s.time){if(u)delete u.full39;return false}
      if(!u){
        Object.assign(v,api.snap(g.src.x,g.src.y)||{x:g.src.x,y:g.src.y})
        s.units.push(v)
        return false
      }
      g.src.x=u.x;g.src.y=u.y
      if(s.time>=g.at){
        g.at=round(g.at+1)
        api.digest(u,v,spells.Advc.B)
        if(v.hp<=0){delete u.full39;return false}
      }
      return true
    })
  }
  if(s.fires39?.length)s.fires39=s.fires39.filter(p=>{
    const d=spells.Abof
    if(p.at>s.time)return true
    for(const v of s.units.slice())if(legal(s,p.src,v,d)&&near(p,v,d.area))api.damage(p.src,v,d.C)
    p.at=round(p.at+d.B)
    return --p.left>0
  })
  if(s.clouds39?.length)s.clouds39=s.clouds39.filter(p=>{
    if(p.end<=s.time)return false
    if(p.at<=s.time){plague(s,p.src,p);p.at=round(s.time+1)}
    return true
  })
  const actors=s.units.slice()
  s.flare39=false
  for(const u of actors){
    if(u.hp<=0)continue
    if(u.dots39){
      // Stop processing as soon as a tick kills the target.
      for(const [k,e] of Object.entries(u.dots39)){
        if(u.hp<=0)break
        if(s.time>=e.at&&e.at<=e.end){
          e.at=round(e.at+e.period)
          api.damage(e.src,u,e.n)
        }
        if(e.at>e.end&&u.dots39)delete u.dots39[k]
      }
      if(u.dots39&&!Object.keys(u.dots39).length)delete u.dots39
    }
    if(u.hp<=0||u.kind!=='creep'||u.commander)continue
    if(!u.troop39||u.mapCode!==u.troop39)initTroop39(s,u)
    if(!u.troop39)continue
    const profile=profiles[u.mapCode]
    if(u.cargo39?.length&&u.expires<=s.time+.05)unload(s,u,u,api)
    const night=night45(s)
    const sight=troops39[u.mapCode].vision
    if(sight)u.sight39=sight[night&&!(has(u,'Ault')&&unlocked39(u,'Ault'))?1:0]
    if(has(u,'Ashm')){
      if(night&&!u.target&&!u.route?.length&&u.anim==='stand'){
        u.hideAt39??=s.time+spells.Ashm.A
        if(u.hideAt39<=s.time)u.cloakUntil=s.time+.15
      }else delete u.hideAt39
    }
    if(u.fade39<=s.time&&!(u.cloakUntil>s.time))u.cloakUntil=1e9
    if(u.stopUntil41>s.time)continue
    if(u.channel39){
      channel(s,u,api)
      if(u.channel39?.k==='Amfl')s.flare39=true
    }
    if(profile.pulse.length&&!(u.pulse39>s.time)){
      u.pulse39=round(s.time+1)
      pulse(s,u,api)
    }
    if(has(u,'Apxf')&&!(u.phoenix42>s.time)&&!muted(s,u)){
      const d=spells.Apxf
      u.phoenix42=round(s.time+d.cd)
      const v=closest(u,s.units.filter(v=>near(u,v,d.area)&&!v.dots39?.Apxf&&foe(s,u,v,d)))
      if(v){
        api.emit('shot',v,'',u,{source:u.id,target:v.id,team:u.team,element:'fire',skillId:'Apxf'})
        api.damage(u,v,d.A)
        if(v.hp>0)dot(s,u,v,'Apxf',d.B,duration(d,v))
      }
    }
  }
  for(const u of actors){
    if(!u.troop39||u.hp<=0||u.judge||u.stopUntil41>s.time)continue
    if(u.order39){
      if(s.units.includes(u))release(s,u,api)
      continue
    }
    if(u.bind39>s.time||u.mode==='stop'||u.channel39||u.castAt>s.time||u.think39>s.time||u.windup||muted(s,u))continue
    const list=profiles[u.mapCode].active
    if(!list.length&&!u.scout30&&!has(u,'Sch2')&&!has(u,'Acan')&&!has(u,'Acn2')&&!has(u,'Adef'))continue
    if(!s.units.includes(u))continue
    u.think39=round(s.time+.2)
    if(u.scout30){if(u.mode==='lane')transport(s,u,api);continue}
    if(u.owner&&(u.mode==='move'||u.mode==='load'))continue
    if(has(u,'Sch2'))wagon(s,u,api)
    if(has(u,'Adef')&&unlocked39(u,'Adef')){
      const defend=s.units.some(t=>t.team!==u.team&&t.hp>0&&t.attackType==='pierce'&&near(u,t,t.range+50)&&!concealed36(s,u.team,t))
      if(defend&&!u.defending39)art(s,u,u,'Adef',api)
      u.defending39=defend
      if(defend)put25(s,u,'Adef',u,.3,{speed:-spells.Adef.C})
    }
    if((has(u,'Acan')||has(u,'Acn2'))&&meal(s,u,has(u,'Acan')?'Acan':'Acn2',api))continue
    for(const k of list){
      if(!unlocked39(u,k)||!ready(s,u,k))continue
      const v=choose(s,u,k)
      if(!v)continue
      prepare(s,u,k,v,api)
      if(k==='Amfl'&&u.channel39)s.flare39=true
      break
    }
  }
}
export function onDeath39(s,u,api){
  delete u.order39
  if(u.cargo39?.length)unload(s,u,u,api)
  if(u.bodies39?.length)dropBodies(s,u,api,u.bodies39.length)
  if(u.doom39)summon(s,u.doom39,spells.ANdo.unit,u,spells.ANdo.C,api)
  if(has(u,'Assp')){
    const d=spells.Assp
    for(let i=0;i<d.A;i++)summon(s,u,d.B,u,0,api,i)
    art(s,u,u,'Assp',api,true)
  }
  delete u.doom39
  delete u.bind39
  delete u.dots39
  delete u.channel39
}
// Commit mana on projectile release. Carry the chosen arrow with its own
// projectile, including after the caster dies or leaves the simulation.
export function arrow39(s,u,v){
  if(!u.troop39)return
  if(u.fade39){u.cloakUntil=0;u.fade39=s.time+spells.Apiv.duration}
  if(muted(s,u))return
  for(const k of ['ACcw','ACsa'])if(has(u,k)&&ready(s,u,k)&&legal(s,u,v,spells[k])){
    spend(s,u,k)
    return k
  }
}
export function defend39(s,u,v,api){
  if(u.fx25?.miss39&&api.proc(u,u.fx25.miss39*100))return true
  if(has(v,'ACev')&&api.proc(v,spells.ACev.A*100)){
    art(s,v,v,'ACev',api,true)
    return true
  }
  return false
}
export function power39(s,u,v,n,arrow,api){
  if(has(u,'AIob'))n+=spells.AIob.A
  if(arrow==='ACsa'&&legal(s,u,v,spells[arrow]))n+=spells[arrow].A
  if(v.defending39&&u.attackType==='pierce')n*=spells.Adef.A
  if(!u.troop39)return n
  // Critical strikes apply to ground targets.
  if(has(u,'ACct')&&!v.flying&&!building(v)&&api.proc(u,spells.ACct.A)){
    n*=spells.ACct.B
    art(s,u,v,'ACct',api,true)
  }
  return n
}
export function hit39(s,u,v,amount,dealt,arrow,api){
  if(!dealt)return
  if(arrow){
    art(s,u,v,arrow,api,true)
    const d=spells[arrow]
    if(arrow==='ACcw'&&legal(s,u,v,d))slow25(s,v,arrow,u,duration(d,v),d.A,d.B)
  }
  if(has(v,'ANt2')&&!building(u)&&u.range<=300&&u.hp>0)api.damage(v,u,dealt*spells.ANt2.A)
  if(!u.troop39)return
  if(summonUnits42[u.mapCode]?.splash)splash42(s,u,v,amount,api)
  for(const k of profiles[u.mapCode].list){
    const d=spells[k]
    if(!unlocked39(u,k))continue
    if(k==='Alit'){
      api.emit('shot',v,'',u,{source:u.id,target:v.id,team:u.team,element:'lightning',skillId:k})
    }else if(k==='A03S'&&!(u.multi42>s.time)){
      u.multi42=round(s.time+d.cd)
      const victims=s.units.filter(t=>t!==v&&near(u,t,d.area)&&foe(s,u,t,d)).sort((a,b)=>dist(u,a)-dist(u,b))
      for(const t of victims.slice(0,d.C-1)){
        api.emit('shot',t,'',u,{source:u.id,target:t.id,team:u.team,element:'magic',skillId:k})
        api.physical(u,t,amount)
      }
    }else if(k==='Abof'){
      if(!ready(s,u,k))continue
      spend(s,u,k)
      ;(s.fires39??=[]).push({x:v.x,y:v.y,at:round(s.time+d.B),left:d.A,src:source(u)})
      art(s,u,v,k,api,true)
    }else if(k==='Aimp')artillery(s,u,v,amount,api)
    else if(k==='Apts'){
      ;(s.clouds39??=[]).push({x:v.x,y:v.y,end:s.time+d.duration,at:s.time,src:source(u)})
    }else if(k==='ACpv'||k==='A097'||k==='ACce'||k==='ANca'){
      const crush=k==='ACpv'||k==='A097'
      if(crush&&!api.proc(u,d.A))continue
      if(crush)art(s,u,v,k,api,true)
      for(const t of s.units.slice()){
        if(t.hp<=0||t.team===u.team||building(t)||t.flying||!near(v,t,crush?d.D:d.area)||!crush&&t===v)continue
        api.physical(u,t,crush?(near(v,t,d.C)?d.B:d.B*.5):amount*d.A)
      }
    }else if(k==='Acor'||k==='Aliq'){
      if(building(v)){
        dot(s,u,v,k,d.A,d.duration)
        if(k==='Aliq')put25(s,v,k,u,d.duration,{rate:-d.C})
      }
    }else if((k==='ACbh'||k==='ANbh')&&legal(s,u,v,d)&&api.proc(u,d.A)){
      api.damage(u,v,d.C)
      stun25(s,v,k,u,duration(d,v))
      art(s,u,v,k,api,true)
    }else if(k==='AIob'&&legal(s,u,v,d))slow25(s,v,k,u,duration(d,v),.4,.25)
    else if(['Afra','ACvs','Aspo','A095'].includes(k)&&legal(s,u,v,d)){
      const sec=duration(d,v)
      if(k==='Afra')slow25(s,v,k,u,sec,.4,.25)
      else{
        dot(s,u,v,k,d.A,sec)
        if(d.B)slow25(s,v,k,u,sec,d.B,d.C)
      }
    }
  }
}
