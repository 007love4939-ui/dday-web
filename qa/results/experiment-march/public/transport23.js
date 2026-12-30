/** App-level heartbeat. A server ping alone cannot wake a browser whose old
 * socket still reports OPEN after Wi-Fi or radio handover. */
export function retryDelay(attempt,random=Math.random) {
  // Small jitter keeps teammates from retrying at exactly the same instant.
  const base=Math.min(5500,700*2**Math.max(0,Math.min(4,attempt)))
  return Math.round(base*(.9+random()*.2))
}

export function watchTransport(ws,{
  periodMs=3000,timeoutMs=11000,clock=()=>performance.now(),
  page=globalThis.document,events=globalThis.window
}={}) {
  let seen=clock(),stopped=false
  const heard=()=>{seen=clock()}
  function probe(){
    if(ws.readyState===1 && ws.bufferedAmount<65536)
      ws.send(JSON.stringify({type:'ping',at:Date.now()}))
  }
  function wake(){
    if(stopped||page?.hidden||ws.readyState!==1)return
    // Let a healthy tab drain messages queued while it was asleep.
    seen=Math.max(seen,clock()-Math.max(0,timeoutMs-periodMs))
    probe()
  }
  function dispose(){
    if(stopped)return
    stopped=true
    clearInterval(timer)
    ws.removeEventListener('open',heard)
    ws.removeEventListener('message',heard)
    ws.removeEventListener('close',dispose)
    page?.removeEventListener('visibilitychange',wake)
    events?.removeEventListener('online',wake)
    events?.removeEventListener('pageshow',wake)
  }
  function check(){
    if(stopped||ws.readyState!==1||page?.hidden)return
    const silence=clock()-seen
    if(silence<periodMs)return
    if(silence<timeoutMs && ws.bufferedAmount<262144)return probe()
    dispose()
    // close() on a silent TCP connection can itself take a long time.
    // Hand off to the app's existing retry path immediately and only once.
    const lost=ws.onclose
    ws.onclose=null
    ws.onmessage=null
    ws.close(4000,'Heartbeat timeout')
    lost?.call(ws,{code:4000,reason:'Heartbeat timeout',wasClean:false})
  }
  const timer=setInterval(check,periodMs)
  ws.addEventListener('open',heard)
  ws.addEventListener('message',heard)
  ws.addEventListener('close',dispose)
  page?.addEventListener('visibilitychange',wake)
  events?.addEventListener('online',wake)
  events?.addEventListener('pageshow',wake)
  return dispose
}
