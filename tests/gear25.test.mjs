import test from 'node:test'
import assert from 'node:assert/strict'
import {ITEMS} from '../public/data.js'
import {ruleItem,gearHit,gearTick,transact} from '../public/equipment.js'
import {put25,slow25,tick25,stun25,attackDamage25,attackRate25,armor25} from '../public/status25.js'

const article=(id,rules='classic')=>ruleItem(rules,ITEMS.find(d=>d.id===id))
function fixture(rules='classic'){
  const unit={kind:'creep',x:0,y:0,hp:500,maxHp:1000,armor:2,speed:300,damage:40,team:0}
  const h={...unit,kind:'hero',id:1,gold:100000,wood:1000,items:[],mp:200,maxMp:500,level:1}
  const ally={...unit,id:2,x:500},own={...unit,id:3,owner:h.id}
  const foe={...unit,id:4,team:1},other={...unit,id:5,kind:'hero'}
  const excluded=[foe,other,{...unit,id:6,x:901},{...unit,id:7,owner:other.id},
    {...unit,id:8,hp:0},{...unit,id:9,kind:'tower'}]
  const s={time:1,seed:0,rules,units:[h,ally,own,...excluded]}
  const api={emit(){},damage(){},snap:(x,y)=>({x,y})}
  const issue=(type,item,index=h.items.indexOf(item))=>transact(s,h,{type,item,index},api)
  const buy=item=>assert.equal(issue('buy',item),undefined,item)
  const pulse=()=>gearTick(s,h,.05,api)
  return {s,h,ally,own,foe,other,excluded,api,issue,buy,pulse}
}

const cases=[
  ['I01B',{power:.25,armor:4},/25%.*4 giáp.*Command.*Devotion/],
  ['I018',{power:.5,armor:8},/50%.*8 giáp.*Command.*Devotion/],
  ['I015',{power:.75,armor:12},/75%.*12 giáp.*Command.*Devotion/],
  ['I016',{power:1},/100%.*Command/],
  ['I019',{armor:18},/18 giáp.*Devotion/],
  ['I01A',{speed:.4,rate:.25},/40%.*25%.*Endurance/],
  ['I017',{regen:.01},/1% máu tối đa/]
]
test('V25 seven Classic auras match the map fields, targeting and shop descriptions',()=>{
  for(const [id,expected,desc] of cases){
    const {s,h,ally,own,excluded,pulse,buy,issue}=fixture()
    ally.x=id==='I017'?500:900
    excluded[2].x=ally.x+1
    const d=article(id)
    assert.equal(d.category,'aura')
    assert.match(d.desc,desc)
    buy(id)
    pulse()
    assert.deepEqual([h.hp,h.maxHp,h.damage,h.armor,h.speed],[500,1000,40,2,300])
    for(const target of [h,...excluded])assert.equal(target.fx25,undefined,id)
    for(const u of [ally,own]){
      assert.deepEqual(u.fx25,expected,id)
      assert.equal(u.shield,undefined)
      assert.equal(u.boost,undefined)
    }
    assert.equal(issue('sell',id),undefined)
    s.time+=1.1
    pulse()
    tick25(s,ally)
    assert.equal(ally.fx25,undefined)
  }
})

test('V25 strongest field wins against the same hero aura, including on the item carrier',()=>{
  for(const first of [false,true]){
    const {s,h,ally,other,pulse,buy}=fixture()
    for(const id of ['I015','I016','I019','I01A','I017'])buy(id)
    s.time+=10
    buy('I017')
    if(first)pulse()
    put25(s,ally,'command',h,2,{power:.3})
    put25(s,ally,'devotion',h,2,{armor:9})
    put25(s,ally,'endurance',h,2,{rate:.2,speed:.5})
    put25(s,ally,'dragonHeart',other,2,{regen:.01})
    if(!first)pulse()
    assert.deepEqual(ally.fx25,{power:1,armor:18,speed:.5,rate:.25,regen:.01})
    assert.equal(attackDamage25(ally,40),80)
    assert.equal(attackRate25(ally),1.25)
    assert.equal(armor25(ally),20)
    const saved=JSON.parse(JSON.stringify(ally))
    s.time+=1.1
    tick25(s,saved)
    assert.deepEqual(saved.fx25,{power:.3,armor:9,speed:.5,rate:.2,regen:.01})
  }
})

