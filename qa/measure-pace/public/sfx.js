import { cues, sampleRate } from './assets/sfx/cues.js'
import { cueFor, synthesize } from './fx19.js'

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
const banks = new Map()
const voices = new Set()
const last = new Map()
const next = new Map()
let ctx, master, muted = false, generation = 0

function load(bank) {
  if (!banks.has(bank)) {
    const url = new URL('./assets/sfx/' + bank + '.wav', import.meta.url)
    const pending = fetch(url).then(r => {
      if (!r.ok) throw new Error('Missing audio ' + bank)
      return r.arrayBuffer()
    }).then(bytes => ctx.decodeAudioData(bytes)).catch(() => {
      // A networking or codec failure must never interrupt a match.
      banks.delete(bank)
      return null
    })
    banks.set(bank, pending)
  }
  return banks.get(bank)
}

function unlock() {
  if (muted || globalThis.document?.hidden) return
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Audio) return
  try {
    if (!ctx) {
      ctx = new Audio({ latencyHint: 'interactive' })
      master = ctx.createGain()
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -10
      compressor.knee.value = 8
      compressor.ratio.value = 7
      master.connect(compressor).connect(ctx.destination)
      load('ui')
      load('battle')
      // Pre-render a single short effect per idle callback to avoid work during combat.
      const warmup = ['blade','bow','hammer','impact','magic','fire','ice','lightning',
        'nature','holy','shadow','streak1','streak2','streak3']
      const schedule = globalThis.requestIdleCallback?.bind(globalThis) ?? (fn=>setTimeout(fn,75))
      function preload() {
        if (!ctx || muted || globalThis.document?.hidden) return
        generated(warmup.shift())
        if (warmup.length) schedule(preload)
      }
      schedule(preload)
    }
    // Resume synchronously from a real gesture, before awaiting any fetch.
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
  } catch {
    ctx = master = undefined
  }
}

function silence() {
  generation++
  last.clear()
  for (const voice of voices) voice.node.stop()
  voices.clear()
}

export function setMuted(value) {
  muted = !!value
  if (muted) silence()
  if (master) master.gain.value = muted ? 0 : 1
}

function makeSpace(priority) {
  if (voices.size < 10) return true
  let victim
  for (const v of voices) {
    if (v.priority <= priority && (!victim || v.priority < victim.priority)) victim = v
  }
  if (!victim) return false
  victim.node.stop()
  voices.delete(victim)
  return true
}

function generated(id) {
  if (!banks.has(id)) {
    const data = synthesize(id, sampleRate)
    if (!data) return Promise.resolve(null)
    const buffer = ctx.createBuffer(1, data.length, sampleRate)
    buffer.getChannelData(0).set(data)
    banks.set(id, Promise.resolve(buffer))
  }
  return banks.get(id)
}

// Receive each event once, never from the render loop of an existing effect.
export function soundEvent(e, pan = 0) {
  const id = cueFor(e)
  if (!id) return
  sound(id, e.kind==='hit' ? .48 : e.kind==='announce' ? 1 : .78, pan)
}

export function sound(id, volume = 1, pan = 0) {
  if (muted || globalThis.document?.hidden || !Object.hasOwn(mix, id)) return
  if (!Number.isFinite(volume) || volume <= 0) return
  const [level, delay, priority] = mix[id]
  const now = performance.now()
  if (now - (last.get(id) ?? -Infinity) < delay) return
  if (!ctx) unlock()
  if (!ctx || !master) return
  last.set(id, now)
  const [bank, variants] = cues[id] || []
  const epoch = generation
  const pending = bank ? load(bank) : generated(id)
  pending.then(buffer => {
    if (!buffer || muted || generation !== epoch || ctx.state !== 'running') return
    if (performance.now() - now > (priority === 1 ? 220 : 1000)) return
    if (last.get(id) !== now || !makeSpace(priority)) return
    let start = 0, frames = 0
    if (variants) {
      const variant = next.get(id) ?? 0
      next.set(id, (variant + 1) % variants.length)
      start = variants[variant][0]
      frames = variants[variant][1]
    }
    const node = ctx.createBufferSource()
    node.buffer = buffer
    if (priority === 1) node.playbackRate.value = .96 + Math.random() * .08
    const gain = ctx.createGain()
    gain.gain.value = level * Math.min(1, volume)
    const panner = Number.isFinite(pan) && Math.abs(pan)>.08 && ctx.createStereoPanner?.()
    node.connect(gain)
    if (panner) {
      panner.pan.value = Math.max(-.78, Math.min(.78, pan*.78))
      gain.connect(panner).connect(master)
    } else gain.connect(master)
    const voice = { node, priority }
    voices.add(voice)
    node.onended = () => {
      voices.delete(voice)
      node.disconnect()
      gain.disconnect()
      if (panner) panner.disconnect()
    }
    if (bank) node.start(0, start / sampleRate, frames / sampleRate)
    else node.start(0)
  })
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
      silence()
      if (ctx?.state === 'running') ctx.suspend().catch(() => {})
    } else if (ctx && !muted) {
      unlock()
    }
  })
}
