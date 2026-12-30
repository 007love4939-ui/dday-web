import {readFileSync as read,writeFileSync as write,readdirSync,mkdirSync} from 'node:fs'
const src=read('public/aiStrategy.js','utf8'), tactics=read('public/tacticsBot20.js','utf8')
const variants={
 spear: [src.replace("if(!keep || !own || life(own)<.73)return","if(!keep || !own || life(own)<.52)return").replace("const target=screen.sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep","const target=attackers.some(h=>h.maxHp>=3000 || dist2(h,keep)<1600**2) ? keep : screen.sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep").replace("guards.length>18","guards.length>32").replace("if(s.size!==2 || s.judgeId || !mine.length)return","if(s.size!==2 || s.judgeId || !mine.length)return"),
 tactics.replace("t.kind==='base'?160:0","t.kind==='base'?(ctx.finish?315:160):0")],
 march: [src.replace("if(!keep || !own || life(own)<.73)return","if(!keep || !own || life(own)<.45)return").replace("guards.length>18","guards.length>32").replace("if(important.length>1 || intruders.length>7","if(important.length>1 || intruders.length>9").replace("life(h)>.60","life(h)>.52").replace("const target=screen.sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep","const target=screen.filter(t=>dist2(t,keep)>750**2).sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep"),
 tactics.replace("t.kind==='base'?160:0","t.kind==='base'?(ctx.finish?330:160):0").replace("+1.6)/delay)","+(ctx.finish?1:1.6))/delay)").replace("h.maxHp*.42)","h.maxHp*(ctx.finish?.35:.42))")],
 rally: [src.replace("if(!keep || !own || life(own)<.73)return","if(!keep || !own || life(own)<.55)return").replace("guards.length>18","guards.length>32").replace("const target=screen.sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep","const target=screen.filter(t=>dist2(t,keep)>850**2).sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep").replace("dist2(guard,own)>2600**2 && important.length","dist2(guard,own)>3000**2 && important.length").replace("if(ctx.push && dest && (!hazard || ctx.finish && ctx.near>205) && !ctx.siege && !ctx.contested &&","if(ctx.push && dest && (!hazard || ctx.finish && ctx.near>150) && !ctx.siege && (!ctx.contested || ctx.finish && !ctx.outnumbered && closest>535) &&"),
 tactics.replace("t.kind==='base'?160:0","t.kind==='base'?(ctx.finish?340:160):0").replace("d>Math.max(ctx.finish && ctx.dest===t?1500:920","d>Math.max(ctx.finish && ctx.dest===t?1640:920")]
}
for (const [variant,[a,b]] of Object.entries(variants)){
  const dir='qa/results/experiment-'+variant+'/'
  mkdirSync(dir+'public',{recursive:true})
  mkdirSync(dir+'qa/results',{recursive:true})
  for(const file of readdirSync('public'))if(file.endsWith('.js')||file.endsWith('.json'))write(dir+'public/'+file,read('public/'+file))
  write(dir+'public/aiStrategy.js',a)
  write(dir+'public/tacticsBot20.js',b)
  const sim=read('qa/pace24.mjs','utf8').replace("const s=createGame({rules:'classic',size,slots,seed,fog:true})","const s=JSON.parse(readFileSync('qa/results/temp-2400.txt','utf8'))").replace("import {writeFileSync}","import {writeFileSync,readFileSync}")
  write(dir+'qa/run.mjs',sim)
}
