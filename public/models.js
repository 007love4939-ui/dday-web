// Warcraft III Classic MDX meshes and sampled matrix-group animation tracks.
// Geometry, clips and skin textures are shared across all instances in a match.
import {sourceScale36} from './unitScale36.js'
import * as T from './vendor/three.js'
import { codes } from './assets/models/index.js'

const path = 'assets/models/'
// Dimensions for the pending mesh and automatically framed portraits.
const heights = {hero:212,creep:127,tower:334,base:424}
const colors = [0x2385ff,0xf52f49,0xe6b250]
const airborne = new Set(['ngrd','nrwm','nbdo','ndrz','ndrk'])
const aliases = {h005:'hfoo',u002:'ugho',u00I:'u00H',ndrk:'nbdo'}
const resourceCode = code => Object.hasOwn(aliases,code)?aliases[code]:code
const vertexShader = `
  attribute vec2 groupMode;
  uniform sampler2D tracks;
  uniform vec2 stepUV;
  uniform vec3 pose;
  uniform vec4 sourcePose;
  varying vec2 st;
  varying vec3 light;
  varying float mode;
  varying float edge;
  vec4 sampleClip(float u,vec3 frame){
    vec4 a=texture2D(tracks,vec2(u,(frame.x+0.5)*stepUV.y));
    vec4 b=texture2D(tracks,vec2(u,(frame.y+0.5)*stepUV.y));
    return mix(a,b,frame.z);
  }
  // Blend the outgoing pose only during a short state change.
  vec4 row(float n){
    float u=(groupMode.x*3.0+n+0.5)*stepUV.x;
    vec4 cur=sampleClip(u,pose);
    if(sourcePose.w>0.)cur=mix(cur,sampleClip(u,sourcePose.xyz),sourcePose.w);
    return cur;
  }
  void main() {
    vec4 a=row(0.), b=row(1.), c=row(2.);
    vec4 p=vec4(position,1.);
    vec3 pos=vec3(dot(a,p),dot(b,p),dot(c,p));
    vec3 n=normalize(mat3(modelMatrix)*vec3(dot(a.xyz,normal),dot(b.xyz,normal),dot(c.xyz,normal)));
    vec3 world=(modelMatrix*vec4(pos,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    float sunlight=max(dot(n,normalize(vec3(-0.48,0.79,0.37))),0.);
    float backlight=max(dot(n,normalize(vec3(0.55,0.32,-0.76))),0.);
    float rim=1.-clamp(dot(n,normalize(cameraPosition-world)),0.,1.);
    light=vec3(0.73,0.76,0.86)+sunlight*vec3(0.79,0.7,0.6)
      +backlight*vec3(0.16,0.25,0.29)+rim*rim*0.10;
    edge=rim*rim;
    mode=groupMode.y;
    st=uv;
  }
`
const fragmentShader = `
  uniform sampler2D skin;
  uniform vec3 team;
  uniform vec3 tint;
  uniform float lockGlow;
  varying float edge;
  varying vec2 st;
  varying vec3 light;
  varying float mode;
  void main() {
    vec4 tex=texture2D(skin,st);
    if(mode< -0.5 && tex.a<0.46)discard;
    vec3 base=mode>1.5?team:mode>0.5?mix(team,tex.rgb,tex.a):tex.rgb;
    vec3 rgb=base*light*tint+vec3(1.0,.45,.02)*lockGlow*(.11+edge);
    gl_FragColor=vec4(rgb,1.);
    #include <colorspace_fragment>
  }
`
// Use identical skinned vertices in the shadow pass. A regular depth material
// would project the bind pose while the unit was casting or running.
const shadowVertex = vertexShader.slice(0,vertexShader.indexOf('    vec3 n='))+
  '    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.); }'
