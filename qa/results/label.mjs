import fs from 'node:fs'
import path from 'node:path'
const root=process.cwd()
const v=Number(process.argv[2]||24)
const use=(f,fn)=>{
 const s=fs.readFileSync(f,'utf8')
 const n=fn(s)
 if(s!==n)fs.writeFileSync(f,n)
}
const tag=s=>s.replaceAll('dday19:', 'dday'+v+':').replaceAll('V19','V'+v).replaceAll('0.19.0','0.'+v+'.0').replaceAll('judgement.touch.v19','judgement.touch.v'+v).replaceAll('2019','20'+v).replaceAll('2029','20'+(v+10))
for(const f of ['public/index.html','public/main.js','public/net19.js','public/ui.js','public/lan19.js','public/mobile19.js','tools/play19.mjs','package.json','server.mjs','net19.mjs',...fs.readdirSync('qa').filter(p=>p.endsWith('.mjs')).map(p=>'qa/'+p)])use(f,tag)
use('net19lan.mjs',s=>s.replaceAll('judgement-19','judgement-'+v))
if(v>=22){
 use('server.mjs',s=>s.replace('rules:r.rules, locked:', 'rules:r.rules, fog:r.fog, locked:'))
 use('public/lobby19.js',s=>s.includes('Sương mù')?s:s.replace('labels[r.rules]}','labels[r.rules]} '+ "$"+"{r.fog&&r.rules!=='botbattle'?' · Sương mù':''}"))
}
const base=path.resolve(root,'..')
for(const lan of ['','LAN_']){
 const f='CHOI_'+lan+'V'
 const out=path.join(base,f+v+'.cmd')
 if(!fs.existsSync(out))fs.writeFileSync(out,tag(fs.readFileSync(path.join(base,f+'19.cmd'),'utf8')).replaceAll('NODE19','NODE'+v))
}
