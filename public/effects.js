import {rank36} from './unitScale36.js'
// Combat annotations are drawn in CSS pixels, independent of 3D render scale.
import { elementOf, palette, streakOf } from './fx19.js'
import { drawFocus22, drawSignature22 } from './spellCues22.js'
const tau=2*Math.PI
const tint=['#80d6ff','#ff6960','#ffca58']
const clip=(v,a,b)=>Math.min(b,Math.max(a,v))
function oval(c,x,y,w,h){c.beginPath();c.ellipse(x,y,w,h,0,0,tau)}
function line(c,x,y,a,b){c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()}
function word(c,str,x,y,ink,size=12){
  c.font='bold '+size+'px "Segoe UI",Arial,sans-serif'
  c.fillStyle=ink;c.strokeStyle='#090d15e3';c.lineWidth=3;c.textAlign='center';c.lineJoin='round'
  c.strokeText(str,x,y);c.fillText(str,x,y)
}
function glint(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,'#fff');g.addColorStop(.16,color);g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}
// Tactical renderer or a missing MDX texture. Keep the normal WebGL path native.
export function drawLevelUp(c,{x,y,radius,tall},age){
  const r=Math.max(12,radius),rise=Math.max(tall*1.9,r*3.6)
  c.save()
  c.translate(x,y)
  c.globalCompositeOperation='lighter'
  c.globalAlpha=Math.min(1,age*12,(1-age)*2)
  const gold=c.createLinearGradient(0,0,0,-rise)
  gold.addColorStop(0,'#ffad2066')
  gold.addColorStop(.4,'#ffe64e40')
  gold.addColorStop(1,'#fff6a000')
  c.fillStyle=gold;c.fillRect(-r,-rise,r*2,rise)
  c.lineWidth=2;c.strokeStyle='#ffcc49'
  oval(c,0,0,r*(1.2+age*.48),r*(.68+age*.27));c.stroke()
  for(let i=0;i<13;i++){
    const angle=i*2.4+age*1.8,px=Math.cos(angle)*r,base=Math.sin(angle)*r*.52
    const py=base-((age*1.35+i*.38)%1)*rise
    c.strokeStyle=gold;c.lineWidth=r*.16
    line(c,px,base,px,py)
    glint(c,px,py,r*.18,'#ffd239')
  }
  c.restore()
}
export function drawAura(c,a,selected,t){
  let {x,y,u,own,radius:r,tall}=a
  if(!own&&!selected&&u.kind!=='hero'&&!u.boss&&!u.invulnerable)return
  const color=own?'#baff63':tint[u.team]
  if(selected)drawFocus22(c,a,t)
  c.save()
  c.translate(x,y)
  c.scale(1,.74)
  c.strokeStyle=color
  c.lineWidth=own?2.4:1.5
  c.shadowColor='#071511';c.shadowBlur=3
  c.beginPath();c.arc(0,0,r*1.1,-.48,Math.PI+.48);c.stroke()
  c.globalAlpha=.5;c.beginPath();c.arc(0,0,r*1.1,Math.PI+.54,tau-.54);c.stroke()
  if(own||selected){
    c.globalAlpha=1
    c.rotate(t*.54)
    c.fillStyle=color
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2)
      c.beginPath();c.moveTo(r*1.1,0);c.lineTo(r*1.1+6,3);c.lineTo(r*1.1+6,-3);c.fill()
    }
  }
  c.restore()
  // At close zoom the camera can look past a building's base. Its projected
  // roof is then below the base and there is no upright halo to draw.
  if(u.invulnerable && tall>0){
    c.save()
    c.strokeStyle='#80f5ff';c.lineWidth=1.3;c.globalAlpha=.6
    c.setLineDash([7,4]);c.lineDashOffset=-t*12
    oval(c,x,y-tall*.46,r*1.38,tall*.67);c.stroke();c.restore()
  }
  if(u.shield>0||u.portalAt||u.buff>0){
    c.save()
    const blue=u.buff>0?'#ffc76a':'#81edff'
    c.globalAlpha=.55+.15*Math.sin(t*8)
    if(u.shield>0){
      const g=c.createRadialGradient(x,y-tall*.46,r*.6,x,y-tall*.46,r*1.43)
      g.addColorStop(0,'#59c4ff00');g.addColorStop(1,'#59c4ffb5')
      c.fillStyle=g;oval(c,x,y-tall*.46,r*1.34,Math.max(r*1.36,tall*.72));c.fill()
    }
    c.strokeStyle=blue;c.lineWidth=2
    for(let i=0;i<3;i++){
      const d=(t*1.45+i/3)%1
      c.globalAlpha=1-d
      oval(c,x,y-d*tall,r*(1+d*.2),r*.53);c.stroke()
    }
    c.restore()
  }
}
// Rebuild the footprint from the match snapshot so late joins, replay seeks
// and returning to the lane always see the same radius and remaining time.
export function drawTimeFields41(c,s,project){
  for(const f of s.fields41){
    const active=s.time>=f.start
    const ring=(fraction,part=1)=>{
      c.beginPath()
      const n=Math.ceil(64*part)
      for(let i=0;i<=n;i++){
        const angle=Math.min(part,i/64)*tau,r=f.radius*fraction
        const p=project(f.x+Math.sin(angle)*r,f.y+Math.cos(angle)*r)
        if(i)c.lineTo(p.x,p.y)
        else c.moveTo(p.x,p.y)
      }
    }
    c.save()
    if(!active)c.setLineDash([6,4])
    ring(1)
    c.fillStyle=active?'#754dcd36':'#ffe8ac23'
    c.strokeStyle=active?'#cbb0fc':'#ffe5ac'
    c.lineWidth=1.8
    c.fill()
    c.stroke()
    if(active){
      ring(.95,(f.end-s.time)/(f.end-f.start))
      c.strokeStyle='#99f0ff'
      c.lineWidth=3
      c.stroke()
      const p=project(f.x,f.y-f.radius*.8)
      word(c,Math.ceil(f.end-s.time)+'s',p.x,p.y,'#e7faff')
    }
    c.restore()
  }
}
export function drawBars(c,a,me,small,t){
  const u=a.u,hero=u.kind==='hero'||u.commander,rank=rank36(u),base=u.kind==='base',creep=u.kind==='creep'
  const width=hero?(small?68:80):u.boss?112:base?96:creep?clip(a.radius*2,18,37):53
  // Keep both labels and the bar together when the wings extend past the top edge.
  const top=Math.floor(a.bar??(a.y-a.tall-(hero?10:5)))
  const y=u.giant50?Math.max(44,top):top,x=Math.floor(a.x-width/2),h=hero||base||u.boss?6:creep?3:4
  const ally=u.team===me?.team
  const color=a.own?'#90f862':tint[u.team]
  c.save()
  if(creep&&!rank)c.globalAlpha=.85
  if(rank==='leader'||rank==='special'){
    const gold=rank==='leader'
    c.fillStyle=gold?'#ffda73':'#9ee8ff'
    c.strokeStyle='#10151f'
    c.lineWidth=1.6
    c.beginPath()
    c.moveTo(a.x,y-12)
    c.lineTo(a.x+5,y-7)
    c.lineTo(a.x,y-3)
    c.lineTo(a.x-5,y-7)
    c.closePath()
    c.stroke();c.fill()
    if(gold){c.fillStyle='#684315';c.fillRect(a.x-2,y-8,4,2)}
  }
  if(u.giant50){
    word(c,'♛ '+u.name+' · '+u.level,a.x,y-20,'#ffdf8c',small?13:15)
    word(c,Math.ceil(u.hp)+' / '+u.maxHp,a.x,y-5,'#fff4d9',11)
  }else if(u.boss)word(c,u.name||'Judge',a.x,y-7,'#ffcf70',14)
  if(u.spawner)word(c,u.invulnerable?'Đang bảo vệ':'Nhà lính',a.x,y-6,u.invulnerable?'#91eaf4':'#ffd687',11)
  c.fillStyle='#090b0eec';c.fillRect(x-1,y-1,width+2,h+(hero?6:u.troop39&&u.maxMp>0?4:2))
  const frac=clip(u.hp/u.maxHp,0,1)
  c.fillStyle=ally?'#0e4148':'#582025';c.fillRect(x,y,width,h)
  c.fillStyle=color;c.fillRect(x,y,width*frac,h)
  c.fillStyle='#ffffff69';c.fillRect(x,y,width*frac,1)
  if(!hero&&u.troop39&&u.maxMp>0){
    c.fillStyle='#132e55';c.fillRect(x,y+h+1,width,2)
    c.fillStyle='#49bdff';c.fillRect(x,y+h+1,width*clip(u.mp/u.maxMp,0,1),2)
  }
  if(hero){
    c.fillStyle='#06080877'
    for(let k=10;k<width;k+=10)c.fillRect(x+k,y,1,h)
    c.fillStyle='#19346e';c.fillRect(x,y+h+1,width,3)
    c.fillStyle='#3ba9ff';c.fillRect(x,y+h+1,width*clip(u.mp/u.maxMp,0,1),3)
    const label=u.level>99?25:u.level>9?20:17
    c.fillStyle='#121a1d';c.fillRect(x-label-1,y-4,label,18)
    c.strokeStyle=a.own?'#fbc777':'#b08a53';c.lineWidth=1;c.strokeRect(x-label-1.5,y-4.5,label,18)
    word(c,u.level,x-label*.5-1,y+9,'#fff0bf',11)
    let tag=u.name?.replace(/^Bot /,'')
    if(tag?.length>14)tag=tag.split(' ')[0].slice(0,14)
    const status=u.stopUntil41?'Dừng thời gian':u.stun>0?'Choáng':u.portalAt?'Dịch chuyển':u.slow>0?'Làm chậm':''
    if(u.freezeAura41){
      glint(c,a.x,y-19,12,'#75d8ff')
      c.beginPath();c.arc(a.x,y-19,6,0,tau)
      c.strokeStyle='#fff2bc';c.lineWidth=1.3;c.stroke()
      line(c,a.x,y-19,a.x+3*Math.sin(t),y-19-3*Math.cos(t))
    }
    word(c,status||(u.commander?'♛ '+tag:tag)||'',a.x,y-5,status||u.commander?'#ffd681':a.own?'#fff0bf':'#fff',small?11:12)
    if(a.own){
      c.translate(a.x,y-25+2*Math.sin(4*t));c.fillStyle='#d4ff73';c.strokeStyle='#182516';c.lineWidth=1.5
      c.beginPath();c.moveTo(-7,-4);c.lineTo(0,3);c.lineTo(7,-4);c.lineTo(0,-2);c.closePath();c.stroke();c.fill()
    }
  }
  c.restore()
}
// The renderer provides CSS pixels. Gameplay always uses the original world positions.
// Derive particle paths from the event id so animation doesn't jitter across frames.
const phase=(n)=>.5+.5*Math.sin(n*73.74+Math.cos(n*5.43)*17)
function facet(c,a,b,w,h,ink,edge) {
  c.beginPath()
  c.moveTo(a,b-h)
  c.lineTo(a+w,b)
  c.lineTo(a,b+h*.46)
  c.lineTo(a-w,b)
  c.closePath()
  c.fillStyle=ink;c.fill()
  c.fillStyle=edge
  c.beginPath();c.moveTo(a,b-h);c.lineTo(a+w,b)
  c.lineTo(a,b+h*.46);c.fill()
}
function arcBolt(c,p,end,seed,size,low) {
  const dx=end.x-p.x,dy=end.y-p.y,d=Math.hypot(dx,dy)||1
  const n=clip(Math.round(d/(low?29:16)),3,23), step=1/n
  const k=Math.min(16,d*.113)
  c.beginPath()
  c.moveTo(p.x,p.y)
  for(let i=1;i<n;i++){
    const t=i*step, side=k*(2*phase(seed+i)-1)
    const x=p.x+t*dx+side*dy/d,y=p.y+t*dy-side*dx/d
    c.lineTo(x,y)
    if(!low&&i%4===2){
      const direction=side>0?1:-1
      c.lineTo(x+dx*.036+direction*dy/d*k,y+dy*.036-direction*dx/d*k)
      c.lineTo(x+dx*.15+direction*dy/d*k*1.23,y+dy*.15-direction*dx/d*k*1.23)
      c.moveTo(x,y)
    }
  }
  c.lineTo(end.x,end.y)
  const [ink,bright,deep]=palette.lightning
  c.strokeStyle=deep+'52';c.lineWidth=size*7;c.stroke()
  c.strokeStyle=ink+'a5';c.lineWidth=size*3;c.stroke()
  c.strokeStyle=bright;c.lineWidth=size*1.2;c.stroke()
}
function projectile(c,e,p,at,u,q,colors,low) {
  const [ink,bright,deep]=colors
  const dx=at.x-p.x,dy=at.y-p.y,d=Math.hypot(dx,dy)
  const shaft=e.weapon==='bow'||(e.kind==='shot'&&!e.element&&!e.weapon)
  const arc=d*(shaft?.115:.071)
  const x=p.x+dx*u,y=p.y+dy*u-arc*4*u*(1-u)
  const size=q*(e.kind==='skill'?13:7)
  c.save()
  c.translate(x,y)
  c.rotate(Math.atan2(dy-4*arc*(1-2*u),dx))
  const tail=Math.min(d*u,size*(low?6:12))
  const ramp=c.createLinearGradient(-Math.max(tail,1),0,0,0)
  ramp.addColorStop(0,deep+'00');ramp.addColorStop(.66,ink+'a2');ramp.addColorStop(1,bright)
  c.strokeStyle=ramp;c.lineWidth=size*.86;line(c,-tail,0,0,0)
  if(shaft) {
    const shaftLength=clip(54*q,12,41)
    c.strokeStyle='#21150b';c.lineWidth=3.6;line(c,-shaftLength,0,1,0)
    c.strokeStyle=bright;c.lineWidth=1.4;line(c,-shaftLength,0,1,0)
    c.fillStyle=ink
    c.beginPath();c.moveTo(-6,-3.3);c.lineTo(3,0);c.lineTo(-6,3.3);c.fill()
    for(let k=-1;k<=1;k+=2)line(c,-shaftLength,3*k,-shaftLength+6,0)
    glint(c,0,0,size*2.1,ink)
  } else {
    c.globalCompositeOperation='lighter'
    glint(c,-size*.33,0,size*3.2,deep)
    glint(c,0,0,size*1.9,ink)
    if(!low){
      c.strokeStyle=bright;c.lineWidth=1.4
      for(let i=0;i<5;i++){
        const a=tail*phase(i+e.id+u), y=Math.sin(u*12+i*4)*size*(a/Math.max(1,tail))
        line(c,-a,y,-a+3,y)
      }
    }
  }
  c.restore()
}

