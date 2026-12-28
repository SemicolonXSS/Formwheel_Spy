/* Generated from functions/core.cjs and words.cjs; no server-only code. */
const SpyCore=(()=>{'use strict';
const randomInt=n=>{const a=new Uint32Array(1),cut=2**32-(2**32%n);do{crypto.getRandomValues(a)}while(a[0]>=cut);return a[0]%n;};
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
return {createRoom,joinRoom,advance,projectRoom,randomInt};

})();
const SpyWords=(()=>{const categories={
daily:["학교","병원","도서관","호텔","공원","놀이터","헬스장","화장실","사무실","회의실","회사 로비","공장","창고","학원","유치원","교실","운동장","옥상","세탁소","미용실","찜질방","목욕탕","사우나","캠핑장","놀이방","주차장","지하 주차장","호텔 로비","호텔 수영장","호텔 식당","농장","목장","과수원","온실"],
food:["카페","편의점","식당","마트","백화점","시장","빵집","분식집","패스트푸드점","노래방","야시장","식당 주방","카페 테라스","편의점 창고","마트 계산대","백화점 식품관","시장 골목","경매장","푸드코트","디저트 가게","치킨집","피자집","한식당","중식당","일식당"],
transport:["공항","기차역","지하철역","버스터미널","고속도로 휴게소","주유소","자동차 정비소","세차장","택시 승강장","항구","부두","등대","기차 안","버스 안","지하철 안","비행기 안","배 안","택시 안","엘리베이터","에스컬레이터","계단","공항 관제탑","비행기 격납고","선박 조종실","선박 기관실","철도 관제실","지하철 관제실","터널 관리실"],
culture:["영화관","수영장","PC방","결혼식장","동물원","체육관","수련원","박물관","미술관","과학관","전시회장","공연장","콘서트장","연극장","대학교","오락실","볼링장","당구장","스키장","골프장","야구장","농구장","테니스장","배드민턴장","스케이트장","경기장","탈의실","샤워실","촬영 스튜디오","뉴스룸","편집실","녹음실","무대 뒤편","오페라 극장","발레 연습실","음악 연습실","미술 작업실","조각 작업실","박람회장","컨벤션센터","국제회의장"],
nature:["해변","동굴","폭포","산 정상","등산로","강변","호수","섬","사막","정글","숲","계곡","온천","수족관","동물 보호소","유원지","골프장","농장","목장","과수원","온실"],
special:["경찰서","소방서","약국","은행","우체국","법원","교도소","국회의사당","대법원","헌법재판소","청와대","국립중앙박물관","국립과학수사연구원","기상청","천문대","관측소","연구소","데이터센터","서버실","관제센터","통제실","방송국","대사관","영사관","세관","검역소","발전소","변전소","정수장","하수처리장","폐기물 처리장","냉동 창고","물류센터","우편물 분류장","인쇄소","제철소","공사장"],
chaos:["화장실에서 몰래 통화하는 곳","엄마가 부르는 곳","친구가 돈 빌리는 곳","시험 전날 공부하는 곳","시험 끝나고 후회하는 곳","숙제 안 해서 숨는 곳","몰래 간식 먹는 곳","선생님 몰래 자는 곳","친구가 고백하는 곳","친구랑 싸우는 곳","친구가 삐진 곳","단체사진 찍는 곳","길 잃고 헤매는 곳","휴대폰 찾으러 가는 곳","지갑 두고 오는 곳","우산 잃어버리는 곳","충전기 빌리는 곳","와이파이 찾는 곳","자리 맡아놓고 사라지는 곳","줄 서다가 포기하는 곳","메뉴 고르는데 30분 걸리는 곳","사진만 찍고 나오는 곳","한 명만 늦는 곳","약속 시간에 아무도 없는 곳","친구가 갑자기 춤추는 곳","갑자기 노래 부르는 곳","아무도 안 웃는데 웃긴 곳","어색하게 침묵하는 곳","모두가 휴대폰 보는 곳","갑자기 뛰어가는 곳","비 오는 날 우산 없는 곳","양말 젖는 곳","신발 벗고 후회하는 곳","배고픈 사람이 많은 곳","다이어트 실패하는 곳","돈이 순식간에 사라지는 곳","계획 없이 들어가는 곳","나오고 나서 후회하는 곳","친구가 길을 잘못 알려준 곳","부모님에게 들키면 안 되는 곳","친구가 비밀을 말하는 곳","몰래 간식 사는 곳","갑자기 사람이 몰리는 곳","줄이 제일 긴 곳","시간이 멈춘 것 같은 곳","나가기 싫어지는 곳","집에 가고 싶은 곳","집에 가기 싫은 곳","친구가 갑자기 사라지는 곳","아무도 목적을 모르는 곳","당신은 라이어입니다","라이어","Formwheel","오류 404"]
};

return categories;

})();
