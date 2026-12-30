import {HEROES} from '../public/data.js'
import {heroStats,damageRange,MAX_HERO_LEVEL} from '../public/heroStats19.js'
import {writeFile} from 'node:fs/promises'
const n=value=>Number(value).toLocaleString('vi-VN',{maximumFractionDigits:3})
const summary=values=>values.map(n).join(' / ')
const row=(values)=>'| '+values.join(' | ')+' |'
const output=['# Chỉ số 78 tướng DDay Judgement 19.9b','',
  'Mỗi bộ ba theo thứ tự **STR / AGI / INT**. Cột tăng mỗi cấp giữ phần lẻ để cộng dồn. Hệ thống chỉ lấy phần nguyên của tổng tăng sau khi nhân với số lần lên cấp. Mọi giá trị trong bảng đều tính khi chưa có trang bị, hiệu ứng hay điểm Cộng chỉ số.','',
  'Cấp khởi đầu là 1 và giới hạn là '+MAX_HERO_LEVEL+'. Mốc kinh nghiệm để từ cấp 1 lên 2 là 200 XP, từ 2 lên 3 là 300 XP, sau đó tăng 100 XP mỗi cấp. Tốc độ nhận XP trong Cổ điển là 60% trước 14 phút 15 giây, 80% đến trước 29 phút 15 giây và 100% từ đó.','',
  'Máu tối đa bằng máu nền cộng 25 × STR. Mana tối đa bằng mana nền cộng 15 × INT. Mỗi điểm chỉ số chính thêm 1 sát thương. Giáp bằng giáp nền trừ 2 cộng 0,12 × AGI. Khoảng công là sát thương đánh thường trước giảm trừ. Mỗi bậc Cộng chỉ số cho thêm 3 vào cả ba thuộc tính, tối đa 10 bậc.','']
for(const team of [0,1]){
  output.push(team?'## Bóng Tối':'## Ánh Sáng','',
    row(['Tướng','Chính','Cấp 1','Tăng mỗi cấp','Máu / Mana cấp 1','Công cấp 1','Giáp cấp 1','Cấp 100','Máu / Mana cấp 100','Công cấp 100']),
    row(['---',...Array(9).fill('---:')]))
  for(const d of HEROES.filter(v=>v.team===team).sort((a,b)=>a.name.localeCompare(b.name))){
    const top=heroStats(d,MAX_HERO_LEVEL)
    output.push(row([d.name,d.primary.toUpperCase(),summary([d.str,d.agi,d.int]),summary([d.strGain,d.agiGain,d.intGain]),
      summary([d.hp,d.mp]),damageRange(d).join('–'),n(d.armor),summary([top.str,top.agi,top.int]),
      summary([top.maxHp,top.maxMp]),damageRange(d,top.damage).join('–')]))
  }
  output.push('')
}
output.push('Dữ liệu lấy từ war3map.w3u, war3mapMisc.txt, Units/MiscGame.txt và script của JDay199b.w3x. Những ô kế thừa dùng bảng Custom_V1 của Warcraft III 1.29.2. Xem [ghi chú đối chiếu](abilities.md).','')
await writeFile(new URL('../CHI_SO_TUONG_V19.md',import.meta.url),output.join('\n'),'utf8')
