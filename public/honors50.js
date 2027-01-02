// V47–V50. Dùng chung trên máy chủ và trình duyệt. Chỉ nhận kết quả đã được
// máy chủ xác minh. Kho kết quả chặn việc ghi một trận hai lần trước khi gọi apply50.
import {HEROES} from './data.js'

const heroes = new Map(HEROES.map(hero => [hero.id, hero]))
const sizes = [1, 2, 3, 5]
const modes = ['solo', 'lan', 'online']
const rules = ['classic', 'random', 'fast', 'mid', 'survival', 'botbattle']
const placement = 10
const anchor = Date.parse('2026-12-01T00:00:00+07:00')
const duration = 60 * 86400000

// Mốc 0 giờ Việt Nam, độc lập múi giờ của máy chủ hoặc người chơi.
export function season50(now = Date.now()) {
  const number = Math.floor((now - anchor) / duration) + 1
  return {id:'S' + number, label:'Mùa ' + number, end:anchor + number * duration}
}

function grade(table, value) {
  let index = 0
  while (index + 1 < table.length && value >= table[index + 1][0]) index++
  const [start, label] = table[index]
  return {index, label, start, next:table[index + 1]?.[0] ?? null}
}
export const tier50 = points => grade(ranks, points)
export const mastery50 = xp => grade(mastery, xp)

const ranks = [
  [0,'Đồng'], [500,'Bạc'], [1000,'Vàng'], [1500,'Bạch kim'],
  [2000,'Kim cương'], [2500,'Cao thủ'], [3000,'Đại cao thủ'], [3500,'Huyền thoại']
]
const mastery = [
  [0,'Tân binh'], [500,'Chiến binh'], [1500,'Tinh nhuệ'],
  [3000,'Bậc thầy'], [6000,'Đại sư'], [10000,'Huyền thoại']
]
const medalNames = ['Đồng','Bạc','Vàng','Bạch kim','Kim cương']
const podium = [1,2,3,10,100]
const modesOfPlay = {solo:'soloWins', lan:'lanWins', online:'onlineWins'}
const combat = [
  'kills','deaths','assists','farm','towers','earned','damageDone','healingDone',
  'firstBlood','doubleKills','tripleKills','rampages'
]

