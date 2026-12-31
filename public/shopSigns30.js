// CSS-pixel bounds shared by the canvas overlay, RTS clicks and joystick taps.
// A sign always points at its own roof. Crowded signs shrink to a bag icon,
// then disappear if even the icon would obscure a hero or another merchant.
const overlap=(a,b)=>Math.abs(a.x-b.x)<a.w+b.w+3&&Math.abs(a.y-b.y)<a.h+b.h+2
const contains=(a,x,y,pad=0)=>Math.abs(x-a.x)<=a.w+pad&&Math.abs(y-a.y)<=a.h+pad

export function shopLayout30(sites,project,elev,w,h,actors,measure,hud=[]){
  if(!sites.length)return []
  const busy=hud.slice()
  for(const a of actors){
    const hero=a.u.kind==='hero'
    if(hero||a.u.boss||a.u.spawner)busy.push({x:a.x,y:(a.bar??(a.y-a.tall))-7,w:hero?67:57,h:hero?24:16})
  }
  const spots=[]
  for(const site of sites){
    const {x,y}=site,z=elev(x,y)
    const p=project(x,y,z)
    const radius=project(x+128,y,z).x-p.x
    // Negative scale places this point behind the perspective camera.
    if(!(radius>0)||p.x< -radius||p.x>w+radius||p.y< -radius)continue
    const head=project(x,y,z+245)
    if(head.y>h+radius)continue
    const rise=Math.max(0,p.y-head.y)
    spots.push({site,x:p.x,y:p.y-rise*.4,rx:radius,ry:Math.max(radius*.8,rise*.68),base:p,head})
  }
  for(const spot of spots){
    const {site,head}=spot
    const label=site.label||site.name
    const width=Math.ceil(measure(label)/2)+14
    const top=Math.round(Math.max(12,head.y-13))
    const left=Math.round(head.x)
    // Move a sign under the shop if the scoreboard covers the roof.
    const below=Math.round(spot.base.y+Math.min(spot.rx*.53,22)+13)
    const choices=[[width,top],[10,top],[width,below],[10,below]]
    for(const [half,y] of choices){
      const plate={x:left,y,w:half,h:10,label:half>10?label:'',below:y===below}
      if(plate.x<half+2||plate.x>w-half-2||y+10>h||busy.some(other=>overlap(plate,other)))continue
      if(spots.some(other=>other!==spot&&(contains(plate,other.base.x,other.base.y,6)||contains(plate,other.x,other.y,4))))continue
      busy.push(plate)
      spot.plate=plate
      break
    }
  }
  return spots
}

export function shopHit30(spots,x,y,touch){
  // At high zoom, prefer an explicit sign over the roof behind it. At low
  // zoom use normalized distance instead of making the first hit win.
  let closest=null,score=Infinity
  for(const a of spots){
    if(a.plate&&contains(a.plate,x,y))return a
    const min=touch?19:9
    let d=((x-a.x)/Math.max(a.rx,min))**2+((y-a.y)/Math.max(a.ry,min))**2
    if(touch&&a.plate&&contains(a.plate,x,y,5))d=Math.min(d,.85)
    if(d<=1&&d<score){score=d;closest=a}
  }
  return closest
}

function bag(c,x,y,color){
  c.strokeStyle=color;c.lineWidth=1.4
  c.beginPath()
  c.arc(x,y-2,2.4,Math.PI,2*Math.PI)
  c.moveTo(x-4,y-1.5);c.lineTo(x+4,y-1.5);c.lineTo(x+4.5,y+4)
  c.lineTo(x-4.5,y+4);c.closePath();c.stroke()
}

export function drawShops30(c,sites,project,elev,w,h,actors,small,cursor,tactical,reachable,hud){
  if(!sites.length)return []
  c.save()
  c.font=small?'bold 11px Arial':'bold 12px Arial'
  c.textBaseline='middle'
  c.textAlign='left'
  const spots=shopLayout30(sites,project,elev,w,h,actors,t=>c.measureText(t).width,hud)
  const hover=cursor&&shopHit30(spots,cursor.x,cursor.y,false)
  for(const a of spots){
    const near=reachable(a.site),over=a===hover
    const accent=over?'#fff2ba':near?'#efc472':'#bca984'
    if(tactical||over){
      const r=Math.max(12,a.rx)
      c.lineWidth=over?2:1.4
      c.strokeStyle=accent
      c.beginPath()
      c.ellipse(a.base.x,a.base.y,r,r*.72,0,0,Math.PI*2)
      c.fillStyle=tactical?'#2c2318ed':'#ffe59220'
      c.fill();c.stroke()
      if(tactical)bag(c,a.base.x,a.base.y,accent)
    }
    if(!a.plate)continue
    const {x,y,w:half,label}=a.plate
    c.fillStyle=over?'#493416f7':near?'#211a0fed':'#0e151ae0'
    c.strokeStyle=over?'#fff0bc':near?'#dfb564d9':'#bba16e99'
    c.lineWidth=1
    c.beginPath();c.roundRect(x-half+.5,y-9.5,half*2-1,19,5)
    c.fill();c.stroke()
    const dir=a.plate.below?-1:1
    c.beginPath();c.moveTo(x-4,y+9*dir);c.lineTo(x,y+13*dir);c.lineTo(x+4,y+9*dir)
    c.fillStyle=accent;c.fill()
    bag(c,x-half+10,y,accent)
    c.fillStyle=near||over?'#ffedc4':'#e6ded0'
    if(label)c.fillText(label,x-half+19,y+.5)
  }
  c.restore()
  return spots
}