test('V25 pre-update Classic saves lose accelerated stats exactly once, including a sale before the first tick',()=>{
  for(const sell of [true,false]){
    const {s,h,ally,pulse,issue}=fixture()
    Object.assign(h,{items:['I017','I01A','I019'],hp:705,maxHp:1205,armor:6,speed:315,damage:50,
      gearVersion:21,gear:{creepRegen:22,creepAura:20,creepShield:60}})
    if(sell)assert.equal(issue('sell','I019'),undefined)
    pulse()
    assert.equal(h.gearVersion,25)
    assert.deepEqual([h.hp,h.maxHp,h.damage,h.armor,h.speed],[500,1000,40,2,300])
    assert.equal(ally.fx25.armor,sell?undefined:18)
    assert.equal(ally.fx25.regen,.01)
    assert.equal(ally.shield,undefined)
    assert.equal(ally.hp,500)
    s.time++
    pulse()
    assert.equal(h.maxHp,1000)
  }
})

test('V25 Fanaticism and Holy Stone use AIxk and A014 durations and cooldowns',()=>{
  const {s,h,buy,issue}=fixture()
  s.time=800
  buy('I000')
  assert.ok(issue('buy','I009'))
  h.items.push('I009') // A retained Holy Stone from a previous save.
  assert.equal(issue('use','I000'),undefined)
  assert.deepEqual(h.fx25,{rate:1,speed:.3,taken:.3})
  assert.equal(h.gearCD.fury,50)
  assert.equal(issue('use','I009'),undefined)
  assert.equal(h.immuneUntil,s.time+30)
  assert.equal(h.gearCD.stone,90)
  assert.equal(h.shield,undefined)
  assert.deepEqual(h.items,['I000'])
  s.time+=40
  tick25(s,h)
  assert.equal(h.fx25,undefined)
})

test('V25 item controls preserve concurrent effects and block locked consumables before spending',()=>{
  const {s,h,foe,buy,issue,api}=fixture()
  buy('wcyc')
  buy('shas')
  buy('stwp')
  h.hexUntil=s.time+1
  assert.match(issue('use','wcyc'),/biến hình/)
  assert.equal(h.gearCD,undefined)
  s.time++
  h.scrollLock25=s.time+1
  assert.match(issue('use','stwp'),/dịch chuyển/)
  assert.equal(h.items.includes('stwp'),true)
  stun25(s,foe,'bolt',h,8)
  assert.equal(issue('use','wcyc'),undefined)
  assert.equal(foe.liftUntil,s.time+5.6)
  assert.equal(foe.stun,8)
  assert.equal(h.gearCD.cyclone,10)
  slow25(s,h,'longSlow',foe,9,.3,.2)
  assert.equal(issue('use','shas'),undefined)
  tick25(s,h)
  assert.equal(h.slow,0)
  Object.assign(h.gear,{frost:1.5,shock:40})
  gearHit(s,h,foe,100,api)
  assert.equal(foe.slow,0)
  s.time+=5.6
  tick25(s,foe)
  gearHit(s,h,foe,100,api)
  assert.deepEqual([foe.moveSlow,foe.attackSlow],[.8,.25])
  s.time+=1.5
  tick25(s,foe)
  assert.deepEqual([foe.moveSlow,foe.attackSlow],[.8,0])
})

test('V25 accelerated item values and historical aura behavior remain available',()=>{
  for(const mode of ['fast','training']){
    const {h,ally,buy,pulse,issue}=fixture(mode)
    for(const id of ['I015','I017','I019','I01A','I000','I009'])buy(id)
    pulse()
    assert.deepEqual([ally.boost,ally.hp,ally.shield],[.28,522,60])
    assert.equal(ally.fx25,undefined)
    assert.equal(issue('use','I000'),undefined)
    assert.equal(h.buff,7)
    assert.equal(issue('use','I009'),undefined)
    assert.equal(h.shield,700)
    assert.equal(article('wcyc',mode).active.cd,22)
  }
})
