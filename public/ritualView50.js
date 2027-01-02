import {sites50,pan50,blast50} from './ritual50.js'

const tau=Math.PI*2
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>clamp(t)**2*(3-2*clamp(t))
const colors=['#8bdcff','#ff9771']

// A single pan per crossing. Manual camera input always takes precedence.
// Keep the previous free camera position so replay spectators can return to it.
export function ritualCamera50(){
  let cut=null,previous
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  return {
    reset(){previous=undefined;cut=null},
    cancel(){cut=null},
    frame(s,me,x,y){
      if(!s.ritual50)return
      if(previous<pan50&&s.time>=pan50&&s.time<blast50&&me&&!reduced.matches){
        cut={site:sites50[me.team],x,y,slot:me.slot}
      }
      previous=s.time
      if(!cut)return
      if(me?.slot!==cut.slot||reduced.matches){cut=null;return}
      const {site}=cut,age=s.time-blast50
      const p=smooth(s.time-pan50)*(1-smooth(age-4))
      const shake=age>=0?8*(1-clamp(age/5)):0
      const result={x:cut.x+(site.x-cut.x)*p+shake*Math.sin(37*age),
        y:cut.y+(site.y+155-cut.y)*p+shake*Math.sin(49*age)}
      if(age>=5)cut=null
      return result
    }
  }
}

export function markRitual50(ctx,s,x,y){
  if(s.ritual50!==1&&s.ritual50!==2)return
  ctx.save()
  ctx.lineWidth=3
  ctx.strokeStyle='#ffe57c'
  ctx.fillStyle='#ff471c66'
  for(const p of sites50){
    const left=x(p.x-p.rx),top=y(p.y+p.ry)
    const w=x(p.x+p.rx)-left,h=y(p.y-p.ry)-top
    ctx.fillRect(left,top,w,h)
    ctx.strokeRect(left,top,w,h)
  }
  ctx.restore()
}

export function drawRitual50(c,s,project,elev){
  if(!s.ritual50||s.ritual50>3||s.time>blast50+8)return
  const age=s.time-blast50
  c.save()
  for(const p of sites50){
    const {x,y,rx,ry}=p
    const at=project(x,y)
    if(age<0){
      const urgent=age>=-12
      c.beginPath()
      for(const [dx,dy] of [[-rx,ry],[rx,ry],[rx,-ry],[-rx,-ry]]){
        const a=project(x+dx,y+dy)
        c.lineTo(a.x,a.y)
      }
      c.closePath()
      c.fillStyle=urgent?'#ff410837':'#ffb23818'
      c.fill()
      c.lineWidth=urgent?3:1.8
      c.strokeStyle=urgent?'#ff7f44':'#ffd582'
      c.stroke()
      c.setLineDash([8,8])
      c.strokeStyle='#fff5bd'
      c.lineWidth=1
      c.stroke()
      c.setLineDash([])
      const label=project(x,y-ry*.75)
      c.textAlign='center'
      c.font='bold 13px "Segoe UI",sans-serif'
      c.lineWidth=4
      c.strokeStyle='#210b09'
      const text=urgent?'RỜI VÙNG NỔ · '+Math.ceil(-age)+'s':'VÙNG TRIỆU HỒI'
      c.strokeText(text,label.x,label.y)
      c.fillStyle='#ffdf94'
      c.fillText(text,label.x,label.y)
    }
    const ring=(radius,alpha,color,thickness)=>{
      c.beginPath()
      for(let j=0;j<=64;j++){
        const a=j*tau/64,pt=project(x+radius*Math.cos(a),y+radius*Math.sin(a))
        c.lineTo(pt.x,pt.y)
      }
      c.globalAlpha=clamp(alpha);c.lineWidth=thickness;c.strokeStyle=color;c.stroke()
    }
    if(age<0){
      ring(290+22*Math.sin(s.time*3),.85,colors[p.team],2)
      ring(320,.8,'#ffe7a2',1)
    }else{
      for(let i=0;i<3;i++){
        const wave=age/2.5-i*.23
        if(wave>=0&&wave<1)ring(100+wave*924,1-wave,colors[p.team],3)
      }
      if(age<2.2){
        c.globalCompositeOperation='lighter'
        c.globalAlpha=clamp(1-age/2.2)
        const top=project(x,y,elev(x,y)+900)
        const span=Math.max(20,Math.abs(project(x+230,y).x-at.x))
        const glow=c.createLinearGradient(at.x-span,0,at.x+span,0)
        glow.addColorStop(0,'#ffde8000');glow.addColorStop(.5,'#fff3af6b');glow.addColorStop(1,'#ffde8000')
        c.fillStyle=glow;c.fillRect(at.x-span,top.y,2*span,at.y-top.y)
        for(let i=0;i<36;i++){
          const t=(age*.7+i*.618)%1,r=90+145*t
          const a=project(x+Math.cos(i*2.4)*r,y+Math.sin(i*2.4)*r,elev(x,y)+t*780)
          c.fillStyle=i%2?'#ffdfa2':colors[p.team]
          c.fillRect(a.x,a.y,2,5)
        }
        c.globalCompositeOperation='source-over'
      }
    }
    c.globalAlpha=1
  }
  c.restore()
}

// Only edit vertices within the two ripple radii. Keep the base terrain and
// its pathing grid immutable. The local height sampler follows the same mesh.
export function ritualGround50(bank){
  const patches=[]
  let age=-1
  const distance=(x,y)=>{
    const p=sites50[x>0?1:0]
    return Math.hypot(x-p.x,y-p.y)
  }
  function offset(r){
    if(age<0||r>1024)return 0
    // Keep the crater floor above the web map's fixed sea plane.
    const crater=-68*smooth(age/1.5)*smooth(1-r/512)
    const ripple=age<8?64*Math.sin(tau*(age-r/512))*Math.sin(Math.PI*r/1024)*Math.min(1,age*4,8-age):0
    return Math.max(-78,crater+ripple)
  }
  function collect(){
    for(const mesh of bank.children){
      const geometry=mesh.geometry,pos=geometry.attributes.position,points=[]
      for(let i=0;i<pos.count;i++){
        const r=distance(pos.getX(i),-pos.getZ(i))
        if(r<1024)points.push([i,pos.getY(i),r])
      }
      if(points.length)patches.push({geometry,pos,points})
    }
  }
  return {
    update(s){
      const next=s?.ritual50>=3?Math.min(8,s.time-blast50):-1
      if(next===age)return
      age=next
      if(!patches.length)collect()
      for(const {geometry,pos,points} of patches){
        for(const [i,y,r] of points)pos.setY(i,y+offset(r))
        pos.needsUpdate=true
        geometry.computeVertexNormals()
        geometry.computeBoundingSphere()
      }
    },
    height(x,y){
      if(age<0||Math.abs(y+2024)>1160||Math.abs(x)<1050||Math.abs(x)>3750)return 0
      const a=Math.floor(x/64)*64,b=Math.floor(y/64)*64,u=(x-a)/64,v=(y-b)/64
      const h=(i,j)=>offset(distance(a+i,b+j))
      return u+v<=1?h(0,0)*(1-u-v)+h(64,0)*u+h(0,64)*v:
        h(64,64)*(u+v-1)+h(64,0)*(1-v)+h(0,64)*(1-u)
    }
  }
}
