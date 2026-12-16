'use strict';
const express=require('express');
const {initializeApp,applicationDefault,cert}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const {makePetrusScheduleRuntime}=require('./src/services/petrus-schedule-runtime');
const fs=require('node:fs');
const {makeIdentity}=require('./src/services/identity-runtime');
const PROJECT='petrus-app-br', ORIGIN='https://petrus-homolog.pages.dev';
function createHttpApp({handle,identity,origin=ORIGIN}={}){
 if(typeof handle!=='function'||origin!==ORIGIN)throw new Error('INVALID_RUNTIME');
 const app=express();app.disable('x-powered-by');
 app.get('/health',(_req,res)=>res.set('Cache-Control','no-store').json({status:'ok'}));
 app.use(['/api/schedules','/api/identity'],(req,res,next)=>{
  res.set('Cache-Control','no-store');
  if(req.get('Origin')!==origin)return res.status(403).json({error:'ORIGIN_FORBIDDEN'});
  res.set('Access-Control-Allow-Origin',origin);res.vary('Origin');
  res.set('Access-Control-Allow-Methods','POST, OPTIONS');res.set('Access-Control-Allow-Headers','Authorization, Content-Type');
  if(req.method==='OPTIONS')return res.sendStatus(204);
  if(req.method!=='POST')return res.status(405).json({error:'METHOD_NOT_ALLOWED'});
  if(!req.is('application/json'))return res.status(415).json({error:'UNSUPPORTED_MEDIA_TYPE'});
  next();
 },express.json({limit:'96kb',strict:true}));
 for(const operation of ['draft','publish'])app.post('/api/schedules/'+operation,async(req,res)=>{
  try{const result=await handle({operation,authorization:req.get('Authorization'),body:req.body});res.status(result.status).set(result.headers).json(result.body)}
  catch{return res.status(500).json({error:'INTERNAL_ERROR'})}
 });
 if(typeof identity==='function')for(const operation of ['memberDirectory','changeTeamMember','session','requestChurch','ownerQueue','decideChurch','changeMember','manageQueue','issue','redeem','revoke','decideJoin'])app.post('/api/identity/'+operation,async(req,res)=>{
  try{const result=await identity({operation,authorization:req.get('Authorization'),body:req.body});res.status(result.status).set(result.headers).json(result.body)}catch{return res.status(500).json({error:'INTERNAL_ERROR'})}
 });
 app.use((req,res)=>res.status(404).json({error:'NOT_FOUND'}));
 app.use((error,req,res,next)=>{if(res.headersSent)return next(error);res.status(error.type==='entity.too.large'?413:400).json({error:error.type==='entity.too.large'?'PAYLOAD_TOO_LARGE':'INVALID_BODY'})});
 return app;
}
function start(){
 if(process.env.FIREBASE_PROJECT_ID!==PROJECT)throw new Error('FIREBASE_PROJECT_ID must match Petrus exactly');
 let credential=applicationDefault();
 if(process.env.GOOGLE_APPLICATION_CREDENTIALS){
  const key=JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS,'utf8'));
  if(key.type==='service_account'){
   if(key.project_id!==PROJECT)throw new Error('Firebase credential belongs to another project');
   credential=cert(key);
  }
 }
 const instance=initializeApp({projectId:PROJECT,credential});
 const handle=makePetrusScheduleRuntime({auth:getAuth(instance),db:getFirestore(instance)});
 const port=Number(process.env.PORT||3000);
 if(!Number.isInteger(port)||port<1||port>65535)throw new Error('INVALID_PORT');
 const identity=makeIdentity({auth:getAuth(instance),db:getFirestore(instance)});
 return createHttpApp({handle,identity}).listen(port,()=>console.log('Petrus schedule API listening'));
}
if(require.main===module)start();
module.exports={createHttpApp};
