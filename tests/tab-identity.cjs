'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/app.js'),'utf8');
test('authenticated session UID and callable are reused; no local random ID or direct RTDB',async()=>{
 let signin=0,persistence=0,submits=[];
 const auth={setPersistence:async()=>persistence++,onAuthStateChanged:fn=>{queueMicrotask(()=>fn(null));return()=>{}},signInAnonymously:async()=>{signin++;return{user:{uid:'actual-auth-uid'}}}};
 const authMethod=()=>auth;authMethod.Auth={Persistence:{SESSION:'session'}};
 const appCheck=()=>({activate(){}});appCheck.ReCaptchaEnterpriseProvider=function(){};
 const context={firebase:{initializeApp(){},auth:authMethod,appCheck,app:()=>({functions:()=>({httpsCallable:()=>async data=>{submits.push(data);return{data:{ok:true}}}})})},document:{querySelector:()=>({content:'key'}),getElementById:()=>null},location:{search:''},console,URLSearchParams};
 vm.createContext(context);vm.runInContext(source,context);
 assert.equal(await context.getId(),'actual-auth-uid');assert.equal(await context.getId(),'actual-auth-uid');
 await context.request('join',{code:'ABC123'});assert.equal(signin,1);assert.equal(persistence,1);assert.equal(submits[0].code,'ABC123');
 assert.equal(source.includes('spyRooms/'),false);
});
