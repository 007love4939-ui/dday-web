// Shared interpretation for the 2D overlay and the Web Audio mixer.
// Explicit simulation metadata wins. Older snapshots can lack one or both fields.
export const palette = Object.freeze({
  physical: ['#ffdb9c','#fffce3','#e17531'],
  fire: ['#ff872c','#ffed83','#ef2911'],
  ice: ['#5edfff','#daffff','#2989e9'],
  lightning: ['#98aaff','#f2ffff','#6445ff'],
  holy: ['#ffdc57','#fffbd4','#ff9c25'],
  nature: ['#66f999','#dcffb0','#15a684'],
  shadow: ['#c681fa','#ffdeff','#8017ce']
})

export function elementOf(e) {
  if (e.kind==='heal' || e.skill==='heal') return 'nature'
  if (Object.hasOwn(palette,e.element)) return e.element
  if (e.kind!=='skill') return e.weapon==='magic' ? 'shadow' : 'physical'
  if (e.skillId==='AOcl') return 'lightning'
  if (e.skill==='shield' || e.skill==='aura' || e.skill==='buff') return 'holy'
  if (e.skill==='slow') return 'ice'
  if (e.skill==='blink' || e.skill==='summon') return 'shadow'
  if (e.skill==='stun') return 'lightning'
  if (e.skill==='dash') return 'physical'
  return e.team===1 ? 'fire' : 'ice'
}

export function streakOf(e) {
  if (Number.isFinite(e.streak)) return e.streak >= 3 ? 3 : e.streak === 2 ? 2 : 1
  const title=String(e.text||'').split(' · ')[0]
  if (/hủy diệt|triple|quadra|penta|multi|ba mạng|tam sát|liên hoàn/i.test(title)) return 3
  if (/double|hai mạng|song sát|hạ đôi/i.test(title)) return 2
  return 1
}

export function cueFor(e) {
  switch(e.kind) {
    case 'announce': return 'streak'+streakOf(e)
    case 'kill': return 'kill'
    case 'heal': return 'heal'
    case 'skill': {
      const type = elementOf(e)
      if (type==='physical') return e.weapon==='hammer'?'hammer':'blade'
      if (type==='nature' && e.skill==='heal') return 'heal'
      return type
    }
    case 'shot':
      if (e.weapon==='bow' || (!e.weapon && !e.element)) return 'bow'
      if (e.weapon==='magic') return 'magic'
      return elementOf(e)==='lightning' ? 'lightning' : 'range'
    case 'hit':
      if (e.weapon==='bow' || e.weapon==='magic') return 'impact'
      if (e.weapon==='hammer' || e.weapon==='blade') return e.weapon
      return 'attack'
  }
}

// Single, aperiodic sound effects. Samples are rendered once, on first use.
// All times are seconds and each transient has separate attack and release.
const lengths = { bow:.31,blade:.36,hammer:.47,magic:.40,impact:.14,fire:.68,ice:.57,lightning:.44,
  holy:.75,nature:.52,shadow:.68,streak1:.87,streak2:.98,streak3:1.08,focus:.105 }
