import * as T from './vendor/three.js';
import {props} from './envData.js';
import {walkable} from './world.js';

// The north ford crosses a shallow depression in the source W3E. Keep the WPM
// pathing unchanged. The visible deck and rendered feet use the same profile.
const bridge={x:0,y:576,half:384,width:186};
export function crossingHeight(x,y,z){
    const along=Math.abs(x-bridge.x)/bridge.half;
    const across=Math.abs(y-bridge.y)/bridge.width;
    if(along>1||across>1.18)return z;
    const deck=6+6*Math.max(0,1-along*2)+3*(1-along);
    return Math.max(z,deck-(deck-z)*Math.max(0,across-1)/.18);
}

// Depth for optical shallows is sampled from the same grid as the land patches.
export function seaAndStreams(group,elevations){
    const depths=new T.DataTexture(Uint8Array.from(elevations,v=>Math.min(255,Math.max(0,Math.round((v+140)*.62)))),257,145,T.RedFormat);
    depths.magFilter=depths.minFilter=T.LinearFilter;
    depths.needsUpdate=true;
    const uniforms={seconds:{value:0},depths:{value:depths},detail:{value:1}};
    const mat=new T.ShaderMaterial({
        uniforms,
        vertexShader:`
            varying vec3 p;
            void main(){
                vec4 world=modelMatrix*vec4(position,1.);
                p=world.xyz;
                gl_Position=projectionMatrix*viewMatrix*world;
            }`,
        fragmentShader:`
            varying vec3 p;
            uniform sampler2D depths;
            uniform float seconds, detail;
            void main(){
                vec2 uv=((vec2(p.x,-p.z)+vec2(8192.,6144.))/64.+.5)/vec2(257.,145.);
                float depth=max(0.,p.y+140.-texture2D(depths,uv).r*255./.62);
                if(p.y>-22.)depth+=max(0.,22.-abs(p.x)*.07);
                vec2 w=vec2(p.x,p.z)*vec2(.017,.031);
                float t=seconds*.86;
                float a=sin(w.x*.48+t+sin(w.y*.54));
                float b=sin(w.y*.64-t+sin(w.x*.29));
                float wave=a+b;
                float crest=sin(w.y*1.97+sin(w.x*1.5+t)+a*2.+b*2.5);
                float sparkle=smoothstep(.91,1.,crest)*pow(.5+.5*a,4.);
                float edge=1.-smoothstep(0.,33.,depth+3.*wave);
                float foam=1.-smoothstep(0.,5.,abs(depth-4.-4.*wave));
                vec3 water=mix(vec3(.006,.029,.058),vec3(.019,.104,.132),.5+.25*wave);
                water=mix(water,vec3(.043,.216,.205),edge*.77);
                water+=vec3(.062,.135,.147)*sparkle*detail;
                water+=vec3(.2,.27,.24)*foam*(.35+.24*crest+.05*wave)*detail;
                gl_FragColor=vec4(water,1.);
                #include <colorspace_fragment>
            }`
    });
    mat.addEventListener('dispose',()=>depths.dispose());
    function surface(name,x,y,z,w,h){
        const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat);
        mesh.rotation.x=-Math.PI/2;
        mesh.position.set(x,z,-y);
        mesh.name=name;
        mesh.renderOrder=1; // draw opaque land first
        group.add(mesh);
    }
    surface('Sea',0,-1536,-96,34000,26000);
    surface('North ford',0,576,-9,1088,640);
    surface('Upper pool',-80,-1536,-32,1460,280);
    surface('Lower pool',-94,-2304,-32,1460,245);
    return {
        update(t){uniforms.seconds.value=t},
        quality(q){uniforms.detail.value=q==='low'?.3:q==='ultra'?1.15:1}
    };
}

