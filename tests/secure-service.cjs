'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createService}=require('../functions/service.cjs');
test('separate callable identities, cold cache retry, role privacy, complete round, reentry',async()=>{
 const data=new Map(),copy=v=>v==null?null:structuredClone(v);
 const snap=v=>({exists:()=>v!=null,val:()=>copy(v)});
 const db={ref:path=>({get:async()=>snap(data.get(path)),transaction:async fn=>{
  // Simulate RTDB empty cache first; existing data then triggers a retry.
  fn(null);
  const old=data.get(path)??null,next=fn(copy(old));
  if(next===undefined)return{committed:false,snapshot:snap(old)};
  if(next===null)data.delete(path);else data.set(path,JSON.parse(JSON.stringify(next,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)&&!Object.keys(v).length?undefined:v)));
  return{committed:true,snapshot:snap(data.get(path))};
 }})};
 let now=100000;const run=createService(db,{clock:()=>now+=1000,makeCode:()=>'XYZ123'});
 const created=await run('host',{action:'create',nickname:'Host',difficulty:'normal',category:'daily',mode:'remote'});
 const code=created.code,send=(uid,action,extra={})=>run(uid,{action,code,...extra});
 await send('guest','join',{nickname:'Guest'});await send('third','join',{nickname:'Third'});
 await assert.rejects(send('outsider','view'));
 const active=await send('host','start',{round:0}),round=active.room.round;
 const roles=await Promise.all(['host','guest','third'].map(uid=>send(uid,'view')));
 const spy=['host','guest','third'][roles.findIndex(r=>r.room.privateRole.role==='spy')],citizens=['host','guest','third'].filter(u=>u!==spy);
 assert.equal(roles.find(r=>r.room.privateRole.role==='spy').room.privateRole.word,undefined);
 await assert.rejects(send('outsider','join',{nickname:'Late'}));
 await send(citizens[0],'question',{round,target:spy,text:'Question'});
 await send(spy,'answer',{round,id:'q0',answer:'Answer'});
 await send('host','voting',{round});
 for(const u of citizens)await send(u,'vote',{round,target:spy});
 await send(spy,'vote',{round,target:citizens[0]});
 await assert.rejects(send(citizens[0],'guess',{round,guess:'Fake'}));
 const final=await send(spy,'guess',{round,guess:'wrong'});
 assert.equal(final.room.result.type,'citizen');assert.ok(final.room.result.secret);
 await send('guest','leave',{round});
 assert.equal((await send('host','view')).room.players.guest,undefined);
});
