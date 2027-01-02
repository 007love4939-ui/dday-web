import { cues, sampleRate } from './assets/sfx/cues.js'
import { calls, callFor } from './announcements38.js'
import { cueFor } from './fx19.js'
import { clips, skills, heroes, items, cues as classic } from './classicAudio.js'

// Mix level, minimum repeat interval in milliseconds, priority.
const mix = {
  click: [.46, 50, 2], pick: [.59, 85, 2], order: [.40, 160, 2],
  buy: [.61, 90, 2], alarm: [.67, 1800, 3], start: [.74, 700, 4],
  attack: [.30, 110, 1], range: [.30, 120, 1], cast: [.47, 210, 2],
  heal: [.49, 315, 2], upgrade: [.62, 420, 3], kill: [.60, 310, 3],
  death: [.62, 660, 3], victory: [.74, 1700, 4], defeat: [.74, 1700, 4],
  bow:[.40,105,1], blade:[.39,108,1], hammer:[.45,138,1], magic:[.37,130,1],
  impact:[.30,124,1], fire:[.58,270,2], ice:[.44,260,2], lightning:[.45,260,2],
  holy:[.29,270,2], nature:[.41,280,2], shadow:[.48,280,2], focus:[.17,90,1],
  streak1:[.67,360,4], streak2:[.70,360,4], streak3:[.72,360,4]
}
// Decode only requested recordings. At 48 kHz the cache uses at most 24 MiB
// of PCM, excluding voices already playing and a few pending requests.
const cache=new Map(), voices=new Set(), last=new Map(), next=new Map()
const groups=new Map()
let ctx, master, compressor, muted=false, generation=0, bytes=0, effectsVolume=1
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
function load(path){
  const hit=cache.get(path)
  if(hit){cache.delete(path);cache.set(path,hit);return hit.promise}
  const entry={size:0}
  const url=new URL('./assets/sfx/'+path+'.wav',import.meta.url)
  entry.promise=fetch(url).then(r=>{
    if(!r.ok)throw Error('Missing audio '+path)
    return r.arrayBuffer()
  }).then(raw=>ctx.decodeAudioData(raw)).then(buffer=>{
    entry.size=4*buffer.numberOfChannels*buffer.length
    bytes+=entry.size
    for(const [name,item] of cache){
      if(bytes<=24*1024*1024)break
      if(!item.size)continue
      cache.delete(name);bytes-=item.size
    }
    return buffer
  }).catch(()=>{cache.delete(path);return null})
  cache.set(path,entry)
  return entry.promise
}

function unlock(){
  if(muted||globalThis.document?.hidden)return
  const Audio=globalThis.AudioContext||globalThis.webkitAudioContext
  if(!Audio)return
  try{
    if(!ctx){
      ctx=new Audio({latencyHint:'interactive'})
      master=ctx.createGain()
      master.gain.value=effectsVolume
      compressor=ctx.createDynamicsCompressor()
      compressor.threshold.value=-10
      compressor.knee.value=8
      compressor.ratio.value=7
      master.connect(compressor).connect(ctx.destination)
      load('ui');load('battle')
    }
    if(ctx.state!=='running')ctx.resume().catch(()=>{})
  }catch{ctx=master=undefined}
}

// Mix a single positional loop regardless of the number of affected units.
let fountainLoop, fountainRequest
export function fountainSound(gain,pan=0){
  if(!(gain>0)||muted||globalThis.document?.hidden){
    fountainRequest=null
    if(fountainLoop){
      const {source,level}=fountainLoop
      level.gain.setTargetAtTime(0,ctx.currentTime,.035)
      source.stop(ctx.currentTime+.18)
      fountainLoop=null
    }
    return
  }
  if(fountainLoop){
    fountainLoop.level.gain.setTargetAtTime(gain,ctx.currentTime,.1)
    fountainLoop.panner?.pan.setTargetAtTime(pan,ctx.currentTime,.1)
  }else if(!fountainRequest&&ctx?.state==='running'&&master){
    const request=fountainRequest={}
    load('fountain28').then(buffer=>{
      if(fountainRequest!==request)return
      fountainRequest=null
      if(!buffer||muted||globalThis.document?.hidden)return
      const source=ctx.createBufferSource(),level=ctx.createGain(),panner=ctx.createStereoPanner?.()
      source.buffer=buffer;source.loop=true
      level.gain.value=0;level.gain.setTargetAtTime(gain,ctx.currentTime,.15)
      source.connect(level)
      if(panner){panner.pan.value=pan;level.connect(panner);panner.connect(master)}
      else level.connect(master)
      source.onended=()=>{source.disconnect();level.disconnect();panner?.disconnect()}
      source.start()
      fountainLoop={source,level,panner}
    })
  }
}

