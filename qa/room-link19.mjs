import {createServer} from '../server.mjs'
import {chromium} from './fixture.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const app=createServer({port:0,host:'0.0.0.0',accountFile:false,discovery:false})
const browser=await chromium()
try{
 const {port}=await app.listen()
 const errors=[]
 const host=await browser.newPage({viewport:{width:1366,height:768}})
 const guest=await browser.newPage({viewport:{width:915,height:412},hasTouch:true})
 for(const p of [host,guest]){
  p.setDefaultTimeout(60000)
  p.on('pageerror',e=>errors.push(e.message))
 }
 await host.goto('http://127.0.0.1:'+port+'/')
 await host.click('#lan')
 await host.waitForSelector('#status.connected')
 await host.click('#lanOptions')
 await host.click('[data-size="1"]')
 await host.click('#lanApply')
 await host.fill('#name','An')
 await host.click('#create')
 await host.waitForSelector('#home.lobby')
 await host.click('#invite19')
 const url=new URL(await host.inputValue('#net19-link'))
 assert.equal(url.port,String(port))
 assert.match(url.hostname,/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/)
 assert.equal(url.searchParams.get('mode'),'lan')
 const code=url.searchParams.get('room')
 assert.ok(code)
 assert.deepEqual([...url.searchParams.keys()].sort(),['mode','room'])
 await guest.goto(url.href)
 await guest.waitForSelector('#status.connected')
 assert.equal(await guest.inputValue('#code'),code)
 assert.equal(await guest.locator('#code').isVisible(),false)
 assert.equal(await guest.locator('#endpoint').isVisible(),false)
 await guest.fill('#name','Bình')
 await guest.locator('.lanRoom.invited').tap()
 await guest.waitForSelector('#home.lobby')
 await guest.locator('#home.lobby').getByText('An',{exact:true}).first().waitFor({timeout:6000}).catch(()=>{})
 const lobby=await guest.locator('#home.lobby').innerText()
 assert.ok(lobby.includes('An')&&lobby.includes('Bình'))
 assert.equal(await guest.locator('#home.lobby [data-team][aria-pressed="true"]').getAttribute('data-team'),'1')
 assert.deepEqual(errors,[])
 const result={pass:true,host:'loopback',guest:'same PC via private IPv4',viewport:'915x412',mode:'lan',roomCodePrefilled:true,distinctPlayers:true,errors}
 await writeFile(new URL('results/room-link19.json',import.meta.url),JSON.stringify(result,null,2))
 console.log(result)
}finally{
 await browser.close()
 await app.close()
}
