// Ground telegraphs and short signatures complement the map's existing MDX layer.
// All paths are deterministic, use world coordinates and scale with the camera.
import { art } from './spellArt.js'
import { spells } from './abilityData.js'
import { elementOf, palette } from './fx19.js'

const tau=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
const cones=new Set(['swarm','breath','fork'])
const lines=new Set(['wave','impale','fireline'])
const zones=new Set(['blizzard','storm','rockets','cluster','firefield','decay','quake','meteor','nova','frost','freeze','silence','net','radial'])
const self=new Set(['clap','wrath','stomp','sacrifice','knives','balance','terror'])
const moves=new Set(['jump','leap','omni','fury','ambush'])
const control=new Set(['root','trap','sleep','cyclone','hex','hammer','shard'])
const wards=new Set(['frostArmor','divine','manaShield','link','voodoo'])
const typeOf=e=>art[e.skillId]?.type

// Same longitudinal and lateral limits as line() in abilities.js.
export function corridor22(origin,point,type){
  if(!cones.has(type)&&!lines.has(type))return null
  const theta=Math.atan2(point.y-origin.y,point.x-origin.x)
  const dx=Math.cos(theta),dy=Math.sin(theta)
  const world=(f,s=0)=>({x:origin.x+f*dx-s*dy,y:origin.y+f*dy+s*dx})
  const rank=point.corridorRank,data=rank&&cones.has(type)?spells[point.skillId]:null
  const atRank=values=>values?.[Math.min(rank,values.length)-1]
  const length=rank&&type==='impale' ? spells[point.skillId]?.Uim1?.[rank-1]??600 : atRank(data?.Ucs3)||880
  const edge=atRank(data?.Ucs4)||85+length*.45
  const width=f=>cones.has(type)?85+f*(edge-85)/length:157
  return {world,width,length,corners:[world(-35,-width(-35)),world(length,-width(length)),world(length,width(length)),world(-35,width(-35))]}
}

function path(c,pts,close=false){
  c.beginPath()
  for(let i=0;i<pts.length;i++)i?c.lineTo(pts[i].x,pts[i].y):c.moveTo(pts[i].x,pts[i].y)
  if(close)c.closePath()
}
function ring(c,project,x,y,r,n=40,start=0,span=tau){
  c.beginPath()
  for(let i=0;i<=n;i++){
    const angle=start+span*i/n,p=project(x+Math.cos(angle)*r,y+Math.sin(angle)*r)
    i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y)
  }
  if(span===tau)c.closePath()
}
function contour(c,project,shape){
  const pts=[]
  for(let i=0;i<4;i++){
    const a=shape.corners[i],b=shape.corners[(i+1)%4]
    for(let j=0;j<6;j++)pts.push(project(a.x+(b.x-a.x)*j/6,a.y+(b.y-a.y)*j/6))
  }
  path(c,pts,true)
}
function chevron(c,x,y,r){
  c.beginPath();c.moveTo(x-r,y-r*.65);c.lineTo(x,y);c.lineTo(x-r,y+r*.65);c.stroke()
}
export function drawTarget22(c,p,hero,project,time,low=false){
  if(!p||!hero||hero.hp<=0||!Number.isFinite(p.x+p.y))return
  const kind=typeOf(p)??p.type,shape=corridor22(hero,p,kind)
  const max=clamp(Number(p.range)||800,1,5000),radius=clamp(Number(p.radius)||75,16,2500)
  const valid=!p.invalid&&Math.hypot(p.x-hero.x,p.y-hero.y)<=max+.5
  const color=valid?(p.allyTarget||art[p.skillId]?.kind==='heal'?'#82ffb2':'#77f5ff'):'#ff735d'
  const from=project(hero.x,hero.y),to=project(p.x,p.y)
  c.save()
  c.lineCap='round';c.lineJoin='round';c.strokeStyle='#c4efffba';c.fillStyle='#78ddff0c'
  c.lineWidth=1.4
  ring(c,project,hero.x,hero.y,max,low?32:64);c.fill();c.stroke()
  c.strokeStyle=color;c.fillStyle=color+'22';c.lineWidth=2
  if(shape){
    contour(c,project,shape);c.fill();c.stroke()
    const tip=shape.world(shape.length),end=project(tip.x,tip.y)
    c.save()
    c.translate(from.x,from.y);c.rotate(Math.atan2(end.y-from.y,end.x-from.x))
    const len=Math.hypot(end.x-from.x,end.y-from.y)
    for(let i=0;i<4;i++){
      const part=(i+time*1.65)%4/4
      c.globalAlpha=Math.sin(Math.PI*part)
      chevron(c,len*part,0,8)
    }
    c.restore()
  }else{
    if(Math.hypot(to.x-from.x,to.y-from.y)>15){
      c.setLineDash([8,6]);c.lineDashOffset=-time*24
      path(c,[from,to]);c.stroke();c.setLineDash([])
    }
    ring(c,project,p.x,p.y,radius,low?24:40);c.fill();c.stroke()
    if(!low)for(let i=0;i<3;i++){
      ring(c,project,p.x,p.y,radius*.91,10,time*1.6+i*tau/3,.88)
      c.stroke()
    }
  }
  c.translate(to.x,to.y);c.lineWidth=2
  if(valid){
    for(let i=0;i<4;i++){
      c.rotate(tau/4)
      if(p.target!=null)chevron(c,-6,0,6)
      else {c.beginPath();c.moveTo(4,0);c.lineTo(12,0);c.stroke()}
    }
  }else{
    c.strokeStyle='#42120e';c.lineWidth=5
    c.beginPath();c.moveTo(-7,-7);c.lineTo(7,7);c.moveTo(-7,7);c.lineTo(7,-7)
    c.stroke();c.strokeStyle=color;c.lineWidth=2.4;c.stroke()
  }
  c.restore()
}

