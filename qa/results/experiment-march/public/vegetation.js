import * as THREE from './vendor/three.js';

// Atlas slots 0–3 = fir, crown, bush, bark. 4–7 = stone, grass, fir core, crown core.
// Each of the five silhouettes is baked just once. Scale, hue and yaw vary per instance.
const TAU = Math.PI * 2;
const point = (x,y,z) => new THREE.Vector3(x,y,z);
const radial = (angle,len,y) => point(Math.cos(angle)*len, y, Math.sin(angle)*len);

function randomSeries(seed) {
  let n = seed | 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let v = Math.imul(n ^ (n >>> 15), n | 1);
    v ^= v + Math.imul(v ^ (v >>> 7), v | 61);
    return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
  };
}

function geometry(kind) {
  const r = randomSeries(621 + kind);
  const positions = [], normals = [], uvs = [], colors = [], faces = [];
  function vertex(tile, p, normal, u, v, light, tint=[1,1,1]) {
    const off = positions.length / 3;
    positions.push(p.x,p.y,p.z);
    normals.push(normal.x,normal.y,normal.z);
    uvs.push(((tile & 3) + .019 + u * .962)/4, 1 - ((tile >> 2) + .019 + (1-v) * .962)/2);
    colors.push(light*tint[0],light*tint[1],light*tint[2]);
    return off;
  }
  function quad(tile, pts, normal, uv, light, tint) {
    const base = positions.length / 3;
    for (let i = 0; i < 4; i++) vertex(tile,pts[i],normal,uv[i][0],uv[i][1],light[i],tint);
    faces.push(base,base+1,base+2, base+2,base+1,base+3);
  }
  // A bough runs from the trunk toward the outer rim of the crown.
  function bough(tile, center, a, length, rise, width, rootLight, edgeLight, bend = 0) {
    const tip = center.clone().add(radial(a, length, rise));
    const across = radial(a + Math.PI / 2, width / 2, bend);
    const n = radial(a, rise > .085 ? -.73 : .38, .94).normalize();
    const pts = [center.clone().sub(across),center.clone().add(across),tip.clone().sub(across),tip.clone().add(across)];
    const uv = tile === 5 ? [[0,0],[1,0],[0,1],[1,1]] : [[0,1],[0,0],[1,1],[1,0]];
    quad(tile,pts,n,uv,[rootLight,rootLight,edgeLight,edgeLight]);
  }
  function trunk(height, radius) {
    for (let i=0; i<5; i++) {
      const a = i * TAU/5, b = (i+1) * TAU/5;
      const tint = [1.18,1.02,.78];
      quad(3, [radial(a,radius,-.075),radial(a,radius*.24,height),radial(b,radius,-.075),radial(b,radius*.24,height)],
        radial((a+b)/2,1,.12).normalize(),
        [[i/5,0],[i/5,1],[(i+1)/5,0],[(i+1)/5,1]], [.43,.72,.43,.72],tint);
    }
  }
  function fir(slender) {
    trunk(.94, .044);
    const whorls = [6,6,5,4,3,3];
    for (let level=0;level<whorls.length;level++) {
      const f = level / 5;
      for (let k=0; k<whorls[level]; k++) {
        const a = TAU * k / whorls[level] + level*2.4 + r()*.24;
        const radius = (.305-f*.2) * (.9+r()*.2) * (slender ? .83 : 1);
        const base = point(.016*f, .39+.54*f+r()*.025, 0);
        bough(level < 3 ? 6 : 0, base,a,radius, -.155+.21*f + (r()-.5)*.073,
              radius*(1.02+r()*.24),.19+f*.47,.53+f*.79,.02*(r()-.5));
      }
    }
  }
  function hardwood() {
    trunk(.8, .052);
    for (let layer=0; layer<3; layer++) {
      const count = [5,5,3][layer];
      for (let k=0;k<count;k++) {
        const a = k * TAU / count + layer*1.8 + .34*r();
        const len = [.26,.295,.21][layer] + r()*.025;
        const c = radial(a,-.035,.63+.17*layer + .04*r());
        bough(layer < 2 ? 7 : 1,c,a,len+.04,-.19+.035*r(),.38-.035*layer,
          .37+.39*layer,.51+.25*layer,(r()-.5)*.11);
        bough(1,radial(a,.079+.035*r(),.60+.16*layer),a+.55,.152,-.245,.31-.03*layer,.48+.26*layer,.23+.19*layer,.013*r());
      }
    }
  }
  function shrub() {
    for (let i=0; i<8;i++) {
      const a = TAU*i/8;
      bough(2,point(0,-.03,0),a,.19+.08*r(),.14+r()*.11,.19,.22,1.15,.017);
      bough(5,radial(a,.135,-.03),a,.072,.11*r()+.068,.117,.39,.98);
    }
    bough(7,point(-.14,.17,0),0,.28,0,.26,.61,.81);
  }
  function stone(x,z,radius,h) {
    const count = 5;
    const top = point(x+.05*radius,h,z-.17*radius);
    const girdle = [], rim = [];
    for (let i=0; i<count; i++) {
      const a = i*TAU/count;
      girdle.push(radial(a,radius*(.87 + r()*.23),-.08).add(point(x,0,z)));
      rim.push(radial(a+.2,radius*(.46+r()*.29),h*(.51+r()*.47)).add(point(x,0,z)));
    }
    function face(p,q,t) {
      const n = q.clone().sub(p).cross(t.clone().sub(p)).normalize();
      const tint = [.86,.94,1];
      const off = positions.length / 3;
      for (const v of [p,q,t]) {
        const f = v.y / h;
        vertex(4,v,n,.5+(v.x-x)/radius*.42,.5+(v.z-z)/radius*.4,
          .49+.55*f, f > .7 && r() > .5 ? [.77,.95,.61] : tint);
      }
      faces.push(off, off+1, off+2);
    }
    for (let i=0;i<count;i++) {
      const j = (i+1)%count;
      face(girdle[i],rim[i],girdle[j]);
      face(girdle[j],rim[i],rim[j]);
      face(rim[i],top,rim[j]);
    }
  }
  if (kind < 2) fir(kind === 1);
  else if (kind === 2) hardwood();
  else if (kind === 3) shrub();
  else {
    stone(0,0,.22,.32);
    stone(.13,.145,.141,.18);
    stone(-.164,.073,.12,.137);
    for (let i=0;i<5;i++) bough(5,radial(i*TAU/5,.176,-.032),i*TAU/5,.052,.155,.105,.24,.8);
  }
  const g = new THREE.BufferGeometry();
  for (const [attr,values,size] of [['position',positions,3],['normal',normals,3],['color',colors,3],['uv',uvs,2]])
    g.setAttribute(attr,new THREE.Float32BufferAttribute(values,size));
  g.setIndex(faces);
  return g;
}

