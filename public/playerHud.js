// Some effects store remaining seconds, others store a match-clock deadline.
// Keep the most disruptive effects first when room above the bars is limited.
const effects=[
 ['root','Trói chân',true],['disarmedUntil','Tước vũ khí',true],
 ['silenceUntil','Câm lặng',true],['slow','Chậm',true],['weakUntil','Suy yếu',true],
 ['armorCutUntil','Giảm giáp',true],['hazeUntil','Mù',true],
 ['immuneUntil','Bất tử'],['magicUntil','Miễn phép'],['shieldUntil','Khiên'],
 ['shellUntil','Khiên MP'],['cloakUntil','Ẩn thân'],['gearHaste','Tăng tốc'],
 ['buff','Cường hóa'],['aura','Hào quang'],['auraArmorUntil','Tăng giáp'],
 ['roarUntil','Gầm thét'],['voodooUntil','Bùa chú'],['frostUntil','Giáp băng'],
 ['serenityUntil','Hồi phục']
]

export function playerEffects(h,time){
 const list=[]
 if(!(h.hp>0))return list
 if(h.stopUntil41>time)list.push({label:'Dừng thời gian',seconds:Math.ceil(h.stopUntil41-time),bad:true})
 if(h.freezeAura41>time)list.push({label:'Time Freeze',seconds:Math.ceil(h.freezeAura41-time),bad:false})
 if(h.hexUntil>time)list.push({label:'Hóa thú',seconds:Math.ceil(h.hexUntil-time),bad:true})
 if(h.trapUntil>time)list.push({label:'Bẫy',seconds:Math.ceil(h.trapUntil-time),bad:true})
 if(h.stun>0&&(!(h.hexUntil>time)||h.control25)){
   const sleep=h.sleepUntil>time,lift=h.liftUntil>time
   if(sleep)list.push({label:'Ngủ',seconds:Math.ceil(h.sleepUntil-time),bad:true})
   if(lift)list.push({label:'Lốc',seconds:Math.ceil(h.liftUntil-time),bad:true})
   const stun=!(sleep||lift||h.stopUntil41>time)?h.stun:Math.max(0,...(h.control25||[]).filter(e=>e.move==null&&!['hex','sleep','cyclone','timeStop41'].includes(e.key)).map(e=>e.until-time))
   if(stun>0)list.push({label:'Choáng',seconds:Math.ceil(stun),bad:true})
 }
 for(const [key,label,bad=false] of effects){
   if(key==='shieldUntil'&&!(h.shield>0))continue
   const seconds=Math.ceil(h[key]-(key.endsWith('Until')?time:0))
   if(seconds>0)list.push({label,seconds:seconds>1e6?null:seconds,bad})
 }
 if(h.link25?.until>time)list.push({label:'Liên kết',seconds:Math.ceil(h.link25.until-time),bad:false})
 const names={command:'Tăng công',devotion:'Tăng giáp',endurance:'Tăng tốc',roar:'Gầm thét',justice:'Công lý',
   ninja:'Nhẫn thuật',berserk:'Cuồng nộ',voodoo:'Bùa chú',frostArmor:'Giáp băng',terror:'Sợ hãi',cripple:'Suy yếu',
   cloaking:'Tăng tốc',brilliance:'Hồi mana',unholy:'Tà khí',plague:'Dịch bệnh',serenity:'Thanh thản',light:'Ánh sáng',
   darkness:'Giảm giáp',slowAura:'Chậm',fearAura:'Giảm công',innerFire:'Lửa nội lực',hasteAura:'Tăng tốc',
   trueshot:'Tăng công tầm xa',dragonHeart:'Hồi máu',whiteAura:'Phản đòn',thorns:'Gai',vampiric:'Hút máu',fanaticism:'Cuồng tín'}
 const groups=new Map()
 for(const e of h.mod25||[]){
   if(e.until<=time)continue
   const old=groups.get(e.key)
   if(old&&old.until>=e.until)continue
   groups.set(e.key,e)
 }
 for(const {key,until,values:v} of groups.values()){
   const bad=!!(v.penalty||v.plague||v.speed<0||v.armor<0||v.power<0)
   const label=names[key]||(v.reflect?'Phản đòn':v.leech?'Hút máu':v.armor<0?'Giảm giáp':v.regen?'Hồi máu':bad?'Suy yếu':'Hào quang')
   list.push({label,seconds:['darkness','slowAura','fearAura','hasteAura','trueshot','command','devotion','brilliance','serenity','endurance','thorns','vampiric','light','whiteAura','unholy','dragonHeart'].includes(key)?null:Math.ceil(until-time),bad})
 }
 if(h.immolate)list.push({label:'Vòng lửa',seconds:null,bad:false})
 return list
}

export function updatePlayerEffects(row,h,time){
 const list=playerEffects(h,time)
 const summary=list.map(e=>e.seconds==null?e.label:e.label+' '+e.seconds+'s').join(', ')
 if((row.dataset.effects||'')===summary)return
 row.dataset.effects=summary
 row.hidden=!list.length
 row.setAttribute('aria-label',summary)
 row.replaceChildren()
 const visible=list.length>3?2:list.length
 for(const {label,seconds,bad} of list.slice(0,visible)){
   const badge=document.createElement('span')
   badge.className=bad?'harm':'boost'
   const name=document.createElement('b')
   name.textContent=label
   badge.append(name,seconds==null?'':seconds+'s')
   row.append(badge)
 }
 if(list.length>visible){
   const count=document.createElement('span')
   count.textContent='+'+(list.length-visible)
   row.append(count)
 }
}