function rune(c,r,spin,color,spikes){
  c.save()
  c.scale(1,.61);c.rotate(spin)
  c.strokeStyle=color;c.lineWidth=1.2
  oval(c,0,0,r,r);c.stroke()
  c.beginPath()
  for(let i=0;i<spikes;i++){
    const a=tau*i/spikes
    c.moveTo(r*Math.cos(a),r*Math.sin(a))
    c.lineTo(.73*r*Math.cos(a+.29),.73*r*Math.sin(a+.29))
    c.lineTo(r*Math.cos(a+.44),r*Math.sin(a+.44))
  }
  c.stroke()
  c.restore()
}

function explosion(c,e,x,y,q,life,element,low) {
  const [ink,bright,deep]=palette[element]
  const sunset=1-life, bloom=1-sunset**3
  const radial=q*(e.kind==='kill'?169:e.kind==='heal'?107:e.index===3?225:160)
  const r=radial*(.12+.88*bloom)
  c.save();c.translate(x,y)
  c.globalCompositeOperation='lighter'
  c.globalAlpha=.82*sunset
  glint(c,0,-q*26,r*.85,deep)
  if(life<.36) {
    c.globalAlpha=.92*(1-life/.36)
    glint(c,0,-q*26,r*.73,bright)
  }
  c.globalAlpha=.79*sunset
  c.strokeStyle=ink;c.lineWidth=clip(q*5*sunset,.9,3)
  oval(c,0,0,r,r*.63);c.stroke()
  if(!low)rune(c,r*.84,e.id*.56+life*.79,ink+'c0',element==='ice'?6:8)
  const n=low?6:e.index===3?24:14
  if (element==='lightning') {
    if(life<.38){
      const start=-q*(e.index===3?577:356)
      arcBolt(c,{x:q*50,y:start},{x:0,y:-q*36},e.id+Math.floor(life*14),q*3,low)
    }
  } else if (element==='holy' || element==='nature'){
    const size=q*(element==='holy'?314:180)
    const glow=c.createLinearGradient(0,-size,0,0)
    glow.addColorStop(0,ink+'00');glow.addColorStop(1,ink+'9c')
    c.fillStyle=glow
    for(let k=-1;k<=1;k++){
      const w=radial*(k===0?.25:.13)
      c.fillRect(k*r*.48-w/2,-size,w,size)
    }
  } else if (element==='shadow'){
    c.globalCompositeOperation='source-over'
    c.globalAlpha=.72*sunset
    const core=c.createRadialGradient(0,0,0,0,0,r*.72)
    core.addColorStop(0,'#130418');core.addColorStop(.63,'#310e4f')
    core.addColorStop(1,'#66168400')
    c.fillStyle=core
    c.save();c.scale(1,.63);oval(c,0,0,r,r);c.fill();c.restore()
    c.globalCompositeOperation='lighter'
    for(let i=0;i<3;i++) {
      const a=life*4+tau*i/3
      c.strokeStyle=i===1?bright:ink;c.lineWidth=q*4
      c.beginPath();c.ellipse(0,0,r*.78,r*.45,0,a,a+1.72);c.stroke()
    }
  }
  for(let i=0;i<n;i++){
    const seed=i+e.id*1.71
    const a=tau*i/n+e.id, spread=.46+.73*phase(seed), z=phase(seed+30)
    const dx=r*spread*Math.cos(a),dy=r*spread*Math.sin(a)*.63
    const rise=radial*(.37+z*1.37)
    c.globalAlpha=clip(sunset*(.55+z),0,1)
    if(element==='ice'){
      const h=rise*(.31+.23*z)*Math.sin(Math.PI*Math.min(1,life*1.08))**.6
      c.save();c.translate(dx,dy);c.rotate(.29*Math.cos(a))
      facet(c,0,-h*.27,Math.min(h*.35,q*16),h,deep,bright)
      c.restore()
    } else if(element==='fire'){
      const fx=dx*.81+Math.sin(life*14+i)*q*12,fy=dy-rise*life
      const w=radial*(.095+z*.14)*sunset
      const riseY=Math.min(fy+2*w,dy),tip=fy-w*(1.76+.82*z)
      if(low) c.fillStyle=i%3===1?ink:deep
      else {
        const flame=c.createLinearGradient(fx,tip,fx,riseY+2)
        flame.addColorStop(0,deep+'28')
        flame.addColorStop(.57,deep+'db')
        flame.addColorStop(.87,ink+'c5')
        flame.addColorStop(1,bright+'58')
        c.fillStyle=flame
      }
      c.beginPath();c.moveTo(fx-w*.68,riseY)
      c.bezierCurveTo(fx-w*1.22,fy,fx+w*.58,fy-w,fx+Math.sin(i+life*9)*w,tip)
      c.bezierCurveTo(fx+w*.28,fy-w,fx+w*1.43,fy,fx+w*.22,riseY)
      c.quadraticCurveTo(fx,riseY+w*.42,fx-w*.68,riseY);c.fill()
      c.strokeStyle=bright;c.lineWidth=1.4
      line(c,fx,tip,fx-1,tip-4)
    } else if(element==='nature'||element==='holy'){
      const cy=dy-rise*life, sz=q*(6+z*10)*sunset
      c.strokeStyle=i%3?ink:bright;c.lineWidth=clip(q*5,1,3)
      line(c,dx-sz,cy,dx+sz,cy)
      line(c,dx,cy-sz,dx,cy+sz)
    } else {
      const cy=dy-rise*(life-life*life*.86)
      c.strokeStyle=i%3?ink:bright;c.lineWidth=q*3
      line(c,dx,cy,dx*.81,cy*.8)
    }
  }
  c.restore()
}

