import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {initializeTestEnvironment,assertFails} from '@firebase/rules-unit-testing';
import {ref,get,set,runTransaction} from 'firebase/database';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {createService}=require('../functions/service.cjs');
const env=await initializeTestEnvironment({projectId:'demo-spy-red',database:{host:'127.0.0.1',port:19170,rules:readFileSync(process.env.SPY_RULES_PATH||'database.rules.json','utf8')}});
let now=100000,seq=0,n=0;
try{
 await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.database();
 const snapshot=v=>({val:()=>v,exists:()=>v!==null});
 const url=path=>'http://127.0.0.1:19170/'+path+'.json?ns=demo-spy-red';
 const headers={authorization:'Bearer owner'};
 const adapter={ref:path=>({
  get:async()=>snapshot(await (await fetch(url(path),{headers})).json()),
  transaction:async fn=>{for(let i=0;i<20;i++){
    const res=await fetch(url(path),{headers:{...headers,'X-Firebase-ETag':'true'}});
    const prev=await res.json(),next=fn(prev);
    if(next===undefined)return{committed:false,snapshot:snapshot(prev)};
    const write=await fetch(url(path),{method:'PUT',headers:{...headers,'if-match':res.headers.get('etag'),'content-type':'application/json'},body:JSON.stringify(next)});
    if(write.status===412)continue;if(!write.ok)throw Error('emulator '+write.status+' '+await write.text());
    return{committed:true,snapshot:snapshot(await write.json())};
   }throw Error('compare-and-swap retry exhaustion')}
 })};
 const serve=createService(adapter,{clock:()=>now+=1000,makeCode:()=>['XYZ123','XYZ124'][seq++]});
 const run=async(uid,input)=>{let r=await serve(uid,input);n++;return r};
 const created=await run('host',{action:'create',nickname:'Host',difficulty:'normal',category:'daily',mode:'remote'});
 const code=created.code;
 const send=(u,action,extra={})=>run(u,{action,code,...extra});
 for(const [u,nick] of [['guest','Guest'],['third','Third']])await send(u,'join',{nickname:nick});
 await assert.rejects(send('outsider','view'));n++;
 const active=await send('host','start',{round:0});const round=active.room.round;
 assert.equal(round,1);
 const roles=await Promise.all(['host','guest','third'].map(u=>send(u,'view')));
 const spy=['host','guest','third'][roles.findIndex(x=>x.room.privateRole.role==='spy')];
 const citizens=['host','guest','third'].filter(u=>u!==spy);
 assert.equal(roles.find(x=>x.room.privateRole.role==='spy').room.privateRole.word,undefined);
 await assert.rejects(send('outsider','join',{nickname:'Late'}));n++;
 await send(citizens[0],'question',{round,target:spy,text:'Question'});
 await send(spy,'answer',{round,id:'q0',answer:'Answer'});
 await send('host','voting',{round});
 for(const u of citizens)await send(u,'vote',{round,target:spy});
 await send(spy,'vote',{round,target:citizens[0]});
 await assert.rejects(send(citizens[0],'guess',{round,guess:'Fake'}));n++;
 const final=await send(spy,'guess',{round,guess:'wrong'});
 assert.equal(final.room.result.type,'citizen');
 assert.ok(final.room.result.secret);
 const user=env.authenticatedContext('host').database();
 await assertFails(get(ref(user,'spySecureV2/'+code)));n++;
 await assertFails(set(ref(user,'spySecureV2/'+code+'/secret'),'forged'));n++;
 await send('guest','view');
 await send('guest','leave',{round});
 assert.equal((await send('host','view')).room.players.guest,undefined);
 });
 console.log('Spy service/RTDB emulator PASS',n);
}finally{await env.cleanup()}
