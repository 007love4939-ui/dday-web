import assert from 'node:assert/strict'
import {createGame,command} from '../public/sim.js'
import {sites30} from '../public/marketData30.js'
import {HEROES} from '../public/data.js'

// Exercise the actual hire and stop orders on both sides of the map.
export function army(def,owned=14,rules='classic'){
  const team=def.team,slot=team*5
  const s=createGame({rules,size:1,seed:923,fog:true,slots:[
    {id:slot,team,hero:def.id,name:'Solo'},
    {id:5-slot,team:1-team,hero:team?'Hamg':'N023'}]})
  const h=s.units.find(u=>u.slot===slot)
  assert.equal(h.code,def.id)
  Object.assign(h,{gold:20000,wood:400,mp:3000,maxMp:3000,level:25,points:0,spawnUntil:0,mode:'stop'})
  const site=sites30.find(x=>x.team===team&&x.units.includes('nC09'))
  const sequence=team?['n01D','n01H','o009','n01E','n01I','n01F','n01J','n01K','z000','nC09']:['nfgb','nftb','ocat','nhrw','nC09']
  const soldiers=[]
  for(const item of sequence.filter(x=>site.units.includes(x))){
    while(soldiers.length<owned){
      if(command(s,slot,{type:'market30',site:site.id,item}))break
      const u=s.units.at(-1)
      assert.equal(u.owner,h.id)
      soldiers.push(u)
      assert.equal(command(s,slot,{type:'squad44',op:'stop',ids:[u.id]}),undefined)
    }
  }
  assert.equal(soldiers.length,owned)
  return {s,h,slot,soldiers}
}

export function setup(id,owned=14,rank=1){
  const def=HEROES.find(hero=>hero.skills.some(a=>a.id===id))
  const index=def.skills.findIndex(a=>a.id===id)
  const match=army(def,owned)
  match.h.skillLevels[index]=rank
  return {...match,def,index,action:{type:'cast',index}}
}