// Mỗi hàng dùng một bộ đếm trọn đời. Thành tích đặc biệt chỉ mở một lần.
// Cộng từng mốc kể cả khi một trận vượt nhiều mốc.
const catalog = [
  ['games','Hành trình','Cựu binh','Hoàn thành trận tính hạng',[1,10,50,150,500]],
  ['wins','Hành trình','Chinh phục','Thắng trận tính hạng',[5,25,100,300,1000]],
  ['best','Hành trình','Bất bại','Thắng liên tiếp',[3,5,10,15,20]],
  ['soloWins','Hành trình','Độc hành','Thắng trận Solo khi điều khiển tướng',[1,5,15,50,100]],
  ['lanWins','Hành trình','Hội chiến','Thắng trận LAN khi điều khiển tướng',[1,5,15,50,100]],
  ['onlineWins','Hành trình','Lão tướng','Thắng trận Online khi điều khiển tướng',[1,5,15,50,100]],

  ['kills','Giao tranh','Sát thần','Hạ tướng địch',[10,50,200,500,1000]],
  ['firstBlood','Giao tranh','Tiên phong','Giành First Blood',[1,3,10,25,75]],
  ['perfect','Giao tranh','Bất tử','Thắng mà không bị hạ lần nào',[1,3,10,25,75]],
  ['doubleKills','Giao tranh','Song kích','Đạt Double Kill',[1,3,10,25,75]],
  ['tripleKills','Giao tranh','Hủy diệt','Đạt Triple Kill',[1,10,30,100,300]],
  ['rampages','Giao tranh','Càn quét','Đạt Rampage',[1,2,4,8,15]],
  ['damageDone','Giao tranh','Mũi nhọn','Gây sát thương cho kẻ địch',[10000,100000,500000,2000000,10000000]],
  ['maxKills','Giao tranh','Ác mộng','Số mạng hạ tướng cao nhất trong một trận',[3,5,10,15,25]],

  ['assists','Đồng đội','Đồng đội','Hỗ trợ hạ tướng địch',[20,100,300,700,1500]],
  ['healingDone','Đồng đội','Thần y','Hồi máu cho bản thân hoặc đồng đội',[1000,10000,50000,200000,1000000]],
  ['maxAssists','Đồng đội','Hậu phương','Số lần hỗ trợ cao nhất trong một trận',[3,5,10,15,25]],
  ['duoWins','Đồng đội','Song hành','Thắng trận 2v2 khi điều khiển tướng',[1,5,15,50,100]],
  ['squadWins','Đồng đội','Chiến hữu','Thắng trận 3v3 hoặc 5v5 khi điều khiển tướng',[1,5,15,50,100]],

  ['farm','Đẩy đường','Dũng sĩ diệt quân','Hạ lính địch',[50,250,1500,5000,25000]],
  ['earned','Đẩy đường','Đại phú hào','Kiếm vàng trong trận',[50000,250000,1000000,5000000,10000000]],
  ['towers','Đẩy đường','Công thành','Phá trụ địch',[5,25,100,300,500]],
  ['maxFarm','Đẩy đường','Quét sạch','Số lính hạ được nhiều nhất trong một trận',[25,50,100,250,500]],
  ['midWins','Đẩy đường','Trấn giữ trung lộ','Thắng ở chế độ Một đường',[1,5,15,50,100]],

  ['heroes','Tướng','Bậc thầy biến hóa','Chơi các tướng khác nhau',[3,10,25,50,HEROES.length]],
  ['winningHeroes','Tướng','Bậc thầy','Thắng bằng các tướng khác nhau',[5,15,30,50,HEROES.length]],
  ['favorite','Tướng','Tri kỷ','Thắng với cùng một tướng',[3,10,25,50,100]],
  ['mastered','Tướng','Danh sư','Nâng tướng khác nhau lên Bậc thầy trở lên',[1,3,5,10,20]],
  ['lightWins','Tướng','Vệ binh Ánh Sáng','Thắng khi điều khiển tướng phe Ánh Sáng',[1,5,25,75,150]],
  ['darkWins','Tướng','Lãnh chúa Bóng Tối','Thắng khi điều khiển tướng phe Bóng Tối',[1,5,25,75,150]],

  ['comeback','Đặc biệt','Lật kèo','Thắng sau khi bị dẫn ít nhất 20 mạng'],
  ['timeStop','Đặc biệt','Bậc thầy thời gian','Hạ ít nhất 3 tướng trong cùng một lần dừng thời gian'],
  ['army','Đặc biệt','Chúa tể triệu hồi','Điều khiển 14 đơn vị triệu hồi cùng lúc'],
  ['cleanSweep','Đặc biệt','Toàn thắng','Giành First Blood và thắng mà không bị hạ'],
  ['carry','Đặc biệt','Chiến thần','Hạ ít nhất 20 tướng trong một trận mà không bị hạ'],
  ['siege','Đặc biệt','Pháo công thành','Phá ít nhất 3 trụ trong một trận thắng'],
  ['survivor','Đặc biệt','Sinh tồn','Vượt qua 5 đợt trong chế độ Sinh tồn'],
  ['allHeroes','Đặc biệt','Huyền thoại DDay','Thắng bằng cả ' + HEROES.length + ' tướng'],
  ['duelist','Đặc biệt','Độc cô cầu bại','Thắng liên tiếp 10 trận 1v1 tự điều khiển tướng'],
  ['legend','Đặc biệt','Tướng tủ','Đạt thông thạo Huyền thoại với một tướng']
].map(([id,group,name,description,steps]) => ({
  id,group,name,description,steps:steps || [1],special:!steps
}))

