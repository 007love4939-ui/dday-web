// Visibility graph over inside corners of the connected WPM region.
// Grid edges use half-open cells, consistent with world.walkable and JASS coordinates.
import {walkable, BOUNDS} from './world.js';

const [left,bottom,right,top]=BOUNDS, width=(right-left)/32, height=(top-bottom)/32;
const grid=new Uint8Array(width*height), points=[];
for(let y=0;y<height;y++) for(let x=0;x<width;x++){
    grid[y*width+x]=Number(walkable(left+x*32+16,bottom+y*32+16));
}

export function clearLine(x,y,gx,gy) {
    if (!walkable(x,y) || !walkable(gx,gy)) return false;
    const x1=(x-left)/32, y1=(y-bottom)/32, x2=(gx-left)/32, y2=(gy-bottom)/32;
    let i=x1|0, j=y1|0;
    const ti=x2|0, tj=y2|0;
    const ix=Math.sign(x2-x1), iy=Math.sign(y2-y1);
    const stepX=1/Math.abs(x2-x1), stepY=1/Math.abs(y2-y1);
    let dx=ix?(ix>0 ? i+1-x1 : x1-i)*stepX:Infinity;
    let dy=iy?(iy>0 ? j+1-y1 : y1-j)*stepY:Infinity;
    while(i!==ti || j!==tj) {
        if(i!==ti && j!==tj && Math.abs(dx-dy)<1e-10) {
            if (!grid[j*width+i+ix] || !grid[(j+iy)*width+i]) return false;
            dx+=stepX; i+=ix; dy+=stepY; j+=iy;
        } else if(i!==ti && (j===tj || dx<dy)) {
            dx+=stepX; i+=ix;
        } else {
            dy+=stepY; j+=iy;
        }
        if(!grid[j*width+i])return false;
    }
    return true;
}

for(let y=1;y<height-1;y++) for(let x=1;x<width-1;x++){
    const n=y*width+x;
    if(!grid[n]) continue;
    const corner=(a,b)=>grid[n+a] && grid[n+b] && !grid[n+a+b];
    if(corner(-1,-width)||corner(-1,width)||corner(1,-width)||corner(1,width))
        points.push({x:left+x*32+16,y:bottom+y*32+16,edges:[]});
}
let built=false;
function buildGraph(){
    if(built)return;
    for(let i=0;i<points.length;i++)for(let j=0;j<i;j++){
        const a=points[i],b=points[j];
        if(clearLine(a.x,a.y,b.x,b.y)){
            const d=Math.hypot(a.x-b.x,a.y-b.y);
            a.edges.push([j,d]);b.edges.push([i,d]);
        }
    }
    built=true;
}
const n=points.length, cost=new Float64Array(n), priority=new Float64Array(n),
      previous=new Int32Array(n), seen=new Uint8Array(n), dist=new Float64Array(n);
export function findPath(x,y,gx,gy){
    if(!walkable(x,y)||!walkable(gx,gy))return [];
    const goal={x:gx,y:gy};
    if(clearLine(x,y,gx,gy))return [goal];
    buildGraph();
    seen.fill(0);previous.fill(-1);
    for(let i=0;i<n;i++){
        const a=points[i];
        dist[i]=Math.hypot(a.x-gx,a.y-gy);
        cost[i]=clearLine(x,y,a.x,a.y)?Math.hypot(a.x-x,a.y-y):Infinity;
        priority[i]=cost[i]+dist[i];
    }
    for(;;){
        let best=-1, shortest=Infinity;
        for(let j=0;j<n;j++)if(!seen[j] && priority[j]<shortest){best=j;shortest=priority[j]}
        if(best<0)return [];
        seen[best]=1;
        const a=points[best];
        if(clearLine(a.x,a.y,gx,gy)){
            const out=[goal];
            for(let j=best;j>=0;j=previous[j]){
                const p=points[j];
                if(p.x!==x || p.y!==y)out.push({x:p.x,y:p.y});
            }
            return out.reverse();
        }
        for(const [j,d] of a.edges){
            if(!seen[j] && cost[best]+d<cost[j]) {
                cost[j]=cost[best]+d;
                previous[j]=best;priority[j]=cost[j]+dist[j];
            }
        }
    }
}