function impact(c,e,at,u,q,colors,low) {
  const [ink,bright]=colors
  c.save()
  c.translate(at.x,at.y);c.globalAlpha=1-u
  c.globalCompositeOperation='lighter'
  const r=q*(17+53*u)
  if(e.weapon==='blade'){
    const a=(e.id%2===0?-1:1)*(u*Math.PI-.72)
    c.rotate(a)
    c.lineWidth=1+q*6*(1-u)
    c.strokeStyle=ink
    c.beginPath();c.arc(-r*.2,0,r*1.33,-1.5,1.8);c.stroke()
    c.strokeStyle=bright;c.lineWidth=1
    c.beginPath();c.arc(-r*.2,0,r*1.48,-1.2,1.95);c.stroke()
  } else if(e.weapon==='hammer'){
    c.strokeStyle=ink;c.lineWidth=2
    oval(c,0,0,r*1.68,r*.97);c.stroke()
  }
  glint(c,0,0,r*1.36,ink)
  c.strokeStyle=bright;c.lineWidth=1.5
  for(let i=0;i<(low?3:6);i++){
    const a=2.4*i+e.id, d=r*(.65+.91*phase(i+e.id))
    line(c,Math.cos(a)*d,Math.sin(a)*d,Math.cos(a)*d*.51,Math.sin(a)*d*.51)
  }
  c.restore()
}
function banner(c,e,age,clearance) {
  const width=c.canvas.clientWidth||c.canvas.width, height=c.canvas.clientHeight||c.canvas.height
  const small=height<510, team=tint[e.team]||'#ffc65d'
  const count=streakOf(e), size=small?17:22
  const title=String(e.text).slice(0,62)
  const accent=['','#fbd687','#ffb94a','#ff7256'][count]
  c.save()
  c.font='bold '+size+'px Georgia,"Segoe UI",serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  const limit=Math.min(width*.83,568)
  const w=Math.min(limit,Math.max(190,c.measureText(title).width+100))
  const alpha=clip(Math.min(age/.11,(2-age)/.48),0,1)
  c.globalAlpha=alpha
  const y=(small?66:95)-14*(1-alpha)
  c.translate(width*.5,Math.max(y,clearance+size+6))
  const h=size*.92
  const ribbon=c.createLinearGradient(-w*.5,0,w*.5,0)
  ribbon.addColorStop(0,'#15162500');ribbon.addColorStop(.23,'#100e1bf2')
  ribbon.addColorStop(.77,'#100e1bf2');ribbon.addColorStop(1,'#15162500')
  c.fillStyle=ribbon;c.fillRect(-w*.5,-h,w,2*h)
  const border=c.createLinearGradient(-w*.5,0,w*.5,0)
  border.addColorStop(0,team+'00');border.addColorStop(.25,team)
  border.addColorStop(.5,accent);border.addColorStop(.75,team);border.addColorStop(1,team+'00')
  c.strokeStyle=border;c.lineWidth=1.4
  for(const k of [-1,1]) {
    line(c,-w*.5,h*k,w*.5,h*k)
    facet(c,k*(w/2-22),0,5,9,team,accent)
  }
  c.strokeStyle='#070913';c.lineWidth=3
  c.strokeText(title,0,0,w-68)
  c.fillStyle=accent;c.fillText(title,0,0,w-68)
  c.restore()
}

