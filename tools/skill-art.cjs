// Only inspect supplied MDX files during the local art build.
const fs=require('node:fs'),path=require('node:path')
const [lib,dir,...ids]=process.argv.slice(2)
const war=require(lib), data={}
for(const name of ids){
 const m=war.parseMDX(Uint8Array.from(fs.readFileSync(path.join(dir,name+'.mdx'))).buffer)
 const seq=m.Sequences.map(s=>[s.Name.trim(),s.Interval[1]-s.Interval[0]])
 const images=[...new Set(m.Textures.map(t=>t.Image).filter(Boolean))]
 data[name]={seq,images}
}
process.stdout.write(JSON.stringify(data))
