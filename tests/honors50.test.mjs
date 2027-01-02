import test from 'node:test'
import assert from 'node:assert/strict'
import {HEROES} from '../public/data.js'
import {season50,tier50,mastery50,fresh50,roll50,apply50,describe50,equip50,board50} from '../public/honors50.js'

const start = Date.parse('2026-12-01T00:00:00+07:00')
const end = start + 60*86400000
const fresh = (name='Quân') => fresh50(name,start)
const victory = {
  mode:'solo', rules:'classic', size:1, time:125.8, win:true, team:0, heroId:'Hmkg', botPick:false,
  kills:1, deaths:1, assists:1, farm:10, earned:50, towers:0, damageDone:1250, healingDone:120
}
const predict = {rules:'botbattle', heroId:null, botPick:true}
function add(p, options={}, now=start) {
  return apply50(p,{...victory,...options},now)
}
function play(p, times, options) {
  for (let i=0; i<times; i++) assert.ok(add(p,options))
  return p
}
function medal(p,id) { return describe50(p).achievements.find(a=>a.id===id) }

test('V50: 60 ngày theo giờ Việt Nam, 8 bậc xếp hạng và 6 cấp thông thạo',()=>{
  assert.deepEqual(season50(start),{id:'S1',label:'Mùa 1',end})
  assert.equal(season50(end-1).id,'S1')
  assert.equal(season50(end).id,'S2')
  for (const [fn,thresholds] of [[tier50,[0,500,1000,1500,2000,2500,3000,3500]],
      [mastery50,[0,500,1500,3000,6000,10000]]]) {
    thresholds.forEach((n,i)=>{
      const r = fn(n)
      assert.equal(r.index,i)
      assert.equal(r.start,n)
      assert.equal(r.next,thresholds[i+1]??null)
      if (i) assert.equal(fn(n-1).index,i-1)
    })
    assert.equal(fn(9e9).label,'Huyền thoại')
  }
})

test('V50: 40 thành tích thuộc 6 nhóm, mỗi mốc khớp lời tư vấn',()=>{
  const p=describe50(fresh())
  assert.equal(new Set(p.achievements.map(a=>a.id)).size,40)
  assert.equal(new Set(p.achievements.map(a=>a.name)).size,40)
  assert.equal(new Set(p.achievements.map(a=>a.group)).size,6)
  for (const a of p.achievements) {
    assert.equal(a.value,0)
    assert.equal(a.level,0)
    assert.equal(a.steps.length,a.special?1:5)
    assert.ok(a.steps.every((n,i)=>n>(a.steps[i-1]||0)))
    assert.ok(a.description && a.name)
  }
  for (const [name,steps] of Object.entries({
    'Sát thần':[10,50,200,500,1000], 'Bất bại':[3,5,10,15,20],
    'Công thành':[5,25,100,300,500], 'Đại phú hào':[50000,250000,1000000,5000000,10000000],
    'Đồng đội':[20,100,300,700,1500], 'Chinh phục':[5,25,100,300,1000],
    'Bậc thầy':[5,15,30,50,78], 'Hủy diệt':[1,10,30,100,300]
  })) assert.deepEqual(p.achievements.find(a=>a.name===name).steps,steps)
})

test('V50: Solo, LAN và Online dùng cùng điểm, kể cả Sinh tồn và đối thủ Bot',()=>{
  const p=fresh()
  for (const mode of ['solo','lan','online']) {
    for (const rules of ['classic','fast','mid','random','survival']) {
      const {delta,xp}=add(p,{mode,rules})
      assert.deepEqual([delta,xp],[20,100])
    }
  }
  assert.equal(p.points,300)
  assert.equal(p.games,15)
  assert.equal(p.wins,15)
  assert.equal(p.best,15)
  assert.equal(p.lifetime.soloWins,5)
  assert.equal(p.lifetime.lanWins,5)
  assert.equal(p.lifetime.onlineWins,5)
  assert.equal(p.lifetime.midWins,3)
  assert.equal(p.bySize[1].points,300)
  assert.deepEqual(p.byHero.Hmkg,{games:15,wins:15,kills:15,deaths:15,assists:15,xp:1500})
  const loss=add(p,{win:false,size:3})
  assert.deepEqual([loss.delta,loss.xp,p.points,p.bySize[3].points],[-20,50,280,0])
  assert.equal(p.streak,0)
  assert.equal(p.best,15)
})

