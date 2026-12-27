'use strict';
const {randomInt}=require('node:crypto');
const CONFIG={easy:{questions:4,time:180},normal:{questions:3,time:120},hard:{questions:2,time:90}};
const auth=uid=>{if(typeof uid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||['__proto__','constructor','prototype'].includes(uid))throw Error('authentication required');return uid};
const name=v=>{if(typeof v!=='string'||!v.trim()||v.trim().length>12)throw Error('invalid nickname');return v.trim()};
const text=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max)throw Error('invalid text');return v.trim()};
const host=(r,u)=>{if(r.hostId!==u)throw Error('host required')};
const member=(r,u)=>{if(!Object.hasOwn(r.players,u))throw Error('not a member')};
const required=(ok)=>{if(!ok)throw Error('invalid phase or action')};
function createRoom(uid,input,now){
 auth(uid);required(Object.hasOwn(CONFIG,input.difficulty)&&['remote','offline'].includes(input.mode));
 const p={id:uid,name:name(input.nickname)};
 return {version:2,hostId:uid,phase:'lobby',round:0,difficulty:input.difficulty,mode:input.mode,category:text(input.category,30),players:{[uid]:p},createdAt:now,questions:{},votes:{}};
}
function joinRoom(room,uid,nickname){
 auth(uid);const r=structuredClone(room);
 if(Object.hasOwn(r.players,uid))return r;
 required(r.phase==='lobby'&&Object.keys(r.players).length<20);r.players[uid]={id:uid,name:name(nickname)};return r;
}
function advance(room,uid,action,input,now,wordList,random=randomInt){
 auth(uid);member(room,uid);const r=structuredClone(room),ids=Object.keys(r.players);r.questions??={};r.votes??={};
 const phase=r.phase;
 switch(action){
  case 'start':{
   host(r,uid);required(['lobby','result'].includes(phase)&&ids.length>=3);
   // Trusted server chooses list; clients never supply the secret or role.
   required(Array.isArray(wordList)&&wordList.length>0&&wordList.every(w=>typeof w==='string'&&w.length>0&&w.length<=80));
   r.spyId=ids[random(ids.length)];r.secret=wordList[random(wordList.length)];r.round++;r.phase='question';r.questions={};r.votes={};r.endsAt=now+CONFIG[r.difficulty].time*1000;delete r.result;delete r.caughtPlayer;break;
  }
  case 'question':{
   required(phase==='question'&&r.mode==='remote'&&now<r.endsAt&&input.target!==uid&&Object.hasOwn(r.players,input.target));
   const used=Object.values(r.questions).filter(q=>q.askerId===uid).length;required(used<CONFIG[r.difficulty].questions);
   r.questions['q'+Object.keys(r.questions).length]={askerId:uid,askerName:r.players[uid].name,targetId:input.target,targetName:r.players[input.target].name,text:text(input.text,300),createdAt:now};break;
  }
  case 'answer':{
   required(phase==='question'&&now<r.endsAt&&typeof input.id==='string'&&Object.hasOwn(r.questions,input.id));
   const q=r.questions[input.id];required(q.targetId===uid&&!Object.hasOwn(q,'answer'));q.answer=text(input.answer,300);break;
  }
  case 'voting':host(r,uid);required(phase==='question');r.phase='voting';r.votes={};break;
  case 'vote':{
   required(phase==='voting'&&input.target!==uid&&Object.hasOwn(r.players,input.target)&&!Object.hasOwn(r.votes,uid));
   r.votes[uid]=input.target;
   if(Object.keys(r.votes).length===ids.length){
    const tally=Object.create(null);for(const k of Object.values(r.votes))tally[k]=(tally[k]||0)+1;
    const m=Math.max(...Object.values(tally)),winners=Object.keys(tally).filter(x=>tally[x]===m);
    if(winners.length!==1){r.result={type:'tie'};r.phase='result'}
    else if(winners[0]===r.spyId){r.caughtPlayer=r.spyId;r.phase='guess'}
    else{r.result={type:'spy'};r.phase='result'}
   }
   break;
  }
  case 'guess':{
   required(phase==='guess'&&uid===r.spyId);const guess=text(input.guess,80);r.result={type:guess===r.secret?'spyGuess':'citizen',guess};r.phase='result';break;
  }
  case 'forfeit':host(r,uid);required(phase==='guess');r.result={type:'spy'};r.phase='result';break;
  case 'leave':{
   delete r.players[uid];const remaining=Object.keys(r.players);if(!remaining.length)return null;
   if(r.hostId===uid)r.hostId=remaining[0];
   if(!['lobby','result'].includes(phase)){r.phase='result';r.result={type:'disconnect'};}
   break;
  }
  default:throw Error('unknown action');
 }
 return r;
}
function projectRoom(room,uid){
 auth(uid);member(room,uid);
 const {hostId,phase,round,difficulty,mode,category,players,questions,endsAt,caughtPlayer}=room;
 const out={hostId,phase,round,difficulty,mode,category,players:structuredClone(players),questions:structuredClone(questions||{}),...(endsAt?{endsAt}:{}),...(caughtPlayer?{caughtPlayer}:{}),voted:Object.hasOwn(room.votes||{},uid),voteCount:Object.keys(room.votes||{}).length};
 if(!['lobby','result'].includes(phase))out.privateRole=uid===room.spyId?{role:'spy'}:{role:'citizen',word:room.secret};
 // Results reveal secrets only at end, never while playing.
 if(phase==='result'){out.result={...room.result};if(room.result?.type!=='disconnect')Object.assign(out.result,{secret:room.secret,spyName:room.players[room.spyId]?.name||''})}
 return out;
}
module.exports={createRoom,joinRoom,advance,projectRoom};
