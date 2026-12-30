import {test} from 'node:test'
import assert from 'node:assert/strict'
import {themeAt,soundtrack,percent} from '../public/music24.js'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'

test('JDay 19.9b event music follows the classic clock and fast deadlines',()=>{
 for (const [at,end,name] of [[860,943,'PursuitTheme'],[1800,1890,'IllidansTheme'],[1923,2208,'PH1']]){
   for(const rule of ['classic','botbattle','custom','random','fast']){
    const start=Math.ceil(at/(rule==='fast'?4:1)),stop=Math.ceil(end/(rule==='fast'?4:1))
    assert.equal(themeAt(start-.05,rule),null)
    assert.equal(themeAt(start,rule),name)
    assert.equal(themeAt(stop-.05,rule),name)
    assert.equal(themeAt(stop,rule),null)
   }
   for(const rule of ['training','survival'])assert.equal(themeAt(at,rule),null)
 }
 assert.deepEqual([percent(NaN,35),percent(-4,100),percent(0,35),percent(120,35)],[35,0,0,100])
})
function rig(){
 const page=new EventTarget(),player=new EventTarget()
 Object.assign(player,{paused:true,plays:0,ended:false,
    async play(){this.paused=false;this.ended=false;this.plays++},
    pause(){this.paused=true},
    finish(){this.paused=true;this.ended=true;this.dispatchEvent(new Event('ended'))}
 })
 const music=soundtrack(player,page)
 const wake=()=>page.dispatchEvent(new Event('click'))
 const hide=hidden=>{page.hidden=hidden;page.dispatchEvent(new Event('visibilitychange'))}
 return {page,player,music,wake,hide}
}
test('Music starts on interaction, rotates without overlap, and changes on seek and exit',()=>{
 const {player,music,wake}=rig()
 music.configure(32,false)
 assert.equal(player.plays,0)
 wake()
 assert.equal(music.status(),'War3XMainScreen')
 assert.equal(player.loop,true)
 const battle=(time,team=0)=>music.update({rules:'classic',time},team)
 battle(0)
 assert.equal(player.loop,false)
 assert.equal(music.status(),'HumanX1')
 for(const title of ['NightElfX1','OrcX1','UndeadX1','HumanX1']){
   player.finish()
   assert.equal(music.status(),title)
 }
 battle(1924)
 const n=player.plays
 battle(1925)
 assert.equal(player.plays,n)
 assert.equal(music.status(),'PH1')
 player.finish()
 battle(2206)
 assert.equal(music.status(),'HumanX1')
 battle(860)
 assert.equal(music.status(),'PursuitTheme')
 battle(1800)
 assert.equal(music.status(),'IllidansTheme')
 music.update({winner:0})
 assert.ok(player.paused)
 music.update(null)
 assert.equal(music.status(),'War3XMainScreen')
 battle(0,1)
 assert.equal(music.status(),'UndeadX1')
})
test('Music can be completely disabled, restored after hiding, and retried after autoplay refusal',async()=>{
 const {player,music,wake,hide}=rig()
 music.configure(60,true)
 wake()
 assert.equal(player.plays,0)
 const normal=player.play
 player.play=async()=>{throw Object.assign(new Error('No gesture'),{name:'NotAllowedError'})}
 music.configure(60,false)
 await new Promise(resolve=>setImmediate(resolve))
 assert.match(music.status(),/Chạm/)
 player.play=normal
 wake()
 assert.equal(player.volume,.6)
 assert.equal(player.paused,false)
 hide(true)
 assert.ok(player.paused)
 music.update({rules:'fast',time:481})
 hide(false)
 assert.equal(music.status(),'PH1')
 assert.equal(player.paused,false)
 music.configure(0,false)
 assert.ok(player.paused)
 music.configure(25,false)
 assert.equal(player.volume,.25)
 assert.equal(player.paused,false)
})
test('Every referenced music recording ships as a non-empty local MP3',()=>{
 for(const name of ['War3XMainScreen','HumanX1','UndeadX1','NightElfX1','OrcX1','PursuitTheme','IllidansTheme','PH1']){
   const media=readFileSync(resolve('public/assets/music/'+name+'.mp3'))
   assert.ok(media.length>100000)
   assert.ok(media.subarray(0,3).toString()==='ID3'||media[0]===255)
 }
})