test('V50: điều chỉnh ±15 đến ±30 trong PvP theo chênh lệch hai đội, sàn 0',()=>{
  const p=fresh()
  assert.equal(add(p,{win:false}).delta,0)
  assert.equal(add(p,{ratingGap:2000}).delta,20)
  assert.equal(add(p,{mode:'online',ratingGap:250}).delta,22)
  assert.equal(add(p,{mode:'lan',ratingGap:3000}).delta,30)
  assert.equal(add(p,{mode:'online',ratingGap:-1800}).delta,15)
  assert.equal(add(p,{mode:'lan',win:false,ratingGap:1800}).delta,-15)
  assert.equal(add(p,{mode:'online',win:false,ratingGap:-1800}).delta,-30)
})

test('V50: dự đoán Bot đấu Bot không nhập thành tích chiến đấu của Bot',()=>{
  const p=fresh()
  play(p,25,{...predict,mode:'online',ratingGap:500,kills:99,deaths:0,earned:9000000,
    assists:40,towers:99,firstBlood:true,maxDeficit:50,rampages:10,maxSummons:14})
  assert.equal(p.games,25)
  assert.equal(p.points,500)
  assert.equal(p.wins,25)
  assert.equal(p.streak,25)
  assert.equal(p.bySize[1].wins,25)
  assert.deepEqual(p.byHero,{})
  assert.equal(p.kills,0)
  assert.deepEqual(describe50(p).achievements.filter(a=>a.level).map(a=>a.id),['games','wins','best'])
  const loss=add(p,{...predict,team:1,win:false})
  assert.deepEqual([loss.delta,loss.xp,p.streak],[-20,0,0])
})

test('V50: tính năng thử nghiệm, xem lại, tùy chỉnh và dữ liệu sai không thay đổi cả hồ sơ lẫn mùa',()=>{
  const p=play(fresh(),12)
  const before=structuredClone(p)
  const flags=['test','testing','testMode','dummy','training','spectator','freeCast','watchClassic40','cheat',
    'replay','debug','playback','practice','bot']
  for (const invalid of [
    ...flags.map(key=>({[key]:true})),{rules:'training'},{rules:'custom'},{rules:'test'},
    {mode:'test'},{time:0},{time:NaN},{botPick:true},{...predict,team:null},{...predict,botPick:false},
    {heroId:'__proto__'},{heroId:'Uear'},{team:3},{win:null},{size:4},{kills:-1},{assists:Infinity}
  ]) assert.equal(add(p,invalid,end),null,JSON.stringify(invalid))
  assert.deepEqual(p,before)
})

test('V50: nhiều mốc cùng trận và danh hiệu đặc biệt chỉ được cấp một lần',()=>{
  const p=fresh()
  const difficult={deaths:0,kills:20,assists:100,firstBlood:true,doubleKills:4,tripleKills:2,
    rampages:1,towers:5,earned:50000,maxDeficit:20,maxSummons:14,stopKills:3}
  const first=add(p,difficult)
  assert.equal(first.unlocked.length,p.medals)
  assert.equal(p.medals,p.lifetime.medals)
  assert.equal(medal(p,'assists').level,2)
  assert.equal(medal(p,'perfect').level,1)
  assert.equal(medal(p,'doubleKills').level,2)
  for (const id of ['firstBlood','tripleKills','rampages','carry','timeStop','army','comeback','cleanSweep','siege']) {
    assert.equal(medal(p,id).level,1)
  }
  const second=add(p,difficult)
  assert.equal(second.unlocked.includes('Chiến thần'),false)
  assert.equal(p.medals,first.unlocked.length+second.unlocked.length)
  const q=fresh()
  add(q,{...difficult,kills:19,maxDeficit:19,maxSummons:13,stopKills:2})
  for (const id of ['carry','timeStop','army','comeback']) assert.equal(medal(q,id).level,0)
  add(q,{rules:'survival',survivalCleared:5,win:false})
  assert.equal(medal(q,'survivor').level,1)
})

test('V50: 10 thắng 1v1 liên tiếp, đủ 78 tướng và cấp Huyền thoại với tướng tủ',()=>{
  const p=play(fresh(),9)
  add(p,{win:false})
  play(p,9)
  assert.equal(medal(p,'duelist').level,0)
  add(p)
  assert.equal(medal(p,'duelist').level,1)
  for (const h of HEROES) assert.ok(add(p,{team:h.team,heroId:h.id}))
  assert.equal(medal(p,'heroes').value,78)
  assert.equal(medal(p,'winningHeroes').level,5)
  assert.equal(medal(p,'allHeroes').level,1)
  play(p,80)
  assert.equal(medal(p,'legend').level,1)
  assert.equal(medal(p,'mastered').value,1)
  assert.equal(p.byHero.Uear.xp,100)
})

