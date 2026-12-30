/** DNS-SD for LAN games. One PTR question, multicast only, no probing candidate addresses.
 * We publish PTR, SRV, TXT and A in one response. Ignore unrelated services,
 * non-private and off-subnet sources. Discovered servers are opt-in suggestions. */
import {createSocket} from 'node:dgram'
import {isIPv4} from 'node:net'
import {networkInterfaces} from 'node:os'
import {randomBytes} from 'node:crypto'

const service='_judgement._tcp.local'
const group='224.0.0.251'
const port=5353
export function localAddress(addr) {
  return typeof addr==='string'&&isIPv4(addr)&&/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.)/.test(addr)
}
const ipnum=ip=>ip.split('.').reduce((r,n)=>(r<<8)|Number(n),0)
function u16(n){const b=Buffer.alloc(2);b.writeUInt16BE(n);return b}
function u32(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function label(s){return Buffer.concat([Buffer.from([s.length]),Buffer.from(s,'ascii')])}
function dns(s){return Buffer.concat([...s.split('.').map(label),Buffer.from([0])])}
function rr(owner,type,data,ttl) {
  return Buffer.concat([dns(owner),u16(type),u16(type===12?1:0x8001),u32(ttl),u16(data.length),data])
}
export const query=Buffer.concat([u16(0),u16(0),u16(1),Buffer.alloc(6),dns(service),u16(12),u16(1)])
// Only the local game's public room summaries travel on multicast. Never accept
// a URL from the TXT data. Use the verified source address and SRV port.
const perPage=4
const rules=['classic','fast','mid','random','custom','botbattle']
function roomPage(page){
  const strings=[label('v19='+page.index+'/'+page.total)]
  for(const r of page.rooms){
    const data=Buffer.from(JSON.stringify([r.code,r.hostName,r.rules,r.size,r.players,r.capacity,r.locked,r.playing]))
    if(data.length<=240)strings.push(Buffer.concat([Buffer.from([data.length]),data]))
  }
  return Buffer.concat(strings)
}
function parsePage(data){
  const fields=[]
  for(let i=0;i<data.length;){
    const len=data[i++]
    if(!len||i+len>data.length||fields.length>perPage)return
    fields.push(data.toString('utf8',i,i+len))
    i+=len
  }
  const match=/^v19=(\d{1,2})\/(\d{1,2})$/.exec(fields.shift())
  if(!match)return
  const index=Number(match[1]),total=Number(match[2])
  if(index>=total||total>25)return
  const rooms=[]
  for(const field of fields){
    const row=JSON.parse(field)
    if(!Array.isArray(row)||row.length!==8)return
    const [code,hostName,rule,size,players,capacity,locked,playing]=row
    if(typeof code!=='string'||!/^[A-F0-9]{6}$/.test(code)||typeof hostName!=='string'||
        !hostName||hostName.length>24||/[\p{Cc}\p{Cf}]/u.test(hostName)||!rules.includes(rule)||
        ![1,2,3,5].includes(size)||!Number.isInteger(players)||!Number.isInteger(capacity)||
        players<1||players>capacity||capacity>(rule==='botbattle'?16:size*2)||
        typeof locked!=='boolean'||typeof playing!=='boolean')return
    rooms.push({code,hostName,rules:rule,mode:'lan',size,players,capacity,locked,playing})
  }
  return {index,total,rooms}
}

export function roomDirectory(){
  const peers=new Map()
  function expire(now){
    for(const [id,peer] of peers)if(peer.until<=now)peers.delete(id)
  }
  return {
    receive({id,url,ttl,page},now=Date.now()){
      expire(now)
      if(!ttl){peers.delete(id);return}
      let peer=peers.get(id)
      if(!peer&&peers.size>=48)return
      if(!peer||peer.url!==url||peer.total!==page?.total){
        peer={url,total:page?.total,pages:new Map()}
        peers.set(id,peer)
      }
      peer.until=now+ttl*1000
      if(page)peer.pages.set(page.index,{until:now+Math.min(7,ttl)*1000,rooms:page.rooms})
    },
    servers(now=Date.now()){
      expire(now)
      return [...new Set([...peers.values()].map(p=>p.url))].sort()
    },
    rooms(now=Date.now()){
      expire(now)
      const rows=new Map()
      for(const {url,pages} of peers.values())for(const page of pages.values()){
        if(page.until>now)for(const r of page.rooms)rows.set(url+'/'+r.code,{...r,endpoint:url})
      }
      return [...rows.values()]
    },
    clear:()=>peers.clear()
  }
}

export function announcement(id,ip,gamePort,ttl=65,page) {
  const instance='dday-'+id+'.'+service
  const host='dday-'+id+'.local'
  return Buffer.concat([u16(0),u16(0x8400),u16(0),u16(1),u16(0),u16(page?4:3),
    rr(service,12,dns(instance),ttl),
    rr(instance,33,Buffer.concat([u16(0),u16(0),u16(gamePort),dns(host)]),ttl),
    rr(instance,16,label('game=judgement-24'),ttl),
    rr(host,1,Buffer.from(ip.split('.').map(Number)),ttl),
    ...(page?[rr('rooms.'+instance,16,roomPage(page),ttl)]:[])])
}
function readName(b,p) {
  let name='',end
  for(let i=0;i<40&&p<b.length;i++){
    const n=b[p++]
    if(!n)return [name.toLowerCase(),end??p]
    if(n>=192){
      if(!end)end=p+1
      p=(n-192)*256+b.readUInt8(p)
    }else{
      if(n>63||p+n>b.length||name.length>255)break
      name+=(name?'.':'')+b.toString('latin1',p,p+n)
      p+=n
    }
  }
  throw Error('Bad DNS label')
}
export function serviceRecord(b,ip) {
  if(!localAddress(ip)||!b||b.length<12||b.length>4096)return
  try{
    const response=!!(b[2]&128),questions=b.readUInt16BE(4)
    const count=b.readUInt16BE(6)+b.readUInt16BE(8)+b.readUInt16BE(10)
    let p=12
    if(questions>40||count>64)return
    for(let i=0;i<questions;i++){
      const [name,next]=readName(b,p)
      const type=b.readUInt16BE(next)
      p=next+4
      if(!response&&name===service&&[12,255].includes(type)&&p<=b.length)return {query:true}
    }
    if(!response)return
    let instance,srv,a,txt,directory
    for(let i=0;i<count;i++){
      const [name,next]=readName(b,p)
      const type=b.readUInt16BE(next),ttl=b.readUInt32BE(next+4),len=b.readUInt16BE(next+8)
      const start=next+10
      p=start+len
      if(p>b.length)return
      if(type===12&&name===service)instance=readName(b,start)[0]
      if(type===33&&len>=7&&name.endsWith('.'+service))srv={name,port:b.readUInt16BE(start+4),target:readName(b,start+6)[0],ttl}
      if(type===16&&b.toString('ascii',start+1,p)==='game=judgement-24')txt=name
      if(type===16&&name.startsWith('rooms.dday-'))directory={name,data:b.subarray(start,p)}
      if(type===1&&len===4&&b.readInt32BE(start)===ipnum(ip))a=name
    }
    if(srv&&srv.port&&srv.name===instance&&instance===txt&&a===srv.target&&/^dday-[a-f0-9]{10}\._judgement\._tcp\.local$/.test(instance)){
      const peer={id:instance.slice(5,15),url:'http://'+ip+':'+srv.port,ttl:Math.min(srv.ttl,65)}
      if(directory?.name==='rooms.'+instance){
        peer.page=parsePage(directory.data)
        if(!peer.page)return
      }
      return peer
    }
  }catch{}
}

export function browseLAN(address,getRooms=()=>[]) {
  const peers=roomDirectory()
  const id=randomBytes(5).toString('hex')
  const links=Object.values(networkInterfaces()).flat().filter(v=>v&&!v.internal&&v.family==='IPv4'&&localAddress(v.address)&&
    (address.address==='0.0.0.0'||v.address===address.address))
  let socket,closed=false,timer,publishTimer,lastRooms=''
  const active=[]
  // Node queues UDP writes. Switching the interface on a shared socket can
  // send all queued packets over the last adapter, especially with VPNs.
  function send(data,link) {
    try{link.sender.send(data,port,group,()=>{})}catch{}
  }
  function advertise(ask=false){
    if(closed||!active.length)return
    const rooms=getRooms().filter(r=>r.mode==='lan').slice(0,100)
    lastRooms=JSON.stringify(rooms)
    const total=Math.max(1,Math.ceil(rooms.length/perPage))
    for(const link of active){
      for(let index=0;index<total;index++){
        const page={index,total,rooms:rooms.slice(index*perPage,(index+1)*perPage)}
        send(announcement(id,link.address,address.port,rooms.length?7:65,page),link)
      }
      if(ask)send(query,link)
    }
  }
  function changed(){
    if(closed||publishTimer||!active.length)return
    publishTimer=setTimeout(()=>{
      publishTimer=null
      if(lastRooms!==JSON.stringify(getRooms()))advertise()
    },180)
    publishTimer.unref()
  }
  function stop(){
    if(closed)return
    closed=true
    clearInterval(timer)
    clearTimeout(publishTimer)
    for(const link of active){
      send(announcement(id,link.address,address.port,0),link)
      try{link.sender.close()}catch{}
    }
    active.length=0
    peers.clear()
    try{socket?.close()}catch{}
  }
  if(links.length){
    try{
      socket=createSocket({type:'udp4',reuseAddr:true})
      socket.on('error',stop)
      let last=0
      socket.on('message',(data,src)=>{
        if(closed||src.port!==port||!localAddress(src.address)||!active.some(v=>((ipnum(src.address)^ipnum(v.address))&ipnum(v.netmask))===0))return
        const entry=serviceRecord(data,src.address)
        if(!entry||entry.id===id)return
        const now=Date.now()
        if(entry.query){
          if(now-last>=2000){last=now;advertise(false)}
          return
        }
        peers.receive(entry,now)
      })
      socket.bind(port,'0.0.0.0',()=>{
        if(closed)return
        try{
          socket.setMulticastLoopback(true)
          for(const link of links){
            try{
              socket.addMembership(group,link.address)
              const sender=createSocket({type:'udp4',reuseAddr:true})
              const entry={...link,sender}
              const retire=()=>{
                const index=active.indexOf(entry)
                if(index!==-1)active.splice(index,1)
                try{sender.close()}catch{}
              }
              sender.on('error',retire)
              sender.bind(port,link.address,()=>{
                if(closed)return retire()
                try{
                  sender.setMulticastInterface(link.address)
                  sender.setMulticastTTL(255)
                  sender.setMulticastLoopback(true)
                  active.push(entry)
                  advertise(true)
                }catch{retire()}
              })
              sender.unref()
            }catch{}
          }
          let ticks=0
          timer=setInterval(()=>{
            const ask=++ticks%13===0
            if(ask||lastRooms!=='[]')advertise(ask)
          },2000)
          timer.unref()
        }catch{stop()}
      })
      socket.unref()
    }catch{stop()}
  }
  return {
    available:()=>!closed&&!!active.length,
    servers:peers.servers,
    rooms:peers.rooms,
    changed,
    close:stop
  }
}
