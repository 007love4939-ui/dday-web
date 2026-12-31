// Isolated component harness. No sockets, game state or saved games are touched.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {resolve,extname,sep} from 'node:path'
import {chromium,root,watch} from './fixture.mjs'
const pub=resolve(root,'public')
const html=(await readFile(resolve(pub,'index.html'),'utf8')).replace(/<script type="module">[\s\S]*?<\/script>/g,'').replace(/<link rel="stylesheet" href="(?!styles\.css)[^"]+">/g,'').replace('</head>','<link rel="stylesheet" href="menu19.css"></head>')
const http=createServer(async(req,res)=>{
  const file=resolve(pub,'.'+new URL(req.url,'http://localhost/').pathname)
  if(!file.startsWith(pub+sep)&&file!==pub)return res.writeHead(404).end()
  try {
    const body=file===pub?html:await readFile(file)
    res.setHeader('Content-Type',({'.js':'application/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png'})[extname(file)]||'text/html; charset=utf-8')
    res.end(body)
  } catch {res.writeHead(404).end()}
})
await new Promise(r=>http.listen(0,'127.0.0.1',r))
const browser=await chromium()
try {
  const page=await browser.newPage({viewport:{width:1366,height:768},deviceScaleFactor:1})
  const issues=await watch(page)
  await page.goto('http://127.0.0.1:'+http.address().port)
  await page.evaluate(async()=>{
    const {renderHome}=await import('./menu19.js')
    const {HEROES}=await import('./data.js')
    const opts={team:0,size:3,rules:'classic',level:1,muted:false,autoFill:true,name:'Người chơi'}
    const ctx=window.ctx={opts,mode:'solo',endpoint:'127.0.0.1:1999',code:'',pass:'',saved:()=>null,chosen:t=>HEROES.find(h=>h.team===t),setting:(key,val)=>opts[key]=val}
    ctx.home=()=>{
      renderHome(ctx)
      if(ctx.mode!=='solo'){
        document.querySelector('#status').textContent='● Đã kết nối'
        document.querySelector('#address').textContent='http://192.168.1.123:1999'
        document.querySelector('#rooms').innerHTML='<button class="matchRow" data-room="B12BCD"><strong>B12BCD</strong><span>Long player name</span>3/6</button>'
      }
    }
    document.addEventListener('click',e=>{
      const d=e.target.closest('button')?.dataset
      if(!d)return
      if(d.mode)ctx.mode=d.mode
      else if(d.rules)opts.rules=d.rules
      else if(d.size)opts.size=+d.size
      else if(d.team)opts.team=+d.team
      else return
      ctx.home()
    })
    ctx.home()
  })
  const screens=new Map([['1366/classic','wide'],['915/classic','compact'],['390/classic','portrait'],['860/lan','lan'],['1366/custom','custom']])
  const matrix=[]
  for(const [width,height] of [[1366,768],[1280,720],[1024,768],[971,720],[915,412],[860,390],[810,375],[768,1024],[740,360],[667,375],[568,320],[390,844],[360,740],[320,568]]){
    await page.setViewportSize({width,height})
    for(const rule of ['classic','custom','lan']){
      await page.evaluate(rule=>{const {opts,home}=window.ctx;opts.rules=rule==='lan'?'classic':rule;window.ctx.mode=rule==='lan'?'lan':'solo';home()},rule)
      const info=await page.evaluate(()=>{
        const home=document.querySelector('#home')
        const controls=[...home.querySelectorAll('button,input,select')]
        const clipped=controls.filter(el=>el.clientWidth+2<el.scrollWidth||el.getBoundingClientRect().right>innerWidth+1).map(el=>'#'+(el.id||el.textContent.trim()))
        return {horizontal:home.scrollWidth>home.clientWidth,vertical:home.scrollHeight>home.clientHeight,clipped,actionBottom:Math.round(document.querySelector('.m19-action').getBoundingClientRect().bottom)}
      })
      matrix.push({width,height,rule,...info})
      const shot=screens.get(width+'/'+rule)
      if(shot)await page.screenshot({path:resolve(root,'qa/menu19-'+shot+'.jpg'),type:'jpeg',quality:86,animations:'disabled'})
    }
  }
  console.table(matrix.filter(m=>m.horizontal||m.clipped.length||(m.vertical&&m.rule==='classic')))
  assert.deepEqual(matrix.filter(m=>m.horizontal||m.clipped.length),[])
  await page.setViewportSize({width:1280,height:720})
  const click=s=>page.locator(s).click()
  await click('#solo')
  assert.equal(await page.locator('[data-rules]').count(),8)
  for(const mode of ['classic','fast','random','mid','training','botbattle','survival','custom']){
    await click('[data-rules="'+mode+'"]')
    assert.equal(await page.locator('[data-rules].on').getAttribute('data-rules'),mode)
    assert(await page.locator('#start').isVisible())
  }
  for(const [id,val,want] of [['level','150',100],['gold','-3',0],['cooldown','0.54',0.5],['waveInterval','2',5]]){
    const el=page.locator('[data-custom="'+id+'"]')
    await el.fill(val)
    await el.blur()
    assert.equal(Number(await el.inputValue()),want)
  }
  assert.equal(await page.locator('[data-custom="speed"]').count(),0)
  await click('#m19-reset')
  assert.equal(await page.locator('[data-custom="gold"]').inputValue(),'600')
  await click('[data-team="1"]')
  await click('[data-rules="survival"]')
  assert.equal(await page.evaluate(()=>ctx.opts.team),0)
  await click('#online')
  assert.equal(await page.locator('[data-rules]').count(),6)
  assert.equal(await page.locator('[data-rules].on').getAttribute('data-rules'),'classic')
  await page.locator('#pickMode').selectOption('random')
  assert.equal(await page.locator('#roster').count(),0)
  assert.equal(await page.locator('#level option').count(),5)
  await page.locator('#pickMode').selectOption('draft')
  assert(await page.locator('#roster').isVisible())
  assert(await page.locator('#network19').isVisible())
  assert.deepEqual(issues,[])
  console.log('Passed menu interactions and',matrix.length,'layout checks.')
} finally {await browser.close();http.closeAllConnections();http.close()}