const shadowFragment = `
  #include <packing>
  void main(){gl_FragColor=packDepthToRGBA(gl_FragCoord.z);}
`
const muted = new T.Vector3(1,1,1)
function tint(code){
  if(code==='E000'||code==='E005')return new T.Vector3(.62,1.3,1.65)
  if(code==='Nfir'||code==='U000')return new T.Vector3(1.55,1.18,.87)
  return muted
}
function unpack(buf,compact){
  const n=new DataView(buf).getUint32(0,true)
  const info=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n-4)))
  const mesh=new T.BufferGeometry()
  const verts=new T.InterleavedBuffer(new Float32Array(buf,n,info.vertices*10),10)
  for(const [name,count,offset] of [['position',3,0],['normal',3,3],['uv',2,6],['groupMode',2,8]]){
    mesh.setAttribute(name,new T.InterleavedBufferAttribute(verts,count,offset))
  }
  const offset=n+info.vertices*40
  mesh.setIndex(new T.BufferAttribute(new Uint16Array(buf,offset,info.indices),1))
  info.batches.forEach((b,i)=>mesh.addGroup(b.start,b.count,i))
  const data=new Int16Array(buf,offset+info.indices*2)
  // Retain full precision for older WebGL devices without 16-bit textures.
  const floats=compact?new Uint16Array(data.length):new Float32Array(data.length)
  for(let i=0;i<data.length;i++){
    const value=data[i]*info.scales[i%12]
    floats[i]=compact?T.DataUtils.toHalfFloat(value):value
  }
  const tracks=new T.DataTexture(floats,info.bones*3,info.frames,T.RGBAFormat,compact?T.HalfFloatType:T.FloatType)
  tracks.needsUpdate=true
  return {info,mesh,tracks}
}
// Build a cheaper index buffer only for distant actors. Never merge different
// skeletal groups or material batches. Vertex/animation buffers stay shared.
function distantMesh(asset){
  if(asset.lod)return asset.lod
  const {mesh,info}=asset
  const geometry=new T.BufferGeometry()
  for(const [key,value] of Object.entries(mesh.attributes))geometry.setAttribute(key,value)
  const v=mesh.attributes.position,mode=mesh.attributes.groupMode
  const spacing=Math.max(1,info.height*.10)
  const idx=mesh.index.array,out=[]
  for(const g of mesh.groups){
    const first=out.length,cells=new Map(),remap=new Map()
    function cluster(i){
      if(remap.has(i))return remap.get(i)
      const key=[mode.getX(i),mode.getY(i),Math.round(v.getX(i)/spacing),
        Math.round(v.getY(i)/spacing),Math.round(v.getZ(i)/spacing)].join(':')
      if(!cells.has(key))cells.set(key,i)
      remap.set(i,cells.get(key))
      return cells.get(key)
    }
    for(let j=g.start;j<g.start+g.count;j+=3){
      const a=cluster(idx[j]),b=cluster(idx[j+1]),c=cluster(idx[j+2])
      if(a!==b&&a!==c&&b!==c)out.push(a,b,c)
    }
    if(out.length-first<g.count*.42){
      out.length=first
      for(let j=g.start;j<g.start+g.count;j++)out.push(idx[j])
    }
    geometry.addGroup(first,out.length-first,g.materialIndex)
  }
  geometry.setIndex(out)
  asset.lod=geometry
  return geometry
}
function makeShadow(){
  const texture=new Uint8Array(4*64*64)
  for(let i=0;i<4096;i++){
    const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/31.5
    texture[i*4+3]=Math.round(162*Math.max(0,1-r*r)**2)
  }
  const map=new T.DataTexture(texture,64,64)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const geo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4})
  return {map,geo,mat}
}
export function createModels({compact=false}={}){
  let disposed=false,level='high',reused=0,created=0,trackBytes=0,pixels=0
  const pool=new Map(),free=new Set(),bitmaps=new Map()
  const budgets={low:10,medium:18,high:32,ultra:48}
  function tuneSkin(t,original){
    const limit=level==='low'?128:level==='medium'?256:512
    const size=Math.max(original.width,original.height)
    const factor=Math.min(1,limit/size)
    const target=Math.round(original.width*factor)
    if(t.image.width!==target){
      if(size<=limit)t.image=original
      else {
        const surface=document.createElement('canvas')
        surface.width=target;surface.height=Math.round(original.height*factor)
        surface.getContext('2d').drawImage(original,0,0,surface.width,surface.height)
        t.image=surface
      }
    }
    t.anisotropy=({low:1,medium:2,high:4,ultra:8})[level]
    t.needsUpdate=true
  }
  function quality(q){
    if(level===q||!Object.hasOwn(budgets,q))return
    level=q
    for(const [t,original] of bitmaps)tuneSkin(t,original)
    while(free.size>budgets[level])removePooled(free.values().next().value)
  }
  function removePooled(root){
    const key=root.userData.poolKey
    const set=pool.get(key)
    set.delete(root)
    if(!set.size)pool.delete(key)
    free.delete(root)
    root.userData.destroy()
  }
  const loaded=new Map()
  const resources=new Map(), skins=new Map(), active=new Set()
  const placeholder=new T.OctahedronGeometry(.5)
  const crystals=colors.map(color=>new T.MeshBasicMaterial({color}))
  const shadow=makeShadow(),loader=new T.TextureLoader()
  const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
  white.needsUpdate=true
  function texture(key){
    if(!key)return white
    if(!skins.has(key))skins.set(key,loader.loadAsync(path+'tex/'+key+'.png').then(t=>{
      t.flipY=false
      t.colorSpace=T.SRGBColorSpace
      t.wrapS=t.wrapT=T.RepeatWrapping
      if(disposed)t.dispose()
      else {
        bitmaps.set(t,t.image)
        tuneSkin(t,t.image)
      }
      return t
    }))
    return skins.get(key)
  }
  async function prepare(code){
    const response=await fetch(path+code+'.bin')
    if(!response.ok)throw Error('Model '+code+' '+response.status)
    const asset=unpack(await response.arrayBuffer(),compact)
    try{
      asset.maps=await Promise.all(asset.info.batches.map(b=>texture(b.skin)))
      if(!disposed){
        loaded.set(code,asset)
        trackBytes+=asset.tracks.image.data.byteLength
      }
      return asset
    } finally {
      if(disposed||!asset.maps){asset.mesh.dispose();asset.tracks.dispose()}
    }
  }
  function load(code){
    code=resourceCode(code)
    if(!resources.has(code))resources.set(code,prepare(code).catch(err=>{
      console.warn('MDX',code,err)
      resources.delete(code)
      return null
    }))
    return resources.get(code)
  }
  async function preload(units=[]){
    if(disposed)return false
    const needs=new Set(['nrel','ntrv','hfoo','ugho'])
    for(const {code} of units)if(codes.has(code))needs.add(resourceCode(code))
    return (await Promise.all([...needs].map(load))).every(Boolean)
  }
  function make(entity){
    if(disposed)return null
    const {kind,id}=entity
    const team=entity.team===0?0:entity.team===1?1:2
    const fixed=kind==='tower'||kind==='base'
    const code=codes.has(entity.code)?entity.code:
      (kind==='tower'?['hgtw','owtw']:kind==='base'?['hcas','unp2']:['hfoo','ugho'])[team]||'nrel'
    const mapScale=entity.portrait?undefined:sourceScale36(entity)
    const key=[code,kind,team,!!entity.boss,!!entity.spawner,mapScale??'auto'].join(':')
    const bucket=pool.get(key)
    if(bucket?.size){
      const group=bucket.values().next().value
      bucket.delete(group)
      if(!bucket.size)pool.delete(key)
      free.delete(group)
      group.userData.reuse(id)
      reused++
      return group
    }
    created++
    const root=new T.Group()
    root.userData.poolKey=key
    const height=code==='N010'?330:entity.boss?264:entity.spawner?231:airborne.has(code)?148:heights[kind]||125
    const blob=new T.Mesh(shadow.geo,shadow.mat)
    const diameter=height*(kind==='base'?1.72:kind==='tower'?1.28:kind==='hero'?1.15:1.33)
    blob.position.y=fixed?6:4
    blob.scale.set(diameter,1,diameter*.92)
    const pending=new T.Mesh(placeholder,crystals[team])
    pending.position.y=height*.43
    pending.scale.set(height*.45,height*.8,height*.45)
    root.add(blob,pending)
    let released=false,materials=[],clips,last='',began=0,depth,model,source
    let offset=((Number(id)||0)*.618034)%1,lastUpdate=-Infinity
    const pose=new T.Vector3(),sourcePose=new T.Vector4(0,0,0,0),glow={value:0}
    const uniformPose={pose:{value:pose},sourcePose:{value:sourcePose}}
    root.userData.reuse=newId=>{
      released=false
      root.position.set(0,0,0)
      root.rotation.set(0,0,0)
      root.scale.setScalar(1)
      root.visible=true
      pose.set(0,0,0)
      sourcePose.set(0,0,0,0)
      glow.value=0
      offset=((Number(newId)||0)*.618034)%1
      last='';lastUpdate=-Infinity
      active.add(root)
    }
    root.userData.code=code
    function attach(asset){
      if(disposed||released||!asset)return false
      source=asset
      const {info,mesh,tracks,maps}=asset
      clips=info.clips
      uniformPose.tracks={value:tracks}
      uniformPose.stepUV={value:new T.Vector2(1/(info.bones*3),1/info.frames)}
      materials=maps.map(map=>new T.ShaderMaterial({
        side:T.DoubleSide,vertexShader,fragmentShader,uniforms:{
          ...uniformPose,skin:{value:map},lockGlow:glow,
          team:{value:new T.Color(colors[team])},tint:{value:tint(code)}
        }
      }))
      model=new T.Mesh(mesh,materials)
      depth=new T.ShaderMaterial({vertexShader:shadowVertex,fragmentShader:shadowFragment,
        side:T.DoubleSide,uniforms:uniformPose})
      model.customDepthMaterial=depth
      model.castShadow=true
      // The source map coordinates are Z-up. Keep the original +X facing.
      model.rotation.x=-Math.PI/2
      const floor=fixed?Math.max(0,info.floor):code==='E00E'?0:info.floor
      const scale=mapScale??Math.min(height/(info.height+info.floor-floor),height*(fixed?1.5:1.90)/info.width)
      model.scale.setScalar(scale)
      if(mapScale!=null){
        root.userData.modelScale=scale
        root.userData.bodyHeight=(info.height+info.floor-floor)*scale+(airborne.has(code)?47:2)
        root.userData.hitRadius=Math.max(40,Math.min(155,Math.min(info.width*.46,info.height*.64)*scale))
        const shadowSize=root.userData.hitRadius*2.25
        blob.scale.set(shadowSize,1,shadowSize*.92)
      }
      model.position.y=-(floor*scale)+(airborne.has(code)?47:fixed?0:2)
      // Gameplay renderer already culls using the live map-coordinate bounds.
      model.frustumCulled=false
      root.remove(pending)
      root.add(model)
      return true
    }
    // Avoid even a single placeholder frame when a cached unit enters view.
    const cached=loaded.get(resourceCode(code))
    root.userData.ready=cached?Promise.resolve(attach(cached)):load(code).then(attach)
    root.userData.animate=(state,time,dt,detail=1,locked=false,speed=300)=>{
      if(!clips||released)return
      glow.value=locked?.77+.2*Math.sin(time*9):0
      const distant=kind==='creep'&&detail<.54&&!locked
      model.geometry=distant?distantMesh(source):source.mesh
      model.castShadow=detail>=.5||fixed
      blob.visible=detail>.25||level!=='low'
      if(fixed)return
      if(time<lastUpdate)last=''
      if(last!==state){
        sourcePose.set(pose.x,pose.y,pose.z,last&&detail>=.75?1:0)
        last=state;began=time
      }else if(detail<.8&&time-lastUpdate<(detail<.5?1/12:1/24))return
      lastUpdate=time
      const clip=clips[state]||(state==='spell'&&clips.attack)||clips.stand
      const elapsed=Math.max(0,time-began)
      const duration=state==='attack'?.42:state==='spell'?.48:
        state==='walk'?Math.min(.86,clip.duration)*Math.max(.65,Math.min(1.45,300/(speed||300))):clip.duration
      let phase=elapsed/Math.max(.05,duration)
      if(state==='death'||state==='spell'||state==='attack')phase=Math.min(1,phase)
      else phase=(phase+(state==='walk'||state==='stand'?offset:0))%1
      const frame=phase*(clip.count-1),i=Math.floor(frame)
      pose.set(clip.first+i,clip.first+Math.min(i+1,clip.count-1),frame-i)
      if(sourcePose.w>0){
        const fade=Math.min(1,elapsed/(state==='attack'?.07:state==='spell'?.09:.135))
        sourcePose.w=1-fade*fade*(3-2*fade)
      }
    }
    root.userData.release=()=>{
      if(released)return
      released=true
      active.delete(root)
      root.removeFromParent()
      if(!disposed&&model&&kind==='creep'){
        let set=pool.get(key)
        if(!set)pool.set(key,set=new Set())
        set.add(root)
        free.add(root)
        if(free.size>budgets[level])removePooled(free.values().next().value)
      }else root.userData.destroy()
    }
    root.userData.destroy=()=>{
      for(const material of materials)material.dispose()
      depth?.dispose()
      root.clear()
    }
    active.add(root)
    return root
  }
  function dispose(){
    if(disposed)return
    disposed=true
    for(const item of active)item.userData.release()
    for(const item of free)item.userData.destroy()
    free.clear();pool.clear();bitmaps.clear();trackBytes=0
    for(const obj of [placeholder,...crystals,white,...Object.values(shadow)])obj.dispose()
    for(const ready of resources.values())ready.then(a=>{a?.mesh.dispose();a?.lod?.dispose();a?.tracks.dispose()})
    for(const ready of skins.values())ready.then(t=>t.dispose(),()=>{})
    resources.clear();skins.clear();loaded.clear()
  }
  function stats(){
    pixels=0
    for(const t of bitmaps.keys())pixels+=t.image.width*t.image.height
    let lods=0,savedTriangles=0
    for(const a of loaded.values())if(a.lod){
      lods++
      savedTriangles+=(a.mesh.index.count-a.lod.index.count)/3
    }
    return {level,active:active.size,pooled:free.size,created,reused,skins:bitmaps.size,lods,savedTriangles,
      texturePixels:pixels,trackBytes,compact}
  }
  return {make,dispose,preload,quality,stats}
}
