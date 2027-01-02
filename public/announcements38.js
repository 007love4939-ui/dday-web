// Voice and ribbon share one timeline. A busy combat effects buffer
// must never evict a global announcement or trigger a second reading.
export const calls = ['first-blood','double-kill','triple-kill','rampage']
export function callFor(e){
  if(e.kind!=='announce')return
  // Fog-filtered and older replays can contain just the public title.
  const title=String(e.text||'').split(' · ')[0].trim().toLowerCase()
  const i=['first blood','double kill','triple kill','hủy diệt'].indexOf(title)
  if(i>=0)return calls[i]
  if(Number.isInteger(e.streak)&&e.streak>0)return calls[Math.min(4,e.streak)-1]
}

export function announcements(){
  const pending=[]
  let active
  return {
    add(e){if(e.text)pending.push(e)},
    frame(now,play){
      if(active && now-active.t>=2)active=null
      if(!active && pending.length){
        active={...pending.shift(),t:now}
        play(active,0)
      }
      return active
    },
    clear(){pending.length=0;active=null}
  }
}
