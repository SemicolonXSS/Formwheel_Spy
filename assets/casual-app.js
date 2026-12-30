const MAIN_URL="https://semicolonxss.github.io/Formwheel/";
const firebaseConfig={apiKey:"AIzaSyBreTSe1m0-xlbF4aupnU5isRZCihR25IE",authDomain:"formwheel.firebaseapp.com",databaseURL:"https://formwheel-default-rtdb.firebaseio.com",projectId:"formwheel",storageBucket:"formwheel.firebasestorage.app",messagingSenderId:"431583088241",appId:"1:431583088241:web:74e0e34ea1e3e1170c55d0"};
// Direct Spy games keep their isolated SESSION auth. A FORM GROUP launch
// uses its existing default Firebase identity so the group's host UID can
// be checked against the native waiting room's owner.
const groupParams=new URLSearchParams(location.search);
const groupSide=groupParams.get('fwGroupSide'),groupGuest=groupParams.get('fwGroupGuest'),groupHost=groupParams.get('fwGroupHost');
const groupLaunch=['host','guest'].includes(groupSide)&&(groupGuest==='code'||(/^[A-Za-z0-9_-]{1,128}$/.test(groupGuest||'')&&/^[A-Za-z0-9_-]{1,128}$/.test(groupHost||'')));
let spyApp=null;
if(typeof firebase!=='undefined'){
 if(!firebase.apps.some(a=>a.name==='[DEFAULT]'))firebase.initializeApp(firebaseConfig);
 spyApp=groupLaunch?firebase.app():(firebase.apps.find(a=>a.name==='spy-casual-v3')||firebase.initializeApp(firebaseConfig,'spy-casual-v3'));
}
function roomHistory(code=''){
 const previous=new URLSearchParams(location.search),next=new URLSearchParams();
 if(code)next.set('',code);
 if(groupLaunch)for(const key of ['fwGroupGuest','fwGroupHost','fwGroupSide','fwGroupAuto','fwGroupStart','fwGroupRoom']){
  if(previous.has(key))next.set(key,previous.get(key));
 }
 const source=previous.get('utm_source');
 if(source&&(code||groupLaunch))next.set('utm_source',source);
 const query=next.toString();history.replaceState({},'',location.pathname+(query?'?'+query:''));
}
const CONFIG={easy:{questions:4,time:180},normal:{questions:3,time:120},hard:{questions:2,time:90}};
let roomCode="",myId="",myName="",isHost=false,roomData=null,localRole="",localSecret="",selectedVote="",timerHandle=null,joined=false;
const getParam=()=>{let s=location.search;if(s.startsWith("?="))return s.slice(2,8).toUpperCase();return new URLSearchParams(s).get("code")?.toUpperCase()||""};
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
function goHome(){location.href=MAIN_URL}
function show(id){["home","lobby","game"].forEach(x=>document.getElementById(x).classList.toggle("hidden",x!==id))}
function setStatus(t){document.getElementById("connStatus").textContent=t;const g=document.getElementById("gameConnStatus");if(g)g.textContent=t}
let authPromise,relay,serverOffset=0,pollTimer,pollBusy=false,actionBusy=false,generation=0;
async function getId(){
 if(!authPromise)authPromise=(async()=>{
 if(!groupLaunch)await spyApp.auth().setPersistence(firebase.auth.Auth.Persistence.SESSION);
 const credential=await new Promise((resolve,reject)=>{let off=spyApp.auth().onAuthStateChanged(user=>{off();resolve(user)},reject)});
 if(groupLaunch&&!credential)throw Error('그룹에서 사용한 계정으로 다시 연결해 주세요.');
 myId=(credential||(await spyApp.auth().signInAnonymously()).user).uid;
 const db=spyApp.database();db.ref('.info/serverTimeOffset').on('value',snap=>{serverOffset=Number(snap.val())||0});
 relay=SpyCasual.create(db,myId,{clock:()=>Date.now()+serverOffset});
 return myId;
 })().catch(e=>{authPromise=null;throw e});
 return authPromise;
}
async function request(action,extra={}){
 await getId();
 return relay.request(action,{code:roomCode,round:roomData?.round,...extra});
}
function accept(data){
 if(!data?.room)return;
 if(joined&&data.code===roomCode&&JSON.stringify(data.room)===JSON.stringify(roomData)){setStatus('친선 방 연결됨');return;}
 // Never carry a vote selection into another room or round. A departed
 // candidate must also disappear from the pending (not submitted) choice.
 if(data.code!==roomCode||data.room.round!==roomData?.round||!data.room.players?.[selectedVote])selectedVote='';
 roomCode=data.code;roomData=data.room;myName=roomData.players[myId]?.name||'';
 isHost=roomData.hostId===myId;joined=true;
 roomHistory(roomCode);renderPlayers();updateSettings();applyRoomState();setStatus('친선 방 연결됨');
}
async function perform(action,extra={}){
 if(actionBusy)return false;actionBusy=true;++generation;
 try{const data=await request(action,extra);if(action==='leave')return true;accept(data);return true}
 catch(error){setStatus('온라인 연결 또는 방 권한을 확인해 주세요.');alert(error.message||'요청에 실패했습니다.');return false}
 finally{actionBusy=false}
}
function attachRoom(){
 clearInterval(pollTimer);++generation;
 pollTimer=setInterval(async()=>{
  if(pollBusy||actionBusy||!joined)return;pollBusy=true;const epoch=generation;
  try{const data=await request('view');if(epoch===generation&&!actionBusy)accept(data)}
  catch{if(epoch===generation)setStatus('서버 연결을 다시 확인 중...')}
  finally{pollBusy=false}
 },2000);
}
function renderPlayers(){let ps=roomData?.players||{};let arr=Object.values(ps);document.getElementById("count").textContent=arr.length;document.getElementById("players").innerHTML=arr.map(p=>`<div class="player">👤 ${esc(p.name)}${p.id===roomData.hostId?" · HOST":""}</div>`).join("")}
function updateSettings(){if(!roomData)return;let c=CONFIG[roomData.difficulty]||CONFIG.normal;let modeText=roomData.mode==="offline"?"👥 오프라인 · 질문 없음":"🌐 원격 · 질문 가능";document.getElementById("settingsView").innerHTML=`${modeText} · 난이도: <b>${roomData.difficulty==="easy"?"쉬움":roomData.difficulty==="hard"?"어려움":"보통"}</b> · ${roomData.mode==="offline"?"질문 없음":`질문 ${c.questions}회`} · ${c.time}초 · 장소 ${esc(roomData.category==="all"?"전체":roomData.category)}`}
function roomLink(){return location.origin+location.pathname+"?="+roomCode}
function copyRoomLink(){navigator.clipboard?.writeText(roomLink()).then(()=>alert("게임 링크를 복사했어요!")).catch(()=>prompt("이 링크를 복사하세요.",roomLink()))}
async function createRoom(){
 const nickname=document.getElementById('hostName').value.trim().slice(0,12);
 if(!nickname)return alert('닉네임을 입력해주세요.');
 if(await perform('create',{nickname,difficulty:document.getElementById('difficulty').value,category:document.getElementById('category').value,mode:document.getElementById('gameMode').value}))attachRoom();
}
async function joinRoom(){
 const nickname=document.getElementById('joinName').value.trim().slice(0,12),code=document.getElementById('roomInput').value.trim().toUpperCase();
 if(!nickname||!/^[A-Z0-9]{6}$/.test(code))return alert('닉네임과 6자리 방 코드를 입력해주세요.');
 if(await perform('join',{nickname,code}))attachRoom();
}
async function startGame(){if(isHost)await perform('start')}
function applyRoomState(){
 if(!roomData)return;document.getElementById("roomCode").textContent=roomCode;updateSettings();
 if(roomData.hostId===myId){isHost=true;document.getElementById("hostControls").classList.toggle("hidden",roomData.phase!=="lobby");}else{isHost=false;document.getElementById("hostControls").classList.add("hidden")}
 if(roomData.phase==="lobby"){document.getElementById("guestWait").classList.toggle("hidden",isHost);show("lobby");return}
 if(roomData.phase==="question"||roomData.phase==="voting"||roomData.phase==="guess"||roomData.phase==="result"){show("game");renderGame()}
}
function renderGame(){
 localRole=roomData.privateRole?.role||"";localSecret=roomData.privateRole?.word||"";const box=document.getElementById("roleBox");
 if(!localRole){box.className="role";box.textContent="라운드 종료"}
 else if(localRole==="spy"){box.className="role spy";box.innerHTML='<div class="big">🕵️ SPY</div><div>당신은 Spy입니다.</div><div style="margin-top:14px">제시어를 모르므로 질문과 답변을 보고 추리하세요.</div>'}
 else{box.className="role citizen";box.innerHTML='<div class="big">👤 시민</div><div>당신은 시민입니다.</div><div style="margin-top:14px">제시어는</div><div class="secret">'+esc(localSecret)+'</div>'}
 document.getElementById("roundLabel").textContent=`ROUND ${roomData.round||1}`;
 const remote=roomData.mode!=="offline";
 document.getElementById("questionCard").classList.toggle("hidden",roomData.phase!=="question"||!remote);
 document.getElementById("offlineCard").classList.toggle("hidden",roomData.phase!=="question"||remote);
 document.getElementById("answerCard").classList.add("hidden");
 if(remote){renderQuestionLog();renderTargets();}else{document.getElementById("questionLeft").textContent="—";}
 renderTimer();
 document.getElementById("questionCard").classList.toggle("hidden",roomData.phase!=="question"||!remote);
 document.getElementById("voteCard").classList.toggle("hidden",roomData.phase!=="voting");
 document.getElementById("hostGameControls").classList.toggle("hidden",!(isHost&&["question","guess"].includes(roomData.phase)));document.getElementById("startVoteControl").hidden=roomData.phase!=="question";document.getElementById("forfeitControl").hidden=roomData.phase!=="guess";document.getElementById("replayControl").hidden=!isHost;
 document.getElementById("spyGuessCard").classList.toggle("hidden",!(roomData.phase==="guess"&&localRole==="spy"));
 document.getElementById("resultCard").classList.toggle("hidden",roomData.phase!=="result");
 if(roomData.phase==="voting")buildVotes();if(roomData.phase==="guess"&&roomData.caughtPlayer)document.getElementById("gameNotice").textContent="Spy가 제시어를 맞힐 마지막 기회입니다.";if(roomData.phase==="result")showResult();
}
function renderTimer(){clearInterval(timerHandle);if(!roomData?.endsAt||roomData.phase!=="question"){document.getElementById("timer").textContent=roomData?.phase==="voting"?"투표 중":"--:--";let ot=document.getElementById("offlineTimer");if(ot)ot.textContent=roomData?.phase==="voting"?"투표 중":"--:--";return}const tick=()=>{let n=Math.max(0,Math.ceil((roomData.endsAt-(Date.now()+serverOffset))/1000));let txt=Math.floor(n/60)+":"+String(n%60).padStart(2,"0");document.getElementById("timer").textContent=txt;document.getElementById("timer").classList.toggle("warn",n<=15);let ot=document.getElementById("offlineTimer");if(ot){ot.textContent=txt;ot.classList.toggle("warn",n<=15)}if(n<=0){clearInterval(timerHandle);if(isHost&&roomData.phase==="question"&&!actionBusy)showVoting()}};tick();timerHandle=setInterval(tick,500)}
function renderTargets(){let ps=Object.values(roomData.players||{}).filter(p=>p.id!==myId);const target=document.getElementById("questionTarget"),previous=target.value;target.innerHTML=ps.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join("");if(ps.some(p=>p.id===previous))target.value=previous;}
function renderQuestionLog(){let qs=Object.values(roomData.questions||{});document.getElementById("questionLog").innerHTML=qs.length?qs.map(q=>`<div class="logitem"><b>${esc(q.askerName)}</b> → <b>${esc(q.targetName)}</b><br>${esc(q.text)}${q.answer?`<br>↳ ${esc(q.answer)}`:"<br><span class='small'>답변 대기 중</span>"}</div>`).join(""):"<div class='small'>아직 질문이 없어요.</div>";let limit=CONFIG[roomData.difficulty]?.questions||3;let used=qs.filter(q=>q.askerId===myId).length;document.getElementById("questionLeft").textContent=Math.max(0,limit-used);let pending=qs.filter(q=>q.targetId===myId&&!q.answer);document.getElementById("answerCard").classList.toggle("hidden",roomData.mode==="offline"||roomData.phase!=="question"||pending.length===0);if(pending.length){let q=pending[pending.length-1];document.getElementById("answerPrompt").innerHTML=`<b>${esc(q.askerName)}</b>님의 질문:<br><br>“${esc(q.text)}”`}}
async function submitQuestion(){
 const text=document.getElementById('questionText').value.trim(),target=document.getElementById('questionTarget').value;
 if(text&&target&&await perform('question',{text,target}))document.getElementById('questionText').value='';
}
async function submitAnswer(){
 const pending=Object.entries(roomData.questions||{}).filter(([id,q])=>q.targetId===myId&&!q.answer);
 const answer=document.getElementById('answerText').value.trim();
 if(pending.length&&answer&&await perform('answer',{id:pending.at(-1)[0],answer}))document.getElementById('answerText').value='';
}
function showVoting(){if(isHost)perform('voting')}
function buildVotes(){let ps=Object.values(roomData.players||{}).filter(p=>p.id!==myId);document.getElementById("voteGrid").innerHTML=ps.map(p=>`<button class="vote ${selectedVote===p.id?"selected":""}" onclick="selectVote('${p.id}')">${esc(p.name)}</button>`).join("");document.getElementById("voteBtn").disabled=!selectedVote||roomData.voted;document.getElementById("voteStatus").classList.toggle("hidden",!roomData.voted);document.getElementById("voteStatus").textContent=roomData.voted?"투표가 제출되었습니다. 다른 사람을 기다리는 중...":""}
function selectVote(id){selectedVote=id;buildVotes()}
async function submitVote(){
 if(selectedVote&&!roomData.voted&&await perform('vote',{target:selectedVote})){selectedVote='';buildVotes()}
}
function submitSpyGuess(){const guess=document.getElementById('spyGuess').value.trim();if(guess)perform('guess',{guess})}
function endAsSpyWin(){if(isHost&&roomData.phase==='guess')perform('forfeit')}
function showResult(){let d=roomData.result||{},html="";if(d.type==="disconnect")html=`<div class="winner"><h2>연결 종료로 게임 종료</h2><p>참가자가 3명 미만이 되어 게임을 마쳤습니다.</p></div>`;else if(d.type==="citizen")html=`<div class="winner">🎉<h2>시민팀 승리!</h2><p>Spy가 제시어를 맞히지 못했습니다.</p><p>Spy: <b>${esc(d.spyName)}</b><br>제시어: <b>${esc(d.secret)}</b></p></div>`;else if(d.type==="spyGuess")html=`<div class="winner">🕵️<h2>Spy 역전승!</h2><p>검거된 Spy가 제시어를 정확히 맞혔습니다.</p><p>Spy: <b>${esc(d.spyName)}</b><br>제시어: <b>${esc(d.secret)}</b></p></div>`;else if(d.type==="tie")html=`<div class="winner">⚖️<h2>투표 동률!</h2><p>누구도 검거되지 않았습니다. Spy 승리!</p><p>Spy: <b>${esc(d.spyName)}</b><br>제시어: <b>${esc(d.secret)}</b></p></div>`;else html=`<div class="winner">🕵️<h2>Spy 승리!</h2><p>Spy <b>${esc(d.spyName)}</b>가 검거되지 않았습니다.</p><p>제시어: <b>${esc(d.secret)}</b></p></div>`;document.getElementById("result").innerHTML=html;document.getElementById("result").setAttribute("role","status")}
function newRound(){if(!isHost)return alert("호스트만 다음 라운드를 시작할 수 있어요.");startGame()}
async function leaveRoom(){
 if(joined&&!await perform('leave'))return;
 ++generation;relay?.stop();clearInterval(pollTimer);clearInterval(timerHandle);roomData=null;joined=false;selectedVote='';show('home');roomHistory();
}
async function boot(){
 const configured=!!spyApp&&typeof SpyCasual!=='undefined';
 for(const id of ['spyOnlineCreate','spyOnlineJoin']){const button=document.getElementById(id);if(button)button.disabled=!configured;}
 if(configured){const notice=document.getElementById('spyOnlineAvailability');if(notice)notice.textContent='친선 온라인 방 · 방장 화면이 열린 상태에서 진행해 주세요.';}
 const code=getParam();if(!code)return;
 document.getElementById('roomInput').value=code;
 if(!configured)return;
 try{const data=await request('view',{code});accept(data);attachRoom()}catch{/* New participants enter the code/nickname to join. */}
}
let bootReady=false;
boot().finally(()=>{bootReady=true;});
// The bridge never creates a different room or implements a different game:
// it invokes the native create/join/leave flow and exposes only membership.
const groupRoomCode=()=>joined&&roomData?.players&&Object.hasOwn(roomData.players,myId)&&/^[A-HJ-NP-Z2-9]{6}$/.test(roomCode)?roomCode:null;
if(groupLaunch)window.FormwheelSpyGroup=Object.freeze({
 ready:()=>bootReady&&!!spyApp&&typeof SpyCasual!=='undefined'&&!actionBusy,
 getRoomCode:groupRoomCode,
 async createRoom(){
  const field=document.getElementById('hostName');if(!field.value.trim())field.value='그룹 방장';
  await createRoom();if(!groupRoomCode())throw Error('Spy 방을 만들지 못했어요.');
  return groupRoomCode();
 },
 async joinRoom(code){
  if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code))throw Error('올바른 Spy 방 코드가 아니에요.');
  const field=document.getElementById('joinName');if(!field.value.trim())field.value='그룹 조원';
  document.getElementById('roomInput').value=code;
  await joinRoom();if(groupRoomCode()!==code)throw Error('Spy 방에 참가하지 못했어요.');
  return code;
 },
 async leaveRoom(){
  await leaveRoom();if(joined)throw Error('기존 Spy 방을 나갈 수 없어요.');
 }
});
