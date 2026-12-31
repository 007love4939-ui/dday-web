// JDay199b DDay_start1, DDay_start3, DDay_start4. Missing base-game
// Doom / War2IntroMusic are represented by two supplied expansion themes.
export const events = [
  [860, 943, 'PursuitTheme'],
  [1800, 1890, 'IllidansTheme'],
  [1923, 2208, 'PH1']
]
const menu = 'War3XMainScreen'
const battle = ['HumanX1','NightElfX1','OrcX1','UndeadX1']
export const percent = (n, fallback) => Number.isFinite(n) ? Math.max(0,Math.min(100,Math.round(n))) : fallback
export function themeAt(time,rules){
  if(rules==='survival'||rules==='training')return null
  const scale=rules==='fast'?4:1
  for(const [start,end,track] of events){
    if(time>=Math.ceil(start/scale)&&time<Math.ceil(end/scale))return track
  }
  return null
}

// A single streaming player keeps the match soundtrack separate from the
// short effects cache. Reuse the unlocked element across scene changes.
export function soundtrack(player, page, connect){
  let ducked=false, level=0, muted=false, active=menu, playing='', route, blocked=false
  let scene='menu',index=0,event=null,attempt=0,waiting=false,failed=''
  let previousTime=0,finished=false,unlocked=false
  function sync(){
    const volume = muted||page.hidden||!active ? 0 : level/100*(ducked ? .32:1)
    if(route){
      route.gain.setTargetAtTime(volume,route.context.currentTime,.045)
    }else player.volume=volume
    if(!volume){
      if(waiting||!player.paused){attempt++;waiting=false;player.pause()}
      return
    }
    if(!unlocked||failed===active)return
    if(playing!==active){
      attempt++;waiting=false
      player.pause()
      playing=active
      player.loop=active===menu
      player.src=new URL('./assets/music/'+active+'.mp3',import.meta.url).href
    }
    if(waiting||!player.paused)return
    const id=++attempt
    waiting=true
    player.play().then(()=>{
      if(attempt===id){waiting=false;blocked=false}
    }).catch(error=>{
      if(attempt!==id)return
      waiting=false
      if(error.name==='NotAllowedError'||error.name==='AbortError')blocked=true
      else failed=active
    })
  }
  function select(name){
    if(active===name)return
    active=name;failed='';blocked=false
    sync()
  }
  function unlock(){
    if(page.hidden)return
    if(!unlocked||!route){
      unlocked=true
      if(connect){
        route=connect(player)
        if(route){player.volume=1;route.gain.value=muted?0:level/100*(ducked ? .32:1)}
      }
    }
    if(route?.context.state==='suspended'||route?.context.state==='interrupted')
      route.context.resume().catch(()=>{})
    if(blocked||player.paused||!playing)sync()
  }
  for(const type of ['pointerdown','touchend','keydown','click'])
    page.addEventListener(type,unlock,{passive:true,capture:true})
  page.addEventListener('visibilitychange',sync)
  player.addEventListener('ended',()=>{
    if(playing!==active||scene!=='match'||!player.ended)return
    if(event&&!finished)finished=true
    else index=(index+1)%battle.length
    select(battle[index])
  })
  player.addEventListener('error',()=>{
    if(active===playing&&player.error){failed=active;waiting=false}
  })
  function update(state,team=0){
    if(!state){
      scene='menu';event=null;finished=false;previousTime=0
      select(menu)
      return
    }
    if(state.winner!=null){
      scene='result';event=null;finished=false
      select('')
      return
    }
    if(scene!=='match'){
      scene='match';index=team===1?3:0;finished=false;event=null
    }
    const next=themeAt(state.time,state.rules)
    if(next!==event||state.time<previousTime-1){
      event=next;finished=false
    }
    previousTime=state.time
    select(event&&!finished?event:battle[index])
  }
  return {
    update,
    duck(on){
      if(ducked===!!on)return
      ducked=!!on
      sync()
    },
    configure(volume,off){
      level=percent(volume,35);muted=!!off
      sync()
    },
    status(){
      if(muted||!level)return 'Đã tắt nhạc'
      if(!active)return 'Trận đấu đã kết thúc'
      if(failed===active)return 'Không phát được '+active
      if(!unlocked||blocked)return 'Chạm để phát nhạc'
      return active
    }
  }
}
