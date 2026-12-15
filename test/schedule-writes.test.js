'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {makeScheduleWrites}=require('../src/services/schedule-writes');
const root='organizations/o',ledger=root+'/internal/scheduleLedger',month='2027-01';
function fixture(){
 const records=new Map(Object.entries({[root]:{id:'o',active:true,enabledModules:['schedules'],entitlements:['schedules']},[root+'/members/admin']:{uid:'admin',organizationId:'o',role:'admin',status:'active'},[root+'/members/v']:{uid:'v',organizationId:'o',role:'member',status:'active'},[ledger]:{ready:true,organizationId:'o',revision:'r0',assignments:[]},'platform/control':{active:true}}));
 for(const t of ['sound','music']){
  const path=root+'/teams/'+t;
  records.set(path,{id:t,organizationId:'o',active:true});
  records.set(path+'/members/v',{uid:'v',organizationId:'o',teamId:t,status:'active',role:'volunteer'});
  records.set(path+'/scheduleInputs/'+month,{organizationId:'o',teamId:t,month,events:[{id:'e',organizationId:'o',teamId:t,date:'2027-01-03',start:'2027-01-03T16:00:00-03:00',end:'2027-01-03T22:00:00-03:00',slots:[{id:'s',role:'general',group:'general'}]}],volunteers:[{uid:'v',organizationId:'o',teamId:t,roles:['general'],active:true,monthlyLimit:2,availableDates:['2027-01-03']}]});
 }
 let n=0;
 const db={doc:p=>p,runTransaction:async fn=>{const writes=[];const tx={get:async p=>{if(writes.length)throw Error('READ_AFTER_WRITE');return{exists:records.has(p),data:()=>records.get(p)}},create:(p,v)=>writes.push(['create',p,v]),update:(p,v)=>writes.push(['update',p,v]),set:(p,v)=>writes.push(['set',p,v])};const result=await fn(tx);for(const [op,p] of writes)if(op==='create'&&records.has(p))throw Error('ALREADY_EXISTS');for(const [op,p,v] of writes)records.set(p,op==='update'?{...records.get(p),...v}:v);return result;}};
 return {records,svc:makeScheduleWrites({db,newId:()=> 'id'+(++n),now:()=>123})};
}
const req=teamId=>({organizationId:'o',teamId,month});
test('official version, ledger, pointer and outbox committed together',async()=>{
 const f=fixture(),d=await f.svc.draft('admin',req('sound'));
 assert.equal(d.assignments[0].uid,'v');
 const result=await f.svc.publish('admin',{...d,confirmed:true});
 assert.equal(f.records.get(ledger).assignments.length,1);
 assert.equal(f.records.get(root+'/teams/sound/scheduleMonths/'+month).currentVersionId,result.versionId);
 assert.equal(f.records.get(root+'/notificationJobs/'+result.versionId).status,'pending');
 await assert.rejects(()=>f.svc.publish('admin',{...d,confirmed:true}),/STALE_DRAFT/);
});
test('different ministries cannot publish stale drafts or overlapping assignments',async()=>{
 const f=fixture(),a=await f.svc.draft('admin',req('sound')),b=await f.svc.draft('admin',req('music'));
 const r=await f.svc.publish('admin',{...a,confirmed:true});
 await assert.rejects(()=>f.svc.publish('admin',{...b,confirmed:true}),/STALE_DRAFT/);
 await assert.rejects(()=>f.svc.publish('admin',{...b,revision:r.revision,confirmed:true}),/Ineligible draft volunteer/);
 assert.equal((await f.svc.draft('admin',req('music'))).assignments[0].uid,null);
});
test('republishing replaces only same team month and preserves immutable history',async()=>{
 const f=fixture(),d=await f.svc.draft('admin',req('sound')),a=await f.svc.publish('admin',{...d,confirmed:true});
 const fresh=await f.svc.draft('admin',req('sound')),b=await f.svc.publish('admin',{...fresh,confirmed:true});
 assert.equal(f.records.get(ledger).assignments.length,1);
 assert.equal(f.records.has(root+'/teams/sound/scheduleMonths/'+month+'/versions/'+a.versionId),true);
 assert.equal(f.records.get(root+'/teams/sound/scheduleMonths/'+month).currentVersionId,b.versionId);
});
test('revoked volunteers cannot be published even with unchanged projection',async()=>{
 const f=fixture(),d=await f.svc.draft('admin',req('sound'));
 f.records.set(root+'/members/v',{uid:'v',organizationId:'o',role:'member',status:'revoked'});
 await assert.rejects(()=>f.svc.publish('admin',{...d,confirmed:true}),/Ineligible draft volunteer/);
});
test('maintenance, unconfirmed publication, non-ready ledger and unauthorized user fail closed',async()=>{
 const f=fixture(),d=await f.svc.draft('admin',req('sound'));
 await assert.rejects(()=>f.svc.publish('admin',d),/CONFIRMATION_REQUIRED/);
 await assert.rejects(()=>f.svc.draft('v',req('sound')),/FORBIDDEN/);
 f.records.set('platform/control',{active:false});await assert.rejects(()=>f.svc.draft('admin',req('sound')),/MODULE_UNAVAILABLE/);
 f.records.set('platform/control',{active:true});f.records.delete(ledger);await assert.rejects(()=>f.svc.draft('admin',req('sound')),/LEDGER_NOT_READY/);
});
test('removing an already published event requires explicit cancellation',async()=>{
 const f=fixture(),d=await f.svc.draft('admin',req('sound'));await f.svc.publish('admin',{...d,confirmed:true});
 const p=root+'/teams/sound/scheduleInputs/'+month,old=f.records.get(p);
 f.records.set(p,{...old,events:old.events.map(e=>({...e,id:'different'}))});
 await assert.rejects(()=>f.svc.draft('admin',req('sound')),/CANCELLATION_REQUIRED/);
});
