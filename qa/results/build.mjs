import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
const base=path.resolve('..'),src=path.resolve('.'),orig=path.join(base,'Judgement-V19'),results=path.join(src,'qa/results')
const read=f=>fs.readFileSync(f,'utf8')
const features=[
 ['public/abilities.js','public/aiStrategy.js','public/classicBot19.js','public/classicSkill19.js','public/classicSkill20.js','public/skillMetrics.js','public/tacticsBot20.js','tests/classicBot20.test.mjs','tests/classicSkill20.test.mjs'],
 ['public/heroStats19.js','public/classicGear21.js','public/equipment.js','public/store19.js','public/store19.css','tests/equipment21.test.mjs','tests/roster.test.mjs','qa/equipment21.mjs'],
 ['public/vision22.js','public/menu19.js','public/effects.js','public/classicSpells.js','public/spellCues22.js','tests/spellCues22.test.mjs','tests/vision22.test.mjs','tests/fogNetwork22.test.mjs','tests/controlsMobile22.test.mjs','qa/controlsMobile22.mjs','public/mobile19.css','public/sim.js'],
 ['public/renderBudget23.js','public/renderer.js','tests/renderBudget23.test.mjs','public/transport23.js','tests/transportNet23.test.mjs','public/lan19.js']
]
const write=(folder,file,data)=>fs.writeFileSync(path.join(folder,file),data)
for(const v of [20,21,22,23]){
 const folder=path.join(base,'Judgement-V'+v)
 if(fs.existsSync(folder)){
   if(!fs.existsSync(path.join(results,'made'+v)))throw Error('Existing '+v)
 }else{
  fs.mkdirSync(folder)
  fs.writeFileSync(path.join(results,'made'+v),folder)
 }
 const fromBase=f=>fs.cpSync(path.join(orig,f),path.join(folder,f),{recursive:true,filter:from=>!from.startsWith(path.join(orig,'qa','results'))})
 for(const f of fs.readdirSync(orig))if(!['node_modules','public'].includes(f)||!fs.existsSync(path.join(folder,f)))fromBase(f)
 fs.mkdirSync(path.join(folder,'qa/results'),{recursive:true})
 for(const f of features.slice(0,v-19).flat())if(fs.existsSync(path.join(src,f)))fs.copyFileSync(path.join(src,f),path.join(folder,f))
 if(v>=21)write(folder,'public/main.js',read(path.join(results,'main'+v+'.js')))
 if(v===21)write(folder,'public/sim.js',read(path.join(results,'sim21.js')))
 if(v>=22){
  write(folder,'public/mobile19.js',read('public/mobile19.js').replaceAll('judgement.touch.v24','judgement.touch.v19'))
  if(v===22){
    write(folder,'server.mjs',read(path.join(results,'server22.mjs')))
    write(folder,'public/renderer.js',read(path.join(results,'renderer22.js')))
  }else{
    for(const f of ['public/net19.js','net19.mjs','server.mjs'])write(folder,f,read(f).replaceAll('2024','2019').replaceAll('0.24.0','0.19.0').replaceAll('V24','V19'))
  }
 }
 execFileSync(process.execPath,[path.join(results,'label.mjs'),v],{cwd:folder})
 console.log(folder)
}
