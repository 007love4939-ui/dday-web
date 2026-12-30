import { spells } from './abilityData.js'
import { put25 } from './status25.js'

// JDay199b's Units/AbilityData.slk provides the inherited fields. The sparse
// war3map.w3a overrides in spells take precedence, including explicit zeroes.
const num=n=>String(n).replace('.',',')
const pct=n=>Math.round(Math.abs(n)*100)+'%'
const firePower=.15, fireDuration=20 // map.j, dummy o00N casts A08X (ACif)
const lightChance=r=>2*r
const serenityChance=r=>3*r
const serenityHeal=r=>20*r
const enemy=new Set(['A08M','A08T','A065','TSPA'])
const machines=new Set(['ebal','n00H','u00H','u00I','umtw','ndrz'])
const organic=u=>!u.mechanical&&!u.form?.mech&&!machines.has(u.mapCode||u.code)
const ranks=new Map()

// Share the same resolved values between the preview and the simulation.
// A separate buff ID (White, Light, Haste, Trueshot) gets a separate group.
function resolve(id,r){
  const data=spells[id]
  const get=(k,fallback)=>data[k]?.[r-1]??fallback
  const radius=get('aare',id==='TSPA'?250:900)
  const aura=(key,values,desc,...rows)=>({
    key,values,hostile:enemy.has(id),seconds:id==='TSPA'?get('Apl1'):1.2,
    preview:{radius,desc,metrics:[...rows,['Bán kính',num(radius)]]}
  })
  switch(id){
    case 'A08M':{
      const speed=get('Oae1')
      return aura('slowAura',{speed},'Làm chậm di chuyển của kẻ địch xung quanh.',
        ['Giảm tốc chạy',pct(speed)])
    }
    case 'A08T':{
      const power=get('Cac1')
      return aura('fearAura',{power},'Giảm sát thương đánh thường của kẻ địch xung quanh.',
        ['Giảm công',pct(power)])
    }
    case 'A065':{
      const armor=get('Had1')
      return aura('darkness',{armor},'Giảm giáp của kẻ địch xung quanh.',
        ['Giảm giáp',num(-armor)])
    }
    case 'AHad':case 'A08V':{
      const armor=get('Had1')
      if(id==='AHad')return aura('devotion',{armor},'Tăng giáp cho bản thân và đồng minh xung quanh.',
        ['Thêm giáp',num(armor)])
      return aura('light',{armor,light:r},
        'Tăng giáp cho đồng minh. Khi đánh thường, mỗi đơn vị có cơ hội nhận Inner Fire tăng công trong 20 giây.',
        ['Thêm giáp',num(armor)],['Xác suất',lightChance(r)+'%'],['Công Inner Fire',pct(firePower)])
    }
    case 'A058':case 'AEar':{
      const ranged=id==='AEar'
      const power=ranged?get('Ear1',r/10):get('Cac1',.1)
      return aura(ranged?'trueshot':'command',{power},ranged?
        'Tăng sát thương đánh thường cho đồng minh đánh xa.':
        'Tăng sát thương đánh thường cho đồng minh cận chiến và đánh xa.',
        ['Tăng công',pct(power)])
    }
    case 'AOae':case 'A02X':{
      const speed=get('Oae1',r/10),rate=get('Oae2',r/20)
      return aura(id==='AOae'?'endurance':'hasteAura',{speed,rate},
        'Tăng tốc chạy và tốc đánh cho bản thân và đồng minh xung quanh.',
        ['Tốc chạy',pct(speed)],['Tốc đánh',pct(rate)])
    }
    case 'AUau':{
      const speed=get('Uau1',r/10),unholy=get('Uau2')
      return aura('unholy',{speed,unholy},'Tăng tốc chạy và hồi máu mỗi giây cho đồng minh.',
        ['Tốc chạy',pct(speed)],['Máu/giây',num(unholy)])
    }
    case 'AHab':{
      const brilliance=get('Hab1',.75*r)
      return aura('brilliance',{brilliance},'Hồi năng lượng mỗi giây cho bản thân và đồng minh xung quanh.',
        ['MP/giây',num(brilliance)])
    }
    case 'AUav':{
      const leech=get('Uav1',.15)
      return aura('vampiric',{leech},'Đồng minh cận chiến hút máu khi đánh thường trúng kẻ địch.',
        ['Hút máu',pct(leech)])
    }
    case 'A03T':case 'AEah':{
      const reflect=get('Eah1',r===1?.1:.3)
      return aura(id==='A03T'?'whiteAura':'thorns',{reflect},
        'Đồng minh phản lại một phần sát thương từ đòn đánh cận chiến.',
        ['Phản đòn',pct(reflect)])
    }
    case 'TSPA':{
      const plague=get('Apl2')
      // Apl1 = Aura Duration, Apl2 = Damage per Second. Apl3 concerns
      // a spawned plague ward, not the duration of the infection.
      return aura('plague',{plague},'Lây bệnh cho sinh vật địch trên mặt đất. Bệnh gây sát thương mỗi giây.',
        ['ST/giây',num(plague)],['Thời gian',num(get('Apl1'))+' s'])
    }
    case 'A07Q':
      return aura('serenity',{serenity:r},'Đồng minh có cơ hội hồi máu khi bị đánh thường.',
        ['Xác suất',serenityChance(r)+'%'],['Hồi máu',num(serenityHeal(r))])
  }
}