export function synthesize(id, rate = 22050) {
  if (!Object.hasOwn(lengths,id)) return null
  const duration=lengths[id], samples=new Float32Array(Math.ceil(duration*rate))
  const tau=2*Math.PI, sin=Math.sin, exp=Math.exp
  const streak = id.startsWith('streak') ? Number(id.at(-1)) : 0
  let x=0x8d03c2ba
  for(const ch of id) x=Math.imul(x,31)+ch.charCodeAt(0)
  let low=0, mid=0, prev=0, peak=.001
  for(let i=0; i<samples.length; i++) {
    const t=i/rate, u=t/duration, phase=t*tau
    x=(Math.imul(x,1664525)+1013904223)>>>0
    const white=x/2147483648-1
    low+=.035*(white-low)
    mid+=.33*(white-mid)
    const air=white-prev, body=mid-low
    prev=white
    let y=0
    switch (id) {
      case 'blade':
        y=air*exp(-t*45)*.27+body*exp(-t*17)*.64+
          sin(phase*2657)*exp(-t*25)*.31+sin(phase*4391)*exp(-t*13)*.13+
          sin(phase*(183-85*u))*exp(-t*46)*.38
        break
      case 'hammer':
        y=(.61*sin(phase*91+6*(1-exp(-t*110)))+body*.76)*exp(-t*13)+
          sin(phase*417)*exp(-t*17)*.3+air*exp(-t*55)*.22+
          sin(phase*1443)*exp(-t*9)*.12
        break
      case 'bow':
        y=.45*sin(phase*207+4*sin(phase*29)*exp(-t*30))*exp(-t*32)+
          .2*sin(phase*413)*exp(-t*24)+body*.67*sin(Math.PI*u)**2+
          .12*sin(phase*(1430-555*u))*exp(-t*12)
        break
      case 'magic':
        y=.3*sin(phase*(410+400*u)+1.2*sin(phase*12))*exp(-t*6)+
          .41*body*exp(-t*8)+.18*sin(phase*(1620-650*u))*exp(-t*7)
        break
      case 'impact':
        y=(.4*white+.61*sin(phase*(215-110*u)))*exp(-t*33)
        break
      case 'fire':
        y=(low*4+body*.33)*exp(-t*3.4)*Math.min(1,t*24)+
          .35*sin(phase*65+8*(1-exp(-t*30)))*exp(-t*9)+
          (white>.98 ? .13*air*exp(-t*3) : 0)
        break
      case 'ice':
        y=.35*air*exp(-t*17)+.47*body*exp(-t*10)
        for(let k=0;k<7;k++){
          const start=k*.033+.015*sin(k*4), delta=t-start
          if(delta>0)y+=.19*sin(delta*tau*(1838+721*sin(k*1.7)+k*387))*exp(-delta*17)
        }
        break
      case 'lightning':
        y=.75*white*exp(-t*34)+.6*body*exp(-t*6)+.16*sin(phase*(134-50*u))*exp(-t*6)
        if(t>=.081)y+=air*.32*exp(-65*(t-.081))
        if(t>=.156)y+=air*.21*exp(-85*(t-.156))
        break
      case 'holy':
        y=(sin(phase*845)+.31*sin(phase*2276)+.34*sin(phase*851))*
          exp(-t*5)*Math.min(1,t*47)+body*.31*exp(-t*6)
        break
      case 'nature':
        y=(1.8*low+.43*body+.15*sin(phase*(362+u*317)+sin(phase*14)))*sin(u*Math.PI)**2
        break
      case 'shadow':
        y=(sin(phase*(190-76*u)+6*sin(phase*8))*.27 + low*2.2+.27*body)*
          exp(-t*4)*Math.min(1,t*39)+sin(phase*53)*exp(-t*6)*.42
        break
      case 'focus':
        y=white*.17*exp(-t*120)+sin(phase*968+4.1*(1-exp(-t*90)))*exp(-t*64)*.48
        break
      default: {
        // The count is encoded by successively heavier percussion, without a tune.
        for(let k=0;k<streak;k++){
          const a=t-.145*k
          if(a<0)break
          y+=((.52*sin(a*tau*76+7*(1-exp(-a*88)))+body*.65)*exp(-a*11)
             +air*.28*exp(-a*48)+sin(a*tau*1124)*.085*exp(-a*7))*(k===streak-1?1:.64)
        }
        y+=2*low*sin(Math.PI*u)**2*exp(-t*2)
      }
    }
    samples[i]=y*Math.max(0,Math.min(1,t*1000,(duration-t)*26))
    peak=Math.max(peak,Math.abs(samples[i]))
  }
  const gain=.85/peak
  for(let i=0;i<samples.length;i++) samples[i]*=gain
  return samples
}
