/* Local party mode. No authentication, database, network, storage or shared secret transmission. */
(function(root){
'use strict';
const words=['도서관','수영장','영화관','기차역','박물관','빵집','공원','학교','동물원','카페','미술관','시장'];
const seconds={easy:180,normal:120,hard:90};
const mod=(n)=>Math.floor(Math.random()*n);
function create(raw,difficulty='normal',pick=mod){
 const names=raw.split(/\r?\n/).map(v=>v.trim()).filter(Boolean);
 if(names.length<3||names.length>10||new Set(names).size!==names.length||names.some(v=>v.length>20))throw Error('서로 다른 3~10명의 이름을 20자 이하로 입력하세요.');
 if(!Object.hasOwn(seconds,difficulty))throw Error('올바른 난이도를 선택하세요.');
 return {names,spy:pick(names.length),word:words[pick(words.length)],phase:'role',i:0,revealed:false,votes:[],difficulty,result:null};
}
function nextRole(s){if(s.phase!=='role'||!s.revealed)return s;s.revealed=false;s.i++;if(s.i===s.names.length){s.phase='discussion';s.i=0}return s}
function reveal(s){if(s.phase==='role')s.revealed=true;return s}
function roleText(s){return s.phase==='role'&&s.revealed?(s.i===s.spy?'당신은 Spy입니다. 장소를 추리하세요.':'시민 · 장소: '+s.word):''}
function beginVoting(s){if(s.phase==='discussion'){s.phase='vote';s.i=0;s.revealed=false}return s}
function vote(s,target){
 if(s.phase!=='vote'||!s.revealed||!Number.isInteger(target)||target<0||target>=s.names.length||target===s.i||s.votes.length!==s.i)return false;
 s.votes.push(target);s.revealed=false;s.i++;
 if(s.i===s.names.length){const counts=s.names.map((_,i)=>s.votes.filter(v=>v===i).length),max=Math.max(...counts),leaders=counts.map((v,i)=>v===max?i:-1).filter(i=>i!==-1);s.phase=leaders.length===1&&leaders[0]===s.spy?'guess':'result';s.result=s.phase==='guess'?null:leaders.length>1?'tie':'spy';s.i=0}
 return true;
}
function guess(s,text){if(s.phase!=='guess')return false;const value=String(text||'').trim().normalize('NFKC').toLowerCase().replace(/\s+/g,'');const word=s.word.normalize('NFKC').toLowerCase().replace(/\s+/g,'');s.result=value&&value===word?'spyGuess':'citizen';s.phase='result';s.revealed=false;return true}
function showVote(s){if(s.phase==='vote')s.revealed=true;return s}
function init(doc){
 const $=id=>doc.getElementById(id);let s=null,timer=null,deadline=0;const clear=()=>{clearInterval(timer);timer=null};
 function render(){
  const active=!!s;$('localRound').hidden=!active;$('localStart').disabled=active;$('localNames').disabled=active;$('localDifficulty').disabled=active;
  if(!s)return;
  for(const id of ['localRole','localReveal','localNext','localDiscussion','localVote','localVoteReveal','localGuessPanel','localResult','localReplay'])$(id).hidden=true;
  $('localRole').textContent='';$('localGuess').value='';$('localVote').replaceChildren();$('localResult').textContent='';
  if(s.phase==='role'){$('localTurn').textContent=s.names[s.i]+'님만 화면을 보세요';$('localRole').textContent=roleText(s);$('localRole').hidden=!s.revealed;$('localReveal').hidden=s.revealed;$('localNext').hidden=!s.revealed}
  if(s.phase==='discussion'){$('localTurn').textContent='함께 질문하고 토론하세요';$('localDiscussion').hidden=false}
  if(s.phase==='vote'){$('localTurn').textContent=s.names[s.i]+'님만 투표하세요';$('localVoteReveal').hidden=s.revealed;$('localVote').hidden=!s.revealed;if(s.revealed)s.names.forEach((name,i)=>{if(i===s.i)return;const b=doc.createElement('button');b.type='button';b.className='btn secondary';b.textContent=name;b.onclick=()=>{if(vote(s,i))render()};$('localVote').append(b)})}
  if(s.phase==='guess'){$('localTurn').textContent=s.names[s.spy]+'님, 제시어를 맞힐 마지막 기회!';$('localGuessPanel').hidden=false}
  if(s.phase==='result'){$('localTurn').textContent='라운드 종료';$('localResult').hidden=false;$('localReplay').hidden=false;$('localResult').textContent=({tie:'동률! Spy 승리!',spy:'Spy 승리!',spyGuess:'Spy 역전승!',citizen:'시민 승리!'})[s.result]+' · Spy: '+s.names[s.spy]+' · 장소: '+s.word}
 }
 function start(){clear();try{s=create($('localNames').value,$('localDifficulty').value);$('localStatus').textContent='역할을 배정했습니다.';render()}catch(e){$('localStatus').textContent=e.message}}
 function tick(){const n=Math.max(0,Math.ceil((deadline-Date.now())/1000));$('localTimer').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0');if(n===0){clear();beginVoting(s);render()}}
 $('localStart').onclick=start;$('localReplay').onclick=start;$('localReveal').onclick=()=>{reveal(s);render()};
 $('localNext').onclick=()=>{nextRole(s);render();if(s.phase==='discussion'){deadline=Date.now()+seconds[s.difficulty]*1000;tick();timer=setInterval(tick,250)}};
 $('localVoteStart').onclick=()=>{clear();beginVoting(s);render()};
 $('localVoteReveal').onclick=()=>{showVote(s);render()};
 $('localGuessSubmit').onclick=()=>{const value=$('localGuess').value;if(value.trim()){guess(s,value);render()}else $('localStatus').textContent='제시어를 입력하세요.'};
 $('localGuessForfeit').onclick=()=>{guess(s,'');render()};
 $('localReset').onclick=()=>{clear();s=null;$('localRole').textContent='';$('localResult').textContent='';$('localVote').replaceChildren();$('localGuess').value='';$('localStatus').textContent='라운드 종료';render()};
}
const api={create,nextRole,reveal,roleText,beginVoting,vote,guess,showVote,init};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else if(root?.document)init(root.document);
})(typeof globalThis!=='undefined'?globalThis:this);
