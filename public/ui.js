// Presentation helpers. Runtime and network names are always escaped.
import { classicSkill } from './classicSkill19.js'
export const $ = id => document.getElementById(id)
export const esc = value => String(value ?? '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[s])
export const role = {tank:'Đỡ đòn',fighter:'Đấu sĩ',mage:'Pháp sư',archer:'Xạ thủ',support:'Hỗ trợ',assassin:'Sát thủ'}
export const levels = ['Dễ','Thường','Khó','Chuyên gia','Huyền thoại']
export const teams = ['Ánh Sáng','Bóng Tối']
export const rules = ['Cổ điển','Đấu nhanh']
export const clock = n => [Math.floor(n/60),Math.floor(n)%60].map(x=>String(x).padStart(2,'0')).join(':')
export const keys='QWER'
export const path = {
  download33:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  share33:'M12 15V2m-4 4 4-4 4 4M8 10H4v11h16V10h-4',
  options33:'M9 5l1-3h4l1 3 2 1 3-.4 2 3.6-2 2.2v2l2 2.2-2 3.5-3-.4-2 .9-1 2.4h-4l-1-2.4-2-1-3 .4-2-3.5 2-2.2v-2L2 9l2-3.6L7 6zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0',
  music:'M9 18V5l12-3v13M9 9l12-3M9 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0Zm12-3a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0Z',
  solo:'M17 3l4 0 0 4L9 19 5 15 17 3zm-14 10 8 8m-7-1 3-3m-4 2 2 2',
  lan:'M8 2h8v6H8zM2 16h7v6H2zm13 0h7v6h-7zm-3-8v4m-7 4v-4h14v4',
  online:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM2 12h20M12 2Q3 12 12 22Q21 12 12 2',
  sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q7 7 0 14',
  muted:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6M16 15l6-6',
  full:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0zM9 9a3 3 0 1 1 5 2q-2 1-2 3m0 3h.01',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0zM12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  moon:'M20 15A9 9 0 1 1 9 3a9 9 0 0 0 11 12zM17 3v6m-3-3h6',
  play:'M5 3l15 9-15 9z',
  next:'M8 5l7 7-7 7', back:'M16 5l-7 7 7 7',
  close:'M5 5l14 14M19 5 5 19',
  roster:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  cup50:'M7 3h10v6c0 8-10 8-10 0zM7 5H3v2q0 5 5 5m9-7h4v2q0 5-5 5m-4 4v4m-4 1h8',
  profile50:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v2z',
  medal:'M6 3h12v6q0 8-6 8t-6-8zM6 5H2q0 7 4 7m12-7h4q0 7-4 7M12 17v4m-4 0h8',
  store:'M4 8h16l1 13H3zM8 10V6a4 4 0 1 1 8 0v4',
  flag:'M5 22V3l14 1-4 4 4 5H5', menu:'M4 5h16M4 12h16M4 19h16',
  target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0zM12 1v6m0 10v6M1 12h6m10 0h6',
  home:'M2 12 12 2l10 10M5 9v12h5v-7h4v7h5V9',
  reload:'M21 4v6h-6M3 20v-6h6M21 10a9 9 0 0 0-17-2m-1 6a9 9 0 0 0 17 2',
  save:'M4 3h13l4 4v14H3V3h1m3 0v6h10V3M7 21v-8h10v8',
  book:'M12 6Q7 3 2 5v14Q7 17 12 20Q17 17 22 19V5Q17 3 12 6V20M5 9l4 1m6 0 4-1M5 13l4 1m6 0 4-1',
  heal35:'M20.3 5.7a5 5 0 0 0-7.1 0L12 7l-1.2-1.3a5 5 0 0 0-7.1 7.1L12 21l8.3-8.2a5 5 0 0 0 0-7.1M12 10v6m-3-3h6',
  stop:'M5 5h14v14H5z', plus:'M4 12h16M12 4v16',minus:'M4 12h16',
  check:'M3 12l6 6 12-12',shield:'M3 5l9-3 9 3v7q0 6-9 10-9-4-9-10z',
  lock:'M4 11h16v10H4zM7 11V7a5 5 0 1 1 10 0v4',
  dice:'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1zM8 8h.1m4 4h.1m4 4h.1M8 16h.1M16 8h.1'
}
export const icon = name => name==='coin'||name==='wood'
  ? `<i class="resource24 res-${name}" role="img" aria-label="${name==='coin'?'Vàng':'Gỗ'}"></i>`
  : `<svg viewBox="0 0 24 24" aria-hidden="true" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8"><path d="${path[name]}"/></svg>`
export const pic = (d,cls='') => d?.icon ? `<img class="${cls}" src="${esc(d.icon)}" alt="${esc(d.name)}" decoding="async" draggable="false">` : ''
export const iconBtn = (id,name,title) => `<button id="${id}" class="square" title="${esc(title)}" aria-label="${esc(title)}">${icon(name)}</button>`
export const choices=(key,list,current)=>`<div class="choices ${key}">${list.map(([val,l])=>`<button data-${key}="${esc(val)}" aria-pressed="${current===val}" class="${current===val?'on':''}">${l}</button>`).join('')}</div>`
export const options=(list,value)=>list.map(([v,t])=>`<option value="${esc(v)}"${v===value?' selected':''}>${esc(t)}</option>`).join('')
export const cost = (gold,wood,showBoth=false) => `<span class="gold">${icon('coin')}${Math.floor(gold)}</span> ${wood||showBoth?`<span class="wood">${icon('wood')}${Math.floor(wood??0)}</span>`:''}`
export const teamTabs = t => choices('team',teams.map((l,i)=>[i,icon(i?'moon':'sun')+l]),t)
export const attrs = d=>`<div class="attrs">${role[d?.role]||''} · ${d?.range>250?'Đánh xa':'Cận chiến'}</div>`
export const toggleLabel = s=>s.drain>0?'Bật/tắt · '+s.drain+' MP/s':'Bật/tắt'
export const describe = s=>`${s.name} · ${s.passiveAura?'Hào quang nội tại':s.toggle?toggleLabel(s):s.cost+' MP · '+s.cd+'s'}\n${s.desc||''}`
export const toggleActive = (state,h,d)=>!!(d.toggle&&(d.type==='manaShield'?h.shellUntil>state.time:h.immolate))
export const selfCast = d=>!d.allyTarget&&(d.selfCast||['aura','shield','buff','summon'].includes(d.kind))
export const allyTarget = (h,u,d)=>u.hp>0&&!u.invulnerable&&!u.judge&&u.team===h.team&&
  (u.kind==='hero'||u.kind==='creep')&&!(d.type==='link'&&u.mechanical)
export const heroCard = (d,state={})=>`<button class="heroCard" id="roster" title="Chọn tướng">${pic(d,'portrait')}<span><strong>${esc(d.name)}</strong>${attrs(d)}<span class="miniSkills">${d.skills.map(sk=>`<span title="${esc(describe(classicSkill(state,sk,1)))}">${pic(sk)}</span>`).join('')}</span></span><span class="choose">${icon('roster')}<span>Đổi tướng</span></span></button>`
export const toolbar=(muted)=>iconBtn('audio24','music','Chỉnh nhạc và hiệu ứng')+iconBtn('mute',muted?'muted':'sound',muted?'Bật âm thanh':'Tắt âm thanh')+iconBtn('help','help','Hướng dẫn')+iconBtn('full','full','Toàn màn hình')
export const manual = `<div class="manual">
<h3>Phá nhà chính để chiến thắng</h3>
<p>Đi theo lính, hạ mục tiêu để kiếm vàng và gỗ. Đợi lính vào tầm bắn của trụ rồi mới tiếp cận. Trở về nhà khi cần hồi phục.</p>
<p><b>Cổ điển</b> mở cả ba đường. Canh đòn kết liễu lính để kiếm vàng và gỗ, rồi về căn cứ mua đồ. <b>Đấu nhanh</b> tăng nhịp lính, mở đường giữa cho 1v1 và hai đường cho 2v2.</p>
<p>Trong Đấu nhanh, trụ và nhà chính chịu ít sát thương hơn lúc đầu trận. Phá hết trụ để gỡ thêm một lớp phòng thủ của nhà chính.</p>
<h3>Điều khiển</h3>
<dl>
<dt>MOBA · Di chuyển</dt><dd>Chạm và kéo trên vùng trống bên trái để di chuyển. Cần hiện dưới ngón tay và ẩn khi thả.</dd>
<dt>MOBA · Thu phóng</dt><dd>Đặt hai ngón trên vùng trống bên phải. Tách hai ngón để phóng to, chụm lại để thu nhỏ. Bạn có thể giữ cần bên trái trong lúc thu phóng.</dd>
<dt>Chạm để đi / Chuột</dt><dd>Chọn điểm đến hoặc tấn công địch.</dd>
<dt>MOBA</dt><dd>Kiếm ưu tiên tướng, sau đó đến lính và trụ. Giữ để đánh liên tục. Kéo kiếm về phía địch, thả khi thấy vòng đỏ để khóa. Nhấn Dừng để bỏ khóa. Nút mũ lính ưu tiên kết liễu. Nút tháp chỉ đánh công trình.</dd>
<dt>Học nhanh</dt><dd>Chạm dấu ＋ vàng ở góc chiêu để dùng 1 điểm. Dấu ＋ cạnh chân dung tăng cả ba chỉ số. Chấm vàng là bậc đã học.</dd>
<dt>Xem kỹ năng</dt><dd>Rê chuột, giữ 0,4 giây hoặc chạm chiêu chưa học để xem thông tin. Thả sau khi xem sẽ không tung chiêu. Nhấn K hoặc chạm hình quyển sách để xem mọi bậc và thử hiệu ứng. Shift + Q/W/E/R mở đúng chiêu trong sách.</dd>
<dt>Q W E R</dt><dd>Chiêu dùng trên bản thân hoặc đánh quanh người có tầm “Bản thân”. Bấm một lần để tung chiêu. Với chiêu cần ngắm, chọn mục tiêu hoặc bấm lần hai để tự chọn. Chạm vào chiêu chưa học để xem thông tin.</dd>
<dt>F · H · X</dt><dd>Auto đánh theo đường · Đi bộ về đài hồi máu · Dừng. Di chuyển hủy Auto, dùng chiêu vẫn giữ Auto.</dd>
<dt>Giữ AUTO</dt><dd>Bật tự rút lui, chỉnh ngưỡng máu. Tướng ra lại đường cũ khi hồi đủ 95%. Bấm MÁU để về và đứng chờ.</dd>
<dt>Về căn cứ</dt><dd>Đi bộ, dùng Cuộn dịch chuyển trong túi hoặc dùng kỹ năng riêng của tướng. Ở chế độ Cổ điển, cuộn giá 400 vàng và cần 1 giây để niệm.</dd>
<dt>B · Tab · Esc</dt><dd>Cửa hàng · Bảng điểm · Menu hoặc hủy chọn. Chạm trang bị để xem chi tiết. Khi có sương mù, trang bị địch chỉ cập nhật trong tầm nhìn của đội.</dd>
<dt>Kéo · Mũi tên</dt><dd>Di chuyển camera. Dùng hai ngón hoặc con lăn để thu phóng.</dd>
<dt>Space</dt><dd>Bám theo tướng. Chạm chân dung để bật lại.</dd>
</dl>
<h3>Vinh danh</h3>
<p>Mở cúp ở sảnh để xem bảng mùa, thành tích, thông thạo và phần thưởng. Solo, LAN và Online dùng chung điểm trên cùng máy chủ xếp hạng. Khi Bot đấu Bot, chọn phe dự đoán trước trận. Chế độ thử, Luyện tập, Tùy chỉnh, Xem bot và xem lại không nhận điểm, XP hay huy chương.</p>
<h3>Chơi chung</h3>
<p>Trên PC cùng mạng, mở CHOI_LAN_V50.cmd và bấm Tạo phòng hoặc Tham gia. Trên điện thoại, quét mã trong Mời · QR rồi bấm Tham gia. Online dùng chung địa chỉ máy chủ công khai. Chọn phe rồi bấm Sẵn sàng. Chủ phòng thêm Bot nếu cần và bấm Bắt đầu. Bạn có 60 giây để chọn và khóa tướng. Khi hết giờ, máy chủ giữ tướng đang chọn nếu còn trống hoặc chọn ngẫu nhiên cho bạn. Mỗi đội được cấm một tướng đối thủ trong 20 giây nếu bật Cấm chọn.</p>
<p class="muted">Bản đồ DDay Judgement 19.9b của Dh-Neo và DDay Team. Bản chuyển thể dùng luật và chỉ số đã điều chỉnh.</p></div>`
