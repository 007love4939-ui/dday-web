import {randomBytes,createHmac} from 'node:crypto'

// No audio, candidates, or voice identifiers in game state, spectator views or replays.
// A fresh id on every opt-in prevents stale signalling after a seat is reassigned.
export function voiceChannel(send, env=process.env){
  const urls=(env.VOICE_TURN_URLS||'').split(',').map(u=>u.trim()).filter(u=>/^turns?:[\w.:[\]-]+(?:\?transport=(udp|tcp))?$/i.test(u)).slice(0,4)
  const stun=env.VOICE_STUN_URL===undefined?'stun:stun.l.google.com:19302':env.VOICE_STUN_URL
  function servers(id){
    const ice=/^stuns?:[\w.:[\]-]+$/i.test(stun)?[{urls:stun}]:[]
    if(urls.length && env.VOICE_TURN_SECRET){
      const username=Math.floor(Date.now()/1000+7200)+':'+id
      const credential=createHmac('sha1',env.VOICE_TURN_SECRET).update(username).digest('base64')
      ice.push({urls,username,credential})
    }
    return ice
  }
  const eligible=s=>!!(s?.connected && s.ws && s.ws.slot===s && s.token && !s.bot && !s.observer &&
    (s.team===0||s.team===1) && s.r.mode==='online' && s.r.state?.winner==null && s.r.slots.get(s.id)===s)
  const active=s=>eligible(s) && s.voice32 && s.voice32.team===s.team && s.voice32.slot===s.id
  const emit=(s,m)=>send(s.ws,{type:'voice32',...m})
  function publish(r,team){
    const party=[...r.slots.values()].filter(p=>p.team===team && active(p))
    const members=party.map(p=>({slot:p.id,id:p.voice32.id}))
    for(const p of party)emit(p,{op:'members',id:p.voice32.id,members})
  }
  function leave(s){
    const old=s?.voice32
    if(!old)return
    delete s.voice32
    emit(s,{op:'closed',id:old.id})
    publish(s.r,old.team)
  }
  function stop(r){
    for(const p of r.slots.values()){
      if(p.voice32)emit(p,{op:'closed',id:p.voice32.id})
      delete p.voice32
    }
  }
  function handle(ws,m){
    const s=ws.slot
    if(!eligible(s))return
    const now=Date.now()
    if(!ws.voiceLimit || now>=ws.voiceLimit.until)ws.voiceLimit={until:now+1000,ops:0,signals:0}
    const limit=ws.voiceLimit
    if(m.op==='leave'){
      if(m.id===s.voice32?.id)leave(s)
      return
    }
    if(m.op==='join'){
      if(m.slot!==s.id || m.room!==s.r.code || ++limit.ops>4)return
      if(!active(s))s.voice32={team:s.team,slot:s.id,id:randomBytes(12).toString('hex')}
      const id=s.voice32.id
      emit(s,{op:'ready',id,slot:s.id,room:s.r.code,ice:servers(id)})
      publish(s.r,s.team)
      return
    }
    if(!active(s)||m.id!==s.voice32.id||++limit.signals>65)return
    const other=s.r.slots.get(m.slot)
    if(!active(other)||other===s||other.team!==s.team||other.voice32.id!==m.to)return
    if(!Number.isSafeInteger(m.round)||m.round<1||m.round>1e7)return
    const signal={op:m.op,from:s.voice32.id,id:m.to,round:m.round}
    if(m.op==='offer'||m.op==='answer'){
      if((m.op==='offer')!==(s.id<other.id))return
      if(typeof m.sdp!=='string'||m.sdp.length>3700||!/^v=0\r?\n/.test(m.sdp)||
          (m.sdp.match(/^m=/gm)||[]).length!==1||!/^m=audio \d+ UDP\/TLS\/RTP\/SAVPF /m.test(m.sdp))return
      signal.sdp=m.sdp
    }else if(m.op==='ice'){
      if(typeof m.candidate!=='string'||!/^candidate:[^\r\n]{1,1000}$/.test(m.candidate))return
      signal.candidate=m.candidate
    }else if(m.op!=='retry'||s.id<other.id)return
    emit(other,signal)
  }
  return {handle,leave,stop}
}
