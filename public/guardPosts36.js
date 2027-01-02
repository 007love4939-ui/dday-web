// JDay199b, gg_unit_Huth_0176 and gg_unit_Utic_0175. Front edges come from war3map.wpm.
export const posts=[
  {code:'Hpal',mapCode:'Huth',name:'Uther',x:-6082.7,y:-1772.4,facing:0,front:-6017},
  {code:'U001',mapCode:'Utic',name:'Tichondrius',x:6827.8,y:-2193.8,facing:Math.PI,front:6785}
]
// The camera looks north. Leave extra space south of each sentry for tree crowns.
export function atGuardPost36(x,y){
  return posts.some(p=>((x-p.x)/205)**2+((y-p.y+110)/353)**2<1)
}

// Gem of True Seeing (gemt, Adt1) grants detection within 1100 units.
// Detection does not remove cloak or replace the team's normal vision.
export function concealed36(s,team,v){
  if(!(v.cloakUntil>s.time)||team===v.team||v.fx25?.reveal39)return false
  if(team!==0&&team!==1)return true
  return !s.units.some(u=>u.commander&&u.hp>0&&u.team===team&&
    (u.x-v.x)**2+(u.y-v.y)**2<=u.detection36**2)
}
