import assert from 'node:assert/strict'
import { access, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { save, root } from './fixture.mjs'
import { BOUNDS, BASES, TOWERS, LANES, walkable } from '../public/world.js'

const report = {}
const finite = x => typeof x === 'number' && Number.isFinite(x)
const [x0, y0, x1, y1] = BOUNDS
assert(x0 < x1 && y0 < y1)
assert(!walkable(x0 - 1, 0) && !walkable(x1 + 1, 0))
assert.deepEqual(BASES, [[-4288, -1920], [4736, -2112]])
assert.equal(LANES.length, 3)
const jass = await readFile(join(root, 'source', 'map.j'), 'utf8')
const points = [...jass.matchAll(/CreateUnit\([^,]+,'(\w+)',(-?[.\d]+),(-?[.\d]+),/g)].map(([, id,x,y]) => [id, +x, +y])
for (const t of [...TOWERS,...BASES.map(([x,y], team) => ({x,y,team,code:team ? 'unp2' : 'hcas'}))]) {
  assert(points.some(([id,x,y]) => t.code === id && t.x === x && t.y === y),
    t.code + ' @ ' + t.x + ',' + t.y + ' not found in input map')
}
let samples = 0
for (const [index, path] of LANES.entries()) {
  assert(path[0][0] < path.at(-1)[0])
  for (const team of [0,1]) assert(TOWERS.some(t => t.lane === index && t.team === team))
  for (let i = 1; i < path.length; i++) {
    const [ax,ay] = path[i-1], [bx,by] = path[i]
    const n = Math.ceil(Math.hypot(ax-bx,ay-by)/16)
    for (let j = 0; j <= n; j++) {
      const x = ax + (bx-ax)*j/n, y = ay + (by-ay)*j/n
      assert(walkable(x,y),'Lane ' + index + ' blocked at ' + x + ',' + y)
      samples++
    }
  }
}
report.world = { lanes: LANES.length, walkableSamples: samples, towersMatchingMap: TOWERS.length, basesMatchingMap: BASES.length }
console.log('world', report.world)
if (process.argv.includes('--world')) process.exit(0)

const { HEROES, ITEMS } = await import('../public/data.js')
const { createGame, command, step } = await import('../public/sim.js')
const groups = [0,1].map(team => HEROES.filter(h => h.team === team))
assert(groups.every(x => x.length >= 3))
assert.equal(new Set(HEROES.map(h => h.id)).size, HEROES.length)
assert(ITEMS.length > 0)
assert.equal(new Set(ITEMS.map(i => i.id)).size, ITEMS.length)
const images = new Set()
for (const h of HEROES) {
  assert(h.name && h.id && h.model, 'Hero ' + h.id)
  assert([h.damage, h.speed, h.hp, h.range].every(v => finite(v) && v > 0), 'Stats ' + h.id)
  images.add(h.icon)
  assert.equal(h.skills.length, 4, h.id)
  for (const s of h.skills) {
    assert(s.name && s.kind && [s.cd, s.cost, s.power].every(finite), h.id + ' ' + s.name)
    images.add(s.icon)
  }
}
for (const i of ITEMS) {
  assert(i.name && i.id && [i.hp,i.damage,i.armor,i.speed,i.gold,i.wood].every(finite), 'Item ' + i.id)
  images.add(i.icon)
}
for (const file of images) {
  assert(file && !file.startsWith('http'), 'Invalid local icon ' + file)
  assert((await stat(join(root, 'public', file))).size > 30)
}
for (const file of ['sfx/battle.wav','sfx/ui.wav']) await access(join(root,'public','assets',file))
report.data = { heroesByTeam: groups.map(x => x.length), skills: HEROES.length * 4, items: ITEMS.length, distinctLocalIcons: images.size }
console.log('data', report.data)
const advance = (s, seconds) => {
  for (let n = 0; n < seconds*20 && s.winner === null; n++) step(s,0.05)
}
function check(s) {
  assert(s.time >= 0 && [null,0,1].includes(s.winner))
  assert.equal(new Set(s.units.map(u => u.id)).size, s.units.length)
  for (const u of s.units) {
    assert([u.x,u.y,u.facing,u.hp,u.maxHp].every(finite), JSON.stringify(u))
    assert(u.x >= x0 && u.x <= x1 && u.y >= y0 && u.y <= y1)
    if (u.kind === 'hero') {
      assert([u.mp,u.maxMp,u.xp,u.level,u.gold,u.wood,u.speed,u.damage,u.respawn,...u.cd,...u.skillLevels].every(finite))
      assert(u.items.length <= 6 && u.gold >= 0 && u.wood >= 0)
    }
  }
}
const slots = (size, me, offset = 0) => groups.flatMap((group,team) => Array.from({ length: size }, (_,i) => ({
  id:team*5+i, team, hero:group[(i+offset) % group.length].id, name:'A' + (i+team*5), bot:team*5+i !== me, level:(i+team+offset)%4
})))
report.scenarios = []
for (const size of [1,2,3,5]) for (const rules of ['classic','fast']) for (const me of [0,5]) {
  const s = createGame({slots:slots(size,me), size, rules, seed:1049})
  check(s)
  const hero = s.units.find(u => u.slot === me && u.kind === 'hero')
  assert(hero && !hero.bot)
  assert.equal(s.units.filter(u => u.kind === 'hero' && u.bot).length, size*2-1)
  assert.equal(s.lanes.length, rules === 'classic' ? 3 : Math.min(size,3))
  const [x,y] = LANES[s.lanes[0]][me === 0 ? 0 : LANES[s.lanes[0]].length-1]
  const oldX = hero.x
  assert(!command(s, me, {type:'move',x,y}))
  advance(s,0.5)
  assert(Math.abs(hero.x - oldX) > 1,'Hero failed to move')
  for (const order of ['group','push','attack','follow','defend','back']) {
    assert(!command(s, me, {type:'order',order}))
    assert.equal(s.orders[hero.team].order, order)
  }
  const item = ITEMS.find(i => i.gold <= hero.gold && i.wood <= hero.wood)
  assert(item, 'No affordable item at start')
  assert(!command(s, me, {type:'buy',item:item.id}))
  assert(hero.items.includes(item.id))
  assert(!command(s, me, {type:'sell',index:0}))
  assert(!command(s, me, {type:'auto'}))
  advance(s,20)
  check(s)
  assert(s.units.some(u => u.kind === 'creep'))
  const resumed = JSON.parse(JSON.stringify(s))
  advance(s, 8)
  advance(resumed, 8)
  assert.equal(JSON.stringify(resumed) === JSON.stringify(s), true, 'JSON round-trip simulation diverged')
  check(s)
  report.scenarios.push({size,rules,team: hero.team, bots: size*2-1, wave:s.wave, units:s.units.length})
}
let roundTrips = 0
for (let i=0;i<Math.max(...groups.map(x=>x.length));i+=5) {
  const s = createGame({slots:slots(5,-1,i), size:5, rules:'fast', seed:27+i})
  assert.equal(s.units.filter(u => u.kind === 'hero').length,10)
  advance(s,45)
  check(s)
  roundTrips++
}
report.botRounds = roundTrips
if (process.argv.includes('--finish')) {
  report.completed = []
  for (const size of [1,2,3]) {
    const s = createGame({slots:slots(size,-1), size, rules:'fast', seed:199})
    advance(s, 3600)
    check(s)
    assert([0,1].includes(s.winner), 'Did not finish in one hour of simulation')
    assert(s.units.some(u => u.kind === 'base' && u.team !== s.winner && u.hp <= 0) ||
      s.units.filter(u => u.kind === 'base').length === 1, 'Opponent base still alive')
    report.completed.push({size, seconds:s.time, winner:s.winner, score:s.score})
    console.log(report.completed.at(-1))
  }
}
if (!process.argv.includes('--sim')) await access(join(root,'public','assets','minimap.jpg'))
await save('contracts', report)
console.log('PASS', report.scenarios.length,'demo scenarios,',roundTrips,'full-bot lineup runs')
