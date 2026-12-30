import fs from 'node:fs'
import assert from 'node:assert/strict'
const get=f=>fs.readFileSync(f,'utf8')
for (const file of ['aiStrategy.js','tacticsBot20.js']){
 const name='public/'+file
 const original=get(name), evaluated=get('qa/results/experiment-march/'+name)
 const next=evaluated.replace('ctx.finish?.35:.42','ctx.finish ? .35 : .42')
    .replace('ctx.finish?1:1.6','ctx.finish ? 1 : 1.6')
    .replace('const target=screen.filter(t=>dist2(t,keep)>750**2).sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep',`// Once past the outer line, aim for the castle. The danger estimate
  // still counts every tower, including those inside the last 750 units.
  const target=screen.filter(t=>dist2(t,keep)>750**2)
    .sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep`)
 const diff=evaluated.split('\n').filter((line,i)=>line!==original.split('\n')[i])
 console.log(name,diff)
 assert(diff.length>0&&diff.length<=6)
 assert.equal(evaluated.split('\n').length,original.split('\n').length)
 if(file==='aiStrategy.js')assert(next.includes('life(own)<.45')&&next.includes('guards.length>32'))
 fs.writeFileSync(name,next)
}
const test='tests/pressure24.test.mjs'
fs.writeFileSync(test,get(test).replace('own.hp=own.maxHp/2','own.hp=own.maxHp*.44').replace("    front.hp=0\n    assert.equal(decide()[carry.id].to,away.id)","    front.x=away.x-dir*510\n    assert.equal(decide()[carry.id].to,away.id)\n    front.hp=0\n    assert.equal(decide()[carry.id].to,away.id)"))
for(const f of ['push24.mjs','resume24.mjs']){
 const to='qa/results/'+f
 assert(!fs.existsSync(to))
 fs.renameSync('qa/'+f,to)
}
