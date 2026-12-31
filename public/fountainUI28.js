import {fountainsFor,atFountain,fountainRadius} from './fountains28.js'

// Place the range guide on terrain, including the uneven outer bank.
export function drawFountains(ctx,s,me,project,elev,scale,cursor,canShow){
  for(const f of fountainsFor(s)){
    const p=project(f.x,f.y),head=project(f.x,f.y,elev(f.x,f.y)+245)
    if(p.x< -280||p.x>ctx.canvas.clientWidth+280||p.y< -260||head.y>ctx.canvas.clientHeight+120)continue
    const over=cursor && Math.hypot(p.x-cursor.x,(p.y+head.y)*.5-cursor.y)<Math.max(25,150*scale)
    const active=me?.team===f.team && atFountain(s,me) && (me.hp<me.maxHp||me.mp<me.maxMp)
    ctx.save()
    if(active||over){
      ctx.strokeStyle=f.team===me?.team?'#85f9c97d':'#ffc6878c'
      ctx.lineWidth=1.3
      ctx.beginPath()
      for(let i=0;i<=80;i++){
        const t=i*Math.PI/40
        const v=project(f.x+fountainRadius*Math.cos(t),f.y+fountainRadius*Math.sin(t))
        if(!i)ctx.moveTo(v.x,v.y)
        else ctx.lineTo(v.x,v.y)
      }
      ctx.stroke()
    }
    if(!canShow?.(f.code)){
      ctx.beginPath()
      ctx.arc(p.x,p.y,Math.max(11,96*scale),0,Math.PI*2)
      ctx.fillStyle=f.team?'#245522':'#752f24'
      ctx.fill()
      ctx.lineWidth=2;ctx.strokeStyle='#ffe0a5';ctx.stroke()
      ctx.textAlign='center';ctx.fillStyle='#ffffff';ctx.font='bold 22px Arial'
      ctx.fillText('+',p.x,p.y+7)
    }
    if((active||over)&&scale>.15){
      const label=over?f.name+'  ·  700':'+2% máu và mana/giây'
      ctx.font='bold 12px Arial'
      const width=ctx.measureText(label).width+18
      const x=Math.round(Math.max(width/2+4,Math.min(ctx.canvas.clientWidth-width/2-4,p.x)))
      const y=Math.max(21,Math.round(head.y)-18)
      ctx.fillStyle='#071b1bed';ctx.strokeStyle='#7bd4afbd'
      ctx.beginPath()
      ctx.roundRect(x-width/2,y-14,width,21,5)
      ctx.fill();ctx.stroke()
      ctx.textAlign='center';ctx.fillStyle='#a6ffcd';ctx.fillText(label,x,y+1)
    }
    ctx.restore()
  }
}
export function markFountains(ctx,s,x,y){
  for(const f of fountainsFor(s)){
    ctx.save();ctx.translate(x(f.x),y(f.y))
    ctx.fillStyle='#061616';ctx.fillRect(-8,-8,16,16)
    ctx.fillStyle='#8cffaa';ctx.fillRect(-6,-2,12,4);ctx.fillRect(-2,-6,4,12)
    ctx.restore()
  }
}
