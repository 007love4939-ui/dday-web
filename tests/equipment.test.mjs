import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync } from 'node:fs'
import { ITEMS, HEROES } from '../public/data.js'
import { transact, gearTick, gearHit, shopBot, prepareItems, recommended } from '../public/equipment.js'
import { chains } from '../public/equipCatalog.js'
const catalogue = new Map(ITEMS.map(d=>[d.id,d]))
function fixture(){
  const h={code:HEROES[0].id,id:1,x:30,y:50,hp:1000,maxHp:1000,mp:500,maxMp:500,damage:30,armor:4,
    speed:280,gold:100000,wood:1000,team:0,level:1,items:[],kind:'hero'}
  const ally={...h,id:2,kind:'creep',hp:500}
  const foe={...h,id:3,team:1}
  const s={time:1,seed:42,units:[h,ally,foe]}
  const api={snap:(x,y)=>({x,y}),damage:(u,v,p)=>v.hp=Math.max(0,v.hp-p),heal:(u,v,p)=>v.hp=Math.min(v.maxHp,v.hp+p),emit:()=>{}}
  const issue=a=>transact(s,h,a,api)
  const buy=item=>assert.equal(issue({type:'buy',item}),undefined)
  const tick=(dt=.05)=>{s.time+=dt;gearTick(s,h,dt,api)}
  return {s,h,ally,foe,issue,buy,api,tick}
}
test('83 map articles have local icons and stat changes, reversible after selling',()=>{
  prepareItems(ITEMS)
  assert.equal(ITEMS.length,83)
  assert.equal(catalogue.size,83)
  for(const d of ITEMS){
    assert(existsSync(new URL('../public/'+d.icon,import.meta.url)),d.icon)
    const {h,buy,issue}=fixture()
    buy(d.id)
    assert.equal(h.items[0],d.id)
    assert.equal(issue({type:'sell',index:0,item:d.id}),undefined)
    assert.equal(h.maxHp,1000)
    assert.equal(h.maxMp,500)
    assert.equal(h.attackAt,undefined)
    assert.equal(h.damage,30)
    assert.equal(h.armor,4)
    assert.equal(h.speed,280)
    assert.equal(h.gold,100000-Math.ceil(d.gold/2))
    assert.equal(h.wood,1000-Math.ceil(d.wood/2))
  }
  for(const hero of HEROES)assert(recommended(hero).every(id=>catalogue.has(id)))
})
test('13 combinations can forge a result at six slots, respecting costs and invalid packets',()=>{
  const recipes=ITEMS.filter(d=>d.recipe)
  assert.equal(recipes.length,13)
  for(const d of recipes){
    const {h,buy,issue}=fixture()
    const combine=()=>issue({type:'craft',item:d.id})
    const signature=()=>JSON.stringify(h)
    buy(d.recipe.parts[0])
    const before=signature()
    assert(combine())
    assert.equal(signature(),before)
    for(let i=0;i<4;i++)buy('hslv')
    buy(d.recipe.parts[1])
    const gold=h.gold,wood=h.wood
    h.wood=0
    const poor=signature()
    assert(combine())
    assert.equal(signature(),poor)
    h.wood=wood
    assert.equal(combine(),undefined)
    assert.equal(h.items.length,5)
    assert.equal(h.items[0],d.id)
    assert.equal(h.gold,gold-d.recipe.gold)
    assert.equal(h.wood,wood-d.recipe.wood)
    assert.equal(h.gold,100000-d.gold+80-4*catalogue.get('hslv').gold)
    assert.equal(h.wood,1000-d.wood)
    for(const action of [{type:'craft',item:'hslv'},{type:'use',index:-1},{type:'sell',index:0,item:'hslv'},{type:'use',index:'0'},{type:'buy',item:'__proto__'}]){
      const prev=signature()
      assert(issue(action))
      assert.equal(signature(),prev)
    }
  }
})
test('six gear families progress on level gain at 5, 10, 15 and survive JSON save/restore',()=>{
  for(const chain of chains){
    const {h,buy,tick,issue}=fixture()
    buy(chain[0])
    for(let n=1;n<=15;n++){
      h.level=n
      tick()
      assert.equal(h.items[0],chain[Math.floor(n/5)])
      assert.deepEqual(JSON.parse(JSON.stringify(h)),h)
    }
    issue({type:'sell',index:0})
    assert.equal(h.damage,30)
    assert.equal(h.maxHp,1000)
  }
})
test('16 active gear actions handle targets, consumables and shared cooldowns',()=>{
  const active=ITEMS.filter(d=>d.active)
  assert.equal(active.length,16)
  for(const d of active){
    const {h,buy,tick,issue}=fixture()
    buy(d.id)
    buy(d.id)
    h.hp=370;h.mp=217
    const use=()=>issue({type:'use',index:0,item:d.id})
    assert.equal(use(),undefined,d.id)
    assert.equal(h.items.length,d.active.consume?1:2)
    assert.equal(h.gearCD[d.active.effect],d.active.cd)
    assert.match(use(),/hồi/)
    assert(Number.isFinite(h.x)&&Number.isFinite(h.y))
    for(let n=0;n<d.active.cd;n++)tick(1)
    assert.equal(h.gearCD[d.active.effect],undefined)
    if(d.id==='shas')assert.equal(h.speed,280+d.speed)
  }
})
test('drain, auras, burns, frost and lightning only affect eligible units',()=>{
  const {h,s,ally,foe,buy,api,tick}=fixture()
  buy('I02E')
  buy('I026')
  buy('I01P')
  buy('I015')
  buy('I017')
  h.hp=500
  h.swings=1
  gearHit(s,h,foe,180,api)
  assert(h.hp>500,'leech')
  assert(foe.slow>0)
  tick()
  assert.equal(foe.hp,950)
  assert(ally.boost>0)
  assert(ally.hp>500)
  tick()
  assert.equal(foe.hp,950)
})
test('Bot completes its build, uses activations and produces only valid commands',()=>{
  for(const role of ['tank','fighter','mage','archer','assassin','support']){
    const {s,h,issue,tick}=fixture()
    for(let n=0;n<36;n++){
      shopBot(s,h,a=>assert.equal(issue(a),undefined,JSON.stringify(a)),role)
      tick(.6)
    }
    assert.equal(h.items.length,6,role)
    assert(h.items.filter(k=>catalogue.get(k).recipe).length>=4,role)
  }
})
