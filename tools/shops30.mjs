// Static MDX pose sampler, run by shops30.py without a WebGL context.
import fs from 'node:fs'
import war from '../public/vendor/war3-fx.js'

function pose(g,k,nodes){
  const ids=g.Groups[g.VertexGroup[k]]||[]
  const v=g.Vertices.subarray(3*k,3*k+3)
  const n=g.Normals.subarray(3*k,3*k+3)
  const pos=[0,0,0],normal=[0,0,0]
  // In Classic SD, the vertex group uses equal weights for its node transforms.
  for(let i=0;i<3;i++){
    if(!ids.length){pos[i]=v[i];normal[i]=n[i];continue}
    for(const id of ids){
      const a=nodes[id].matrix
      pos[i]+=(a[i]*v[0]+a[i+4]*v[1]+a[i+8]*v[2]+a[i+12])/ids.length
      normal[i]+=(a[i]*n[0]+a[i+4]*n[1]+a[i+8]*n[2])/ids.length
    }
  }
  const d=Math.hypot(...normal)||1
  // JASS facing 270 degrees (+X to south), then map Z-up to Three Y-up.
  const point=[pos[1],pos[2],pos[0],normal[1]/d,normal[2]/d,normal[0]/d,
    ...g.TVertices[0].subarray(2*k,2*k+2)]
  if(!point.every(Number.isFinite))throw Error('Invalid MDX pose')
  return point
}

function bake(source){
  const m=war.parseMDX(Uint8Array.from(Buffer.from(source,'base64')).buffer)
  const r=new war.ModelRenderer(m)
  r.particlesController.update=r.ribbonsController.update=()=>{}
  const seq=m.Sequences.findIndex(s=>/^stand($|\s*-?\s*1$)/i.test(s.Name.trim()))
  if(seq<0)throw Error('No stand pose')
  r.setSequence(seq)
  r.update(1)
  const rd=r.rendererData
  const layers=[]
  for(let i=0;i<m.Geosets.length;i++){
    const g=m.Geosets[i]
    if(!g.Faces.length||rd.geosetAlpha[i]<.08)continue
    const vertices=Array.from({length:g.Vertices.length/3},(_,k)=>pose(g,k,rd.nodes))
    const mat=m.Materials[g.MaterialID]
    let team=false
    mat.Layers.forEach((l,k)=>{
      const tex=m.Textures[rd.materialLayerTextureID[g.MaterialID][k]]
      if(tex?.ReplaceableId===1){team=true;return}
      const alpha=typeof l.Alpha==='number'?l.Alpha:(r.interp.num(l.Alpha)??1)
      if(!tex?.Image||alpha<.01)return
      const filter=l.FilterMode||0
      // The player-colour underlay and its skin are drawn in one pass.
      // Modes 0/1 are opaque/cutout, 2 team colour, 3 alpha, 4/5 additive.
      const mode=team?2:filter<2?filter:filter+1
      const blend=mode<3?0:mode===3?1:2
      layers.push({vertices,faces:[...g.Faces],path:tex.Image,alpha:alpha*(rd.geosetAlpha[i]??1),mode,blend})
    })
  }
  if(!layers.length)throw Error('Empty shop')
  const all=layers.flatMap(l=>l.vertices)
  const extent=[0,1,2].map(k=>{
    const a=all.map(v=>v[k])
    return [Math.round(Math.min(...a)),Math.round(Math.max(...a))]
  })
  return {name:m.Sequences[seq].Name.trim(),layers,extent}
}
const meshes={}
for(const [code,source] of Object.entries(JSON.parse(fs.readFileSync(0,'utf-8')))){
  meshes[code]=bake(source)
}
process.stdout.write(JSON.stringify(meshes))
