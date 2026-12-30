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
 if(h.stun>0){
   const label=h.sleepUntil>time?'Ngủ':h.liftUntil>time?'Lốc':h.hexUntil>time?'Hóa thú':'Choáng'
   list.push({label,seconds:Math.ceil(h.stun),bad:true})
 }
 for(const [key,label,bad=false] of effects){
   if(key==='shieldUntil'&&!(h.shield>0))continue
   const seconds=Math.ceil(h[key]-(key.endsWith('Until')?time:0))
   if(seconds>0)list.push({label,seconds,bad})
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