// Imported geometry uses Z-up, top-left UV origin. Centre the source bridge on
// the X axis. Its visible decking was at +196 in the standalone model.
function model(name){
    const [raw,faces]=props[name],xyz=[],uv=[],rgb=[];
    for(let i=0;i<raw.length;i+=5){
        const x=raw[i]/10,y=raw[i+1]/10,z=raw[i+2]/10;
        if(name==='bridge')xyz.push(y*1.5,z-190,x*1.41);
        else xyz.push(x,z,-y);
        uv.push(raw[i+3]/1024,1-raw[i+4]/512);
        const shade=name==='crag'||name==='rock'?.42+Math.min(.62,z*.007):1;
        rgb.push(shade,shade,shade);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setIndex(faces);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
}

function lamps(group,anchors){
    const positions=[],params=[];
    for(const [x,y,z,torch] of anchors){
        positions.push(x,y,z);
        params.push(0,torch);
        if(torch){
            for(let i=1;i<=6;i++){
                positions.push(x,y,z);
                params.push(i/7,1);
            }
        }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geo.setAttribute('phase',new T.Float32BufferAttribute(params,2));
    const mat=new T.ShaderMaterial({
        uniforms:{seconds:{value:0},detail:{value:1}},
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,
        vertexShader:`
          uniform float seconds,detail;attribute vec2 phase;
          varying vec2 fade;
          void main(){
            float t=seconds+position.x;
            vec3 p=position;
            bool ember=phase.x>0.;
            float life=fract(seconds*.84+phase.x+position.x*.13);
            if(ember){
                p.x+=11.*sin(phase.x*32.+t*2.)+life*17.;
                p.z+=9.*cos(phase.x*45.+t*4.);
                p.y+=life*96.;
            }
            vec4 v=modelViewMatrix*vec4(p,1.);
            gl_Position=projectionMatrix*v;
            float twinkle=.86+.09*sin(7.*t)+.05*sin(23.*t);
            gl_PointSize=clamp((ember?14500.:151000.)*twinkle/max(1.,-v.z),2.,110.);
            fade=vec2(ember?(1.-life)*detail:twinkle,phase.y);
          }`,
        fragmentShader:`
          varying vec2 fade;
          void main(){
            vec2 q=gl_PointCoord-.5;
            float r=2.*length(q);
            float a=pow(max(0.,1.-r),2.2);
            vec3 c=mix(vec3(1.,.72,.3),vec3(1.,.36,.06),fade.y);
            gl_FragColor=vec4(c+.47*(1.-smoothstep(.0,.21,r)),fade.x*(a+.72*(1.-smoothstep(.0,.24,r))));
          }`
    });
    const points=new T.Points(geo,mat);
    points.name='Flames and embers';
    group.add(points);
    return mat.uniforms;
}

export function scenery(group,decor,ground){
    const atlas=new T.TextureLoader().load(new URL('./assets/envAtlas.png',import.meta.url).href);
    atlas.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshLambertMaterial({map:atlas,vertexColors:true,alphaTest:.27,side:T.DoubleSide});
    const sites=new Map(),lights=[],assets=[];
    function add(name,x,y,s=1,turn=0,dz=0,color=0xffffff,vertical=1){
        if(!sites.has(name))sites.set(name,[]);
        sites.get(name).push({x,y,s,turn,z:ground(x,y)+dz,color,vertical});
    }
    let seed=27047;
    function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
    // Populate steep banks only. Cliffs and flower beds never stand in lanes.
    for(let i=0;i<14000;i++){
        const x=rand()*13800-6750,y=rand()*6100-4850;
        const z=ground(x,y);
        if(z<25||z>222||walkable(x,y)||Math.abs(x)<360)continue;
        const dx=ground(x+76,y)-ground(x-76,y),dy=ground(x,y+76)-ground(x,y-76);
        if(Math.hypot(dx,dy)<98)continue;
        const tint=x<0?0xc8ceb5:0xe9bdd5;
        if(rand()<.46){
            add('grass',x,y,1+rand(),rand()*6.28,-9,x<0?0xddeeaf:0xf4aeae);
        }else if(!walkable(x+65,y)&&!walkable(x-65,y)&&!walkable(x,y+65)&&!walkable(x,y-65)){
            add(rand()<.46?'crag':'rock',x,y,.68+rand()*.66,rand()*6.28,-100,tint,1.87+rand()*.92);
        }
    }
    for(const [code,x,y,scale] of decor){
        const s=scale/100;
        switch(code){
            case 'shop':
                add('tavern',x,y,s,-1.25,-2);
                add('flower',x-140,y-112,.68,1.57,-4);
                add('flower',x+140,y-112,.68,1.57,-4);
                break;
            case 'LOh1':add('house',x,y,s*.8,-1.18,-3);break;
            case 'WTst':add('rock',x,y,s*.45,rand()*6,-5);break;
            case 'flag':break;
            default:{
                const lamp=code==='LOlp',torch=code==='LOth';
                add(lamp?'light':torch?'torch':'fire',x,y,s*(lamp?.9:1.38),0,-3);
                const flame=ground(x,y)+s*(lamp?177:torch?150:104);
                lights.push([x,flame,-y,lamp?0:1]);
                break;
            }
        }
    }
    const crossing=new T.Mesh(model('bridge'),mat);
    crossing.name='North bridge';
    crossing.position.set(bridge.x,0,-bridge.y);
    crossing.receiveShadow=true;
    group.add(crossing);
    const obj=new T.Object3D(),tint=new T.Color();
    for(const [name,list] of sites){
        const g=model(name);
        const batches=new Map();
        for(const item of list){
            const key=list.length>70 ? Math.floor((item.x+8192)/4100)+Math.floor((item.y+5400)/3150)*5 : 0;
            if(!batches.has(key))batches.set(key,[]);
            batches.get(key).push(item);
        }
        for(const batch of batches.values()){
            const mesh=new T.InstancedMesh(g,mat,batch.length);
            batch.forEach(({x,y,s,z,turn,color,vertical},i)=>{
                obj.position.set(x,z,-y);
                obj.rotation.set(0,turn,0);
                obj.scale.set(s,s*vertical,s);
                obj.updateMatrix();
                mesh.setMatrixAt(i,obj.matrix);
                mesh.setColorAt(i,tint.setHex(color));
            });
            mesh.name=name;
            mesh.computeBoundingSphere();
            group.add(mesh);
            assets.push(mesh);
        }
    }
    // Both factions share a single instanced geometry. Golden edging and a
    // diamond motif remain legible even when viewed from high above.
    const banners=[];
    for(const [code,x,y] of decor){
        if(code!=='flag')continue;
        const h=ground(x,y);
        banners.push([x,h+115,-y,10,240,10,0x5d4128],[x,h+219,-y,127,8,10,0xd7ad6a],
            [x,h+148,-y+4,99,140,4,0xb78744],[x,h+148,-y+7,89,130,4,x<0?0x10509d:0x881c23],
            [x,h+154,-y+11,37,37,4,0xeeb966,.785],[x,h+154,-y+15,20,20,4,x<0?0x0a316a:0x600e1a,.785]);
    }
    const flags=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial(),banners.length);
    banners.forEach(([x,y,z,w,h,d,c,a=0],i)=>{
        obj.position.set(x,y,z);
        obj.rotation.set(0,0,a);
        obj.scale.set(w,h,d);
        obj.updateMatrix();
        flags.setMatrixAt(i,obj.matrix);flags.setColorAt(i,tint.setHex(c));
    });
    flags.name='Faction banners';
    group.add(flags);
    const glow=lamps(group,lights);
    return {
        update(t){glow.seconds.value=t},
        quality(q){
            const rich=q==='high'||q==='ultra';
            glow.detail.value=q==='low'?0:1;
            flags.castShadow=rich;
            crossing.castShadow=rich;
            for(const mesh of assets){
                const small=mesh.name==='grass'||mesh.name==='flower';
                mesh.visible=!small||q!=='low';
                mesh.castShadow=rich&&!small&&(!['crag','rock'].includes(mesh.name)||q==='ultra');
                mesh.count=q==='low'&&['rock','crag'].includes(mesh.name)?Math.ceil(mesh.instanceMatrix.count*.36):mesh.instanceMatrix.count;
            }
        }
    };
}
