import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { root, chromium, withServer, watch, shot, save } from './fixture.mjs'
import { codes } from '../public/assets/models/index.js'
import { HEROES } from '../public/data.js'

const base = join(root,'public','assets','models')
const report = { models: codes.size, heroes: HEROES.length, animations: {}, textures:0, size:0 }
const skins = new Set()
for (const hero of HEROES) assert(codes.has(hero.id),hero.id+' missing model')
for (const code of ['hcas','unp2','owtw','hgtw','hfoo','ugho','uskm','hrif']) assert(codes.has(code))
for (const code of codes) {
  const buf = await readFile(join(base,code+'.bin'))
  const n = buf.readUInt32LE()
  const meta = JSON.parse(buf.toString('utf8',4,n))
  report.size += buf.byteLength
  assert(meta.bones > 0 && meta.vertices > 0 && meta.indices > 0 && meta.frames > 0)
  assert(meta.clips.stand)
  assert.equal(buf.length, n+40*meta.vertices+2*meta.indices+24*meta.frames*meta.bones)
  for (let k=n;k<n+40*meta.vertices;k+=4) assert(Number.isFinite(buf.readFloatLE(k)),code+' bad float')
  for (let k=n+40*meta.vertices;k<n+40*meta.vertices+2*meta.indices;k+=2) assert(buf.readUInt16LE(k)<meta.vertices,code+' index out of range')
  for (const {skin,start,count} of meta.batches) {
    if (skin) skins.add(skin)
    assert(start>=0 && start+count<=meta.indices && count>0)
  }
  for (const [clip,anim] of Object.entries(meta.clips)) {
    assert(anim.first>=0 && anim.count>0 && anim.first+anim.count<=meta.frames)
    if (HEROES.some(h=>h.id===code)) report.animations[clip] = (report.animations[clip] || 0) + 1
  }
}
for (const stem of skins) {
  const file = await stat(join(base,'tex',stem+'.png'))
  assert(file.size>40,stem)
  report.size+=file.size
}
report.textures = skins.size
console.log('Binary checks', report)
if (process.argv.includes('--binary')) process.exit(0)
await withServer(async ({url}) => {
  const browser = await chromium()
  try {
    const page = await browser.newPage({viewport:{width:1440,height:1060}})
    const issues = await watch(page)
    const requests = new Set()
    page.on('response', r => {
      if (r.url().endsWith('.bin') && r.status()===200) requests.add(r.url())
    })
    await page.route('**/qa-models',r => r.fulfill({
      status:200,contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,"><style>body{margin:0;background:#11181f}canvas{display:block}</style><canvas></canvas>'
    }))
    await page.goto(url+'/qa-models')
    const stats = await page.evaluate(async () => {
      const T = await import('./vendor/three.js')
      const {createModels} = await import('./models.js')
      const { HEROES } = await import('./data.js')
      const scene=new T.Scene()
      const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true,preserveDrawingBuffer:true})
      renderer.setSize(1440,1060)
      scene.background=new T.Color(0x172232)
      scene.add(new T.HemisphereLight(0xffffff,0xccccff,2))
      const camera=new T.OrthographicCamera(-1800,1800,1325,-1325,1,12000)
      camera.position.set(0,2250,6700)
      camera.lookAt(0,0,0)
      const models=createModels()
      const groups=HEROES.map((h,k)=>{
        const g=models.make({kind:'hero',team:h.team,id:k,code:h.id,anim:'stand',hp:h.hp,maxHp:h.hp})
        if (!g) throw new Error('Failed to make '+h.id)
        g.position.set((k%10-4.5)*360,-88,(Math.floor(k/10)-3.5)*1030)
        g.rotation.y = -Math.PI*.36
        scene.add(g)
        return g
      })
      const frame=(name='stand',time=0)=>{
        for (const g of groups) g.userData.animate?.(name,time,.05)
        renderer.render(scene,camera)
      }
      frame()
      await Promise.all(groups.map(g=>g.userData.ready))
      const loaded=()=>groups.filter(g=>g.getObjectByProperty('type','Mesh') && (()=>{let ok=false;g.traverse(obj=>{if([obj.material].flat().some(m=>m?.isShaderMaterial))ok=true});return ok})()).length
      for(const [idx,name] of ['stand','walk','attack','spell','death','stand'].entries())frame(name,idx*.2)
      window.disposeQA=()=>{
        for (const g of groups) g.userData.release?.()
        models.dispose()
        renderer.dispose()
      }
      return {loaded:loaded(), calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
    })
    await page.waitForLoadState('networkidle',{timeout:15000}).catch(()=>{})
    report.render = { ...stats, binaryDownloads:requests.size, screenshot:await shot(page,'all-heroes'), issues }
    console.log('Browser checks',report.render)
    await page.evaluate(()=>window.disposeQA())
    assert.equal(stats.loaded,HEROES.length)
    assert.equal(requests.size,HEROES.length)
    assert.deepEqual(issues,[])
  } finally { await browser.close() }
})
await save('models',report)
