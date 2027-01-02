// Direct local launcher. Keep the server in the console so Ctrl+C stops it.
import {createServer} from '../server.mjs'
import {spawn} from 'node:child_process'
import {networkInterfaces} from 'node:os'
import assert from 'node:assert/strict'

const check=process.argv.includes('--check')||process.argv.includes('--test')
const local=!process.argv.includes('--lan')
const host=local?'127.0.0.1':'0.0.0.0'
const app=createServer({host,...(local||check?{discovery:false}:{}),...(check?{accountFile:false}:{})})
let port
for(const candidate of (check?[0]:[2024,2034,0])){
  try{port=(await app.listen(candidate,host)).port;break}
  catch(e){if(e.code!=='EADDRINUSE'||!candidate)throw e}
}
const url='http://127.0.0.1:'+port+'/'
const startURL=local?url:url+'?mode=lan'
const stop=async()=>{await app.close();process.exit(0)}
process.once('SIGINT',stop)
process.once('SIGTERM',stop)
console.log('DDay Judgement V50   '+startURL)
if(!local)for(const list of Object.values(networkInterfaces()))for(const a of list){
  if(a.family==='IPv4'&&!a.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address))console.log('LAN   http://'+a.address+':'+port+'/')
}
if(check){
  try{
    const health=await (await fetch(url+'health')).json()
    assert.equal(health.version,'0.50.0')
    for(const p of ['','ritual50.js','ritualView50.js','rankClient50.js','flair50.js','rank50.css','fame50.js','fame50.css','honors50.js','timeStop41.js','summons42.js','summonData42.js','classicShop19.js','equipment.js','trade30.js','squad44.js','squadHud44.js','squadHud44.css','day45.js','fields45.js','classicAttack19.js','main.js','commanders36.js','unitScale36.js','heroScale37.js','guardPosts36.js','ui.js','install33.js','install33.css','auto35.js','autoHud35.js','auto35.css','scoreboard34.js','scoreboard34.css','manifest.webmanifest','sw33.js','mobile19.js','classicSkill19.js','menu19.js','sim.js','voice32.js','voice32.css','voiceRTC32.js','aiStrategy.js','footwork31.js','wave40.js','heroSpawn27.js','fountains28.js','fountainUI28.js','fountainArt28.js','abilities.js','classicAura25.js','classicBuff25.js','classicControl25.js','status25.js','creepData39.js','creepSkills39.js','net19.js','lan19.js','renderer.js','showcase.js','lobby19.js','pick29.js','pick29.css']){
      const res=await fetch(url+p)
      assert.equal(res.status,200,p)
      assert.ok((await res.text()).length>500,p)
    }
    for(const p of ['spells/nbfl.mdx','spells/ndfl.mdx','spells/anrl28.mdx','spells/anrm28.mdx','sfx/fountain28.wav',...['first-blood','double-kill','triple-kill','rampage'].map(name=>'sfx/announcer38/'+name+'.wav')]){
      const response=await fetch(url+'assets/'+p)
      assert.equal(response.status,200,p)
      assert.ok((await response.arrayBuffer()).byteLength>1000,p)
    }
    console.log('V50 HTTP OK')
  }finally{await app.close()}
}else{
  console.log('Giữ cửa sổ này mở khi chơi. Nhấn Ctrl+C để dừng máy chủ.')
  if(!process.argv.includes('--no-browser')&&process.platform==='win32')
    spawn('rundll32.exe',['url.dll,FileProtocolHandler',startURL],{stdio:'ignore',windowsHide:true}).on('error',()=>console.log('Mở '+startURL+' trong trình duyệt.')).unref()
}