const standings = (points = 0) => ({points,games:0,wins:0})
function seasonStats(now, previous, factor = 0) {
  const {id, label, end} = season50(now)
  const reset = row => standings(Math.floor((row?.points || 0) * factor))
  return {
    season:id, seasonLabel:label, seasonEnd:end, ...reset(previous),
    streak:0,best:0,kills:0,medals:0,
    bySize:Object.fromEntries(sizes.map(n => [n,reset(previous?.bySize[n])]))
  }
}

export function fresh50(name, now = Date.now()) {
  const counters = Object.fromEntries([...combat,...catalog.map(a=>a.id)].map(id => [id,0]))
  return {
    name, ...seasonStats(now), lifetime:{...counters,streak:0,duelStreak:0,medals:0}, byHero:{},
    archive:[], title:'default', frame:'default'
  }
}

// Chốt thứ hạng trên cùng một ảnh chụp bảng điểm, trước khi đổi mùa cho bất kỳ ai.
// Giữ nửa điểm ở mỗi lần chuyển mùa, cả khi người chơi vắng nhiều mùa.
// Thành tích, thông thạo, danh hiệu và khung đã nhận luôn thuộc về người chơi.
export function roll50(profile, now = Date.now(), previousRank = null) {
  if (now < profile.seasonEnd) return profile
  if (profile.games) {
    const {season,seasonLabel:label,points,games,wins,medals} = profile
    const placed = games >= placement
    const tier = tier50(points).label
    const rank = placed && Number.isInteger(previousRank) && previousRank > 0 ? previousRank : null
    const top = rank && podium.find(n => rank <= n)
    const reward = placed
      ? 'Huy chương, khung và danh hiệu ' + tier + (top ? ' và Top ' + top : '')
      : 'Chưa đủ 10 trận phân hạng'
    const badges = placed ? [tier] : []
    if (top) badges.push('Top ' + top)
    profile.archive.unshift({season,label,points,games,wins,tier,rank,medals,badges,reward})
  }
  const elapsed = 1 + Math.floor((now - profile.seasonEnd) / duration)
  return Object.assign(profile,seasonStats(now,profile,0.5 ** elapsed))
}

const excluded = [
  'test','testing','testMode','debug','cheat','cheats','training','practice','custom',
  'watchClassic40','dummy','freeCast','replay','playback','spectator','sandbox'
]
const isCount = n => Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER

function eligible(result) {
  if (!result || excluded.some(k => result[k])) return false
  const {mode,rules:rule,size,win,team,heroId,time,botPick} = result
  if (!modes.includes(mode) || !rules.includes(rule) || !sizes.includes(size) ||
      typeof win !== 'boolean' || ![0,1].includes(team) || !Number.isFinite(time) || time <= 0) return false
  if (rule === 'botbattle') return botPick === true && heroId == null
  if (botPick || result.bot || heroes.get(heroId)?.team !== team) return false
  return [...combat,'maxSummons','stopKills','maxDeficit','survivalCleared'].every(k =>
    result[k] === undefined || isCount(result[k]) || (k === 'firstBlood' && typeof result[k] === 'boolean'))
}

function play(stats, win) {
  stats.games++
  if (win) stats.wins++
}
function streak(stats, win) {
  play(stats,win)
  stats.streak = win ? stats.streak + 1 : 0
  stats.best = Math.max(stats.best,stats.streak)
}

