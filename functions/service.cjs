'use strict';
const {randomInt}=require('node:crypto');
const core=require('./core.cjs'),categories=require('./words.cjs');
const words=category=>category==='all'?[...new Set(Object.values(categories).flat())]:Object.hasOwn(categories,category)?categories[category]:undefined;
const codePattern=/^[A-Z0-9]{6}$/;
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function randomCode(){return Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')}
function createService(db,{clock=Date.now,makeCode=randomCode}={}){
 return async function run(uid,input){
  if(typeof uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||['__proto__','constructor','prototype'].includes(uid))throw Error('authentication required');
  if((await db.ref('formwheelV2/bans/'+uid).get()).exists())throw Error('account restricted');
  const action=input?.action,now=clock();
  {
   const bucket=action==='view'?'view':'command';
   const rate=await db.ref('spySecureRateV2/'+uid+'/'+bucket).transaction(v=>v&&now-v<(action==='view'?1000:500)?undefined:now);
   if(!rate.committed)throw Error('please retry shortly');
  }
  if(action==='create'){
   if(!Array.isArray(words(input.category)))throw Error('invalid category');
   const state=core.createRoom(uid,input,now);
   for(let attempts=0;attempts<5;attempts++){
    const code=makeCode(),result=await db.ref('spySecureV2/'+code).transaction(v=>v===null?state:undefined);
    if(result.committed)return{code,room:core.projectRoom(result.snapshot.val(),uid)};
   }
   throw Error('could not allocate room');
  }
  if(!codePattern.test(input?.code||''))throw Error('invalid code');
  const code=input.code,ref=db.ref('spySecureV2/'+code);
  if(action==='view'){
   const state=(await ref.get()).val();if(!state||now-state.createdAt>86400000)throw Error('room not found or expired');
   return{code,room:core.projectRoom(state,uid)};
  }
  await ref.get();
  const result=await ref.transaction(state=>{
   if(!state)return null;
   if(now-state.createdAt>86400000)throw Error('room expired');
   if(action==='join')return core.joinRoom(state,uid,input.nickname);
   if(action!=='leave'&&input.round!==state.round)throw Error('round changed');
   return core.advance(state,uid,action,input,now,words(state.category));
  });
  if(!result.committed||(!result.snapshot.exists()&&action!=='leave'))throw Error('room changed or not found');
  return action==='leave'?{code,left:true}:{code,room:core.projectRoom(result.snapshot.val(),uid)};
 };
}
module.exports={createService};
