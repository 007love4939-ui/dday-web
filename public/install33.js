const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
const android=/Android/i.test(navigator.userAgent)
const appMode=matchMedia('(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)')
const wrapper=/JudgementAndroid/.test(navigator.userAgent)||location.hostname==='judgement.invalid'
let pending=null,busy=false,installed=false,refresh=()=>{}

// This module loads before the main game so a slow asset load cannot lose the one-shot prompt.
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 pending=event
 installed=false
 refresh()
})
window.addEventListener('appinstalled',()=>{
 installed=true
 pending=null
 refresh()
})
appMode.addEventListener?.('change',()=>refresh())
if(isSecureContext&&!wrapper&&'serviceWorker' in navigator)
 navigator.serviceWorker.register('/sw33.js',{updateViaCache:'none'}).catch(()=>{})
if(isSecureContext&&navigator.getInstalledRelatedApps&&!wrapper)
 navigator.getInstalledRelatedApps().then(apps=>{
   if(!pending&&apps.some(a=>a.platform==='webapp'&&a.url===new URL('/manifest.webmanifest',location.origin).href)){
     installed=true
     refresh()
   }
 }).catch(()=>{})

export function installer({modal,close,toast,icon,current}){
 const box=document.getElementById('add33')
 const done=()=>installed||appMode.matches||navigator.standalone===true||wrapper
 let dismissed=false
 function button(){
   return '<button type="button" class="install33" data-add33'+(done()||busy?' disabled':'')+'>'+icon(done()?'check':'download33')+(done()?'Đã cài đặt game':'Cài đặt game')+'</button>'
 }
 function hide(){dismissed=true;box.hidden=true}
 function sync(){
   const ready=done()
   if(ready){
     hide()
     if(current()==='install33')close()
   }
   for(const el of document.querySelectorAll('[data-add33]')){
     el.disabled=ready||busy
     el.innerHTML=icon(ready?'check':'download33')+(ready?'Đã cài đặt game':busy?'Đang chờ xác nhận…':'Cài đặt game')
   }
   const action=document.getElementById('native33')
   if(action)action.hidden=!pending||ready||busy
 }
 refresh=sync
 function offer(skip){
   if(skip||done()||dismissed||!isSecureContext||window.top!==window.self)return
   box.hidden=false
   sync()
 }
 function guide(){
   let text
   if(!isSecureContext){
     text='<p>Để cài game, hãy mở <a href="https://dday-web.onrender.com/" target="_blank" rel="noopener noreferrer">DDay trên HTTPS</a> bằng trình duyệt của bạn.</p>'
   }else if(apple){
     text='<ol><li>Mở trang này bằng <b>Safari</b>.</li><li>Chạm <b>Chia sẻ</b> '+icon('share33')+' rồi chọn <b>Thêm vào MH chính</b>.</li><li>Bật <b>Mở dưới dạng ứng dụng web</b> nếu có, rồi chạm <b>Thêm</b>.</li></ol>'
   }else if(android){
     text='<ol><li>Mở trang này trong <b>Chrome</b>.</li><li>Chạm trình đơn <b>⋮</b> rồi chọn <b>Thêm vào màn hình chính</b> hoặc <b>Cài đặt ứng dụng</b>.</li><li>Chọn <b>Cài đặt</b> hoặc <b>Thêm</b> để xác nhận.</li></ol>'
   }else if(/Mac/.test(navigator.platform)&&/Safari/.test(navigator.userAgent)&&!/Chrome|Edg/.test(navigator.userAgent)){
     text='<p>Trong Safari, chọn <b>Tệp → Thêm vào Dock</b>, rồi chọn <b>Thêm</b>. Nếu máy chưa hỗ trợ, hãy mở trang bằng Chrome hoặc Edge.</p>'
   }else{
     text='<ol><li>Mở trang này trong <b>Chrome</b> hoặc <b>Edge</b>.</li><li>Chọn biểu tượng cài đặt ở cuối thanh địa chỉ, rồi bấm <b>Cài đặt</b>.</li></ol><p>Nếu chưa thấy biểu tượng, mở trình đơn <b>⋮</b> của Chrome, chọn <b>Truyền, lưu và chia sẻ → Cài đặt trang dưới dạng ứng dụng</b>.</p>'
   }
   modal('install33','Cài đặt game','<div class="guide33"><div><img src="/app33-192.png" alt=""><strong>DDay Judgement</strong></div>'+text+'<p class="muted">Cần kết nối mạng để mở game.</p><button type="button" id="native33" data-add33 hidden></button></div>')
   sync()
 }
 async function request(){
   if(done()||busy)return
   hide()
   const event=pending
   if(!event){guide();return}
   pending=null
   busy=true
   sync()
   try{
     const result=await event.prompt()
     const choice=result?.outcome?result:await event.userChoice
     if(choice?.outcome==='accepted'){
       if(current()==='install33')close()
       toast('Đã gửi yêu cầu cài đặt cho trình duyệt.')
     }else if(!done())toast('Bạn có thể cài game sau trong Tùy chọn.')
   }catch{
     if(!done()&&(['pause','install33','options33'].includes(current())||
       (!current()&&document.querySelector('#home.menu19:not([hidden])'))))guide()
   }finally{busy=false;sync()}
 }
 return {button,request,hide,offer}
}
