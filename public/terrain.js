import * as T from './vendor/three.js';
import {elevations,groves,decor} from './terrainData.js';

import {ritualGround50} from './ritualView50.js'
import {atGuardPost36} from './guardPosts36.js'
import {addVegetation} from './vegetation.js';

import {scenery,seaAndStreams,crossingHeight} from './envScenery.js';
import {sites30} from './marketData30.js';
import {addShopModels} from './shopModels30.js';

const minX=-8192,minY=-6144,cols=256,rows=144,spacing=64;
const clamp=(n,hi)=>Math.min(hi,Math.max(0,n));

// Match the triangulation of the half-tile mesh exactly, including sloped banks.
function ground(x,y) {
    const u=clamp((x-minX)/spacing,cols),v=clamp((y-minY)/spacing,rows);
    const i=Math.min(u|0,cols-1),j=Math.min(v|0,rows-1);
    const fx=u-i,fy=v-j,k=i+j*(cols+1);
    const a=elevations[k],b=elevations[k+1],c=elevations[k+cols+1],d=elevations[k+cols+2];
    return fx+fy<=1 ? a+(b-a)*fx+(c-a)*fy : d+(c-d)*(1-fx)+(b-d)*(1-fy);
}

function height(x,y){
    return crossingHeight(x,y,ground(x,y));
}

function island(whenReady){
    const shape=new T.BufferGeometry();
    const vertices=[],uv=[],faces=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const k=j*(cols+1)+i;
        vertices.push(minX+i*spacing,elevations[k],-(minY+j*spacing));
        uv.push(i/cols,j/rows);
        if(i<cols&&j<rows)faces.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);
    }
    shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    shape.setIndex(faces);
    shape.computeVertexNormals();
    // Draw a coarse painted surface on the first frame while decoding the 4K image.
    const fallback=new Uint8Array((cols+1)*(rows+1)*4);
    for(let k=0;k<elevations.length;k++){
        const tint=k%(cols+1)<129 ? [71,101,49,255] : [100,66,75,255];
        fallback.set(tint,k*4);
    }
    const first=new T.DataTexture(fallback,cols+1,rows+1);
    first.colorSpace=T.SRGBColorSpace;
    first.needsUpdate=true;
    const mat=new T.MeshLambertMaterial({map:first});
    let dead=false, requested='', loadId=0;
    function quality(q) {
        const path=q==='low'?'envLow.jpg':q==='medium'?'envMedium.jpg':'terrain.jpg';
        if(dead||path===requested)return;
        requested=path;
        const id=++loadId;
        const tex=new T.TextureLoader().load(new URL('./assets/'+path,import.meta.url).href,()=>{
            if(dead||id!==loadId){tex.dispose();return}
            const previous=mat.map;
            mat.map=tex;
            previous.dispose();
            whenReady();
        },undefined,()=>{
            if(dead||id!==loadId)return;
            if(path!=='terrain.jpg')quality('auto');else whenReady();
        });
        tex.colorSpace=T.SRGBColorSpace;
        tex.anisotropy=q==='ultra'?8:q==='high'?4:q==='low'?1:2;
    }
    // Let the renderer choose its preset synchronously before any texture request.
    queueMicrotask(()=>{if(!requested&&!dead)quality('auto')});
    mat.addEventListener('dispose',()=>{dead=true;whenReady()});
    // Use the same normal at shared edges, but cull off-screen tiles in 2K patches.
    const bank=new T.Group();
    const normal=shape.attributes.normal;
    const p=shape.attributes.position;
    const t=shape.attributes.uv;
    for(let y=0;y<rows;y+=32)for(let x=0;x<cols;x+=32){
        const patch=new T.BufferGeometry();
        const verts=[],normals=[],uvs=[],indices=[];
        const h=Math.min(rows-y,32),w=Math.min(cols-x,32);
        for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
            const v=(j+y)*(cols+1)+x+i;
            verts.push(p.getX(v),p.getY(v),p.getZ(v));
            normals.push(normal.getX(v),normal.getY(v),normal.getZ(v));
            uvs.push(t.getX(v),t.getY(v));
            if(j<h && i<w){
                const k=j*(w+1)+i;
                indices.push(k,k+1,k+w+1,k+1,k+w+2,k+w+1);
            }
        }
        if(!verts.some((v,i)=>i%3===1 && v>-97))continue;
        patch.setAttribute('position',new T.Float32BufferAttribute(verts,3));
        patch.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
        patch.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
        patch.setIndex(indices);
        patch.computeBoundingSphere();
        const land=new T.Mesh(patch,mat);
        land.receiveShadow=true;
        bank.add(land);
    }
    shape.dispose();
    bank.name='Dalaran';
    return {bank,quality};
}

export function createTerrain(scene){
    const group=new T.Group();
    group.name='Judgement environment';
    let loaded;
    const ready=new Promise(done=>{loaded=done});
    const land=island(loaded);
    group.add(land.bank);
    const ritual=ritualGround50(land.bank);
    const water=seaAndStreams(group,elevations);
    const props=scenery(group,decor,ground);
    const stores=addShopModels(group,sites30,ground);
    let shopsLoaded=false;
    stores.ready.then(loaded=>{shopsLoaded=loaded!==false});
    // Keep the defensive posts visible beneath the foreground canopy.
    const plants=addVegetation(group,groves.map(([x,y,size],i)=>({x,y:ground(x,y)-6,z:-y,size,seed:i*719+13}))
        .filter(tree=>!atGuardPost36(tree.x,-tree.z)));
    scene.add(group);
    return {
        height:(x,y)=>height(x,y)+ritual.height(x,y),
        deform:ritual.update,ready:Promise.all([ready,stores.ready]),
        get shopsLoaded(){return shopsLoaded},
        quality(q){
            land.quality(q);
            props.quality(q);
            water.quality(q);
            for(const p of plants){
                p.castShadow=q==='ultra'&&['Oak','Fir','Spruce'].includes(p.name);
                p.visible=q!=='low'||p.name!=='Briar';
            }
        },
        update(seconds,dt,state){
            water.update(seconds);
            props.update(seconds);
            stores.update(state??{rules:'classic',time:seconds});
        },
        dispose(){
            stores.dispose();
            const disposed=new Set();
            function release(asset){
                if(!asset||disposed.has(asset))return;
                asset.dispose?.();disposed.add(asset);
            }
            scene.remove(group);
            group.traverse(o=>{
                if(o.isInstancedMesh)release(o);
                release(o.geometry); release(o.material?.map); release(o.material);
            });
            group.clear();
        }
    };
}
