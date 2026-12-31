import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { command,createGame,step,migrateGame } from '../public/sim.js'
import { sites30,dragons30,goods30 } from '../public/marketData30.js'
import { shops30,offers30,canReach30,deposit30 } from '../public/trade30.js'
import { inventoryItem30 } from '../public/equipment.js'
import { forge } from '../public/equipCatalog.js'
import { teamView } from '../public/vision22.js'

function fixture(rules='classic',team=0){
  const s=createGame({rules,size:2,seed:22,slots:[
    {id:0,team:0,hero:'Hmkg'},{id:1,team:0,hero:'Hpal'},
    {id:5,team:1},{id:6,team:1}]})
  const h=s.units.find(u=>u.slot===team*5)
  const ally=s.units.find(u=>u.slot===team*5+1)
  const enemy=s.units.find(u=>u.slot===(1-team)*5)
  Object.assign(h,{gold:100000,wood:10000})
  const issue=a=>command(s,h.slot,a)
  const buy=(site,item)=>issue({type:'market30',site,item})
  const use=index=>issue({type:'use',index,item:h.items[index]})
  return {s,h,ally,enemy,buy,issue,use}
}
const offer=(s,h,id,item)=>offers30(s,h,shops30(s).find(b=>b.id===id)).find(d=>d.id===item)
const clone=x=>JSON.parse(JSON.stringify(x))
test('V30 physical stores respect mode, duplicate rawcodes, faction and the 29:15 switch',()=>{
  for(const rules of ['classic','fast','mid','random','survival','training','custom','botbattle']){
    const count=rules==='training'?0:rules==='survival'?12:24
    const {s,h,buy}=fixture(rules)
    const sites=shops30(s)
    assert.equal(sites.length,count)
    assert.equal(new Set(sites.map(d=>d.id)).size,count)
    assert.equal(sites.filter(d=>!d.team).length,rules==='training'?0:12)
    s.time=1754.99
    assert.equal(shops30(s).some(d=>d.id==='ndrz'),false)
    if(rules==='training'||rules==='botbattle')assert.ok(buy('ngme0','tpow'))
    s.time=1755
    assert.equal(shops30(s).filter(d=>d.code==='ngme').length,rules==='classic'?0:(rules==='survival'?1:count/12))
    assert.equal(shops30(s).some(d=>d.id==='ndrz'),rules==='classic')
    if(rules==='classic'){
      assert.ok(buy('ngme0','tpow'))
      assert.ok(buy('ndrk','tstr'))
      assert.equal(buy('ndrz','tstr'),undefined)
      assert.equal(h.tomes.str,2)
    }
  }
})
test('V30 every sold article is reachable and uses its verified Classic price, stock and icon',()=>{
  const unique=new Set()
  for(const site of [...sites30,...dragons30]){
    const {s,h}=fixture('classic',site.team)
    if(dragons30.includes(site))s.time=1755
    assert.ok(canReach30(h,site),site.id)
    const before=JSON.stringify(s)
    const rows=offers30(s,h,site)
    assert.deepEqual(rows.map(d=>d.id),[...site.items,...site.units])
    assert.equal(JSON.stringify(s),before,'read-only preview')
    for(const row of rows){
      const g=goods30[row.id]
      assert.ok(row.name&&row.icon&&row.desc,row.id)
      assert.doesNotMatch(row.desc,/undefined|NaN/)
      assert.ok(existsSync(new URL('../public/'+row.icon,import.meta.url)),row.icon)
      assert.deepEqual([row.gold,row.wood],[g.gold,g.wood],row.id)
      assert.equal(row.count,s.time<g.start?0:g.stock,row.id)
      assert.equal(row.wait,Math.max(0,g.start-s.time),row.id)
      unique.add(row.id)
    }
  }
  assert.equal(unique.size,156)
})
test('V30 rejects forged purchases, remote access, dead heroes and wrong inventory without mutation',()=>{
  const {s,h,buy,issue}=fixture()
  const before=JSON.stringify(s)
  for(const [site,item] of [['ngme1','tpow'],['ngme','I00G'],['n00F','I00F'],['n005','I01W'],
    ['n02C','I010'],['__proto__','I00U'],['ngad','__proto__'],['ngad','constructor'],['ngad',['ankh']],
    ['nmer','hpea'],['ndrz','flag'],['h009','I00M'],['ngme','I001'],[null,'stwp']])assert.ok(buy(site,item))
  assert.ok(issue({type:'buy',item:'ankh'}))
  assert.equal(JSON.stringify(s),before)
  h.x=0
  assert.ok(buy('ngme0','tpow'))
  h.x=-5800
  h.hp=0
  assert.ok(buy('ngme0','tpow'))
  h.hp=100
  h.gold=399
  assert.ok(issue({type:'market30',site:'ngme0',item:'tpow',gold:0,slot:5}))
  assert.equal(h.gold,399)
})
test('V30 team stocks survive JSON saves, fog, a second buyer, B exchange and scheduled replenishment',()=>{
  const {s,h,ally,buy}=fixture()
  s.fog=true
  assert.equal(buy('ngme0','tst2'),undefined)
  assert.equal(command(s,ally.slot,{type:'classicShop',op:'buy',item:'tst2'}),undefined)
  const copy=migrateGame(clone(s))
  for(const state of [s,copy,teamView(s,0)])assert.equal(offer(state,h,'ngme0','tst2').count,8)
  assert.equal(offer(s,h,'ngme1','tst2').count,10)
  s.time=3
  assert.equal(offer(s,h,'ngme0','tst2').count,9)
  s.time=6
  assert.equal(offer(s,h,'ngme0','tst2').count,10)
  assert.equal(buy('ngad','stwp'),undefined)
  const before=JSON.stringify(s)
  assert.ok(buy('ngad','stwp'))
  assert.equal(JSON.stringify(s),before)
  assert.equal(offer(s,h,'ngad0','stwp').count,14)
})
test('V30 both factions can execute every physical offer and unsupported orders never touch a wallet',()=>{
  for(const site of [...sites30,...dragons30])for(const item of [...site.items,...site.units]){
    const {s,h,buy,ally,enemy}=fixture('classic',site.team)
    s.time=dragons30.includes(site)?1755:1300
    h.hp-=50
    if(item==='I00V')Object.assign(enemy,{hp:0,respawn:10})
    if(item==='I001'||item==='IC14'){
      ally.wood=38
      deposit30(s,ally)
    }
    const product=Object.keys(forge).find(id=>forge[id].token===item)
    if(product)h.items=forge[product].parts.slice()
    const row=offer(s,h,site.id,item)
    assert.equal(row.error,'',site.id+' '+item+' '+row.error)
    const {gold,wood}=h
    assert.equal(buy(site.id,item),undefined,site.id+' '+item)
    assert.equal(offer(s,h,site.id,item).count,row.count-1,item)
    if(item!=='I001'&&item!=='IC14'&&item!=='I00G'&&item!=='I00H')
      assert.deepEqual([h.gold,h.wood],[gold-row.gold,wood-row.wood],item)
    if(product)assert.deepEqual(h.items,[product])
    if(goods30[item].unit){
      const hire=s.units.find(v=>v.owner===h.id&&v.hired)
      assert.ok(hire,item)
      assert.equal(hire.mapCode,item)
      assert.ok(existsSync(new URL('../public/assets/models/'+hire.code+'.bin',import.meta.url)),hire.code)
      assert.equal(hire.maxHp,goods30[item].stats.hp,item)
    }
    for(const id of h.items)assert.ok(inventoryItem30(id)?.icon,id)
  }
})
test('V30 hero owns hired units, scoped no-repair and temporary tower rules function on both sides',()=>{
  for(const team of [0,1]){
    const {s,h,buy}=fixture('classic',team)
    s.time=300
    s.nextWave=s.nextRegular=400
    assert.equal(buy(team?'n02D':'n02C',team?'I011':'I010'),undefined)
    const towers=s.units.filter(u=>u.expires===480)
    assert.equal(towers.length,3)
    assert.deepEqual(towers.map(u=>u.lane),[0,1,2])
    assert.ok(towers.every(u=>u.team===team&&u.kind==='tower'&&u.maxHp===10000))
    assert.equal(buy(team?'npgf':'nefm',team?'h00Z':'h00J'),undefined)
    const sniper=s.units.at(-1)
    assert.equal(sniper.owner,h.id)
    assert.equal(sniper.damage,43.5)
    assert.equal(sniper.speed,270)
    assert.equal(sniper.range,450)
    s.noRepair=true
    assert.ok(buy(team?'npgf':'nefm',team?'ncpn':'nhew'))
    assert.ok(buy(team?'n01C':'nmer',team?'h00R':'hpea'))
    step(s,.1)
    assert.ok(Number.isFinite(sniper.x)&&Number.isFinite(sniper.y))
    s.time=480
    step(s,.05)
    assert.ok(!s.units.some(u=>towers.includes(u)))
  }
})
test('V30 extra inventory charges, activation and sale follow actual slot; invalid activations are free',()=>{
  const {s,h,buy,use,issue}=fixture()
  assert.equal(buy('ngad','ankh'),undefined)
  assert.equal(buy('ngad','wneu'),undefined)
  assert.equal(buy('n005','I00X'),undefined)
  assert.deepEqual(h.charges30,[0,5,0])
  assert.ok(use(1))
  assert.deepEqual(h.charges30,[0,5,0])
  h.root=3
  assert.equal(use(1),undefined)
  assert.equal(h.root,0)
  assert.equal(issue({type:'sell',index:0,item:'ankh'}),undefined)
  assert.deepEqual(h.charges30,[4,0])
  assert.equal(use(1),undefined)
  assert.deepEqual(h.items,['wneu'])
  const group=s.units.filter(u=>u.owner===h.id)
  assert.equal(group.length,8)
  assert.ok(group.every(u=>u.expires===120&&u.mode==='lane'&&Number.isFinite(u.waypoint)))
  assert.equal(issue({type:'sell',index:0,item:'wneu'}),undefined)
  assert.equal(h.charges30,undefined)
  step(s,.1)
})
test('V30 withdrawal requires permanent departure and cannot be collected twice or by another team',()=>{
  const {s,h,ally,enemy,buy}=fixture()
  Object.assign(ally,{gold:922,wood:38})
  const before=h.gold
  deposit30(s,ally)
  deposit30(s,ally)
  assert.deepEqual([ally.gold,ally.wood],[0,0])
  assert.ok(command(s,enemy.slot,{type:'market30',site:'ngme1',item:'I001'}))
  assert.equal(buy('ngme0','I001'),undefined)
  assert.equal(h.gold,before-1+922)
  assert.ok(buy('ngme0','I001'))
  s.time=1755
  const wood=h.wood
  assert.equal(buy('ndrz','IC14'),undefined)
  assert.equal(h.wood,wood+38)
  assert.ok(buy('ndrz','I001'))
})
test('V30 retraining returns earned points, and the blink dagger uses the hero facing',()=>{
  const {h,buy,issue,use}=fixture()
  assert.equal(issue({type:'upgrade',index:0}),undefined)
  assert.equal(buy('n005','tret'),undefined)
  assert.equal(use(0),undefined)
  assert.deepEqual([h.skillLevels,h.points],[[0,0,0,0],1])
  assert.equal(buy('n01X','desc'),undefined)
  const x=h.x
  assert.equal(use(0),undefined)
  assert.ok(h.x>x&&h.x<=x+600)
  assert.ok(use(0))
})
test('V30 the worker and cannon supply in B cannot corrupt physical queues with different timings',()=>{
  const {s,h,buy,issue}=fixture()
  const quick=item=>issue({type:'classicShop',op:'buy',item})
  assert.equal(quick('hpea'),undefined)
  assert.equal(quick('u00H'),undefined)
  assert.equal(offer(s,h,'n02C','u00H').count,3)
  assert.equal(buy('n02C','u00H'),undefined)
  assert.equal(offer(s,h,'n02C','u00H').count,2)
  assert.ok(buy('nmer','hpea'))
  s.time=300
  assert.equal(buy('nmer','hpea'),undefined)
  assert.equal(quick('hpea'),undefined)
  assert.equal(offer(s,h,'nmer','hpea').wait,1500)
  s.time=1800
  assert.equal(offer(s,h,'nmer','hpea').count,1)
  assert.equal(offer(s,h,'n02C','u00H').count,3)
})
test('V30 a carried aura expires after sale in Classic and accelerated games',()=>{
  for(const rules of ['classic','fast']){
    const {s,h,ally,buy,issue}=fixture(rules)
    assert.equal(buy('n01X','ward'),undefined)
    step(s,1)
    assert.equal(ally.fx25?.power,.15)
    assert.equal(h.fx25?.power,.15)
    assert.equal(issue({type:'sell',index:0,item:'ward'}),undefined)
    step(s,1.15)
    assert.equal(ally.fx25?.power,undefined)
  }
})