// A targeting marker at the unit's shoulders stays legible over a busy ground effect.
export function drawFocus22(c,a,time){
  if(a.own||a.u.hp<=0||a.u.kind!=='hero')return
  const w=clamp(a.radius*.93,13,53)+2*Math.sin(time*5)
  c.save()
  c.translate(a.x,a.y-a.tall*.48)
  c.lineCap='round'
  for(let i=0;i<2;i++){
    c.rotate(Math.PI)
    c.strokeStyle='#181309';c.lineWidth=4.5;chevron(c,-w,0,7)
    c.strokeStyle='#fff1a6';c.lineWidth=2;chevron(c,-w,0,7)
  }
  c.restore()
}

export function drawSignature22(c,e,age,project,low=false){
  const kind=typeOf(e)
  if(!kind||e.kind!=='skill'||e.pulse||e.passiveAura)return
  const from={x:e.fromX??e.x,y:e.fromY??e.y}
  const shape=corridor22(from,e,kind),centered=self.has(kind)||wards.has(kind)
  const move=moves.has(kind),cc=control.has(kind)
  if(!shape&&!centered&&!move&&!cc&&!zones.has(kind))return
  const duration=shape?.57:cc?.51:move?.44:kind==='stomp'?.74:.82
  const t=(age-(cc?e.flight||0:0))/duration
  if(t<0||t>=1)return
  const onAlly=e.corridorRank&&e.target!=null&&(kind==='frostArmor'||kind==='link')
  const {x,y}=centered&&!onAlly?from:e
  const [tint,bright]=palette[elementOf(e)]
  const radius=clamp(e.radius||(centered?370:270),70,1500)
  const alpha=(1-t*t)*(e.classic?.7:.91)
  const phase=Math.PI*t,grow=1-(1-t)**3
  c.save()
  c.globalAlpha=alpha;c.lineCap='round';c.lineJoin='round'
  c.strokeStyle=tint;c.fillStyle=tint+'1f';c.lineWidth=1.7
  if(shape){
    // A travelling front and two curved trails, aligned with the hit corridor.
    const v=shape.length*(1-(1-t)**2),wide=shape.width(v)
    const pos=(f,s)=>{const p=shape.world(f,s);return project(p.x,p.y)}
    const n=low?4:8
    const arc=[]
    for(let j=0;j<=n;j++){
      const ratio=2*j/n-1
      arc.push(pos(v-Math.min(94,v)*ratio*ratio,wide*ratio))
    }
    path(c,arc);c.lineWidth=4;c.stroke();c.strokeStyle=bright;c.lineWidth=1.2;c.stroke()
    for(const sign of [-1,1]){
      const trail=[]
      for(let j=0;j<=5;j++){
        const f=Math.max(0,v-42*j)
        trail.push(pos(f,sign*shape.width(f)*(.9-j*.13)))
      }
      path(c,trail);c.strokeStyle=tint;c.stroke()
    }
  }else if(move){
    for(const factor of [-1,1]){
      const pts=[]
      for(let j=0;j<=6;j++){
        const u=grow*(1-j/6)
        const p=project(from.x+(x-from.x)*u,from.y+(y-from.y)*u)
        pts.push({x:p.x,y:p.y+factor*7*Math.sin(u*Math.PI)})
      }
      path(c,pts);c.stroke()
    }
    for(const p of [from,e]){
      ring(c,project,p.x,p.y,40+90*grow,20)
      c.stroke()
    }
  }else if(cc||wards.has(kind)){
    for(let i=0;i<3;i++){
      ring(c,project,x,y,cc?138-74*grow:76+88*grow,9,i*tau/3+t*2,1.46)
      c.stroke()
    }
    if(cc&&!low){
      const p=project(x,y)
      c.translate(p.x,p.y);c.strokeStyle=bright;c.lineWidth=1.6
      for(let j=0;j<4;j++){c.rotate(tau/4);chevron(c,-5-(1-grow)*18,0,5)}
    }
  }else if(e.skillId==='A06K'){
    // Ravage has sixteen simultaneous radial waves (map trigger).
    ring(c,project,x,y,radius*grow,32);c.stroke()
    c.beginPath()
    for(let j=0;j<16;j++){
      const angle=tau*j/16,dx=Math.cos(angle)*radius,dy=Math.sin(angle)*radius
      const p=project(x+dx*grow,y+dy*grow)
      const q=project(x+dx*grow*.61,y+dy*grow*.61)
      const h=(j%2?12:22)*Math.sin(phase)
      c.moveTo(q.x,q.y);c.lineTo(p.x-3,p.y);c.lineTo(p.x+dx*.016,p.y-h);c.lineTo(p.x+3,p.y);c.closePath()
    }
    c.fillStyle=tint+'75';c.fill();c.strokeStyle=bright;c.lineWidth=1;c.stroke()
  }else{
    const frost=kind==='freeze'||kind==='frost'||kind==='nova'
    const shock=kind==='clap'||kind==='stomp'||kind==='quake'
    const n=low?26:44
    const r=radius*(centered||shock||frost?.06+.94*grow:1)
    ring(c,project,x,y,r,n);c.fill();c.stroke()
    if(!low){
      if(shock){
        ring(c,project,x,y,r*.81,n);c.strokeStyle=bright;c.stroke()
      }else{
        const count=frost?6:4
        for(let j=0;j<count;j++){
          const a=j*tau/count
          if(frost){
            const p=project(x+r*.68*Math.cos(a),y+r*.68*Math.sin(a))
            const q=project(x+r*Math.cos(a),y+r*Math.sin(a))
            path(c,[p,q]);c.stroke()
          }else{
            ring(c,project,x,y,r*(.94-.21*Math.sin(phase)),9,a+t*1.4,tau/count*.5)
            c.stroke()
          }
        }
      }
    }
  }
  c.restore()
}
