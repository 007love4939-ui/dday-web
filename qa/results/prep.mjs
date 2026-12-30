import fs from 'node:fs'
import path from 'node:path'
const list=[20,21,22,23,24]
for(const v of list){
 const root=path.resolve('../Judgement-V'+v)
 if(v!==24)fs.copyFileSync('qa/launch.mjs',path.join(root,'qa/launch.mjs'))
 const files=[]
 const visited=new Set()
 const read=file=>{
  if(visited.has(file))return
  visited.add(file)
  if(!fs.existsSync(file)){console.error('MISSING '+file);return}
  const src=fs.readFileSync(file,'utf8')
  for(const item of src.matchAll(/(?:from\s*|import\s*\(?\s*)['"](\.\.?\/[^'"]+\.m?js)['"]/g)){
   read(path.resolve(path.dirname(file),item[1]))
  }
 }
 for(const file of ['public/main.js','server.mjs','tools/play19.mjs'])read(path.join(root,file))
 console.log('V'+v,visited.size,'modules')
}