function recordHero(profile, result) {
  const {mode,team,heroId,size,win,rules} = result
  const {lifetime:all,byHero} = profile
  const h = byHero[heroId] ??= {games:0,wins:0,xp:0,kills:0,deaths:0,assists:0}
  const xp = win ? 100 : 50
  play(h,win)
  h.xp += xp
  const stats = Object.fromEntries(combat.map(k => [k, Math.floor(Number(result[k] || 0))]))
  for (const key of combat) all[key] += stats[key]
  for (const key of ['kills','deaths','assists']) h[key] += stats[key]
  profile.kills += stats.kills
  if (win) {
    all[modesOfPlay[mode]]++
    all[team === 0 ? 'lightWins' : 'darkWins']++
    if (size === 2) all.duoWins++
    if (size >= 3) all.squadWins++
    if (rules === 'mid') all.midWins++
    if (stats.deaths === 0) all.perfect++
  }
  all.maxKills = Math.max(all.maxKills,stats.kills)
  all.maxAssists = Math.max(all.maxAssists,stats.assists)
  all.maxFarm = Math.max(all.maxFarm,stats.farm)
  all.favorite = Math.max(all.favorite,h.wins)
  const roster = Object.values(byHero)
  all.heroes = roster.length
  all.winningHeroes = roster.filter(row => row.wins > 0).length
  all.mastered = roster.filter(row => row.xp >= mastery[3][0]).length
  if (size === 1) all.duelStreak = win ? all.duelStreak + 1 : 0
  const perfect = win && stats.deaths === 0
  if (win && result.maxDeficit >= 20) all.comeback = 1
  if (result.stopKills >= 3) all.timeStop = 1
  if (result.maxSummons >= 14) all.army = 1
  if (perfect && stats.firstBlood) all.cleanSweep = 1
  if (stats.deaths === 0 && stats.kills >= 20) all.carry = 1
  if (win && stats.towers >= 3) all.siege = 1
  if (rules === 'survival' && result.survivalCleared >= 5) all.survivor = 1
  if (all.winningHeroes === HEROES.length) all.allHeroes = 1
  if (all.duelStreak >= 10) all.duelist = 1
  if (h.xp >= mastery[5][0]) all.legend = 1
  return xp
}

// ratingGap là điểm trung bình bên địch trừ điểm trung bình đội mình.
// Máy chủ chỉ gửi độ chênh này khi hai đội có người chơi đối đầu.
function pointsFor({mode,botPick,win,ratingGap}) {
  const gap = !botPick && mode !== 'solo' && Number.isFinite(ratingGap) ? ratingGap : 0
  const adjustment = Math.trunc(gap / 100)
  const amount = Math.min(30, Math.max(15, 20 + (win ? adjustment : -adjustment)))
  return win ? amount : -amount
}
function levelOf(a, totals) {
  return a.steps.filter(step => totals[a.id] >= step).length
}

export function apply50(profile, result, now = Date.now()) {
  if (!profile || !eligible(result)) return null
  roll50(profile,now)
  const {size,win} = result
  const before = {...profile.lifetime}
  const previous = profile.points
  const change = pointsFor(result)
  const bracket = profile.bySize[size]
  profile.points = Math.max(0,profile.points + change)
  bracket.points = Math.max(0,bracket.points + change)
  play(bracket,win)
  streak(profile,win)
  streak(profile.lifetime,win)
  // Dự đoán từ đầu chỉ ghi kết quả và chuỗi thắng. Mọi số liệu của Bot đều bị bỏ qua.
  const xp = result.botPick ? 0 : recordHero(profile,result)
  const unlocked = []
  for (const a of catalog) {
    const level = levelOf(a,profile.lifetime)
    for (let i = levelOf(a,before); i < level; i++) {
      unlocked.push(a.special ? a.name : a.name + ' · ' + medalNames[i])
    }
  }
  profile.medals += unlocked.length
  profile.lifetime.medals += unlocked.length
  return {profile,delta:profile.points - previous,xp,unlocked}
}

