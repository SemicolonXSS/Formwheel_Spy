'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const {createMockUserToken}=require('@firebase/util');
const vmCtx=vm.createContext({crypto:webcrypto,structuredClone,console,setTimeout,clearTimeout});
for(const p of ['assets/casual-core.js','assets/casual-relay.js'])vm.runInContext(fs.readFileSync(p,'utf8'),vmCtx);
let n=0;const check=(name,condition)=>{assert.ok(condition,name);console.log('PASS',++n,name)};
// Use the actual emulator with unsigned emulator-only user tokens and ETag CAS.
// The transport adapter is intentionally separate from production SDK WebSockets.
function wrap(uid){const token=createMockUserToken({sub:uid,user_id:uid},'demo-spy-casual');const snapshot=v=>({val:()=>v,exists:()=>v!==null});function w(path){let timer=null;const url='http://127.0.0.1:19190/'+path+'.json?ns=demo-spy-casual&auth='+encodeURIComponent(token);const call=async(method='GET',value,headers={})=>{const r=await fetch(url,{method,headers:{...(method==='PUT'?{'Content-Type':'application/json'}:{}),...headers},...(method==='PUT'?{body:JSON.stringify(value)}:{})});if(!r.ok&&r.status!==412)throw Error('HTTP '+r.status+' '+await r.text());return r;};return{key:path.split('/').at(-1),child:p=>w(path+'/'+p),get:async()=>snapshot(await (await call()).json()),set:async v=>call('PUT',v),remove:async()=>call('PUT',null),transaction:async f=>{for(let i=0;i<20;i++){const res=await call('GET',undefined,{'X-Firebase-ETag':'true'}),before=await res.json(),after=f(before);if(after===undefined)return{committed:false};const r=await call('PUT',after,{'If-Match':res.headers.get('etag')});if(r.status===412)continue;return{committed:true};}throw Error('CAS retry failed');},on:(_,fn,err)=>{let prior;const tick=async()=>{try{const x=await call(),s=await x.text();if(s!==prior){prior=s;fn(snapshot(JSON.parse(s)));}}catch(e){if(err)err(e)}};timer=setInterval(tick,100);tick();},off:()=>clearInterval(timer)};}return{ref:p=>w(p)};}
(async()=>{const env=await initializeTestEnvironment({projectId:'demo-spy-casual',database:{host:'127.0.0.1',port:19190,rules:fs.readFileSync(process.env.SPY_RULES_PATH,'utf8')}});
const ids=['hostTest','guestOne','guestTwo','outsider'],dbs=ids.map(wrap),relays=dbs.map((db,i)=>vmCtx.SpyCasual.create(db,ids[i],{timeout:6000}));
try{
 const [h,a,b]=relays;let r=await h.request('create',{nickname:'Host',difficulty:'normal',category:'daily',mode:'remote'});const code=r.code,path='spyCasualV3/'+code;
 check('host creates with existing six-character room',/^[A-Z0-9]{6}$/.test(code)&&r.room.hostId===ids[0]);
 const get=(i,p)=>dbs[i].ref(p).get();const set=(i,p,v)=>dbs[i].ref(p).set(v);
 await assertFails(get(1,path));check('guest cannot read root',true);
 await assertFails(get(3,path+'/state'));check('outsider cannot see state',true);
 await assertFails(get(1,'spyCasualV3'));check('no room enumeration',true);
 await assertFails(set(3,path+'/owner',ids[3]));check('outsider cannot replace host',true);
 await assertFails(set(1,path+'/views/'+ids[0],{privateRole:{role:'spy'}}));check('guest cannot forge roles',true);
 await a.request('join',{code,nickname:'A'});await b.request('join',{code,nickname:'B'});check('two guests join',Object.keys((await h.request('view',{code})).room.players).length===3);
 r=await h.request('start',{code,round:0});check('automatic role assignment',r.room.phase==='question');
 const v=await Promise.all(relays.slice(0,3).map(x=>x.request('view',{code})));let i=v.findIndex(x=>x.room.privateRole.role==='spy');check('exactly one spy',v.filter(x=>x.room.privateRole.role==='spy').length===1);check('spy receives no word',!v[i].room.privateRole.word);check('citizens receive identical word',new Set(v.filter(x=>x.room.privateRole.role==='citizen').map(x=>x.room.privateRole.word)).size===1);
 await assertFails(get(1,path+'/views/'+ids[2]));check('guest cannot read other view',true);
 await assertFails(get(3,path+'/views/'+ids[0]));check('outsider cannot read host view',true);
 await assertFails(get(1,path+'/state'));check('guest cannot read secret state',true);
 await a.request('question',{code,round:1,target:ids[2],text:'질문'});await b.request('answer',{code,round:1,id:'q0',answer:'답변'});check('question and answer delivered',(await h.request('view',{code})).room.questions.q0.answer==='답변');
 await h.request('voting',{code,round:1});check('voting phase', (await a.request('view',{code})).room.phase==='voting');
 for(let j=0;j<3;j++)await relays[j].request('vote',{code,round:1,target:ids[j===i?(i+1)%3:i]});
 check('spy caught', (await h.request('view',{code})).room.phase==='guess');
 await relays[i].request('guess',{code,round:1,guess:'틀림'});check('final result',(await a.request('view',{code})).room.result.type==='citizen');
 h.stop();const rehost=vmCtx.SpyCasual.create(dbs[0],ids[0],{timeout:6000});await rehost.request('view',{code});await rehost.request('start',{code,round:1});check('host reload and new round',(await b.request('view',{code})).room.round===2);await rehost.request('leave',{code,round:2});check('host closes room',!(await get(1,path+'/views/'+ids[1])).exists());rehost.stop();
 }finally{relays.forEach(x=>x.stop());await env.cleanup();}console.log('TOTAL',n);
})().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)});
