// Classic combat effects. Only IDs, numbers and plain objects go into snapshots.
// A timed modifier keeps its own deadline, even while a stronger source masks it.
const round=x=>Math.round(x*1e6)/1e6
function summarize(u){
  const groups=new Map()
  for(const {key,values} of u.mod25){
    let max=groups.get(key)
    if(!max)groups.set(key,max={})
    for(const field in values){
      const n=values[field],old=max[field]||0
      if(Math.abs(n)>Math.abs(old)||Math.abs(n)===Math.abs(old)&&n>old)max[field]=n
    }
  }
  const total={}
  for(const best of groups.values())for(const field in best)total[field]=round((total[field]||0)+best[field])
  if(u.mod25.length)u.fx25=total
  else{delete u.mod25;delete u.fx25}
}
export function put25(s,u,key,source,seconds,values){
  if(!(u.hp>0&&seconds>0))return
  const mods=u.mod25??=[],id=source.id
  const old=mods.find(e=>e.key===key&&e.id===id)
  const until=round(s.time+seconds)
  if(old){old.values=values;old.until=until}
  else mods.push({key,id,until,values})
  summarize(u)
}
function refreshControl(s,u){
  let end=0,stun=0,move=0,attack=0,sleep=0,hex=0,lift=0,haze=0,miss=0
  for(const e of u.control25){
    if(e.until<=s.time)continue
    if(e.move!=null){
      if(e.miss!=null){haze=Math.max(haze,e.until);miss=Math.max(miss,e.miss)}
      end=Math.max(end,e.until)
      move=Math.max(move,e.move)
      attack=Math.max(attack,e.attack)
    }else if(e.key==='hex')hex=Math.max(hex,e.until)
    else{
      stun=Math.max(stun,e.until)
      if(e.key==='sleep')sleep=Math.max(sleep,e.until)
      if(e.key==='cyclone')lift=Math.max(lift,e.until)
    }
  }
  u.stun=round(Math.max(0,stun-s.time))
  u.slow=round(Math.max(0,end-s.time))
  if(u.slow>0){
    u.moveSlow=move
    u.attackSlow=attack
  }else{delete u.moveSlow;delete u.attackSlow}
  if(haze||u.haze25){
    u.hazeUntil=haze;u.missChance=round(miss)
    if(haze)u.haze25=true
    else delete u.haze25
  }
  if(u.sleepUntil||sleep)u.sleepUntil=sleep
  if(u.hexUntil||hex)u.hexUntil=hex
  if(u.liftUntil||lift)u.liftUntil=lift
  if(!u.control25.length)delete u.control25
}
function control(s,u,key,id,seconds,extra){
  if(!(u.hp>0&&seconds>0))return
  if(!u.control25){
    u.control25=[]
    // Pre-V25 saves or an existing stun supplied by a scripted event.
    if(u.stun>0)u.control25.push({key:u.sleepUntil>s.time?'sleep':u.liftUntil>s.time?'cyclone':'prior',id:0,until:round(s.time+u.stun)})
    if(u.slow>0)u.control25.push({key:'priorSlow',id:0,until:round(s.time+u.slow),move:u.moveSlow??.45,attack:u.attackSlow||0})
  }
  const until=round(s.time+seconds)
  const old=u.control25.find(e=>e.key===key&&e.id===id)
  if(old)Object.assign(old,extra,{until:Math.max(until,old.until)})
  else u.control25.push({key,id,until,...extra})
  refreshControl(s,u)
}
export function slow25(s,u,key,source,seconds,move=.45,attack=0,miss){
  if(s.rules!=='classic'){if(u.hp>0)u.slow=Math.max(u.slow||0,seconds);return}
  control(s,u,key,source.id,seconds,miss==null?{move,attack}:{move,attack,miss})
}
export function stun25(s,u,key,source,seconds){
  if(s.rules!=='classic'){if(u.hp>0)u.stun=Math.max(u.stun||0,seconds);return}
  control(s,u,key,source.id,seconds)
}
export function wake25(s,u){
  u.sleepUntil=0
  if(!u.control25){u.stun=0;return}
  u.control25=u.control25.filter(e=>e.key!=='sleep')
  refreshControl(s,u)
}
export function cleanSlow25(s,u){
  if(u.control25){
    u.control25=u.control25.filter(e=>e.move==null)
    refreshControl(s,u)
  }
  u.slow=0
  delete u.moveSlow;delete u.attackSlow
}
export function removeMods39(u,keys){
  if(!u.mod25)return
  u.mod25=u.mod25.filter(e=>!keys.includes(e.key))
  summarize(u)
}
export function clear25(u){
  delete u.stopUntil41;delete u.stoppedAt41
  if(u.haze25){delete u.haze25;delete u.missChance;delete u.hazeUntil}
  delete u.mod25;delete u.fx25;delete u.link25;delete u.control25
  delete u.trapUntil;delete u.scrollLock25;delete u.auraPulse25
}
export function tick25(s,u){
  if(u.stopUntil41<=s.time){delete u.stopUntil41;delete u.stoppedAt41}
  if(u.freezeAura41<=s.time)delete u.freezeAura41
  if(u.mod25?.some(e=>e.until<=s.time)){
    u.mod25=u.mod25.filter(e=>e.until>s.time)
    summarize(u)
  }
  if(u.link25?.until<=s.time)delete u.link25
  if(u.shellUntil>s.time&&u.mp<=0){delete u.shellUntil;delete u.absorption}
  if(u.control25){
    if(u.control25.some(e=>e.until<=s.time))u.control25=u.control25.filter(e=>e.until>s.time)
    refreshControl(s,u)
  }
}
export function attackRate25(u){
  return Math.min(5,Math.max(.1,1+(u.fx25?.rate||0)-(u.slow>0?u.attackSlow||0:0)))
}
export function attackDamage25(u,n){
  const m=u.fx25
  if(!m)return n
  return Math.max(0,(n*(1+(m.power||0))+(m.damage||0))*(1-(m.penalty||0)))
}
export function armor25(u){
  return (u.armor||0)+(u.buff>0?3:0)+(u.fx25?.armor||0)
}
