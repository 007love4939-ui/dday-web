// One negotiated audio transceiver per pair. The lower seat always initiates.
// Switching between listening and talking replaces a track, never renegotiates.
export function audioMesh(send,changed){
 const links=new Map()
 let session=null,track=null,context=null,level=1,listen=false,localMeter
 const blocked=new Set()
 function unlock(){
   const Audio=window.AudioContext||window.webkitAudioContext
   try{
     if(!context && Audio)context=new Audio()
     if(context && context.state!=='running')context.resume().then(changed).catch(changed)
   }catch{}
   for(const p of links.values())if(p.el?.paused)play(p)
 }
 function meter(stream){
   if(!context)return
   try{
     const source=context.createMediaStreamSource(stream),node=context.createAnalyser()
     node.fftSize=512
     source.connect(node)
     const values=new Uint8Array(node.fftSize)
     let until=0
     return {
       node,disconnect(){source.disconnect();node.disconnect()},
       active(now){
         node.getByteTimeDomainData(values)
         let power=0
         for(const sample of values)power+=(sample-128)**2
         if(power>values.length*7)until=now+330
         return now<until
       }
     }
   }catch{}
 }
 function measure(){
   const now=performance.now(),active=[]
   if(track?.enabled && localMeter?.active(now))active.push(session?.slot)
   const speaking=active.length
   for(const p of links.values()){
     if(listen&&level&&!blocked.has(p.id)&&p.ready&&p.meter?.active(now))active.push(p.slot)
   }
   return {active,duck:active.length>speaking}
 }
 function volume(p){
   const v=listen&&!blocked.has(p.id)?level:0
   if(p.gain)p.gain.gain.value=v
   if(p.el){
     p.el.muted=!!p.gain||!v
     if(!p.gain)p.el.volume=v
   }
 }
 function mix(on,amount){
   listen=on;level=Math.min(1,Math.max(0,amount))
   for(const p of links.values())volume(p)
 }
 function play(p){
   const el=p.el
   el.play().then(()=>{if(p.el===el){p.needsTap=false;changed()}}).catch(()=>{
     if(p.el===el){p.needsTap=!p.gain;changed()}
   })
 }
 function sound(p,stream){
   // Chromium needs the incoming stream attached to a media element even when
   // Web Audio handles the mix. Only one output path may be audible.
   p.el=document.createElement('audio')
   p.el.setAttribute('playsinline','')
   p.el.srcObject=stream
   p.meter=meter(stream)
   if(p.meter){
     p.gain=context.createGain()
     p.meter.node.connect(p.gain).connect(context.destination)
   }
   volume(p)
   play(p)
 }
 function close(p){
   clearTimeout(p.timer)
   p.ready=false
   p.pc?.close()
   p.pc=p.transceiver=null
   p.meter?.disconnect()
   p.gain?.disconnect()
   p.meter=p.gain=null
   if(p.el){p.el.pause();p.el.srcObject=null;p.el=null}
   p.needsTap=false
 }
 function signal(p,data){
   if(session&&links.get(p.id)===p)send({id:session.id,to:p.id,slot:p.slot,round:p.round,...data})
 }
 function timeout(p,ms){
   clearTimeout(p.timer)
   p.timer=setTimeout(()=>{
     if(!p.ready&&links.get(p.id)===p)retry(p)
   },ms)
 }
 function retry(p){
   if(p.retries>=2){close(p);p.failed=true;changed();return}
   p.retries++
   if(session.slot<p.slot)open(p,p.round+1)
   else if(p.round){signal(p,{op:'retry'});timeout(p,12000)}
   else timeout(p,8000)
 }
 async function open(p,round,offer){
   close(p)
   p.round=round
   p.failed=false
   let pc
   timeout(p,17000)
   try{
     pc=new RTCPeerConnection({iceServers:session.ice,bundlePolicy:'max-bundle'})
     p.pc=pc
     pc.onconnectionstatechange=()=>{
       if(pc!==p.pc)return
       p.ready=pc.connectionState==='connected'
       if(p.ready){p.retries=0;clearTimeout(p.timer)}
       if(pc.connectionState==='failed')timeout(p,800)
       if(pc.connectionState==='disconnected')timeout(p,5500)
       changed()
     }
     pc.ontrack=e=>{
       if(pc===p.pc && !p.el && e.track.kind==='audio')sound(p,new MediaStream([e.track]))
     }
     const waiting=[]
     let announced=false
     pc.onicecandidate=({candidate})=>{
       if(!candidate?.candidate||p.pc!==pc)return
       const data={op:'ice',candidate:candidate.candidate}
       if(announced)signal(p,data)
       else waiting.push(data)
     }
     if(offer){
       await pc.setRemoteDescription({type:'offer',sdp:offer})
       if(pc!==p.pc)return
       p.transceiver=pc.getTransceivers()[0]
       p.transceiver.direction='sendrecv'
     }else p.transceiver=pc.addTransceiver('audio',{direction:'sendrecv'})
     await p.transceiver.sender.replaceTrack(track)
     if(pc!==p.pc)return
     const description=offer?await pc.createAnswer():await pc.createOffer()
     await pc.setLocalDescription(description)
     if(pc!==p.pc)return
     signal(p,{op:description.type,sdp:description.sdp})
     announced=true
     for(const data of waiting)signal(p,data)
   }catch{
     if(!pc||pc===p.pc){close(p);p.failed=true;changed()}
   }
 }
 function roster(members){
   const current=new Set(members.map(m=>m.id))
   for(const [id,p] of links)if(!current.has(id)){
     links.delete(id);blocked.delete(id);close(p)
   }
   for(const {slot,id} of members){
     if(slot===session.slot||links.has(id))continue
     const p={slot,id,round:0,retries:0,queue:Promise.resolve()}
     links.set(id,p)
     if(slot>session.slot)open(p,1)
     else timeout(p,18000)
   }
   changed()
 }
 function receive(m){
   if(!session||m.id!==session.id)return
   if(m.op==='members'){roster(m.members);return}
   const p=links.get(m.from)
   if(!p)return
   p.queue=p.queue.then(async()=>{
     if(links.get(p.id)!==p)return
     if(m.op==='offer'&&m.round>p.round)return open(p,m.round,m.sdp)
     if(m.round!==p.round)return
     if(m.op==='retry'&&!p.ready){retry(p);return}
     if(!p.pc)return
     if(m.op==='answer'&&p.pc.signalingState==='have-local-offer')
       await p.pc.setRemoteDescription({type:'answer',sdp:m.sdp})
     if(m.op==='ice'&&p.pc.remoteDescription)
       await p.pc.addIceCandidate({candidate:m.candidate,sdpMLineIndex:0})
   }).catch(()=>{}) // Individual unusable ICE addresses do not end the call.
 }
 function input(stream){
   localMeter?.disconnect()
   localMeter=stream?meter(stream):null
   track=stream?.getAudioTracks()[0]||null
   for(const p of links.values()){
     const pc=p.pc
     if(pc&&p.transceiver?.sender) p.transceiver.sender.replaceTrack(track).catch(()=>{
       if(p.pc===pc){p.ready=false;timeout(p,1000)}
     })
   }
 }
 function reset(){
   session=null
   for(const p of links.values())close(p)
   links.clear();blocked.clear()
   input(null)
   context?.close().catch(()=>{})
   context=null
 }
 return {links,blocked,receive,unlock,mix,input,reset,measure,
   start(m){session=m},
   toggle(id){const p=links.get(id);if(!p)return
     if(blocked.has(id))blocked.delete(id);else blocked.add(id)
     volume(p);changed()
   },
   get paused(){return !!((context&&context.state!=='running')||[...links.values()].some(p=>p.needsTap))}
 }
}
