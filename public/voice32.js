import {audioMesh} from './voiceRTC32.js'

const icon=path=>'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="'+path+'"/></svg>'
const mic=icon('M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0ZM5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8')
const speaker=icon('M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8m3-11q7 7 0 14')
const sliders=icon('M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4ZM13 14v6h4v-6Z')
const keys=['V','G','T','Y','Z','C','N','H']
const stop=stream=>stream?.getTracks().forEach(t=>{t.enabled=false;t.stop()})

export function teamVoice({emit,duck,toast,saved,save,avatar}){
 const bar=document.createElement('div'),panel=document.createElement('dialog')
 bar.id='voice32'
 bar.innerHTML=`<button id="v32-mic" title="Chạm bật/tắt mic · Giữ để nói">${mic}</button>
 <button id="v32-ear" title="Nghe đồng đội">${speaker}</button>
 <button id="v32-panel" aria-label="Thoại đội" title="Thoại đội · Âm lượng và phím nói">${sliders}<b></b></button>`
 panel.id='v32-settings'
 panel.setAttribute('aria-label','Thoại đội')
 panel.innerHTML=`<header><h2>Thoại đội</h2><button id="v32-close" aria-label="Đóng">✕</button></header>
 <div id="v32-status" role="status"></div>
 <div class="v32-row">
 <button id="v32-talk">${mic}<span></span></button><button id="v32-hear">${speaker}<span></span></button></div>
 <div id="v32-people"></div>
 <label>Giọng đồng đội <output></output><input type="range" min="0" max="100" step="5" aria-label="Âm lượng thoại"></label>
 <label>Giữ phím để nói <select id="v32-key">${keys.map(k=>'<option>'+k+'</option>').join('')}</select></label>
 <small>Chạm mic để bật hoặc tắt. Giữ rồi thả để nói ngắn. Loa chỉ bật tiếng đồng đội. Nhạc tự giảm khi có người nói.</small>
 <small>Âm thanh truyền trực tiếp giữa đồng đội qua WebRTC. Kết nối có thể lộ IP cho nhau. Game không ghi âm.</small>
 <button id="v32-leave">Rời kênh thoại</button>`
 document.body.append(panel)
 const get=id=>bar.querySelector('#v32-'+id)||panel.querySelector('#v32-'+id)
 const people=get('people'),volume=panel.querySelector('input'),shortcut=get('key')
 const prefs=saved('voice32',{})||{}
 shortcut.value=keys.includes(prefs.key)?prefs.key:'V'
 volume.value=Number.isFinite(prefs.volume)?prefs.volume:85
 function store(){save('voice32',{key:shortcut.value,volume:+volume.value})}
 const mesh=audioMesh(m=>send(m.op,m),render)
 let game,self,session,joining,ticker,stream,pending,listen=false,held,pointer,warning='',speakers=[],ducked=false
 const send=(op,data={})=>emit({...data,type:'voice32',op})
 const canHear=!!window.RTCPeerConnection && window.isSecureContext
 function mix(){
   mesh.mix(listen,volume.value/100)
   panel.querySelector('output').textContent=volume.value+'%'
 }
 function flash(msg){warning=msg;if(!panel.open)toast(msg,4000);render()}
 function join(){
   if(!self||document.hidden)return false
   if(!canHear){flash('Thoại cần HTTPS và trình duyệt hỗ trợ WebRTC.');return false}
   mesh.unlock()
   if(!session&&!joining){
     send('join',{slot:self.id,room:game.code})
     joining=setTimeout(()=>{leave();flash('Máy chủ chưa kết nối thoại. Thử lại sau.')},8000)
   }
   return true
 }
 function meter(){
   const {active,duck:on}=mesh.measure()
   if(on!==ducked){ducked=on;duck(on)}
   if(String(active)===String(speakers))return
   speakers=active
   indicate()
 }
 function indicate(){
   if(!self)return
   get('mic').classList.toggle('speaking',speakers.includes(self.id))
   get('ear').classList.toggle('speaking',speakers.some(id=>id!==self.id))
   for(const node of people.children)node.classList.toggle('speaking',speakers.includes(+node.dataset.seat))
   const badges=get('panel').querySelector('b')
   badges.replaceChildren()
   for(const slot of game.slots){
     if(!speakers.includes(slot.id)||slot.id===self.id||slot.team!==self.team)continue
     const badge=document.createElement('i'),url=avatar(slot.hero)
     badge.title=slot.name
     if(url){const img=document.createElement('img');img.src=url;img.alt=slot.name;badge.append(img)}
     else badge.textContent=slot.name.slice(0,1)
     badges.append(badge)
   }
 }
 function render(){
   if(!self)return
   mix()
   const peers=[...mesh.links.values()],count=peers.filter(p=>p.ready).length
   const err=peers.some(p=>p.failed)
   const hint=warning||(!canHear?'Cần HTTPS và trình duyệt hỗ trợ WebRTC.':
     pending?'Đang xin quyền mic…':joining?'Đang vào kênh…':
     !session?'Chưa vào kênh · Bật loa để nghe, không cần mic.':
     err?'Có người chưa kết nối được. Thử vào lại kênh hoặc đổi mạng.':
     mesh.paused?'Tắt rồi bật lại loa để tiếp tục nghe.':
     !peers.length?'Đã vào kênh · Chờ đồng đội bật thoại.':
     'Đã kết nối '+count+'/'+peers.length+' đồng đội'+(listen?'':' · Đang tắt loa'))
   get('status').textContent=hint
   get('panel').title='Thoại đội · '+hint
   bar.classList.toggle('v32-wait',!!(pending||joining||peers.some(p=>!p.ready)))
   bar.classList.toggle('v32-warn',!!(err||warning))
   for(const [id,wide,on,label] of [['mic','talk',!!stream,'mic'],['ear','hear',listen,'loa']]){
     const text=id==='mic'&&pending?'Hủy xin mic':(on?'Tắt ':'Bật ')+label
     get(id).setAttribute('aria-label',text)
     get(id).setAttribute('aria-pressed',String(on))
     get(wide).querySelector('span').textContent=text
     get(wide).setAttribute('aria-pressed',String(on))
   }
   get('mic').title='Chạm bật/tắt mic · Giữ '+shortcut.value+' để nói'
   get('leave').disabled=!session&&!joining&&!pending
   if(panel.open){
     people.replaceChildren()
     for(const s of game.slots){
       if(s.bot||s.team!==self.team||s.id===self.id)continue
       const p=peers.find(p=>p.slot===s.id),row=document.createElement('div')
       row.dataset.seat=s.id
       const name=document.createElement('span'),badge=document.createElement('i'),mute=document.createElement('button')
       const url=avatar(s.hero)
       if(url){const img=document.createElement('img');img.src=url;img.alt='';badge.append(img)}
       else badge.textContent=s.name.slice(0,1)
       name.textContent=s.name
       mute.disabled=!p
       mute.textContent=!p?'Chưa vào':p.failed?'Lỗi mạng':!p.ready?'Đang nối…':mesh.blocked.has(p.id)?'Mở tiếng':'Tắt tiếng'
       mute.onclick=()=>{if(p)mesh.toggle(p.id)}
       row.append(badge,name,mute)
       people.append(row)
     }
     if(!people.childElementCount)people.textContent='Chưa có người chơi khác cùng đội.'
   }
   indicate()
 }
 function silence(){
   pending=null
   const old=stream
   stream=null
   stop(old)
   mesh.input(null)
   render()
 }
 async function start(){
   if(!self||pending||stream||document.hidden||!bar.isConnected)return
   if(!canHear||!navigator.mediaDevices?.getUserMedia){
     flash('Mở game bằng HTTPS trên Chrome hoặc Safari để dùng mic.');return
   }
   warning=''
   mesh.unlock()
   const request=pending={}
   render()
   try{
     const media=await navigator.mediaDevices.getUserMedia({audio:{
       echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1
     },video:false})
     if(request!==pending||!self||document.hidden){stop(media);return}
     const track=media.getAudioTracks()[0]
     if(!track||track.readyState!=='live'){stop(media);throw Error('no input')}
     pending=null
     if(!session&&!joining)listen=true
     if(!join()){stop(media);render();return}
     stream=media
     track.onended=()=>{if(stream===media){silence();flash('Mic đã ngắt. Bật lại để nói.')}}
     mesh.input(media)
     render()
   }catch(e){
     if(request!==pending)return
     pending=null
     flash(e.name==='NotAllowedError'?'Chưa có quyền mic. Cho phép mic trong cài đặt trang rồi bật lại.':
       'Không mở được mic. Kiểm tra thiết bị hoặc ứng dụng đang dùng mic.')
   }
 }
 function toggleMic(){if(stream||pending)silence();else start()}
 function toggleEar(){
   warning=''
   if(listen)listen=false
   else if(join())listen=true
   render()
 }
 function release(){
   if(held||pointer?.started)silence()
   held=pointer=null
 }
 function leave(){
   if(session)send('leave',{id:session.id})
   clearTimeout(joining);clearInterval(ticker)
   session=joining=ticker=held=pointer=null
   warning='';listen=false
   mesh.reset()
   speakers=[]
   if(ducked)duck(false)
   ducked=false
   silence()
 }
 function reset(){
   if(!self&&!pending&&!stream&&!session&&!joining)return
   leave();panel.close();bar.remove()
   game=self=null
 }
 function mount(){
   if(!self)return
   const dock=document.querySelector('#pick29 .p29-count')||
     document.querySelector('#battle19 .cmd19')||document.querySelector('.room19 .modalHead')
   // A removed button can lose pointer capture before pointerup reaches it.
   if(pointer&&bar.parentNode!==dock)release()
   if(dock&&bar.parentNode!==dock){
     const latency=dock.querySelector('#latency19')
     if(dock.classList.contains('modalHead')&&latency)latency.after(bar)
     else dock.prepend(bar)
   }
 }
 function room(r,slot){
   const who=r?.slots.find(s=>s.id===slot)
   if(r?.mode!=='online'||r.rules==='botbattle'||!who||who.bot||!who.connected)return reset()
   if(self&&(r.code!==game.code||slot!==self.id||who.team!==self.team))reset()
   game=r;self=who
   mount();render()
 }
 function receive(m){
   if(m.op==='ready'){
     if(!joining||m.slot!==self?.id||m.room!==game?.code){
       if(session?.id!==m.id)send('leave',{id:m.id})
       return
     }
     clearTimeout(joining);joining=null
     session=m;mesh.start(m)
     ticker=setInterval(meter,100)
     render()
   }else if(m.op==='closed'&&m.id===session?.id)leave()
   else if(session)mesh.receive(m)
 }
 for(const node of [panel,bar]){
   for(const type of ['click','pointerdown','contextmenu','input','change'])node.addEventListener(type,e=>e.stopPropagation())
 }
 get('mic').oncontextmenu=e=>e.preventDefault()
 get('mic').onpointerdown=e=>{
   if(e.button!==0||pointer||held)return
   const started=!stream&&!pending
   pointer={id:e.pointerId,time:performance.now(),started}
   get('mic').setPointerCapture(e.pointerId)
   if(started)start()
 }
 get('mic').onpointerup=e=>{
   if(pointer?.id!==e.pointerId)return
   const {started,time}=pointer
   pointer=null
   const rect=get('mic').getBoundingClientRect()
   const outside=e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom
   if(!started||outside||performance.now()-time>=330)silence()
 }
 get('mic').onlostpointercapture=get('mic').onpointercancel=e=>{
   if(pointer?.id===e.pointerId)release()
 }
 get('mic').onclick=e=>{if(!e.detail&&!e.pointerType)toggleMic()}
 get('talk').onclick=toggleMic
 get('ear').onclick=get('hear').onclick=toggleEar
 get('panel').onclick=()=>{panel.showModal();render()}
 get('close').onclick=()=>panel.close()
 get('leave').onclick=()=>{leave();panel.close()}
 panel.addEventListener('click',e=>{
   const r=panel.getBoundingClientRect()
   if(e.target===panel&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))panel.close()
 })
 volume.oninput=()=>{mix();store()}
 shortcut.onchange=()=>{release();store();render()}
 window.addEventListener('keydown',e=>{
   if(!self||!bar.isConnected)return
   if(panel.open){
     e.stopPropagation()
     if(e.key==='Escape'){e.preventDefault();panel.close()}
     return
   }
   if(e.code!=='Key'+shortcut.value||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||
      e.target.closest?.('input,textarea,select,[contenteditable="true"]')||
      document.querySelector('#veil:not([hidden]),#p29-note:not([hidden])'))return
   e.preventDefault();e.stopImmediatePropagation()
   if(e.repeat||held||pointer||stream||pending)return
   held=e.code
   start()
 },true)
 window.addEventListener('keyup',e=>{if(held===e.code)release()},true)
 window.addEventListener('blur',release)
 window.addEventListener('pagehide',()=>{if(self)leave()})
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden){release();if(stream||pending)silence()}
   else if(session)render()
 })
 return {room,receive,reset,mount}
}
