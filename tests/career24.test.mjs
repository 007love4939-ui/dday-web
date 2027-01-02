import test from 'node:test'
import assert from 'node:assert/strict'
import {careerName,recordResult} from '../public/career24.js'

function storage(t,initial=null){
 let raw=initial
 const prev=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
   getItem:()=>raw,setItem:(key,data)=>{raw=data}
 }})
 t.after(()=>{
   if(prev)Object.defineProperty(globalThis,'localStorage',prev)
   else delete globalThis.localStorage
 })
 return ()=>JSON.parse(raw)
}
function game(winner=1,rules='classic'){
 return {winner,rules,time:276.8,size:2,score:[2,4],units:[
   {kind:'hero',slot:0,team:0,code:'Hmkg',name:'Opposing'},
   {kind:'hero',slot:5,team:1,code:'Uear',name:' Kiếm   Vũ ',level:6,kills:3,deaths:2,assists:1,farm:54,earned:631.1,towers:1},
   {kind:'hero',slot:6,team:1,code:'Ulic',name:'Đồng đội',bot:true,kills:1},
   {kind:'creep',slot:5,team:1,code:'Uear'}
 ]}
}
test('career24 records the actual player and teammates once per match',t=>{
 const read=storage(t)
 assert.equal(careerName(),'')
 const state=game()
 const args={state,slot:5,matchId:'A',online:true,replayId:'r1'}
 assert.equal(recordResult(args),true)
 assert.equal(recordResult(args),false)
 assert.equal(careerName(),'Kiếm Vũ')
 const {history,byHero,points}=read()
 assert.equal(points,20)
 assert.equal(history.length,1)
 const row=history[0]
 assert.deepEqual([row.team,row.winner,row.heroId,row.replayId,row.online,row.time],[1,1,'Uear','r1',true,276])
 assert.deepEqual([row.kills,row.deaths,row.assists,row.farm,row.earned],[3,2,1,54,631])
 assert.deepEqual(row.teammates.map(x=>[x.name,x.heroId,x.bot]),[['Đồng đội','Ulic',true]])
 assert.equal(byHero[0].games,1)
 assert.equal(byHero[0].wins,1)
 assert.equal(state.units[1].name,' Kiếm   Vũ ')
})
test('career24 ignores unfinished, invalid, practice and spectated games',t=>{
 const read=storage(t)
 for(const [state,slot] of [[game(null),5],[game(0,'training'),5],[game(0,'botbattle'),5],[game(),6],[game(),2],[game(2),5]])
   assert.equal(recordResult({state,slot,matchId:'X'}),false)
 assert.equal(recordResult({state:game(),slot:5}),false)
 assert.equal(read(),null)
})
test('career24 floors local points at zero, keeps custom games unrated and tracks streaks',t=>{
 const read=storage(t,'{broken')
 const add=(id,winner,rules)=>recordResult({state:game(winner,rules),slot:5,matchId:id})
 add(0,0)
 assert.equal(read().points,0)
 for(let i=1;i<=5;i++)add(i,1)
 assert.equal(read().history[0].rank,'Bạc')
 add(6,0)
 assert.equal(read().points,88)
 assert.equal(read().streak,0)
 assert.equal(read().best,5)
 const previous=read()
 assert.equal(add(7,1,'custom'),false)
 assert.deepEqual(read(),previous)
 assert.equal(read().byHero[0].games,7)
})
test('career24 retains totals and deduplication beyond the 50 most recent games',t=>{
 const read=storage(t)
 const state=game(0)
 for(let i=0;i<55;i++)recordResult({state,slot:0,matchId:i})
 assert.equal(recordResult({state,slot:0,matchId:1}),false)
 const {history,byHero}=read()
 assert.equal(history.length,50)
 assert.equal(history[0].matchId,'54')
 assert.equal(byHero[0].games,55)
 assert.equal(byHero[0].wins,55)
})
test('career24 keeps results in memory if storage writes fail',async t=>{
 storage(t)
 localStorage.setItem=()=>{throw Error('quota')}
 const session=await import('../public/career24.js?quota')
 const args={state:game(),slot:5,matchId:1}
 assert.equal(session.recordResult(args),true)
 assert.equal(session.recordResult(args),false)
 assert.equal(session.careerName(),'Kiếm Vũ')
})
