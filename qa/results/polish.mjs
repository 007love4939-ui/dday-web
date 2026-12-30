import path from 'node:path'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
const versions=[20,21,22,23,24]
for(const v of versions){
 const root=path.resolve('../Judgement-V'+v)
 const change=(file,fn)=>{
  const f=path.join(root,file)
  const s=fs.readFileSync(f,'utf8'),n=fn(s)
  if(s!==n)fs.writeFileSync(f,n)
 }
 if(v>=22){
  change('public/main.js',s=>s.replace("+' FPS · '+state.units.length", "+' FPS · '+visibleState().units.length"))
  change('public/mobile19.js',s=>s.replace("const key = 'judgement.touch.v22'","const key = 'judgement.touch.v"+v+"'").replace("??localStorage.getItem('judgement.touch.v"+v+"')","??localStorage.getItem('judgement.touch.v19')"))
  change('public/menu19.css',s=>s.includes('label.fog22')?s:s+'\n#home label.fog22{justify-content:start;gap:.55em;min-height:22px;font-size:clamp(11px,1.42vh,14px);color:#e2d7ba;cursor:pointer}\n#home label.fog22 input{margin:0;min-height:16px;accent-color:#ecc16d}\n')
 }
 // Version-specific launchers can use the bundled runtime, a sibling Windows installation, or PATH.
 change('../CHOI_V'+v+'.cmd',s=>s.includes('Judgement-V'+v+'\\runtime')?s:s.replace('"%NODE'+v+'%" tools','if exist "runtime\\node.exe" set "NODE'+v+'=runtime\\node.exe"\n"%NODE'+v+'%" tools').replace(/\r?\n/g,'\r\n'))
 if(v===24){
  change('public/replay24.css',s=>s.includes('/* playback layout */')?s:s+`
/* playback layout */
#hud:has(#playback24) :is(#event19,#statusBar){display:none}
#hud:has(#playback24) #banner19{top:calc(var(--safeTop) + var(--btn) + 76px);z-index:1;padding:4px 8px;font-size:clamp(12px,1.9vw,20px)}
#hud #playback24{z-index:5;top:calc(var(--safeTop) + var(--btn) + 9px)}
#hud #playback24 input{height:26px;min-height:24px;outline-offset:1px}
#hud #playback24 button{padding:3px 8px}
#hud:has(#playback24) #watch19{top:calc(var(--safeTop) + var(--btn) + 55px);max-width:35vw}
#hud:has(#playback24) #feed{top:calc(var(--safeTop) + var(--btn) + 101px)}
@media (max-width:480px){
 #hud #playback24{width:calc(100vw - 16px);padding:3px}
 #hud #playback24 button{padding:3px 4px}
 #hud:has(#playback24) #watch19{max-width:54vw}
}
`)
  change('qa/play24.mjs',s=>s.replace("  await snap('replay')","  await page.locator('#event19').waitFor({state:'hidden'})\n  await page.waitForFunction(()=>document.querySelector('#watch19').getBoundingClientRect().top>document.querySelector('#playback24').getBoundingClientRect().bottom)\n  await page.waitForTimeout(1500)\n  await snap('replay')"))
  change('public/main.js',s=>s.replace("  const win=state.winner===myHero()?.team","  const win=state.winner===myHero()?.team").replace("if(ok)storeRecording()", "if(ok)storeRecording()"))
 }
 const diff=(dir)=>fs.readdirSync(path.join(root,dir)).filter(f=>/\.(m?js|css|html)$/.test(f)).filter(f=>{let orig=path.join(root,'../Judgement-V19',dir,f);return !fs.existsSync(orig)||!fs.readFileSync(path.join(root,dir,f)).equals(fs.readFileSync(orig))})
 console.log(v,diff('public').join(' '),diff('tests').join(' '))
}