export function stopAudio(group){
  if(group==='battle')stopAudio('announcer')
  if(!group||group==='battle')fountainSound(0)
  if(group)groups.set(group,(groups.get(group)||0)+1)
  else{generation++;last.clear()}
  for(const v of voices)if(!group||group===v.group){
    v.node.stop()
    voices.delete(v)
  }
}
export function setMuted(value){
  muted=!!value
  if(muted)stopAudio()
  else if(ctx&&ctx.state!=='running')unlock()
  if(master)master.gain.value=muted?0:effectsVolume
}
export function setEffectsVolume(value){
  effectsVolume=Number.isFinite(value)?clamp(value,0,1):1
  if(master)master.gain.value=muted?0:effectsVolume
}
export function musicBus(player){
  if(!ctx)unlock()
  if(!ctx?.createMediaElementSource||!compressor)return
  try{
    const bus=ctx.createGain()
    ctx.createMediaElementSource(player).connect(bus).connect(compressor)
    return bus
  }catch{return undefined}
}
function makeSpace(priority){
  if(voices.size<10)return true
  let victim
  for(const v of voices)if(v.priority<=priority&&(!victim||v.priority<victim.priority))victim=v
  if(!victim)return false
  victim.node.stop();voices.delete(victim)
  return true
}

function variant(key,list){
  const i=(next.get(key)||0)%list.length
  next.set(key,i+1)
  return list[i]
}
function ready(){
  if(muted||globalThis.document?.hidden)return false
  if(!ctx||ctx.state==='suspended'||ctx.state==='interrupted')unlock()
  return !!(ctx&&master)
}
function play(key,level,delay,priority,pan,group='battle',impact){
  if(!(level>0)||!ready())return
  const now=performance.now()
  const gate=group+'/'+key
  if(now-(last.get(gate)??-Infinity)<delay)return
  const bank=cues[key],list=clips[key]
  if(!bank&&!list)return
  const path=list?'classic/'+variant(key,list):bank[0]
  const segment=list?null:variant(key,bank[1])
  const epoch=generation,token=groups.get(group)
  const current=()=>!muted&&epoch===generation&&token===groups.get(group)
  last.set(gate,now)
  // Decode the two recordings together. The order in which fetch resolves
  // must never change the interval from projectile launch to impact.
  const buffers=[load(path)]
  if(impact)buffers.push(load('classic/'+variant(impact.key,clips[impact.key])))
  const schedule=([launch,hit])=>{
    if(!current()||ctx.state!=='running')return
    if(priority<3&&performance.now()-now>(priority===1?475:2500))return
    const at=ctx.currentTime+.01
    if(launch)start(launch,at,level,segment,priority,pan,group)
    if(hit)start(hit,at+impact.wait,level*.86,null,priority,pan,group)
  }
  Promise.all(buffers).then(pair=>{
    if(!current())return
    if(ctx.state==='running')schedule(pair)
    else ctx.resume().then(()=>schedule(pair),()=>{})
  })
}

function start(buffer,at,level,segment,priority,pan,group){
  if(!makeSpace(priority))return
  const node=ctx.createBufferSource(),gain=ctx.createGain()
  node.buffer=buffer
  const duration=segment?segment[1]/sampleRate:buffer.duration
  gain.gain.setValueAtTime(Math.min(1,level),at)
  node.connect(gain)
  const panner=Number.isFinite(pan)&&Math.abs(pan)>.08&&ctx.createStereoPanner?.()
  if(panner){
    panner.pan.value=clamp(pan*.78,-.78,.78)
    gain.connect(panner).connect(master)
  }else gain.connect(master)
  const voice={node,priority,group}
  voices.add(voice)
  node.onended=()=>{
    voices.delete(voice)
    node.disconnect();gain.disconnect();if(panner)panner.disconnect()
  }
  node.start(at,segment?segment[0]/sampleRate:0,duration)
}