test('V50: chốt mùa một lần, trang bị nguyên tử, giữ thông thạo và huy chương trọn đời',()=>{
  const p=play(fresh(),26)
  const {byHero,lifetime}=structuredClone(p)
  assert.equal(equip50(p,{title:'games',frame:'top-3'}),null)
  assert.equal(p.title,'default')
  assert.equal(equip50(p,{title:'games'}),p)
  assert.equal(roll50(p,end,3),p)
  assert.equal(p.points,260)
  assert.equal(p.bySize[1].points,260)
  assert.equal(p.season,'S2')
  assert.equal(p.medals,0)
  assert.equal(p.kills,0)
  assert.equal(p.games,0)
  assert.equal(p.streak,0)
  assert.deepEqual(p.lifetime,lifetime)
  assert.deepEqual(p.byHero,byHero)
  assert.equal(p.archive.length,1)
  assert.deepEqual(p.archive[0].badges,['Bạc','Top 3'])
  assert.equal(equip50(p,{frame:'top-2'}),null)
  assert.equal(equip50(p,{frame:'tier-2'}),null)
  assert.equal(equip50(p,{title:'tier-1',frame:'top-3'}),p)
  assert.equal(equip50(p,{title:'void',frame:'default'}),null)
  assert.equal(p.frame,'top-3')
  roll50(p,end,1)
  assert.equal(p.archive.length,1)
  assert.equal(p.points,260)
  const snap=describe50(p)
  snap.byHero.Hmkg.xp=1
  assert.deepEqual(p.byHero,byHero)
  roll50(p,end+2*(end-start))
  assert.equal(p.points,65)
  assert.equal(p.archive.length,1)
  const unplaced=play(fresh(),9)
  roll50(unplaced,end,1)
  assert.equal(unplaced.archive[0].rank,null)
  assert.equal(equip50(unplaced,{frame:'tier-0'}),null)
})

test('V50: xếp hạng theo mùa, cỡ đội, tướng và bạn bè, phân hạng riêng sau 10 trận',()=>{
  const a=play(fresh('Ngọc'),10,{size:2,kills:5})
  const b=play(fresh('An'),11,{size:3,kills:1})
  const c=play(fresh('Bình'),9,{size:2,kills:15})
  play(c,1,{team:1,heroId:'Uear',size:5})
  const entries=[a,b,c]
  const list=(kind,args={})=>board50(entries,{kind,me:'bÌNH',...args})
  // Bình và Ngọc bằng điểm, số trận thắng và tỉ lệ thắng. Bình đứng trước theo tên.
  assert.equal(list('rank').mine.rank,2)
  assert.equal(list('rank').rows[0].name,'An')
  assert.equal(list('kills').rows[0].points,136)
  assert.equal(list('medals').rows[0].points,Math.max(a.medals,b.medals,c.medals))
  assert.equal(list('hero',{heroId:'Hmkg'}).rows[0].points,1100)
  assert.equal(list('hero',{heroId:'Hmkg'}).mine.placed,false)
  assert.equal(list('hero',{heroId:'__proto__'}).total,0)
  assert.equal(list('2').rows[0].name,'Ngọc')
  assert.equal(list('2').mine.rank,0)
  assert.equal(list('2').mine.games,9)
  assert.equal(list('3').total,1)
  assert.equal(list('5').total,0)
  assert.equal(list('1').total,0)
  assert.deepEqual(list('friends',{friends:['aN']}).rows.map(r=>r.name),['An','Bình'])
})

test('V50: ngoài Top 100 vẫn tra được thứ hạng, danh hiệu và khung đang trang bị',()=>{
  const p=play(fresh(),10)
  equip50(p,{title:'games'})
  const entries=Array.from({length:104},(_,i)=>({...p,name:'A'+i,points:1000-i}))
  const result=board50(entries,{kind:'rank',me:'a103'})
  assert.equal(result.total,104)
  assert.equal(result.rows.length,100)
  assert.equal(result.mine.rank,104)
  assert.equal(result.mine.title,'Cựu binh')
  assert.equal(result.mine.frame,'default')
})
