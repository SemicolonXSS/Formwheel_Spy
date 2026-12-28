const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync(require('node:path').join(__dirname,'../assets/app.js'),'utf8');
const piece=src.slice(src.indexOf('function accept(data)'),src.indexOf('async function perform'));
test('same-round poll preserves vote selection, new round and removed candidate clear it',()=>{
 const me={name:'me'},candidate={name:'C'},c=vm.createContext({roomCode:'ABC123',myId:'me',roomData:{round:1,players:{me,candidate}},selectedVote:'candidate',joined:true,history:{replaceState(){}},setStatus(){},renderPlayers(){},updateSettings(){},applyRoomState(){}});
 vm.runInContext(piece,c);
 c.accept({code:'ABC123',room:{round:1,players:{me,candidate},phase:'question'}});assert.equal(c.selectedVote,'candidate');
 c.accept({code:'ABC123',room:{round:2,players:{me,candidate}}});assert.equal(c.selectedVote,'');
 c.selectedVote='candidate';c.accept({code:'ABC123',room:{round:2,players:{me}}});assert.equal(c.selectedVote,'');
});
