// Compare the two sets of simulated matches only after checking every lineup.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const load=tag=>JSON.parse(readFileSync(new URL('./results/stress19-'+tag+'.json',import.meta.url),'utf8'))
const old=JSON.parse(readFileSync(new URL('./measure-before/qa/results/stress19-balance.json',import.meta.url),'utf8'))
const current=load('tuned')
assert.notEqual(current.source,old.source)
assert.deepEqual(old.results,load('balance').results)
assert.equal(old.complete,true)
assert.equal(current.complete,true)
assert.equal(current.params.matches,1000)
assert.deepEqual(current.params,old.params)
const key=({index,seed,rules,size,difficulty,heroes})=>({index,seed,rules,size,difficulty,heroes})
for(const batch of [old,current])batch.results.sort((a,b)=>a.index-b.index)
assert.deepEqual(current.results.map(key),old.results.map(key))
for(const data of [old,current]){
  assert.equal(data.results.length,1000)
  assert.equal(new Set(data.results.map(r=>r.index)).size,1000)
  assert.equal(data.summary.total.errors,0)
  for(const r of data.results)assert.ok((r.status==='win'&&[0,1].includes(r.winner))||(r.status==='timeout'&&r.winner===null))
}
const pct=n=>n.toLocaleString('vi-VN',{maximumFractionDigits:2})+'%'
function time(n){
 const t=Math.round(n)
 return Math.floor(t/60)+' phút '+String(t%60).padStart(2,'0')+' giây'
}
const rows=data=>{
 const fast=data.results.filter(r=>r.rules==='fast')
 const classic=data.results.filter(r=>r.rules==='classic')
 const stat=data.summary
 return [
  ['Trận có bên thắng',stat.total.light+stat.total.dark],
  ['Trận hết giờ',stat.total.timeout],
  ['Trận lỗi',stat.total.errors],
  ['Ánh Sáng thắng',stat.total.light],
  ['Bóng Tối thắng',stat.total.dark],
  ['Tỷ lệ thắng Ánh Sáng',pct(stat.total.lightPctOfDecided)],
  ['Tỷ lệ thắng Ánh Sáng trong Cổ điển',pct(stat.modes.classic.lightPctOfDecided)],
  ['Tỷ lệ thắng Ánh Sáng trong Đấu nhanh',pct(stat.modes.fast.lightPctOfDecided)],
  ['Trung vị Cổ điển',time(stat.modes.classic.p50Seconds)],
  ['Cổ điển tới đợt quân trung lập lúc 25 phút 15 giây',classic.filter(r=>r.duration>=1515).length+' / '+classic.length],
  ['Cổ điển tới Judge lúc 36 phút 17 giây',classic.filter(r=>r.duration>=2177).length+' / '+classic.length],
  ['Cổ điển tới mốc nhân đôi thưởng ở phút 39 giây 15',classic.filter(r=>r.duration>=2355).length+' / '+classic.length],
  ['Trung vị Đấu nhanh',time(stat.modes.fast.p50Seconds)],
  ['Đấu nhanh kết thúc trong 5–15 phút',fast.filter(r=>r.status==='win'&&r.duration>=300&&r.duration<=900).length+' / '+fast.length],
  ['Đấu nhanh dưới 5 phút',fast.filter(r=>r.status==='win'&&r.duration<300).length+' / '+fast.length],
  ['Đấu nhanh quá 15 phút',fast.filter(r=>r.duration>900).length+' / '+fast.length]
 ]
}
const before=rows(old),after=rows(current)
const report=['# Kết quả mô phỏng Bot V24','',
 'Hai lượt có cùng 1.000 đội hình và cùng hạt giống cho từng trận. Mỗi lượt gồm 500 trận Cổ điển và 500 trận Đấu nhanh. Mỗi tổ hợp luật chơi, số tướng và độ khó có 25 trận. Thời lượng dùng đồng hồ trong game.','',
 'Bản điều chỉnh cho các Bot cùng vị trí ở hai đội bắt đầu suy nghĩ cùng lúc. Trụ và nhà chính giảm sát thương nhận vào lúc đầu trận. Lớp phòng thủ này yếu dần theo thời gian. Nhà chính còn được bảo vệ khi vẫn còn trụ.','',
 '| Chỉ số | Trước điều chỉnh | Bản V24 hiện tại |','|---|---:|---:|',
 ...after.map(([label,v],i)=>'| '+label+' | '+before[i][1]+' | '+v+' |'),'',
 '## Kết quả theo đội hình của bản hiện tại','',
 '| Chế độ | Ánh Sáng thắng | Bóng Tối thắng | Hết giờ | Trung vị |','|---|---:|---:|---:|---:|',
 ...Object.entries(current.summary.teams).map(([k,r])=>'| '+k.replace('classic','Cổ điển').replace('fast','Đấu nhanh')+' | '+[r.light,r.dark,r.timeout,time(r.p50Seconds)].join(' | ')+' |'),'',
 '## Phạm vi đối chiếu','',
 'Khi kết thúc lượt đầu, công cụ phát hiện tệp mô phỏng đã thay đổi trên đĩa. Bản lưu mã cũ khớp mã nhận dạng của 1.000 kết quả trước điều chỉnh. Đã nạp lại các kết quả đó bằng `--resume` trên bản mã cũ và kiểm tra từng đội hình, độ khó, chế độ và hạt giống với lượt mới. Bước nạp lại không chạy thêm trận.','',
 'Mã mô phỏng trước và sau lần lượt là `'+old.source.slice(0,12)+'` và `'+current.source.slice(0,12)+'`. Tỷ lệ thắng chỉ tính các trận có bên thắng.','',
 'Mẫu này dùng Bot đấu Bot. Mỗi bên chọn tướng từ đội hình riêng của phe mình. Tỷ lệ thắng phản ánh cả bản đồ lẫn đội hình và cách Bot chơi. Các phép đo này không dự đoán trực tiếp kết quả của người chơi thật.','',
 '[Dữ liệu trước điều chỉnh](measure-before/qa/results/stress19-balance.json) · [Dữ liệu hiện tại](results/stress19-tuned.json) · [Cách mô phỏng](stress19.md)','']
writeFileSync(new URL('./CAN_BANG_V24.md',import.meta.url),report.join('\n'))
console.log(report.slice(0,30).join('\n'))
