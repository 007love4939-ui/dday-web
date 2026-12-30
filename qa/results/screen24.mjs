import fs from 'node:fs'
const file='public/aiStrategy.js'
const src=fs.readFileSync(file,'utf8')
const next=src.replace("if(guards.length>18 || guards.some(t=>t.damage>0 && !t.approach && dist2(t,keep)<925**2))return","if(guards.length>18)return")
.replace("  for(const h of ready){\n    if(h!==guard)plan.jobs[h.id]={type:'push',lane:keep.lane??1,to:keep.id,finish:true}\n  }",`  // Clear the near side of the perimeter together. Reachability and risk
  // are rechecked by planSiege before committing to the actual attack.
  const attackers=ready.filter(h=>h!==guard)
  if(!attackers.length)return
  const side=team?-1:1
  const screen=guards.filter(t=>t.damage>0 && (keep.x-t.x)*side>0 &&
    dist2(t,keep)<1480**2 && attackers.every(h=>!(t.approach>h.range+65)))
  const cost=t=>life(t)*325 + (t.x-keep.x)*side + Math.abs(t.y-keep.y)*.55
  const target=screen.sort((a,b)=>cost(a)-cost(b)||a.id-b.id)[0] || keep
  for(const h of attackers)plan.jobs[h.id]={type:'push',lane:target.lane??1,to:target.id,finish:true}`)
.replace('if(dest.kind===\'base\' && move(h,dest,issue))return',"if((dest.kind==='base' || job.finish) && move(h,dest,issue))return")
.replace('  ctx.judge=classic &&','  ctx.finish=ctx.push && job.finish\n  ctx.judge=classic &&')
.replace('  if(ctx.push && dest && (!hazard || job.finish && ctx.near>240) && !ctx.siege && !ctx.contested && dist2(h,dest)>1350**2){',`  if(ctx.push && dest && (!hazard || ctx.finish && ctx.near>205) && !ctx.siege && !ctx.contested &&
      dist2(h,dest)>(ctx.finish?900:1350)**2){`)
.replace('  if(s.rules!==\'classic\' || s.size!==2 || s.judgeId || !mine.length)return', "  if(s.size!==2 || s.judgeId || !mine.length)return")
fs.writeFileSync(file,next)
const tactics='public/tacticsBot20.js'
const t=fs.readFileSync(tactics,'utf8')
fs.writeFileSync('qa/results/beforePush24Tactics.js',t)
fs.writeFileSync(tactics,t.replace("if(d>Math.max(920,fixedReach(h,t)+160) && t.kind!=='base')continue","if(d>Math.max(ctx.finish && ctx.dest===t?1500:920,fixedReach(h,t)+160) && t.kind!=='base')continue")
.replace("const score=(t.kind==='base'?160:0)+(ctx.dest===t?24:0)","const score=(t.kind==='base'?160:0)+(ctx.dest===t?(ctx.finish && t.kind==='tower'?245:24):0)"))
const code=fs.readFileSync('qa/pace24.mjs','utf8')
fs.writeFileSync('qa/resume24.mjs',code.replace("import {writeFileSync}","import {readFileSync,writeFileSync}").replace('const s=createGame({rules:\'classic\',size,slots,seed,fog:true})',"const s=JSON.parse(readFileSync('qa/results/temp-2700.txt','utf8'))")
.replace('step(s,5)',`step(s,5)
  if(s.time%120===0||s.winner!==null){
    const ds=s.units.filter(t=>t.kind==='tower'&&t.hp>0&&!t.spawner&&t.team===1&&t.x<4800&&t.y<-850)
    const g=s.aiTeams[0].jobs
    console.log(s.time,s.score,bases.map(b=>Math.round(b.hp)),ds.map(t=>[t.id,Math.round(t.hp)].join('/')).join(' '),heroes.slice(0,2).map(h=>[Math.round(h.x),Math.round(h.y),h.tactic,g[h.id]?.to,h.target].join('/')).join(' '))
  }`).replace('pace24-', 'resume24-'))
