import {createRequire} from 'node:module'
import {withServer} from './fixture.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const context=await chromium.launchPersistentContext('',{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,headless:true})
const check=async(url)=>{
const p=context.pages()[0]||await context.newPage()
await p.addInitScript(()=>{window.prompts33=0;addEventListener('beforeinstallprompt',()=>window.prompts33++)})
await p.goto(url,{timeout:55000,waitUntil:'domcontentloaded'})
await p.waitForSelector('#options33')
await p.evaluate(async()=>{await navigator.serviceWorker.ready})
await p.click('#later33')
await p.click('#options33')
await p.waitForFunction(()=>window.prompts33>0,null,{timeout:6000}).catch(()=>{})
const dev=await context.newCDPSession(p)
await dev.send('Page.enable')
const report=await dev.send('Page.getInstallabilityErrors')
console.log('Normal Chrome profile',await p.title(),JSON.stringify(report),'beforeinstallprompt count',await p.evaluate(()=>window.prompts33))
if(report.installabilityErrors.length||!(await p.evaluate(()=>window.prompts33>0)))process.exitCode=1
}
try{if(process.argv.includes('--render'))await check('https://dday-web.onrender.com/');else await withServer(({url})=>check(url))}finally{await context.close()}