export function warmAudio(code,ids){
  if(!ctx||muted||globalThis.document?.hidden)return
  for(const name of calls)load('announcer38/'+name)
  load('classic/'+clips[classic.upgrade][0])
  const first=new Set([heroes[code]?.move,heroes[code]?.attack,...ids.flatMap(id=>skills[id]?.slice(0,2)||[])])
  for(const key of first)if(clips[key])load('classic/'+clips[key][0])
}

export function voiceLine(code,action,preview=false){
  const key=heroes[code]?.[action]
  if(!key||!ready())return
  const group=preview?'preview':'voice'
  const now=performance.now()
  if(!preview&&action!=='select'&&now-(last.get('voiceLine')??-Infinity)<1650)return
  if(preview)stopAudio('voice')
  if(!preview&&action==='select')stopAudio('preview')
  stopAudio(group)
  last.set('voiceLine',now)
  play(key,.69,0,3,0,group)
}

export function sound(id,volume=1,pan=0){
  if(!Object.hasOwn(mix,id)||!Number.isFinite(volume))return
  const [level,delay,priority]=mix[id]
  play(classic[id]||id,level*clamp(volume,0,1),delay,priority,pan,priority>1?'ui':'battle')
}

// The renderer passes actual projectile travel time when a visual plan exists.
export function spellSound(e,pan=0,preview=false,flight){
  const entry=skills[e.skillId]
  if(!entry)return false
  if(preview)stopAudio('preview')
  const [launch,hit,timing]=entry
  const group=preview?'preview':'battle'
  const volume=preview ? .65 : e.passive ? .23 : .51
  const gap=preview?0:e.passive?420:175
  const priority=preview?3:e.passive?1:2
  const distance=Math.hypot(e.x-e.fromX,e.y-e.fromY)
  const travel=flight??(preview ? .55 : Number.isFinite(distance) ? clamp(distance/1050,.26,1.9) : .35)
  const wait=timing==='f'?travel:Number(timing)
  play(launch,volume,gap,priority,pan,group,hit?{key:hit,wait}:null)
  return true
}

function announceKill(name,e){
  if(!ready()||effectsVolume<=0)return
  stopAudio('announcer')
  const epoch=generation,token=groups.get('announcer'),request=performance.now()
  load('announcer38/'+name).then(buffer=>{
    if(muted||!effectsVolume||generation!==epoch||token!==groups.get('announcer')||
       ctx.state!=='running'||performance.now()-request>1250)return
    if(buffer)start(buffer,ctx.currentTime+.01,.98,null,5,0,'announcer')
    else sound(cueFor(e))
  })
}

export function soundEvent(e,pan=0,flight){
  if(e.ritualFx50)play('howlofterror',.82,1500,4,pan)
  if(e.kind==='announce'){
    const name=callFor(e)
    if(name)return announceKill(name,e)
  }
  if(e.kind==='levelup'){
    // Same recording as the upgrade cue, with a separate battle cooldown.
    play(classic.upgrade,e.own?.72:.43,420,4,pan,'battle')
    return
  }
  if(e.itemId&&items[e.itemId]){
    play(items[e.itemId],.64,350,3,pan)
    return
  }
  if(e.skillId&&(e.kind==='skill'||e.kind==='shot')){
    // A chain already played at cast time. Subsequent bounce events drive visuals.
    if(e.kind==='shot'){
      if(e.pulse)play(classic.lightning,.24,500,1,pan)
      return
    }
    if(spellSound(e,pan,false,flight))return
  }
  if(e.kind==='hit'&&e.magic)return
  if(e.kind==='kill'&&heroes[e.victim]?.death){
    play(heroes[e.victim].death,.55,400,3,pan)
    return
  }
  const id=cueFor(e)
  if(id)sound(id,e.kind==='hit' ? .48 : e.kind==='announce' ? 1 : .78,pan)
}

if (typeof document !== 'undefined') {
  for (const event of ['pointerdown', 'touchend', 'keydown']) {
    document.addEventListener(event, unlock, { passive: true, capture: true })
  }
  document.addEventListener('focusin', e => {
    if (e.target?.matches?.('button:focus-visible, select:focus-visible')) sound('focus')
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopAudio()
      if (ctx?.state === 'running') ctx.suspend().catch(() => {})
    } else if (ctx && !muted) {
      unlock()
    }
  })
}
