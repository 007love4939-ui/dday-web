// JDay199b GLaser / DLaser. Coordinates and deadlines are shared by the
// simulation, minimap, terrain and camera. Times are match seconds.
export const sites50=[
  {team:0,x:-2240,y:-2048,rx:512,ry:576},
  {team:1,x:2592,y:-2000,rx:544,ry:496}
]
export const warning50=1800, pan50=1920, blast50=1922, march50=1932
export const inside50=u=>sites50.some(p=>Math.abs(u.x-p.x)<=p.rx&&Math.abs(u.y-p.y)<=p.ry)
export function countdown50(s){
  if(s.ritual50===1){
    const n=Math.ceil(pan50-s.time)
    return 'Triệu hồi Chỉ huy · '+Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
  }
  if(s.ritual50===2)return 'Rời vùng triệu hồi ngay!'
  if(s.ritual50===3)return 'Chỉ huy xuất quân sau '+Math.ceil(march50-s.time)+'s'
  return ''
}
