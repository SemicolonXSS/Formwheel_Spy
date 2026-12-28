'use strict';
const assert=require('node:assert/strict');
const game=require('../assets/local-party.js');
let n=0;
const eq=(a,b)=>{assert.equal(a,b);n++};
const ok=x=>{assert.ok(x);n++};
for(const bad of ['A\nB','A\nB\nA','A\nB\n'+('x'.repeat(21))])assert.throws(()=>game.create(bad));
function roleFlow(){
 const s=game.create('A\nB\nC','normal',()=>0);
 eq(game.roleText(s),'');game.nextRole(s);eq(s.i,0);
 game.reveal(s);ok(game.roleText(s).includes('Spy'));game.nextRole(s);eq(game.roleText(s),'');
 game.reveal(s);ok(game.roleText(s).includes('도서관'));game.nextRole(s);
 game.reveal(s);game.nextRole(s);eq(s.phase,'discussion');eq(game.roleText(s),'');return s;
}
function ballots(s,targets){game.beginVoting(s);eq(s.phase,'vote');for(let i=0;i<targets.length;i++){eq(game.vote(s,targets[i]),false);game.showVote(s);eq(game.vote(s,i),false);eq(game.vote(s,targets[i]),true)}}
let s=roleFlow();ballots(s,[1,0,0]);eq(s.phase,'guess');eq(s.result,null);eq(game.guess(s,'도 서 관'),true);eq(s.result,'spyGuess');eq(s.phase,'result');eq(game.guess(s,'도서관'),false);
s=roleFlow();ballots(s,[1,0,0]);game.guess(s,'wrong');eq(s.result,'citizen');
s=roleFlow();ballots(s,[1,2,0]);eq(s.result,'tie');eq(s.phase,'result');
s=roleFlow();ballots(s,[1,2,1]);eq(s.result,'spy');
console.log('PASS '+n+' assertions for offline role handoff, private ballots, tie, guess and repeat rounds');