function cosmetics(profile) {
  const titles = [{id:'default',name:'Tân binh',description:'Danh hiệu ban đầu',unlocked:true}]
  const frames = [{id:'default',name:'Cơ bản',description:'Khung ban đầu',unlocked:true}]
  for (const a of catalog) {
    titles.push({
      id:a.id,name:a.name,description:a.special ? a.description : 'Đạt mốc Đồng của thành tích ' + a.name,
      unlocked:profile.lifetime[a.id] >= a.steps[0]
    })
  }
  const add = (id,name,description,unlocked) => {
    frames.push({id,name,description,unlocked})
    titles.push({id,name:'Vinh danh ' + name,description,unlocked})
  }
  const placed = profile.archive.filter(a => a.games >= placement)
  ranks.forEach(([,name],index) => {
    add('tier-' + index,name,'Kết thúc một mùa ở hạng ' + name + ' trở lên sau 10 trận',
      placed.some(a => tier50(a.points).index >= index))
  })
  for (const limit of podium) {
    add('top-' + limit,'Top ' + limit,'Kết thúc một mùa trong Top ' + limit + ' bảng tổng',
      placed.some(a => a.rank > 0 && a.rank <= limit))
  }
  return {titles,frames}
}

export function describe50(profile) {
  const achievements = catalog.map(a => ({
    ...a,steps:[...a.steps],value:profile.lifetime[a.id],level:levelOf(a,profile.lifetime)
  }))
  return {
    ...structuredClone(profile),tier:tier50(profile.points),placed:profile.games >= placement,
    placementGames:placement,achievements,...cosmetics(profile)
  }
}

export function equip50(profile, choice) {
  if (!choice || typeof choice !== 'object' ||
      (!Object.hasOwn(choice,'title') && !Object.hasOwn(choice,'frame'))) return null
  const {titles,frames} = cosmetics(profile)
  const {title = profile.title, frame = profile.frame} = choice
  if (!titles.some(t => t.unlocked && t.id === title) ||
      !frames.some(f => f.unlocked && f.id === frame)) return null
  return Object.assign(profile,{title,frame})
}

const normalized = name => String(name ?? '').normalize('NFC').trim().toLowerCase()
const labels = new Map(cosmetics(fresh50('',anchor)).titles.map(t => [t.id,t.name]))
const kinds = ['rank','kills','medals','hero','friends',...sizes.map(String)]
function boardRow(p,kind,heroId) {
  const hero = kind === 'hero'
  const stats = hero ? p.byHero[heroId] : p.bySize[kind] || p
  const {games = 0,wins = 0} = stats ?? {}
  const points = hero ? (stats?.xp || 0) : kind === 'kills' || kind === 'medals' ? p[kind] : stats.points
  return {
    rank:0,name:p.name,games,wins,points,placed:games >= placement,
    heroId:hero ? heroId : Object.entries(p.byHero).sort((a,b)=>b[1].xp-a[1].xp || b[1].games-a[1].games)[0]?.[0],
    title:labels.get(p.title) || labels.get('default'),frame:p.frame,tier:tier50(p.points).label
  }
}

// 10 trận riêng cho từng cỡ đội hoặc tướng. Đồng điểm thì xét số trận thắng,
// tỉ lệ thắng rồi tên. Luôn trả về vị trí của người chơi kể cả khi ngoài Top 100.
export function board50(profiles, {kind='rank',heroId,me,friends=[]} = {}) {
  const empty = {rows:[],mine:null,total:0}
  if (!kinds.includes(kind) || (kind === 'hero' && !heroes.has(heroId))) return empty
  const mineName = normalized(me)
  const visible = kind === 'friends' ? new Set([mineName,...friends.map(normalized)]) : null
  const rows = []
  let mine = null
  for (const profile of profiles) {
    const name = normalized(profile.name)
    if (visible && !visible.has(name)) continue
    const row = boardRow(profile,kind,heroId)
    if (name === mineName) mine = row
    if (row.placed) rows.push(row)
  }
  rows.sort((a,b) => b.points - a.points || b.wins - a.wins ||
    b.wins/b.games - a.wins/a.games || a.name.localeCompare(b.name,'vi'))
  rows.forEach((row,index) => { row.rank = index + 1 })
  return {rows:rows.slice(0,100),mine,total:rows.length}
}
