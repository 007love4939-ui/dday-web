import {heroScale37} from './heroScale37.js'

// Warcraft III Units/UnitUI.slk modelScale, overridden by JDay199b war3map.w3u usca.
// Keep the map rawcode separate from the mesh ID. Multiple troops share one mesh.
export const modelScale36=Object.freeze({
  Ecen:2,  Huth:1.9,  N010:2.1,  Nmag:1.8,  Utic:1.5,  e001:1.3,  e002:1.4,
  e00L:1.6,  earc:1,  ebal:1,  eshd:1.1,  h005:1.4,  h006:1.3,  h007:1.3,
  hcth:1.15,  hfoo:1,  hhes:0.9,  hkni:1,  hmpr:0.8,  hrif:1,  n001:3.2,
  n006:1.3,  n007:1.3,  n008:1.4,  n009:1.5,  n00A:1.6,  n00B:2.15,  n00E:1,
  n00G:1.35,  n00H:1.5,  n00I:3.2,  n00J:2,  n00U:1.5,  n00W:1.1,  n018:1.55,
  n01Z:2.5,  n020:1.5,  n02M:1.8,  nane:1,  nano:2,  nbdo:1.4,  nbld:1.1,
  nbwm:1.75,  nbzd:1.75,  ndqv:1.2,  ndrk:1,  ndrz:1,  nfel:1,  nfot:1.85,
  ngrd:1.75,  njgb:1.5,  nmgd:1.45,  nnws:1.55,  nowe:1.4,  nplg:1.3,  nrel:0.7,
  nrvi:0.9,  nrwm:1.75,  nsbm:2.2,  nsgb:1,  nskm:1.3,  nsln:1.8,  nssn:1,
  ntks:1,  ntrd:1.2,  ntrv:0.9,  nwzd:0.9,  o003:1.3,  ohun:1,  u002:1.4,
  u003:1.2,  u004:1.2,  u006:2,  u007:2.25,  u00G:1.8,  u00H:1,  u00I:1,
  u00J:1,  uabo:0.9,  ucry:0.9,  ugho:1,  umtw:1,  uskm:1,
})

export function sourceScale36(u){
  if(u.giant50)return 3*modelScale36[u.mapCode]
  if(u.commander)return modelScale36[u.mapCode]
  // Mirror images are simulated as creeps but display the caster's mesh.
  if(u.kind==='hero'||u.illusion){
    const code=u.code??u.mapCode
    return Object.hasOwn(heroScale37,code)?heroScale37[code]:undefined
  }
  if(u.vendor||u.spawner||u.worker||u.scout30||u.sapper30||u.kind!=='creep'||u.owner&&!u.hired||u.illusion||u.dummy)return
  return modelScale36[u.mapCode||u.code]??modelScale36[u.code]
}

const leaders=new Set(['h005','u002','e001','o003','h006','u003','h007','u004','hcth','n007','n009','n008','n00B','n006','n00A','e002'])
export function rank36(u){
  if(u.commander)return 'commander'
  if(u.boss)return 'boss'
  if(u.kind!=='creep'||u.owner||u.spawner||u.dummy)return ''
  if(leaders.has(u.mapCode||u.code))return 'leader'
  if(u.special||u.invasion||u.team===2||['nbzd','nbwm'].includes(u.mapCode))return 'special'
  return ''
}
