'use strict';
const t=require('node:test'),a=require('node:assert/strict');const {createRoom,joinRoom,advance,projectRoom}=require('../functions/core.cjs');
const words=['학교','병원'];
const init=()=>joinRoom(joinRoom(createRoom('h',{nickname:'Host',difficulty:'normal',category:'daily',mode:'remote'},10),'s','Guest'),'c','Citizen');
const act=(r,u,x,v={},n=100)=>advance(r,u,x,v,n,words,k=>k===3?1:0);
t('only host can start; secret and role excluded for spy, host sees own role only',()=>{
 let r=init();a.throws(()=>act(r,'s','start'));a.throws(()=>act(r,'outside','start'));r=act(r,'h','start');
 a.deepEqual(projectRoom(r,'s').privateRole,{role:'spy'});a.ok(!('secret' in projectRoom(r,'s')));a.ok(!('spyId' in projectRoom(r,'h')));a.ok(!('roles' in projectRoom(r,'h')));a.equal(projectRoom(r,'h').privateRole.word,'학교');a.throws(()=>projectRoom(r,'outer'));
});
t('wrong actor and expired question denied; immutable answers',()=>{
 let r=act(init(),'h','start');a.throws(()=>act(r,'h','question',{target:'h',text:'q'}));a.throws(()=>act(r,'h','question',{target:'s',text:'q'},999999));r=act(r,'h','question',{target:'s',text:'q'});a.throws(()=>act(r,'c','answer',{id:'q0',answer:'a'}));r=act(r,'s','answer',{id:'q0',answer:'a'});a.throws(()=>act(r,'s','answer',{id:'q0',answer:'b'}));
});
t('votes immutable and hidden; only caught spy guesses; reveal after result',()=>{
 let r=act(init(),'h','start');a.throws(()=>act(r,'s','voting'));r=act(r,'h','voting');r=act(r,'h','vote',{target:'s'});a.throws(()=>act(r,'h','vote',{target:'c'}));a.ok(!('votes' in projectRoom(r,'s')));r=act(r,'c','vote',{target:'s'});r=act(r,'s','vote',{target:'c'});a.equal(r.phase,'guess');a.throws(()=>act(r,'c','guess',{guess:'학교'}));a.ok(!('secret' in projectRoom(r,'s')));r=act(r,'s','guess',{guess:'학교'});a.equal(projectRoom(r,'s').result.type,'spyGuess');a.equal(projectRoom(r,'s').result.secret,'학교');
});
t('joining active rooms, impersonation, and client forged phase denied',()=>{
 let r=act(init(),'h','start');a.throws(()=>joinRoom(r,'new','New'));a.throws(()=>act(r,'h','update',{phase:'result'}));a.throws(()=>createRoom('',{nickname:'A',difficulty:'normal',mode:'remote',category:'daily'},0));
});
t('leave terminates active round without exposing secret and transfers host',()=>{
 let r=act(init(),'h','start');r=act(r,'h','leave');a.notEqual(r.hostId,'h');a.equal(projectRoom(r,'s').result.type,'disconnect');a.ok(!('secret' in projectRoom(r,'s').result));
});
