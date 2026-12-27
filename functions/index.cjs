'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {initializeApp,getApps}=require('firebase-admin/app');
const {getDatabase}=require('firebase-admin/database');
const {createService}=require('./service.cjs');
if(!getApps().length)initializeApp();
const run=createService(getDatabase());
exports.spyRoomAction=onCall({region:'asia-northeast3',enforceAppCheck:true,maxInstances:5},async request=>{
 if(!request.auth)throw new HttpsError('unauthenticated','로그인이 필요합니다.');
 try{return await run(request.auth.uid,request.data)}catch(error){
  console.error('Spy action rejected:',error.message);
  throw new HttpsError('failed-precondition','방 상태, 권한 또는 입력을 확인해 주세요.');
 }
});
