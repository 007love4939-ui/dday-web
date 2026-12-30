import test from 'node:test'
import assert from 'node:assert/strict'
import {HEROES} from '../public/data.js'
import {createGame,command} from '../public/sim.js'
import {abilityTick} from '../public/abilities.js'
import {spellPlan} from '../public/classicSpells.js'
import {art,specs,beams} from '../public/spellArt.js'

function exercise(id,setup=()=>{}){
  const def=HEROES.find(d=>d.skills.some(s=>s.id===id))
  const index=def.skills.findIndex(s=>s.id===id)
  const slots=[0,1].flatMap(team=>HEROES.filter(d=>d.team===team&&d.id!==def.id).slice(0,2).map((d,i)=>({
    id:team*5+i,team,hero:team===def.team&&!i?def.id:d.id
  })))
  const s=createGame({size:2,rules:'fast',seed:483,slots})
  const heroes=s.units.filter(u=>u.kind==='hero')
  const h=heroes.find(u=>u.code===def.id)
  const ally=heroes.find(u=>u!==h&&u.team===h.team)
  const foes=heroes.filter(u=>u.team!==h.team)
  for(const [i,u] of [h,ally,...foes].entries())Object.assign(u,{
    x:i*81,y:-1952,hp:5000,maxHp:6000,mp:999,maxMp:999,level:16,skillLevels:[4,4,4,3]
  })
  s.events.length=0
  setup(h,ally,foes)
  const target=def.skills[index].kind==='heal'?ally:foes[0]
  assert.equal(command(s,h.slot,{type:'cast',index,target:target.id,x:target.x,y:target.y}),undefined,id)
  const e=s.events.find(e=>e.skillId===id&&e.kind==='skill')
  assert.ok(e,'Cast event '+id)
  const plan=spellPlan(JSON.parse(JSON.stringify(e)),s.units)
  return {s,h,foes,ally,e,plan}
}

test('All hero skills have preview art and valid drawing parameters',()=>{
  for(const d of HEROES)for(const skill of d.skills){
    const id=skill.id
    assert.ok(art[id],id)
    const jobs=spellPlan({skillId:id,id:3,kind:'skill',source:1,target:2,x:175,y:0,fromX:0,fromY:0,team:d.team},[],true)
    assert.ok(jobs.length,id)
    for(const j of jobs){
      assert.ok(specs[j.name]||beams[j.beam],id)
      assert.ok(j.life>0&&Number.isFinite(j.x+j.y+j.z+j.delay+j.life),id)
    }
  }
})
test('Clap follows the caster, hammers fly to the unit and all chain hops have endpoints',()=>{
  const clap=exercise('AHtc')
  assert.equal(clap.plan.find(j=>j.name==='thunderclapcaster').owner,clap.h.id)
  for(const v of clap.foes)assert.ok(clap.plan.some(j=>j.name==='thunderclaptarget'&&j.owner===v.id))
  const hammer=exercise('AHtb')
  assert.ok(hammer.plan.some(j=>j.end&&j.follow===hammer.foes[0].id))
  const chain=exercise('AOcl')
  const hops=chain.s.events.filter(e=>e.skillId==='AOcl'&&e.kind==='shot')
  assert.equal(chain.plan.length,0)
  assert.ok(hops.length>=2)
  for(const [i,e] of hops.entries()){
    const beam=spellPlan(e,chain.s.units).find(j=>j.beam)
    assert.equal(beam.owner,i?hops[i-1].target:chain.h.id)
    assert.equal(beam.follow,e.target)
  }
})
test('Spirit Link selects the shielded ally, radial hits use the area and Fate finds distant heroes',()=>{
  const link=exercise('A064')
  assert.equal(link.plan.find(j=>j.beam)?.follow,link.ally.id)
  const radial=exercise('A051',(h,ally,foes)=>{foes[0].x=735;foes[1].x=-130})
  assert.deepEqual(radial.e.victims,[radial.foes[0].id])
  assert.equal(radial.plan.filter(j=>j.name==='stormbolttarget').length,1)
  assert.equal(radial.plan.find(j=>j.name==='stormbolttarget').x,735)
  const fate=exercise('A07Y',(h,ally,foes)=>{foes[1].x=2300})
  for(const u of fate.foes)assert.ok(fate.plan.some(j=>j.owner===u.id))
})
test('Falling stars start on the actual pulse and survive a serialized state',()=>{
  const {s,h,plan}=exercise('A020')
  assert.equal(plan.length,0)
  const copy=JSON.parse(JSON.stringify(s))
  const caster=copy.units.find(u=>u.id===h.id)
  copy.time+=.31
  const landed=[]
  abilityTick(copy,caster,.31,{emit:(kind,v,msg,from,extra)=>landed.push({kind,x:v.x,y:v.y,fromX:from.x,fromY:from.y,...extra}),damage(){},heal(){}})
  const e=landed.find(e=>e.skillId==='A020')
  assert.ok(e?.pulse)
  const [job]=spellPlan(e,copy.units)
  assert.equal(job.owner,e.target)
  assert.equal(job.name,'starfalltarget')
  assert.ok(job.life>=3)
})
