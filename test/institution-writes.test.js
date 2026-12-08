'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {makeInstitutionWrites}=require('../src/services/institution-writes');
const root='organizations/o';
function fixture(extra={}){
 const records=new Map(Object.entries({
 [root]:{id:'o',active:true,enabledModules:['ministries','schedules'],entitlements:['ministries','schedules']},
 [root+'/members/admin']:{uid:'admin',organizationId:'o',role:'admin',status:'active'},
 [root+'/internal/teamCatalog']:{nameIndexReady:true},
 [root+'/teams/w']:{id:'w',organizationId:'o',active:true,repertoireEnabled:true},
 [root+'/events/e']:{id:'e',organizationId:'o',repertoireTeamId:'w',status:'scheduled',repertoireRevision:'r1'},
 [root+'/songs/s']:{id:'s',organizationId:'o',active:true,title:'Teste',artist:'Grupo'},
 'platform/control':{active:true},...extra}));
 let n=0;
 const db={doc:path=>path,runTransaction:async fn=>{
   const writes=[];const tx={get:async path=>{if(writes.length)throw Error('READ_AFTER_WRITE');return {exists:records.has(path),data:()=>records.get(path)}},
     create:(path,value)=>writes.push(['create',path,value]),update:(path,value)=>writes.push(['update',path,value])};
   const result=await fn(tx);
   for(const [op,path] of writes)if(op==='create'&&records.has(path))throw Error('ALREADY_EXISTS');
   for(const [op,path,value] of writes)records.set(path,op==='update'?{...records.get(path),...value}:value);
   return result;
 }};
 return {records,service:makeInstitutionWrites({db,hashName:()=> 'a'.repeat(64),newId:()=> 'id'+(++n),now:()=>123})};
}
const teamRequest={organizationId:'o',name:'Infantil',kind:'general'};
const publication={organizationId:'o',teamId:'w',eventId:'e',revision:'r1',confirmed:true,songs:[{songId:'s',key:'D'}]};
test('ministry creation reserves unique name and stable ID atomically',async()=>{
 const f=fixture();const team=await f.service.createTeam('admin',teamRequest);
 assert.equal(f.records.get(root+'/teams/'+team.id).name,'Infantil');
 assert.equal(f.records.get(root+'/teamNames/'+'a'.repeat(64)).teamId,team.id);
 await assert.rejects(()=>f.service.createTeam('admin',teamRequest),/DUPLICATE_TEAM/);
});
test('missing name migration prevents creation',async()=>{
 const f=fixture();f.records.delete(root+'/internal/teamCatalog');
 await assert.rejects(()=>f.service.createTeam('admin',teamRequest),/CATALOG_NOT_READY/);
});
test('revocation and maintenance prevent writes',async()=>{
 const f=fixture();f.records.set('platform/control',{active:false});
 const n=f.records.size;await assert.rejects(()=>f.service.createTeam('admin',teamRequest),/MAINTENANCE/);
 assert.equal(f.records.size,n);
 f.records.set('platform/control',{active:true});f.records.delete(root+'/members/admin');
 await assert.rejects(()=>f.service.publishRepertoire('admin',publication),/FORBIDDEN/);
});
test('publishing persists official version, advances revision and queues one job',async()=>{
 const f=fixture(),result=await f.service.publishRepertoire('admin',publication);
 const event=f.records.get(root+'/events/e');
 assert.equal(event.currentRepertoireVersionId,result.versionId);
 assert.equal(event.repertoireRevision,result.revision);
 assert.equal(f.records.get(root+'/events/e/repertoireVersions/'+result.versionId).status,'published');
 assert.equal(f.records.get(root+'/notificationJobs/'+result.versionId).status,'pending');
 const n=f.records.size;await assert.rejects(()=>f.service.publishRepertoire('admin',publication),/STALE_DRAFT/);
 assert.equal(f.records.size,n);
});
test('missing confirmation and foreign song do not write or enqueue',async()=>{
 const f=fixture();const n=f.records.size;
 await assert.rejects(()=>f.service.publishRepertoire('admin',{...publication,confirmed:false}),/CONFIRMATION_REQUIRED/);
 f.records.set(root+'/songs/s',{id:'s',organizationId:'other',active:true,title:'Privada'});
 await assert.rejects(()=>f.service.publishRepertoire('admin',publication),/SONG_NOT_AVAILABLE/);
 assert.equal(f.records.size,n);
});
