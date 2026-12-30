// Standalone WebGL environment smoke test. Run with node tests/env-preview.mjs.
import { chromium } from '../qa/fixture.mjs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { dirname,join,extname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const server=createServer(async(req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end('<body style="margin:0"><link rel="icon" href="data:,"></body>');return}
  if(!/^\/[a-zA-Z0-9_/.-]+$/.test(req.url)||req.url.includes('..')){res.writeHead(403);res.end();return}
  try{
    const data=await readFile(join(root,'../public',req.url));
    res.writeHead(200,{'Content-Type':{'.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png'}[extname(req.url)]});
    res.end(data);
  }catch{res.writeHead(404);res.end()}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
let browser;
try{
  browser=await chromium();
  const page=await browser.newPage({viewport:{width:950,height:560}});
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
  await page.goto('http://127.0.0.1:'+server.address().port);
  console.log(await page.evaluate(async()=>{
    const T=await import('/vendor/three.js'),{createTerrain}=await import('/terrain.js'),{walkable}=await import('/world.js');
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,950/560,30,16000);
    const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
    render.setSize(950,560);document.body.append(render.domElement);
    const sun=new T.DirectionalLight(0xffebc0,2),rim=new T.DirectionalLight(0xb6eaff,.75);
    sun.position.set(-2900,4900,2100);rim.position.set(520,810,-1360);
    scene.add(sun,rim,new T.HemisphereLight(0xfff5ee,0xb7c4e2,1.55));
    const t=createTerrain(scene);
    t.quality('high');
    await t.ready;
    for(let x=-384;x<=384;x+=32)for(let y=416;y<=736;y+=32){
      if(!walkable(x,y)||!(t.height(x,y)>0))throw Error('Crossing gap at '+x+','+y);
    }
    window.frame=(x,y,q,d=2240)=>{
      t.quality(q);t.update(12.3);camera.position.set(x,d*.809,-y+d*.588);camera.lookAt(x,0,-y);
      render.render(scene,camera);return render.info.render;
    };
    window.release=()=>{t.dispose();render.render(scene,camera);return [scene.children.length,render.info.memory]};
    return scene.children.at(-1).children.reduce((counts,o)=>{
      counts[o.name]=(counts[o.name]||0)+(o.count||1);return counts;
    },{});
  }));
  await page.waitForLoadState('networkidle');
  for(const [name,x,y,q,d] of [['ford',0,463,'ultra',2000],['market',-4700,-1750,'high',3000],['center',40,-1850,'medium',2700],['low',4410,-2180,'low',3000]]){
    console.log(name,await page.evaluate(a=>window.frame(...a),[x,y,q,d]));
    await page.waitForLoadState('networkidle');
    await page.evaluate(a=>window.frame(...a),[x,y,q,d]);
    await page.screenshot({path:join(root,'env-'+name+'.jpg'),quality:90});
  }
  const [remaining,mem]=await page.evaluate(()=>window.release());
  assert.equal(remaining,3);
  assert.deepEqual(mem,{geometries:0,textures:0});
  assert.deepEqual(errors,[]);
  console.log('WebGL environment validated');
}finally{
  await browser?.close();
  server.close();
}
