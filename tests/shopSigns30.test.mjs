import test from 'node:test'
import assert from 'node:assert/strict'
import {shopLayout30,shopHit30} from '../public/shopSigns30.js'
import {sites30,dragons30} from '../public/marketData30.js'
import {elevations} from '../public/terrainData.js'
import {PerspectiveCamera,Vector3} from '../public/vendor/three.js'

const project=(x,y,z)=>({x:200+x*.25,y:200-y*.2-z*.15})
const site={id:'ngad',x:0,y:0,label:'Thí nghiệm'}
const layout=(sites,actors=[])=>shopLayout30(sites,project,()=>0,420,300,actors,s=>s.length*7)

test('V30 signs, roofs and doorsteps pick the same merchant in CSS pixels',()=>{
  const a=layout([site])
  const {x,y}=a[0].plate
  assert.equal(shopHit30(a,x,y,false).site,site)
  assert.equal(shopHit30(a,200,180,true).site,site)
  assert.equal(shopHit30(a,200,200,false).site,site)
  assert.equal(shopHit30(a,x,y-13,false),null)
  assert.equal(shopHit30(a,x,y-13,true).site,site)
  assert.equal(shopHit30(a,199,235,true),null)
})
test('V30 crowded shop signs cannot cover one another or hero health bars',()=>{
  const b={...site,id:'n005',x:288,y:32}
  const sites=[site,b,{...site,x:3000}]
  const a=layout(sites)
  assert.equal(a.length,2)
  assert.equal(a[1].plate.label,'')
  assert.equal(shopHit30(a,272,194,true).site,b)
  const hero={x:200,bar:a[0].plate.y,u:{kind:'hero'}}
  const blocked=layout(sites,[hero])
  assert.equal(blocked[0].plate.below,true)
  assert.ok(blocked[0].plate.y>blocked[0].base.y)
  assert.equal(shopHit30(blocked,200,200,false).site,site)
})
test('V30 touch hit boxes choose the nearer shop when zoomed out',()=>{
  const b={...site,id:'n005',x:288}
  const tiny=(x,y,z)=>({x:200+x*.09,y:200-y*.075-z*.053})
  const a=shopLayout30([site,b],tiny,()=>0,420,300,[],s=>s.length*7)
  assert.equal(shopHit30(a,210,195,true).site,site)
  assert.equal(shopHit30(a,216,195,true).site,b)
  assert.equal(shopHit30([],200,200,true),null)
})
test('V30 no nameplate blocks another shop entrance at base zoom levels',()=>{
  const height=(x,y)=>elevations[Math.round((x+8192)/64)+Math.round((y+6144)/64)*257]
  for(const [w,h] of [[1280,720],[844,390],[568,320],[390,844]])for(const d of [1350,3100,6500])for(const team of [0,1]){
    const sin=Math.sin(.3*Math.PI),cos=Math.cos(.3*Math.PI),worldH=d*2*Math.tan(31*Math.PI/360)/sin
    const cx=(team?6128:-5280)+(team?-1:1)*Math.min(180,.042*worldH*w/h*sin)
    const cy=(team?-2176:-1792)-.073*worldH,cz=height(cx,cy)
    const cam=new PerspectiveCamera(31,w/h,30,16000)
    cam.position.set(cx,cz+d*sin,-cy+d*cos)
    cam.lookAt(cx,cz,-cy)
    cam.updateMatrixWorld()
    const project=(x,y,z)=>{
      const p=new Vector3(x,z,-y).project(cam)
      return {x:(1+p.x)*w/2,y:(1-p.y)*h/2}
    }
    const sites=sites30.filter(s=>s.team===team)
    for(const stores of [sites,sites.map(a=>a.code==='ngme'?dragons30.find(b=>b.team===team):a)]){
      const layout=shopLayout30(stores,project,height,w,h,[],s=>s.length*6.2)
      for(const {base,site,plate} of layout){
        if(base.x<0||base.x>w||base.y<0||base.y>h)continue
        for(const p of [base,plate].filter(Boolean))for(const touch of [true,false]){
          const hit=shopHit30(layout,Math.round(p.x),Math.round(p.y),touch)
          assert.equal(hit?.site.id,site.id,`${w}x${h} d=${d} ${site.id} hit ${hit?.site.id}`)
        }
      }
    }
  }
})
