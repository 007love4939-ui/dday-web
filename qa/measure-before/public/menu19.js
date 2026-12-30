import { $, esc, icon, toolbar, heroCard, teamTabs, choices, options, clock } from './ui.js'

// Kept independent of the simulation so even low-end devices can configure a
// match before creating a WebGL context. The document's normal handlers still
// own the common controls (team, size, rules, launch and network fields).
export const modes19 = [
  ['classic','Cổ điển','Theo lính đẩy ba đường. Tận dụng các đợt lính đặc biệt để phá nhà chính đối phương.','M3 21h18M5 21V9h3V4H4v5m12 0V4h4v5h-4m3 0v12M8 7h8M9 21v-5a3 3 0 0 1 6 0v5M12 7V2l3 1-3 1'],
  ['fast','Đấu nhanh','Lính ra nhanh hơn. Đánh một đường khi chơi 1v1, hai đường khi chơi 2v2 và ba đường ở đội lớn.','M14 2 4 14h7l-1 8 10-12h-7l1-8Z'],
  ['random','Ngẫu nhiên','Cả hai phe nhận tướng ngẫu nhiên khi vào trận. Thử phối hợp với một đội hình mới.','M3 5h3c5 0 7 14 12 14h3m-4-4 4 4-4 3M3 19h3q2 0 4-4m4-7q2-3 4-3h3m-4-3 4 3-4 4'],
  ['mid','Đường giữa','Tất cả lính và tướng tập trung giao tranh ở đường giữa. Đẩy thẳng vào căn cứ đối phương.','M4 6h10V3l7 9-7 9v-3H4m0-6h13M2 9h4m-4 6h4'],
  ['training','Luyện tập','Thử tướng, kỹ năng và trang bị với hình nhân trong sân tập.','M21 12a9 9 0 1 1-9-9m6 9a6 6 0 1 1-6-6m0 6 9-9m-1 1v4l-4 .1V4l4-2Z'],
  ['botbattle','Bot đấu Bot','Theo dõi hai đội Bot tự thi đấu. Chọn số tướng mỗi bên và độ khó trước khi quan sát.','M2 12q10-15 20 0Q12 27 2 12Zm14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z'],
  ['survival','Sinh tồn','Bảo vệ nhà chính của Ánh Sáng trước các đợt quái mạnh dần. Trụ càng lâu càng tốt.','M3 5l9-3 9 3v6q0 7-9 11-9-4-9-11V5Zm9 1v11m-5-6h10'],
  ['custom','Tùy chỉnh','Đặt luật riêng cho cả hai đội.','M3 6h3m4 0h11M3 12h10m4 0h4M3 18h5m4 0h9M6 4h4v4H6zm7 6h4v4h-4zm-5 6h4v4H8z']
]
const noNetwork = ['training','survival']
const tiers = ['Dễ','Thường','Khó','Chuyên gia','Huyền thoại']
const params = [
  ['gold','Vàng',0,100000,1,600],
  ['level','Cấp tướng',1,100,1,1],
  ['waveInterval','Đợt lính (giây)',5,60,1,20],
  ['cooldown','Hồi chiêu (×)',0,2,0.1,1],
  ['speed','Tốc độ (×)',0.5,2,0.1,1]
]
const glyph = path => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65"><path d="${path}"/></svg>`
const row = (name,body) => `<div class="row"><span>${name}</span>${body}</div>`
const levels = opts => `<select id="level" aria-label="Độ khó Bot">${options(tiers.map((v,i)=>[i,v]),opts.level)}</select>`
function customValues(saved) {
  return Object.fromEntries(params.map(([k,,min,max,step,base])=>{
    const val = Number(saved?.[k]??base)
    const num = Number.isFinite(val)?Math.min(max,Math.max(min,val)):base
    return [k,Number((Math.round(num/step)*step).toFixed(2))]
  }))
}
function customFields(settings) {
  return `<div class="m19-custom">${params.map(([key,label,min,max,step])=>
    `<label>${label}<input type="number" data-custom="${key}" min="${min}" max="${max}" step="${step}" value="${settings[key]}" inputmode="${step<1?'decimal':'numeric'}"></label>`
  ).join('')}<button id="m19-reset" type="button">${icon('reload')}Mặc định</button></div>`
}
function ruleGrid(opts,net) {
  const visible=modes19.filter(m=>!net||!noNetwork.includes(m[0]))
  const rule=visible.find(m=>m[0]===opts.rules)
  return `<section class="m19-rules"><h3>Chế độ chơi</h3>
    <div class="m19-options" role="group" aria-label="Chế độ chơi">${visible.map(([key,label,desc,path])=>
      `<button data-rules="${key}" aria-pressed="${key===opts.rules}" class="${key===opts.rules?'on':''}" title="${desc}">${glyph(path)}<span>${label}</span></button>`
    ).join('')}</div>
    ${opts.rules==='custom'?customFields(opts.custom):`<p class="m19-description" aria-live="polite">${rule[2]}</p>`}
  </section>`
}
function matchSetup(opts,chosen,net) {
  const {rules,size,team}=opts
  const survival=rules==='survival', training=rules==='training', bots=rules==='botbattle'
  const random=rules==='random'||(net&&!bots&&opts.pickMode==='random')
  const sizes=choices('size',[1,2,3,5].map(n=>[n, survival?`${n}`:`${n}<small>v</small>${n}`]),size)
  const squad = size===1?'Bạn':`Bạn + ${size-1} Bot`
  const lanes=rules==='mid'?1:rules==='fast'?Math.min(size,3):3
  const lineup=bots?`${size} Bot <span>VS</span> ${size} Bot`:training?'Bạn và hình nhân':survival?`${squad} <span>VS</span> Quái vật`:`${squad} <span>VS</span> ${size} Bot · ${lanes} đường`
  const hero = random||bots ? `<div class="m19-special">${icon(random?'dice':'medal')}<strong>${random?'Tướng ngẫu nhiên':'Chế độ khán giả'}</strong></div>` : heroCard(chosen(team))
  const pick=net&&rules!=='random'&&!bots?row('Chọn tướng',`<select id="pickMode" aria-label="Hình thức chọn tướng">${options([['free','Tự do'],['draft','Cấm chọn'],['random','Ngẫu nhiên']],opts.pickMode)}</select>`):''
  return `<section class="m19-match"><h3>${bots?'Khán giả':'Đội của bạn'}</h3>
    ${bots?'':survival?`<div class="m19-faction">${icon('sun')}Ánh Sáng</div>`:teamTabs(team)}
    ${hero}
    ${training?'':row(survival?'Số tướng':'Đội hình',sizes)}
    ${training||survival&&size===1?'':row('Độ khó Bot',levels(opts))}
    ${pick}
    ${net?bots?'':`<label class="check"><input id="autoFill" type="checkbox" ${opts.autoFill?'checked':''}> Tự thêm Bot khi bắt đầu</label>`:`<div class="lineup">${lineup}</div>`}
  </section>`
}
function network({mode,endpoint,opts,pass,code}) {
  const lan=mode==='lan'
  return `<section class="m19-net">
    <h3>Chơi chung <span id="status" role="status"></span></h3>
    <div class="pair">
      <label>Tên người chơi<input id="name" maxlength="24" value="${esc(opts.name)}" autocomplete="off"></label>
      <label>Mật khẩu phòng<input id="password" type="password" maxlength="32" value="${esc(pass)}" placeholder="Nếu có" autocomplete="off"></label>
    </div>
    <label for="endpoint">Máy chủ ${lan?'LAN':'Online'}</label>
    <div class="between"><input id="endpoint" value="${esc(endpoint)}" placeholder="${lan?'IP máy chủ và cổng 1999':'Tên miền máy chủ'}" autocapitalize="none" spellcheck="false" aria-label="Địa chỉ máy chủ"><button id="refresh">${icon('reload')}Kết nối</button></div>
    <div id="address"></div>
    <button id="network19">${icon(lan?'lan':'online')}${lan?'Tìm máy chủ LAN':'Tài khoản và bạn bè'}</button>
    <div class="between"><input id="code" maxlength="10" value="${esc(code)}" placeholder="Mã phòng" autocapitalize="characters" autocomplete="off" aria-label="Mã phòng"><button id="join">Vào phòng ${icon('next')}</button></div>
    <div id="rooms"></div>
  </section>`
}
export function renderHome(ctx) {
  const {mode,opts,saved,chosen,setting,home}=ctx
  const net=mode!=='solo'
  if(!modes19.some(([id])=>id===opts.rules)||(net&&noNetwork.includes(opts.rules)))setting('rules','classic')
  if(opts.rules==='survival'&&opts.team!==0)setting('team',0)
  if(opts.rules==='training'&&opts.size!==1)setting('size',1)
  if(!['free','draft','random'].includes(opts.pickMode))setting('pickMode','free')
  if(opts.rules==='custom'){
    const values=customValues(opts.custom)
    if(params.some(([key])=>opts.custom?.[key]!==values[key]))setting('custom',values)
  }
  const bots=opts.rules==='botbattle'
  const solo=!net&&saved('solo')
  const session=saved('session')
  const focused=document.activeElement
  const focusKey=['rules','team','size','mode'].find(k=>focused?.dataset?.[k]!=null)
  $('home').className=net?'multi menu19':'single menu19'
  $('utility').innerHTML=toolbar(opts.muted)
  const links=['solo','lan','online'].map((key,i)=>`<button id="${key}" data-mode="${key}" class="${mode===key?'on':''}" aria-pressed="${mode===key}">${icon(key)}${['Solo','LAN','Online'][i]}</button>`).join('')
  $('panel').innerHTML=`<nav aria-label="Hình thức chơi">${links}</nav>
   <div class="m19-body">
    ${ruleGrid(opts,net)}
    ${matchSetup(opts,chosen,net)}
    ${net?network(ctx):''}
    <div class="m19-action">
      ${solo?.state?`<button id="resume">${icon('save')}Chơi tiếp · ${clock(solo.state.time)}</button>`:''}
      ${session?`<button id="rejoin">Vào lại ${esc(session.code)}</button>`:''}
      <button class="cta" id="${net?'create':'start'}">${icon(net?'plus':'play')}${net?'Tạo phòng':bots?'Xem trận':opts.rules==='training'?'Vào sân tập':'Bắt đầu'}</button>
    </div>
   </div>`
  if(focusKey)$('panel').querySelector(`[data-${focusKey}="${CSS.escape(focused.dataset[focusKey])}"]`)?.focus({preventScroll:true})
  $('pickMode')?.addEventListener('change',e=>{
    setting('pickMode',e.target.value)
    home()
    $('pickMode')?.focus({preventScroll:true})
  })
  $('m19-reset')?.addEventListener('click',()=>{
    setting('custom',customValues())
    home()
  })
  for(const el of $('panel').querySelectorAll('[data-custom]')){
    const key=el.dataset.custom
    // Save the normalized value immediately without interrupting a number
    // still being typed. Display the actual value on leaving the field.
    el.addEventListener('input',()=>{
      if(el.value!=='')setting('custom',customValues({...opts.custom,[key]:el.valueAsNumber}))
    })
    el.addEventListener('blur',()=>{el.value=opts.custom[key]})
  }
}
