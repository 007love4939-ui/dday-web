/** Browser smoke test for the real server with in-memory accounts.
 * A tiny page shell isolates the networking panel from rendering/game assets. */
import {createServer} from '../server.mjs'
import {chromium,shot,save} from './fixture.mjs'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'

const app=createServer({accountFile:false,discovery:false,host:'127.0.0.1',port:0})
const {port}=await app.listen()
const host='http://127.0.0.1:'+port
const browser=await chromium().catch(async e=>{await app.close();throw e})
console.log('Network QA browser ready')
const errors=[]
async function client(name,width,height) {
  const page=await browser.newPage({viewport:{width,height}})
  page.setDefaultTimeout(30000)
  page.on('pageerror',e=>errors.push(e.message))
  // Use a real loopback response to establish the network address space.
  await page.goto(host+'/health')
  await page.setContent('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/net19.css"><div id="veil"><div id="modal" class="panel"></div></div>')
  await page.evaluate(async name=>{
    const {initNetwork}=await import('/net19.js')
    const ws=new WebSocket(location.origin.replace('http','ws')+'/ws')
    const send=m=>ws.send(JSON.stringify(m))
    let room
    const modal=document.getElementById('modal')
    const net=initNetwork({send,connect:send,getEndpoint:()=>location.origin,getRoom:()=>room,
      toast:text=>window.notice=text,close:()=>modal.replaceChildren(),
      modal:(kind,title,html)=>{
        modal.className='panel '+kind
        modal.innerHTML='<div class="modalHead"><h2>'+title+'</h2></div><div class="scroll">'+html+'</div>'
      },
      setEndpoint:(url,mode,code)=>window.selection={url,mode,code}})
    ws.onmessage=e=>{
      const m=JSON.parse(e.data)
      if(m.type==='room')window.room=room=m.room
      if(m.type==='error')window.issue=m.message
      if(m.type==='list')m.addresses=['http://192.168.1.12:1999']
      net.receive(m)
    }
    await new Promise((ok,fail)=>{
      ws.onopen=ok
      ws.onerror=()=>fail(Error('Connection error'))
      setTimeout(()=>fail(Error('WebSocket open timeout')),15000)
    })
    window.net=net
    window.hostRoom=()=>send({type:'create',mode:'lan',name,team:0,size:1,level:1,rules:'classic',autoFill:true})
    send({type:'list'})
    net.panel()
  },name)
  const click=op=>page.locator('[data-n19="'+op+'"]').first().click()
  await page.fill('#net19-user',name)
  await page.fill('#net19-password',randomBytes(14).toString('hex'))
  await click('register')
  await page.waitForSelector('#net19-friend')
  console.log('Registered',name)
  return {page,click}
}
try{
  const a=await client('Linh',1024,584)
  const b=await client('Bach',790,380)
  await a.page.fill('#net19-friend','Bach')
  await a.click('request')
  await b.click('accept')
  await a.page.waitForSelector('[data-n19="remove"]')
  await a.page.evaluate(()=>window.hostRoom())
  await a.page.waitForFunction(()=>window.room||window.issue)
  assert.equal(await a.page.evaluate(()=>window.issue),undefined)
  await a.page.evaluate(()=>window.net.panel())
  await a.click('invite')
  await b.page.waitForSelector('[data-n19="acceptInvite"]')
  const mobile=await shot(b.page,'net19-friends')
  await b.click('acceptInvite')
  const selected=await b.page.evaluate(()=>window.selection)
  const code=await a.page.evaluate(()=>window.room.code)
  assert.deepEqual(selected,{url:host,mode:'lan',code})
  await a.click('qr')
  await a.page.waitForSelector('#net19-canvas')
  const url=await a.page.inputValue('#net19-link')
  assert.match(url,new RegExp('^http://[0-9.]+:[0-9]+/\\?mode=lan&room='+code+'$'))
  const qr=await shot(a.page,'net19-qr')
  assert.deepEqual(errors,[])
  await save('net19',{accounts:2,friends:true,invitation:true,qr,mobile,errors})
  console.log('Pass: server sessions, account panel, friend invitation, join selection, QR generation',qr,mobile)
} finally {
  await browser.close()
  await app.close()
}
