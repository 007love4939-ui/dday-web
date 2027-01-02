// The control loop observes wall time, independent of simulation speed and replay.
const levels=['low','medium','high','ultra']
const presets={
  low:{dpr:1,width:960,hud:1.2,shadow:0},
  medium:{dpr:1.35,width:1550,hud:1.65,shadow:0},
  high:{dpr:1.8,width:2300,hud:2,shadow:1024},
  ultra:{dpr:2.5,width:3414,hud:2.5,shadow:2048}
}

export function resolution23(width,height,dpr,level,scale){
  const p=presets[level],edge=Math.max(width,height)
  return {
    hud:Math.min(dpr,p.hud,3510/edge),
    world:Math.min(dpr,p.dpr,p.width/edge)*scale,
    shadow:p.shadow
  }
}
export function createBudget23(small,deviceMemory){
  const limited=deviceMemory>0&&deviceMemory<=2
  const maxTier=limited?0:small?1:2
  // Preserve text and input coordinates. Drop expensive shadows before cutting
  // world pixels. Only the automatic setting may change the user's selection.
  let mode,tier,scale,frames,seconds,stalls,slow,fast,fps,shifts
  function resetWindow(){frames=seconds=stalls=0}
  function set(value){
    mode=levels.includes(value)?value:'auto'
    tier=mode==='auto'?maxTier:levels.indexOf(mode)
    scale=1
    resetWindow()
    slow=fast=fps=shifts=0
  }
  set('auto')
  function sample(dt){
    if(!(dt>0&&dt<.6)){
      resetWindow()
      slow=fast=0
      return
    }
    frames++;seconds+=dt
    if(dt>.045)stalls++
    if(seconds<1.2||frames<4)return
    fps=frames/seconds
    const under=fps<33||stalls/frames>.2
    const over=fps>54&&stalls/frames<.04
    resetWindow()
    if(mode!=='auto')return
    slow=under?slow+1:0
    fast=over?fast+1:0
    if(slow<2&&fast<6)return
    const oldTier=tier,oldScale=scale
    if(slow>=2){
      if(tier>=2)tier--
      else if(tier===1&&scale===1)scale=.86
      else if(tier>0){tier--;scale=1}
      else scale=Math.max(.64,Number((scale-.12).toFixed(2)))
    }else if(scale<1)scale=Math.min(1,Number((scale+.12).toFixed(2)))
    else if(tier<maxTier)tier++
    slow=fast=0
    if(oldScale!==scale||oldTier!==tier)shifts++
  }
  return {set,sample,get mode(){return mode},get level(){return levels[tier]},
    get fps(){return Math.round(fps)},get scale(){return scale},get shifts(){return shifts}}
}

// A conservative bound for models, health bars and projected shadows. Keep the
// last position briefly for camera panning without building new off-screen actors.
export function culled23(p,width,height,px,unit){
  const fixed=unit.kind==='base'||unit.kind==='tower'||unit.boss||unit.commander||unit.special||unit.invasion
  const radius=(fixed?455:(unit.kind==='hero'||unit.illusion)?305:230)*px*Math.max(1,unit.formScale||1)
  const top=(fixed?690:(unit.kind==='hero'||unit.illusion)?455:315)*px*Math.max(1,unit.formScale||1)+42
  return p.x< -radius||p.x>width+radius||p.y< -radius||p.y>height+top
}
