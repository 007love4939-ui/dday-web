/**
 * Convert Classic MDX to compact, directly GPU-sampleable skinning tracks.
 * Run after models_source.py. Requires war3-model 4.0.1 (build time only).
 */
const fs = require('node:fs')
const path = require('node:path')
const war = require(process.env.WAR3_MODEL || 'war3-model')
const temp = path.join(__dirname,'events_tmp')
const out = path.resolve(__dirname,'../public/assets/models')
const units = require(path.join(temp,'units.json'))
fs.mkdirSync(out,{recursive:true})
const textures={}, report={}
function skin(source) {
  const name=source.replace(/\\/g,'/').toLowerCase()
  const key=name.replace(/\.blp$/,'').replace(/[^a-z0-9]/g,'_').replace(/^units_|^buildings_/,'')
  if(textures[key] && textures[key]!==name) throw Error('Duplicate texture basename '+key)
  textures[key]=name
  return key
}
function choose(m,code){
  const find=(...patterns)=>patterns.map(p=>m.Sequences.findIndex(s=>p.test(s.Name.trim()))).find(i=>i>=0)
  if(['hcas','unp2'].includes(code))return {stand:find(/^stand upgrade second/i,/^stand/i)}
  if(code==='hgtw')return {stand:find(/^stand upgrade first/i,/^stand/i)}
  if(['owtw','hbar','usep'].includes(code))return {stand:find(/^stand/i)}
  return {
    stand: find(/^stand$/i,/^stand\s*-?\s*1$/i,/^stand/i),
    walk:find(/^walk$/i,/^walk/i),attack:find(/^attack$/i,/^attack\s*-?\s*1$/i,/^attack/i,/spell attack/i),
    spell:find(/^spell$/i,/^spell/i,/^stand channel/i),
    death:find(/^death$/i,/^death/i)
  }
}
function bake(code) {
  const m=war.parseMDX(Uint8Array.from(fs.readFileSync(path.join(temp,'u'+code+'.mdx'))).buffer)
  const r=new war.ModelRenderer(m)
  // Renderer never initializes a GL context. Skip effects during bone sampling.
  r.particlesController.update=r.ribbonsController.update=()=>{}
  const rd=r.rendererData,sels=choose(m,code)
  const fixed=Object.keys(sels).length===1
  if(sels.stand===undefined) throw Error('No stand')
  r.setSequence(sels.stand);r.update(1)
  const batches=new Map(),bones=new Map()
  // Merge geosets by skin. Team regions use the very same BLP's alpha
  // channel, applied over the player color instead of a cutout.
  const ghost=code==='E000'||code==='E005'
  for(let i=0;i<m.Geosets.length;i++){
    const g=m.Geosets[i]
    if(!g.Faces.length || rd.geosetAlpha[i]<.08)continue
    const mat=m.Materials[g.MaterialID],layers=mat.Layers.map((l,k)=>{
      const tex=m.Textures[rd.materialLayerTextureID[g.MaterialID][k]]
      const alpha=typeof l.Alpha==='number'?l.Alpha:(r.interp.num(l.Alpha)??1)
      return {tex,mode:l.FilterMode||0,alpha}
    }).filter(l=>l.tex && l.alpha>.05)
    const team=layers.some(l=>l.tex.ReplaceableId===1)
    const first=layers.find(l=>l.tex.Image && (l.mode<=2||ghost) &&
       !/splats?|glow|star|clouds|teamcolor|doodads0|rootbase|gutz|dust|deathsmug|rockparticle|flare|genericglow|shockwave|splash/i.test(l.tex.Image))
    if(!first&&!team)continue
    if(!first && g.Vertices.length<30)continue
    const name=first?skin(first.tex.Image):''
    if(!batches.has(name))batches.set(name,{v:[],f:[]})
    const {v,f}=batches.get(name), offset=v.length/10
    for(let k=0;k<g.Vertices.length/3;k++){
      const ids=g.Groups[g.VertexGroup[k]]||[]
      const key=ids.join(',')
      if(!bones.has(key))bones.set(key,{id:bones.size,ids})
      const mode=team?(first?1:2):(first?.mode===0?0:-1)
      v.push(...g.Vertices.subarray(3*k,3*k+3),...g.Normals.subarray(3*k,3*k+3),
         ...g.TVertices[0].subarray(2*k,2*k+2),bones.get(key).id,mode)
    }
    for(const index of g.Faces)f.push(offset+index)
  }
  if(!batches.size)throw Error('No visible geometry')
  const meta={batches:[],clips:{},bones:bones.size,frames:0}
  const verts=[],indices=[]
  for(const [name,{v,f}] of batches){
    meta.batches.push({skin:name,start:indices.length,count:f.length})
    const off=verts.length/10
    for(const index of f) indices.push(index+off)
    verts.push(...v)
  }
  meta.vertices=verts.length/10;meta.indices=indices.length
  if(meta.vertices>65535)throw Error('large mesh')
  const data=[],scales=[1,1,1,1,1,1,1,1,1,1,1,1]
  for(const [name,id] of Object.entries(sels)){
    if(id===undefined)continue
    const [start,end]=m.Sequences[id].Interval,len=end-start
    const frames=fixed?1:Math.max(6,Math.min(44,Math.ceil(len*(name==='stand'?.009:.018))))
    const duration=(name==='stand'?Math.min(6000,len):len)/1000
    meta.clips[name]={first:meta.frames,count:frames,duration:+duration.toFixed(3)}
    r.setSequence(id)
    for(let f=0;f<frames;f++){
      rd.frame=start+Math.max(0,len-1)*f/Math.max(1,frames-1)
      r.update(0)
      for(const {ids} of bones.values()){
        // Warcraft SD skinning uses the mean transform of the matrix group.
        for(let row=0;row<3;row++){
          for(let col=0;col<4;col++){
            let value=0
            for(const i of ids)value+=rd.nodes[i].matrix[4*col+row]
            value=ids.length?value/ids.length:+(row===col)
            if(!Number.isFinite(value))throw Error('Non-finite node '+ids)
            data.push(value)
            const j=row*4+col
            scales[j]=Math.max(scales[j],Math.abs(value))
          }
        }
      }
      meta.frames++
    }
  }
  // Measure the actual posed body. MDX sequence extents often include
  // projectiles and particles dozens of metres from the character.
  const pos=[[],[],[]]
  for(let j=0;j<verts.length;j+=10){
    for(let k=0;k<3;k++){
      const b=verts[j+8]*12+k*4
      pos[k].push(data[b]*verts[j]+data[b+1]*verts[j+1]+data[b+2]*verts[j+2]+data[b+3])
    }
  }
  for(const p of pos)p.sort((a,b)=>a-b)
  const extent=pos.map(p=>[p[Math.floor(p.length*.003)],p[Math.floor(p.length*.997)]])
  meta.floor=extent[2][0]
  meta.height=extent[2][1]-meta.floor
  meta.width=Math.max(...extent.slice(0,2).map(([a,b])=>b-a))
  if(!Number.isFinite(meta.height)||meta.height<1)throw Error('Invalid size')
  meta.scales=scales.map(s=>s/32767)
  const packed=Int16Array.from(data,(v,i)=>Math.round(v/meta.scales[i%12]))
  const json=Buffer.from(JSON.stringify(meta))
  const head=Buffer.alloc(4+Math.ceil(json.length/4)*4,32)
  head.writeUInt32LE(head.length);json.copy(head,4)
  const bytes=Buffer.concat([head,Buffer.from(Float32Array.from(verts).buffer),
    Buffer.from(Uint16Array.from(indices).buffer),Buffer.from(packed.buffer)])
  fs.writeFileSync(path.join(out,code+'.bin'),bytes)
  report[code]={path:units[code],bytes:bytes.length,n:meta.vertices,bones:meta.bones,
    h:Math.round(meta.height),w:Math.round(meta.width),floor:Math.round(meta.floor),
    skins:meta.batches.map(b=>b.skin),clips:Object.values(sels).map(i=>m.Sequences[i]?.Name||'-')}
}
for(const code of Object.keys(units)){
  try{bake(code)}catch(e){console.log('Failed',code,e.stack);process.exitCode=1}
}
fs.writeFileSync(path.join(temp,'textures.json'),JSON.stringify(textures,null,2))
fs.writeFileSync(path.join(__dirname,'events-report.json'),JSON.stringify(report,null,2))
