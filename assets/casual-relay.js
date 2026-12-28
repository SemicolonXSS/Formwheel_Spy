/* Private per-player projections; trusted friend-host relay, NOT an authoritative competitive server. */
(function(root){'use strict';
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789', codePattern=/^[A-Z0-9]{6}$/;
const map=state=>Object.fromEntries(Object.keys(state.players).map(uid=>[uid,SpyCore.projectRoom(state,uid)]));
const clean=value=>JSON.parse(JSON.stringify(value));
const list=category=>category==='all'?[...new Set(Object.values(SpyWords).flat())]:SpyWords[category];
function process(rootState,uid,req,now){
 if(!rootState||!req||rootState.inbox?.[uid]?.id!==req.id)return undefined;
 const room=clean(rootState);room.acks??={};room.inbox??={};
 let error='';
 try{
  if(now>=room.expiresAt)throw Error('방 이용 시간이 끝났습니다.');
  if(req.action==='join')room.state=SpyCore.joinRoom(room.state,uid,req.nickname);
  else{
   if(req.round!==room.state.round)throw Error('라운드가 변경되었습니다.');
   if(req.action==='leave'&&uid===room.owner)throw Error('방장은 방을 종료해야 합니다.');
   room.state=SpyCore.advance(room.state,uid,req.action,{...req,id:req.questionId},now,list(room.state.category));
  }
  room.views=map(room.state);
 }catch(e){error='요청을 처리할 수 없어요. 단계와 참가 상태를 확인해 주세요.';}
 delete room.inbox[uid];room.acks[uid]={id:req.id,ok:!error,...(error?{error}:{})};
 return room;
}
function create(db,uid,{clock=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms)),timeout=12000}={}){
 let hostRef=null,hostListener=null,working=false,again=false;
 const ref=code=>{if(!codePattern.test(code||''))throw Error('올바른 6자리 방 코드를 입력해 주세요.');return db.ref('spyCasualV3/'+code);};
 const stop=()=>{if(hostRef&&hostListener)hostRef.child('inbox').off('value',hostListener);hostRef=null;hostListener=null;};
 async function drain(){
  if(working){again=true;return;}working=true;
  try{do{again=false;const current=hostRef;if(!current)break;const snapshot=await current.get();for(const [who,req] of Object.entries(snapshot.val()?.inbox||{})){
    if(current!==hostRef)break;
    await current.transaction(value=>process(value,who,req,clock()),undefined,false);
  }}while(again&&hostRef);}catch(error){console.warn('Spy host relay paused',error.message);}finally{working=false;}
 }
 function host(code){const r=ref(code);if(hostRef?.key===r.key)return;stop();hostRef=r;hostListener=()=>{void drain()};r.child('inbox').on('value',hostListener,()=>stop());}
 async function view(code){const room=(await ref(code).child('views/'+uid).get()).val();if(!room)throw Error('방이 종료되었거나 참가하지 않았습니다.');if(room.hostId===uid)host(code);return{code,room};}
 async function request(action,input={}){
  if(action==='create'){
   if(!Array.isArray(list(input.category)))throw Error('장소 범위를 확인해 주세요.');
   const now=clock(),state=SpyCore.createRoom(uid,input,now);
   for(let attempt=0;attempt<5;attempt++){
    const code=Array.from({length:6},()=>alphabet[SpyCore.randomInt(alphabet.length)]).join('');
    try{await ref(code).set({owner:uid,expiresAt:now+4*3600000,state,views:map(state)});host(code);return view(code);}catch(e){if(attempt===4)throw e;}
   }
  }
  const code=input.code,r=ref(code);
  if(action==='view')return view(code);
  if(action==='leave'&&hostRef?.key===r.key){await r.remove();stop();return{code,left:true};}
  if(action==='join'){try{return await view(code)}catch{/* New guest submits join request. */}}
  const id=crypto.randomUUID(),req={id,action,round:Number.isInteger(input.round)?input.round:0};
  for(const field of ['nickname','target','text','answer','guess'])if(typeof input[field]==='string')req[field]=input[field];
  if(action==='answer')req.questionId=input.id;
  // The question ID is distinct from the request ID.
  const inbox=r.child('inbox/'+uid);await inbox.set(req);
  if(hostRef?.key===r.key)void drain();
  const start=clock();
  while(clock()-start<timeout){
   const ack=(await r.child('acks/'+uid).get()).val();
   if(ack?.id===id){if(!ack.ok)throw Error(ack.error||'요청 실패');return action==='leave'?{code,left:true}:view(code);}
   await sleep(300);
  }
  throw Error('방장이 응답하지 않아요. 방장에게 게임 화면을 열어 달라고 해주세요.');
 }
 return{request,stop};
}
root.SpyCasual={create,process};
})(globalThis);
