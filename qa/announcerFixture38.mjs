import {createGame,command} from '../public/sim.js'
export const expected=['first-blood','double-kill','triple-kill','rampage']
export const titles=['First Blood','Double Kill','Triple Kill','Hủy diệt']
export function duel(i=0){
 const s=createGame({rules:'training',size:1,seed:11,fog:true,slots:[{id:0,hero:'Hmkg',team:0,name:'Muradin'},{id:5,hero:'Uear',team:1,name:'Arthas'}]})
 const [a,b]=s.units.filter(u=>u.kind==='hero')
 Object.assign(a,{x:-4300,y:-1950,damage:9999,killUntil:10,streak:i})
 s.firstBlood=i>0
 Object.assign(b,{x:-4200,y:-1950,hp:1,stun:9,hpRegen:0})
 command(s,a.slot,{type:'attack',target:b.id})
 return s
}
export async function instrument(page,state){
 await page.addInitScript(state=>{
   localStorage.setItem('dday24:solo',JSON.stringify({state,slot:0}))
   localStorage.setItem('dday24:settings',JSON.stringify({muted:false,effectsVolume:100,musicVolume:0,quality:'low'}))
   const paths=new WeakMap(),buffers=new WeakMap()
   const out=window.qa={titles:[],played:[],dups:0,peak:0}
   const orig=Response.prototype.arrayBuffer
   Response.prototype.arrayBuffer=async function(){
     const raw=await orig.call(this)
     const match=this.url.match(/announcer38\/([\w-]+)\.wav/)
     if(match)paths.set(raw,match[1])
     return raw
   }
   const fill=CanvasRenderingContext2D.prototype.fillText
   CanvasRenderingContext2D.prototype.fillText=function(t,...args){
     if(/^(First Blood|Double Kill|Triple Kill|Hủy diệt) · /.test(t)&&this.canvas.getClientRects().length&&this.globalAlpha>.1){
       if(out.titles.at(-1)!==t)out.titles.push(t)
       const bar=document.querySelector('#playback24')
       const matrix=this.getTransform()
       const rect=this.canvas.getBoundingClientRect()
       if(bar){
         const y=rect.top+matrix.f*rect.height/this.canvas.height
         out.gap=y-bar.getBoundingClientRect().bottom
       }
       if(document.body.innerText.includes(t))out.dups++
       out.alpha=this.globalAlpha
     }
     return fill.call(this,t,...args)
   }
   const AC=AudioContext
   window.AudioContext=class extends AC{
     constructor(opts){super(opts);window.qaCtx=this}
     async decodeAudioData(raw){
       const name=paths.get(raw)
       const b=await super.decodeAudioData(raw)
       if(name)buffers.set(b,name)
       return b
     }
     createBufferSource(){
       const node=super.createBufferSource(),start=node.start.bind(node)
       node.start=(at,offset,duration)=>{
         const name=buffers.get(node.buffer)
         if(name){
           const record={name,at,duration}
           const meter=this.createAnalyser()
           node.connect(meter)
           const a=new Float32Array(meter.fftSize)
           const id=setInterval(()=>{
             meter.getFloatTimeDomainData(a)
             out.peak=Math.max(out.peak,...a)
           },45)
           node.addEventListener('ended',()=>{clearInterval(id);record.end=this.currentTime;meter.disconnect()})
           out.played.push(record)
         }
         return start(at,offset,duration)
       }
       return node
     }
   }
 },state)
}