for(const id of 'A08M A08T A065 AHad A08V A058 AEar AOae A02X AUau AHab AUav A03T AEah TSPA A07Q'.split(' ')){
  ranks.set(id,[1,2,3,4].map(r=>resolve(id,r)))
}
export function auraData25(d,r){
  return ranks.get(d?.id)?.[r-1]?.preview??null
}

// Called by the existing one-second hero scan. A short grace interval keeps
// the effect continuous between scans even when the host step straddles 1 s.
export function auraTick25(s,h,d,r,api){
  const aura=ranks.get(d.id)?.[r-1]
  if(!aura||s.rules!=='classic'||h.hp<=0)return
  const radius=aura.preview.radius
  for(const v of s.units){
    if(v.hp<=0||v.kind==='tower'||v.kind==='base'||(v.team!==h.team)!==aura.hostile)continue
    if((v.x-h.x)**2+(v.y-h.y)**2>radius*radius)continue
    if(d.id==='AEar'&&!(v.range>300))continue
    if(d.id==='AUav'&&(v.range>300||!organic(v)))continue
    if(d.id==='AHab'&&!(v.maxMp>0))continue
    if(d.id==='TSPA'&&(v.invulnerable||!organic(v)||v.flying||(v.mapCode||v.code)==='u007'))continue
    put25(s,v,aura.key,h,aura.seconds,{...aura.values})
  }
}

function strongestSource(s,v,key){
  let id=Infinity
  for(const mod of v.mod25){
    if(mod.key===key&&mod.values[key]===v.fx25[key]&&mod.id<id)id=mod.id
  }
  return s.units.find(u=>u.id===id)
}

// Resolve after all hero scans. Equal auras pay once, independent of scan
// order. Timers live on the recipient, so plague can outlast the caster.
export function auraPulse25(s,v,api){
  const fx=v.fx25
  if(s.rules!=='classic'||v.hp<=0||!fx||!(fx.unholy||fx.brilliance||fx.plague))return
  const clocks=v.auraPulse25??={}
  for(const key of ['unholy','brilliance','plague']){
    if(!fx[key]||clocks[key]>s.time+1e-6)continue
    clocks[key]=Math.round((s.time+1)*1e6)/1e6
    if(key==='brilliance'){
      v.mp=Math.min(v.maxMp,Math.round((v.mp+fx.brilliance)*100)/100)
      continue
    }
    const caster=strongestSource(s,v,key)
    if(!caster)continue
    if(key==='unholy')api.heal(caster,v,fx.unholy)
    else api.damage(caster,v,fx.plague)
  }
}

// Trig_Light_Aura and Trig_Serenity_Aura test B010 on the attacker and
// B00P on the victim independently, including units without hero skills.
export function auraOnAttack25(s,attacker,victim,api,proc){
  if(s.rules!=='classic'||attacker.team===victim.team||victim.hp<=0)return
  const light=attacker.fx25?.light,serenity=victim.fx25?.serenity
  if(light&&attacker.hp>0&&proc(s,attacker,lightChance(light))){
    put25(s,attacker,'innerFire',attacker,fireDuration,{power:firePower})
    api.emit?.('skill',attacker,'Inner Fire',attacker,{team:attacker.team,source:attacker.id,
      target:attacker.id,skillId:'A08V',element:'holy',passive:true})
  }
  if(serenity&&proc(s,victim,serenityChance(serenity))){
    api.heal(victim,victim,serenityHeal(serenity))
  }
}
