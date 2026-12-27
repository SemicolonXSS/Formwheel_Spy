'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/app.js'),'utf8');
test('missing site key fails closed without Firebase Auth, Functions or RTDB access',async()=>{
 const calls=[],elements=new Map();
 const context={firebase:{initializeApp:()=>calls.push('init'),appCheck:()=>{throw new Error('unexpected app check')}},document:{querySelector:()=>({content:''}),getElementById:id=>elements.get(id)||{value:'',textContent:''}},location:{search:''},alert:v=>calls.push(v),console,URLSearchParams};
 vm.createContext(context);vm.runInContext(source,context);
 await assert.rejects(context.getId(),/온라인 서버 설정/);
 assert.deepEqual(calls,['init']);
});
