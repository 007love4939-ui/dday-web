import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium,withServer,watch,shot} from './fixture.mjs'

// Only the public CSS and the hall module run here, never the live rank API.
const browser=await chromium()
try{
 await withServer(async({url})=>{
  const p=await browser.newPage({viewport:{width:1280,height:780},hasTouch:true})
  const issues=await watch(p)
  const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8')
  await p.route(url+'/',r=>r.fulfill({contentType:'text/html',body:html.replace(/<script type="module">[\s\S]+?<\/script>/,'')}))
  await p.goto(url)
  if(!await p.locator('link[href="fame50.css"]').count())await p.addStyleTag({url:url+'/fame50.css'})
  await p.evaluate(async()=>{
   const {openFame50}=await import('./fame50.js'),{HEROES}=await import('./data.js')
   const {fresh50,describe50,apply50,equip50}=await import('./honors50.js')
   const name='Hoàng Vũ',profile=fresh50(name)
   for(let i=0;i<52;i++)apply50(profile,{mode:'solo',rules:'classic',size:3,team:0,win:i%4!==1,heroId:HEROES[i%3].id,time:320,kills:8,deaths:1,assists:7,towers:2,earned:7600,farm:72,damageDone:15200,healingDone:1200,firstBlood:1,doubleKills:2,tripleKills:1,rampages:0,maxSummons:0,stopKills:0,maxDeficit:0,botPick:false})
   const me=()=>({...describe50(profile),server:'Máy chủ thử nghiệm',pending:0,guest:true,linked:false})
   const modal=(kind,title,body)=>{
    document.querySelector('#veil').hidden=false
    const box=document.querySelector('#modal')
    box.className='panel '+kind
    box.innerHTML=`<div class="modalHead"><h2>${title}</h2><button class="square" id="close">×</button></div><div class="scroll">${body}</div>`
   }
   window.f50api={
    profile:async()=>me(),
    board:async(kind,heroId)=>{
     const d=me(),players=['Phong Vân','Hỏa Long','Bạch Nguyệt','Sơn Lâm','Ánh Dương','Chiến thần','Ngọc Hổ','Bóng Đêm']
     const rows=Array.from({length:100},(_,i)=>({
      rank:i+1,name:i===8?'A'.repeat(22):players[i%players.length]+(i>=8?i:''),heroId:kind==='hero'?heroId:HEROES[(i*5+1)%78].id,
      games:152,wins:115,points:4020-30*i,title:'Chinh phục',tier:'Huyền thoại',frame:'tier-'+(7-i%8)
     }))
     return kind==='friends'?{rows:[],mine:null,total:0}:{rows,total:102,mine:{name,rank:102,points:d.points,games:d.games,wins:d.wins}}
    },
    equip:async items=>{if(!equip50(profile,items))throw new Error('Chưa mở');return me()},
    account:()=>{window.f50account=true}
   }
   await openFame50({modal,close(){},api:window.f50api})
  })
  const click=async selector=>p.locator(selector).first().click()
  const check=async(name,width,height)=>{
   await p.setViewportSize({width,height})
   await p.evaluate(()=>document.fonts.ready)
   const overflow=await p.evaluate(()=>{
    const box=document.querySelector('#modal')
    const area=box.querySelector('.f50-scroll')
    return {width:Math.max(...[box,...box.querySelectorAll('.f50-scroll,.f50-bar,.modalHead,section,nav')].map(e=>e.scrollWidth-e.clientWidth)),height:area.clientHeight}
   })
   assert(overflow.width<=1&&overflow.height>=40,JSON.stringify({name,width,height,overflow}))
   if(process.argv.includes('--shots'))await shot(p,'fame50-'+name+'-'+width)
  }
  for(const [w,h] of [[1280,780],[390,844],[844,390],[568,320],[320,568]]){
   await click('[data-id=rank]')
   await p.waitForSelector('.f50-row')
   assert.equal(await p.locator('.f50-row[data-place]').count(),100)
   assert.equal(await p.locator('.f50-mine em').count(),0)
   assert.equal(await p.locator('.champ50').count(),3)
   assert.match(await p.locator('.f50-position').innerText(),/102/)
   await check('rank',w,h)
   await click('[data-id=achievements]')
   assert.equal(await p.locator('.f50-badge').count(),40)
   await click('.f50-badge summary')
   await check('achievements',w,h)
   await click('[data-id=mastery]')
   assert.equal(await p.locator('.f50-hero').count(),78)
   await click('.f50-hero summary')
   await check('mastery',w,h)
   await p.fill('[data-f50=search]','Muradin')
   assert((await p.locator('.f50-hero').count())>=1)
   await p.fill('[data-f50=search]','')
   await click('.f50-hero summary')
   await click('.f50-hero [data-f50=top]')
   assert.equal(await p.inputValue('[data-f50=kind]'),'hero')
   await check('hero',w,h)
   await p.selectOption('[data-f50=kind]','friends')
   await p.waitForSelector('.f50-empty')
   await check('empty',w,h)
   await p.selectOption('[data-f50=kind]','rank')
   await click('[data-id=rewards]')
   await click('[data-id=title]')
   const gear=p.locator('[data-f50=equip]:enabled')
   if(await gear.count()){
    const title=await gear.first().getAttribute('data-id')
    await gear.first().click()
    assert.equal(await p.locator('[data-f50=equip][aria-pressed=true]').getAttribute('data-id'),title)
   }
   await click('[data-id=frame]')
   await check('frames',w,h)
   await click('[data-id=season]')
   await check('season',w,h)
  }
  await click('[data-id=rank]')
  await p.evaluate(()=>{
   const get=window.f50api.board
   window.f50api.board=(kind,id)=>kind==='kills'?new Promise(done=>{window.completeOld=()=>done({rows:[],mine:null,total:0})}):get(kind,id)
  })
  await p.selectOption('[data-f50=kind]','kills')
  await p.selectOption('[data-f50=kind]','medals')
  await p.waitForSelector('.f50-row')
  await p.evaluate(()=>window.completeOld())
  assert.equal(await p.locator('.f50-row[data-place]').count(),100)
  await p.evaluate(()=>{window.f50api.board=async()=>{throw Error('Mất kết nối')}})
  await p.selectOption('[data-f50=kind]','rank')
  await p.waitForSelector('.f50-empty [data-f50=refresh]')
  assert.match(await p.locator('.f50-empty').innerText(),/Mất kết nối/)
  await click('[data-f50=account]')
  assert(await p.evaluate(()=>window.f50account))
  assert.deepEqual(issues,[])
  console.log('Fame UI passed desktop, narrow and touch landscape checks')
  await p.close()
 })
}finally{await browser.close()}
