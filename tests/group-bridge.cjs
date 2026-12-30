'use strict';
const {strict:assert}=require('node:assert'),{test}=require('node:test'),path=require('node:path');
const vm=require('node:vm');const fs=require('node:fs');const {webcrypto}=require('node:crypto');
const root={};const listeners=new Map();
const val=path=>path.split('/').filter(Boolean).reduce((o,k)=>o?.[k],root);
function assign(path,data){
 const keys=path.split('/').filter(Boolean),last=keys.pop();let o=root;for(const k of keys)o=o[k]??={};if(data===null)delete o[last];else o[last]=structuredClone(data);
 for(const [p,arr] of listeners)if(p===path||path.startsWith(p+'/')||p.startsWith(path+'/'))for(const cb of [...arr])queueMicrotask(()=>cb(snapshot(val(p))));
}
const snapshot=data=>({val:()=>data==null?null:structuredClone(data)});
class Ref{
 constructor(path){this.path=path;this.key=path.split('/').at(-1)}
 child(s){return new Ref(this.path+'/'+s)}
 async get(){return snapshot(val(this.path))}
 async set(data){assign(this.path,data)}
 async remove(){assign(this.path,null)}
 on(event,cb){if(!listeners.has(this.path))listeners.set(this.path,new Set());listeners.get(this.path).add(cb);queueMicrotask(()=>cb(snapshot(val(this.path))))}
 off(event,cb){listeners.get(this.path)?.delete(cb)}
 async transaction(fn){const data=fn(val(this.path)==null?null:structuredClone(val(this.path)));if(data!==undefined)assign(this.path,data);return {committed:data!==undefined,snapshot:snapshot(val(this.path))}}
}
const db={ref:path=>new Ref(path)};
const sources=['casual-core.js','casual-relay.js','casual-app.js'].map(f=>fs.readFileSync(path.join(__dirname,'../assets',f),'utf8'));
let testCount=0;
function check(label,fn){fn();testCount++;console.log('PASS',label)}
function makeClient({search,uid,directUid,defaultName}) {
 const stat={persist:[],signins:[],alerts:[]};const fields=new Map();
 const loc=new URL('https://semicolonxss.github.io/Formwheel_Spy/'+search);
 const location={get href(){return loc.href},get search(){return loc.search},get origin(){return loc.origin},get pathname(){return loc.pathname}};
 function field(id){if(!fields.has(id))fields.set(id,{value:({difficulty:'normal',category:'all',gameMode:'remote',hostName:defaultName||'',joinName:defaultName||''})[id]||'',classList:{toggle(){},add(){},remove(){}},textContent:'',innerHTML:'',setAttribute(){},disabled:false,hidden:false});return fields.get(id)}
 const mkAuth=(name,existing,loginUid)=>({setPersistence:async v=>stat.persist.push([name,v]),onAuthStateChanged(cb){queueMicrotask(()=>cb(existing?{uid:existing}:null));return ()=>{}},signInAnonymously:async()=>{stat.signins.push(name);return{user:{uid:loginUid}}}});
 const apps=[],factory=(name)=>({name,auth:()=>name==='[DEFAULT]'?mkAuth(name,uid,'unexpected'):mkAuth(name,null,directUid),database:()=>db});
 const fb={apps,initializeApp(config,name='[DEFAULT]'){const a=factory(name);apps.push(a);return a},app:()=>apps.find(a=>a.name==='[DEFAULT]'),auth:{Auth:{Persistence:{SESSION:'SESSION'}}}};
 const ctx={console,URLSearchParams,location,history:{replaceState(a,b,u){const next=new URL(u,loc);loc.href=next.href}},document:{getElementById:field},firebase:fb,structuredClone,crypto:webcrypto,Date,setTimeout,clearTimeout,setInterval:()=>1,clearInterval:()=>{},alert:m=>stat.alerts.push(String(m)),navigator:{clipboard:{writeText:async()=>{}}}};
 ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
 for(let i=0;i<sources.length;i++)vm.runInContext(sources[i],ctx,{filename:['core','relay','app'][i]});
 return {ctx,stat,fields,location,field,bridge:ctx.FormwheelSpyGroup,run:code=>vm.runInContext(code,ctx)};
}
const pause=()=>new Promise(r=>setImmediate(r));
test('FORM GROUP native Spy room bridge with isolated fake RTDB transport',async()=>{
 const host=makeClient({search:'?fwGroupGuest=code&fwGroupSide=host&fwGroupAuto=1&fwGroupStart=example&fwGroupRoom=&utm_source=chatgpt',uid:'groupHost'});
 await pause();check('group host bridge ready',()=>assert.equal(host.bridge.ready(),true));
 const code=await host.bridge.createRoom();
 check('native group room code generated',()=>assert.match(code,/^[A-HJ-NP-Z2-9]{6}$/));
 check('group owner and host identity match default Firebase UID',()=>{const r=val('spyCasualV3/'+code);assert.equal(r.owner,'groupHost');assert.equal(r.state.hostId,'groupHost');assert.equal(r.state.phase,'lobby')});
 check('group default auth persistence remains untouched',()=>{assert.deepEqual(host.stat.persist,[]);assert.deepEqual(host.stat.signins,[])});
 check('native room URL preserves group params and share format',()=>{assert.equal(host.location.search.startsWith('?='+code+'&'),true);const p=new URLSearchParams(host.location.search);assert.equal(p.get('fwGroupGuest'),'code');assert.equal(p.get('fwGroupSide'),'host');assert.equal(p.get('fwGroupStart'),'example');assert.equal(p.get('utm_source'),'chatgpt');assert.equal(host.run('roomLink()'),'https://semicolonxss.github.io/Formwheel_Spy/?='+code)});
 const guest=makeClient({search:'?fwGroupGuest=code&fwGroupSide=guest&fwGroupAuto=1&fwGroupRoom='+code,uid:'groupGuest'});
 await pause();await guest.bridge.joinRoom(code);check('group guest joins same native room via real relay',()=>{assert.equal(guest.bridge.getRoomCode(),code);const r=val('spyCasualV3/'+code);assert.deepEqual(Object.keys(r.state.players).sort(),['groupGuest','groupHost']);assert.equal(r.state.players.groupGuest.name,'그룹 조원');assert.equal(r.state.players.groupHost.name,'그룹 방장');assert.deepEqual(guest.stat.persist,[])});
 await host.run('startGame()');check('native minimum three players still enforced',()=>{assert.equal(val('spyCasualV3/'+code).state.phase,'lobby');assert.equal(host.stat.alerts.length,1)});
 const third=makeClient({search:'?='+code,directUid:'directGuest',defaultName:'친구'});
 await pause();await third.run('joinRoom()');
 check('independent native code join retains isolated SESSION auth',()=>{assert.equal(third.bridge,undefined);assert.deepEqual(third.stat.persist,[['spy-casual-v3','SESSION']]);assert.deepEqual(third.stat.signins,['spy-casual-v3']);assert.equal(third.location.search,'?='+code);assert.equal(val('spyCasualV3/'+code).state.players.directGuest.name,'친구')});
 await host.run('startGame()');
 check('three native players can begin actual remote game',()=>{const r=val('spyCasualV3/'+code);assert.equal(r.state.phase,'question');assert.equal(Object.keys(r.state.players).length,3);assert.equal(Object.values(r.views).filter(v=>v.privateRole?.role==='spy').length,1);assert.equal(Object.values(r.views).filter(v=>v.privateRole?.role==='citizen').length,2)});
 host.run('relay.stop()');
 const reloaded=makeClient({search:host.location.search,uid:'groupHost'});await pause();await pause();
 check('group host can restore same native room after reload',()=>{assert.equal(reloaded.bridge.ready(),true);assert.equal(reloaded.bridge.getRoomCode(),code);assert.equal(reloaded.location.search.includes('fwGroupStart=example'),true)});
 await guest.run("request('view').then(accept)");
 await guest.bridge.leaveRoom();
 check('native guest leave removes only own player and retains group context',()=>{assert.equal(guest.bridge.getRoomCode(),null);assert.equal(new URLSearchParams(guest.location.search).get('fwGroupSide'),'guest');assert.equal('groupGuest' in val('spyCasualV3/'+code).state.players,false)});
 await reloaded.bridge.leaveRoom();
 check('native host leave removes room without changing default auth',()=>{assert.equal(val('spyCasualV3/'+code),undefined);assert.equal(reloaded.bridge.getRoomCode(),null);assert.equal(new URLSearchParams(reloaded.location.search).get('fwGroupSide'),'host');assert.deepEqual(reloaded.stat.persist,[])});
 const stale=makeClient({search:'?fwGroupGuest=code&fwGroupSide=host&fwGroupAuto=1'});await pause();
 await assert.rejects(()=>stale.bridge.createRoom());check('missing group auth is rejected without anonymous fallback',()=>{assert.deepEqual(stale.stat.signins,[]);assert.deepEqual(stale.stat.persist,[]);assert.equal(stale.bridge.getRoomCode(),null)});
 console.log(testCount+'/'+testCount+' tests passed');
});
