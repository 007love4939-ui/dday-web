import test from 'node:test'
import assert from 'node:assert/strict'
import { announcement, serviceRecord, roomDirectory } from '../net19lan.mjs'
import { lanRows, validLanPeer } from '../public/lan19.js'

const ip='192.168.1.17', id='0123456789', endpoint='http://'+ip+':2019'
const room={code:'ABCDEF',mode:'lan',hostName:'Hải',size:3,rules:'classic',locked:true,playing:false,players:2,capacity:4}
const page=(rows,index=0,total=1)=>announcement(id,ip,2019,7,{index,total,rooms:rows})

test('LAN room announcements contain only public fields and derive the endpoint from the source',()=>{
 const packet=page([{...room,token:'secret-test-token',password:'secret-test-password',endpoint:'http://unexpected.invalid'}])
 assert(!packet.includes('secret-test'))
 assert(!packet.includes('unexpected.invalid'))
 const record=serviceRecord(packet,ip)
 assert.deepEqual(record,{id,url:endpoint,ttl:7,page:{index:0,total:1,rooms:[room]}})
 assert.equal(serviceRecord(packet,'192.168.1.18'),undefined)
 assert.equal(serviceRecord(page([{...room,capacity:1000}]),ip),undefined)
 assert.equal(serviceRecord(page([{...room,players:0}]),ip),undefined)
 assert.equal(serviceRecord(page([room],1,1),ip),undefined)
})
test('LAN directory updates, deduplicates, removes stale pages and responds to goodbye',()=>{
 const dir=roomDirectory()
 const one=serviceRecord(page([room],0,2),ip)
 const two=serviceRecord(page([{...room,code:'123456'}],1,2),ip)
 dir.receive(one,10);dir.receive(two,20);dir.receive(one,25)
 assert.equal(dir.rooms(26).length,2)
 assert.deepEqual(dir.servers(27),[endpoint])
 dir.receive(serviceRecord(page([room]),ip),30)
 assert.deepEqual(dir.rooms(31),[{...room,endpoint}])
 dir.receive(serviceRecord(page([]),ip),40)
 assert.deepEqual(dir.rooms(41),[])
 dir.receive(one,50)
 assert.deepEqual(dir.rooms(7050),[])
 dir.receive(one,7060)
 dir.receive(serviceRecord(announcement(id,ip,2019,0),ip),7061)
 assert.deepEqual(dir.servers(7062),[])
})
test('LAN menu separates hosts with the same code, prioritizes invites, and respects running rooms',()=>{
 for(const url of ['https://example.org','http://127.0.0.1:2019','http://10.0.0.3:2019/','http://192.168.3.example.org','http://10.0.0.2@other.invalid'])assert(!validLanPeer(url))
 assert(validLanPeer(endpoint))
 const m={lanRooms:[{...room,mode:'online'},{...room,code:'111111',playing:true},{...room,code:'222222',players:4},room],
   nearby:[{...room,endpoint},{...room,endpoint},{...room,endpoint:'http://203.0.113.7'},{...room,endpoint,code:'333333',rules:'botbattle',playing:true,players:12,capacity:16}]}
 const rows=lanRows(m,true,room.code)
 assert.equal(rows.length,5)
 assert(rows[0].invited&&!rows[0].endpoint)
 assert.equal(rows.filter(r=>r.invited).length,1)
 assert.equal(rows.find(r=>r.code==='111111').action,'Đang đấu')
 assert.equal(rows.find(r=>r.code==='222222').action,'Đã đầy')
 assert(!rows.find(r=>r.code==='333333').disabled)
 assert.equal(lanRows(m,false).length,3)
})