export function addVegetation(group, sites) {
  if (!sites.length) return [];
  const tex = new THREE.TextureLoader().load(new URL('./assets/vegetation/grove.png', import.meta.url).href);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshLambertMaterial({
    map:tex, alphaTest:.31, side:THREE.DoubleSide, vertexColors:true,
  });
  const banks = Array.from({length:5},()=>[]);
  for (const site of sites) {
    const rand = randomSeries(site.seed);
    const choice = rand();
    const kind = choice < .31 ? 0 : choice < .52 ? 1 : choice < .77 ? 2 : choice < .895 ? 3 : 4;
    const scale = site.size * (.91 + .19 * rand());
    const yaw = TAU * rand();
    const t = .8 + .25 * rand();
    const variant = rand();
    const hue = kind === 4 ? [.91,.95,1] :
      kind <= 1 ? [.49 + .41*variant,.74 + .20*variant,1.75 + .83*variant] :
      variant < .09 ? [1.31,.65,.48] : [.67 + .31*variant,1,1.1];
    if(site.x>160&&kind<4){
      hue[0]*=1.33;hue[1]*=.67;hue[2]*=1.27;
    }
    banks[kind].push({site,scale,yaw,color:new THREE.Color(t*hue[0],t*hue[1],t*hue[2])});
  }
  const obj = new THREE.Object3D();
  const vegetation=[];
  banks.forEach((instances,kind)=>{
    if (!instances.length) return;
    const geo=geometry(kind);
    const clusters=new Map();
    for (const inst of instances) {
        const {site}=inst;
        const key=Math.floor((site.x+8192)/4096)+Math.floor((site.z+3200)/3100)*10;
        if(!clusters.has(key))clusters.set(key,[]);
        clusters.get(key).push(inst);
    }
    for(const cluster of clusters.values()){
    const mesh = new THREE.InstancedMesh(geo,material,cluster.length);
    mesh.name = ['Fir','Spruce','Oak','Briar','Boulder'][kind];
    mesh.userData.environment='vegetation';
    cluster.forEach(({site,scale,yaw,color},i)=>{
      obj.position.set(site.x,site.y,site.z);
      obj.rotation.y = yaw;
      obj.scale.set(scale,site.size,scale);
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,color);
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    vegetation.push(mesh);
    }
  });
  return vegetation;
}
