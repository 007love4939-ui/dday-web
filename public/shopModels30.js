// JDay199b shop buildings. tools/shops30.py resolves map overrides and the
// Classic UnitUI table, then samples the original south-facing MDX stand poses.
import * as T from './vendor/three.js'

const root=new URL('./assets/shops30/',import.meta.url)
const vertexShader=`
  attribute vec2 layer;
  varying vec2 st;
  varying vec2 mode;
  varying vec3 light;
  void main(){
    st=uv;
    mode=layer;
    vec3 n=normalize(mat3(modelMatrix)*normal);
    float sun=max(0.,dot(n,normalize(vec3(-.48,.79,.37))));
    float rim=max(0.,dot(n,normalize(vec3(.55,.32,-.76))));
    light=vec3(.73,.76,.86)+sun*vec3(.79,.70,.6)+rim*vec3(.16,.25,.29);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const fragmentShader=`
  uniform sampler2D atlas;
  uniform vec3 team;
  varying vec2 st;
  varying vec2 mode;
  varying vec3 light;
  void main(){
    vec4 skin=texture2D(atlas,st);
    if(mode.x>.5 && mode.x<1.5 && skin.a<.46)discard;
    vec3 base=mode.x>1.5 && mode.x<2.5?mix(team,skin.rgb,skin.a):skin.rgb;
    vec3 rgb=mode.x>3.5?base:base*light;
    float alpha=mode.x<2.5?1.:(mode.x>3.5 && mode.x<4.5?mode.y:skin.a*mode.y);
    gl_FragColor=vec4(rgb,alpha);
    #include <colorspace_fragment>
  }`

function materialsFor(texture,color){
  return [0,1,2].map(blend=>new T.ShaderMaterial({
    vertexShader,fragmentShader,side:T.DoubleSide,transparent:blend!==0,
    depthWrite:blend===0,forceSinglePass:true,
    blending:blend===2?T.AdditiveBlending:T.NormalBlending,
    uniforms:{atlas:{value:texture},team:{value:new T.Color(color)}}
  }))
}

function unpack(buffer){
  const header=new DataView(buffer).getUint32(0,true)
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,header)))
  const raw=new Int16Array(buffer,4+header,meta.count*10)
  const idx=new Uint16Array(buffer,4+header+raw.byteLength)
  const factors=[16,16,16,32766,32766,32766,2048*15,1024*15,1,255]
  const vertices=Float32Array.from(raw,(v,i)=>v/factors[i%10])
  const meshes=new Map()
  for(const [key,groups] of Object.entries(meta.meshes)){
    const first=groups[0][1]
    const count=groups.reduce((sum,g)=>sum+g[2],0)
    const faces=idx.subarray(first,first+count)
    const start=Math.min(...faces),end=1+Math.max(...faces)
    const attributes=new T.InterleavedBuffer(vertices.subarray(start*10,end*10),10)
    const g=new T.BufferGeometry()
    for(const [name,size,offset] of [['position',3,0],['normal',3,3],['uv',2,6],['layer',2,8]]){
      g.setAttribute(name,new T.InterleavedBufferAttribute(attributes,size,offset))
    }
    g.setIndex(new T.BufferAttribute(Uint16Array.from(faces,i=>i-start),1))
    for(const [blend,offset,n] of groups)g.addGroup(offset-first,n,blend)
    g.computeBoundingSphere()
    meshes.set(key,g)
  }
  return {meshes,units:meta.units}
}

export function addShopModels(group,sites,ground){
  const shops=[]
  const resources=[]
  let disposed=false,rules,dragons=false
  function update(s){
    rules=s.rules
    dragons=rules==='classic'&&s.time>=1755
    for(const {mesh,site,code} of shops){
      mesh.visible=rules!=='training'&&(rules!=='survival'||site.team===0)&&!(dragons&&code==='ngme')
    }
  }
  function dispose(){
    disposed=true
    for(const {mesh} of shops)mesh.removeFromParent()
    for(const asset of resources)asset.dispose()
    resources.length=shops.length=0
  }
  async function attach(){
    const [buffer,texture]=await Promise.all([
      fetch(new URL('buildings.bin',root)).then(res=>{
        if(!res.ok)throw Error('Shop meshes '+res.status)
        return res.arrayBuffer()
      }),
      new T.TextureLoader().loadAsync(new URL('buildings.webp',root).href)
    ])
    if(disposed){texture.dispose();return false}
    texture.flipY=false
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=2
    resources.push(texture)
    const {meshes,units}=unpack(buffer)
    const colors=[0x2385ff,0xf52f49].map(c=>materialsFor(texture,c))
    resources.push(...meshes.values(),...colors.flat())
    for(const site of sites){
      const code=site.code||site.model||site.id
      const [key,scale]=units[code]
      // Both mercenary camps use PlayerColor(0) in the map.
      const mesh=new T.Mesh(meshes.get(key),colors[key==='nmer'?1:site.team])
      mesh.name='Shop '+site.id
      mesh.userData.site=site.id
      mesh.userData.code=code
      mesh.position.set(site.x,ground(site.x,site.y),-site.y)
      mesh.scale.setScalar(scale)
      mesh.castShadow=true
      group.add(mesh)
      shops.push({mesh,site,code})
    }
    update({rules,time:dragons?1755:0})
    return true
  }
  const ready=attach().catch(err=>{
    dispose()
    console.warn('Không tải được mô hình cửa hàng',err)
    return false
  })
  return {ready,update,dispose}
}