export function drawEffects(c,fx,ping,project,elev,t,scale,low,clearance=0){
  c.save()
  c.lineCap='round';c.lineJoin='round'
  const q=clip(scale,.22,.84)
  const width=c.canvas.clientWidth||c.canvas.width,height=c.canvas.clientHeight||c.canvas.height
  const words=[]
  let latest, budget=low?17:43, signals=low?4:9
  for(let i=fx.length-1;i>=0;i--){
    const e=fx[i], age=t-e.t
    if(age<0)continue
    if(e.kind==='announce'){
      if(!latest&&age<2&&e.text)latest=e
      continue
    }
    if(age>Math.max(1.32,(e.flight||0)+.32) || e.kind==='msg' || !Number.isFinite(e.x+e.y))continue
    const skill=e.kind==='skill',heal=e.kind==='heal',kill=e.kind==='kill',gold=e.kind==='gold'
    if(budget<=0&&!skill&&!heal&&!kill&&!gold)continue
    const z=elev(e.x,e.y)
    const at=project(e.x,e.y,z+68)
    if(at.x< -220||at.x>width+220||at.y< -160||at.y>height+280)continue
    budget--
    const element=elementOf(e)
    const colors=palette[element]
    const ink=gold?'#ffdc6b':kill?'#ff9375':e.kind==='miss'?'#cfebff':colors[0]
    if(skill&&e.skillId&&signals>0&&age<(e.flight||0)+.84){
      drawSignature22(c,e,age,project,low)
      signals--
    }
    let delay=0
    if(!e.classic&&(e.kind==='shot'||skill) && Number.isFinite(e.fromX+e.fromY)){
      const p=project(e.fromX,e.fromY,elev(e.fromX,e.fromY)+112)
      const d=Math.hypot(at.x-p.x,at.y-p.y)
      if(d>18 && element==='lightning'){
        if(age<.28){
          c.save();c.globalCompositeOperation='lighter';c.globalAlpha=1-age/.28
          arcBolt(c,p,at,e.id+Math.floor(age*26),q*3,low);c.restore()
        }
      } else if(d>18 && e.skill!=='aoe') {
        delay=e.flight??clip(d/1450,.068,.245)
        if(age<delay){
          const launch=clip(e.launch||0,0,delay)
          if(age>=launch&&delay>launch)projectile(c,e,p,at,(age-launch)/(delay-launch),q,colors,low)
          continue
        }
      }
    }
    const elapsed=age-delay
    if(!e.classic&&(skill||kill||heal)&&elapsed<.69){
      const ground=project(e.x,e.y,z+8)
      explosion(c,e,ground.x,ground.y,q,elapsed/.69,kill?'fire':element,low)
    } else if(!e.classic&&(e.kind==='hit'||e.kind==='shot')&&elapsed<.29){
      impact(c,e,at,elapsed/.29,q,colors,low)
    }
    if(e.text&&elapsed<1.04&&!kill&&words.length<(low?12:28)){
      const size=skill||gold?14:12
      const text=String(e.text).slice(0,28)
      let x=at.x+Math.sin(e.id*7)*22,y=at.y-12-elapsed*57
      const half=Math.min(width*.45,Math.max(14,text.length*size*.28))
      x=clip(x,half+2,width-half-2)
      for(const other of words){
        if(Math.abs(other.x-x)<half+other.half && Math.abs(other.y-y)<size+1)y=other.y-size-1
      }
      words.push({text,x,y,half,size,ink,alpha:clip((1.04-elapsed)*2.7,0,1)})
    }
  }
  for(const w of words){
    c.globalAlpha=w.alpha
    word(c,w.text,w.x,w.y,w.ink,w.size)
  }
  if(ping){
    const {x,y}=project(ping.x,ping.y)
    const u=clip((t-ping.t)/.52,0,1)
    c.globalAlpha=1-u
    c.strokeStyle=ping.target?'#ff6c49':'#b3ff81';c.lineWidth=2.5
    const r=6+24*(1-u)**2
    oval(c,x,y,r,r*.72);c.stroke()
    for(let i=0;i<4;i++){const a=i*1.57,dx=Math.cos(a),dy=Math.sin(a)*.72;line(c,x+r*dx,y+r*dy,x+(r+9)*dx,y+(r+9)*dy)}
  }
  if(latest)banner(c,latest,t-latest.t,clearance)
  c.restore()
}
