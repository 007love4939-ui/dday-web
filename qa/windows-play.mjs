import {spawn} from 'node:child_process'
import {resolve} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {chromium,watch,shot,save} from './fixture.mjs'
import {createServer} from 'node:net'
const root=resolve('build/Judgement-Win64')
const guard=createServer()
await new Promise((ok,no)=>guard.once('error',no).listen(0,'127.0.0.1',ok))
const port=guard.address().port
await new Promise(ok=>guard.close(ok))
const url='http://127.0.0.1:'+port
const proc=spawn(resolve(root,'runtime/node.exe'),['server.mjs'],{cwd:root,windowsHide:true,env:{...process.env,HOST:'127.0.0.1',PORT:String(port)},stdio:['pipe','pipe','pipe']})
proc.stdout.on('data',c=>console.log(c.toString().slice(0,100)))
proc.stderr.on('data',c=>console.log(c.toString().slice(0,200)))
let browser
try{
 let up=false
 for(let i=0;i<100 && !up;i++){
   try {up=(await fetch(url+'/health')).ok}catch{}
   if(!up)await sleep(100)
 }
 assert(up,'Windows HTTP server unavailable')
 browser=await chromium()
 const page=await browser.newPage({viewport:{width:1320,height:742}})
 const issues=await watch(page)
 page.setDefaultTimeout(35000)
 await page.goto(url)
 await page.locator('#start').click()
 await page.locator('#loading').waitFor({state:'hidden'})
 await page.locator('#speed').click()
 await page.locator('#speed').click()
 await page.waitForFunction(()=>document.getElementById('timer')?.textContent!=='00:00')
 await page.locator('#menu').click()
 await page.locator('#save').click()
 await page.reload()
 await page.locator('#resume').click()
 await page.locator('#loading').waitFor({state:'hidden'})
 await page.waitForFunction(()=>document.getElementById('timer')?.textContent!=='00:00')
 const restored=await page.locator('#timer').innerText()
 const screen=await shot(page,'windows-play')
 console.log('Windows Solo',restored,issues)
 await save('windows-play',{restored,screen,issues})
 assert.deepEqual(issues,[])
} finally {
 if(browser)await browser.close()
 proc.stdin.end()
 if(proc.exitCode===null)proc.kill()
}
