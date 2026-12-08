'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {makeTeamInvites}=require('../src/services/team-invites');
const root='organizations/o',team=root+'/teams/t',code='x'.repeat(32),key='a'.repeat(64),path='teamInvites/'+key;
function fixture({approval=false,rate=true}={}){
 let time=100;
 const records=new Map(Object.entries({[root]:{id:'o',active:true,enabledModules:['ministries'],entitlements:['ministries']},[root+'/members/admin']:{uid:'admin',organizationId:'o',role:'admin',status:'active'},[team]:{id:'t',organizationId:'o',active:true,inviteApprovalRequired:approval},'platform/control':{active:true}}));
 const db={doc:p=>p,runTransaction:async fn=>{const writes=[];const tx={get:async p=>{if(writes.length)throw Error('READ_AFTER_WRITE');return{exists:records.has(p),data:()=>records.get(p)}},create:(p,v)=>writes.push(['create',p,v]),update:(p,v)=>writes.push(['update',p,v])};const result=await fn(tx);for(const [op,p] of writes)if(op==='create'&&records.has(p))throw Error('ALREADY_EXISTS');for(const [op,p,v] of writes)records.set(p,op==='update'?{...records.get(p),...v}:v);return result;}};
 return {records,advance:ms=>time+=ms,service:makeTeamInvites({db,newSecret:()=>code,hashSecret:()=>key,reserveAttempt:async()=>rate,now:()=>time})};
}
const req={organizationId:'o',teamId:'t',role:'volunteer',maxUses:2};
test('volunteer invite has digest-only storage, bounded reuse and separate memberships',async()=>{
 const f=fixture();const issued=await f.service.issue('admin',req);assert.equal(issued.code,code);assert.equal(JSON.stringify([...f.records]).includes(code),false);
 await f.service.redeem('v1',code);assert.equal(f.records.get(root+'/members/v1').role,'member');
 await assert.rejects(()=>f.service.redeem('v1',code),/INVITE_ALREADY_USED/);
 await f.service.redeem('v2',code);assert.equal(f.records.get(path).status,'exhausted');
 await assert.rejects(()=>f.service.redeem('v3',code),/INVITE_UNAVAILABLE/);
});
test('leader invitation is one-use and tied to verified target UID',async()=>{
 const f=fixture();await assert.rejects(()=>f.service.issue('admin',{...req,role:'leader',maxUses:1}),/TARGET_REQUIRED/);
 await f.service.issue('admin',{...req,role:'leader',maxUses:1,targetUid:'leader'});
 await assert.rejects(()=>f.service.redeem('other',code),/INVITE_UNAVAILABLE/);
 await f.service.redeem('leader',code);assert.equal(f.records.get(team+'/members/leader').role,'leader');
 assert.equal(f.records.get(root+'/members/leader').role,'member');
});
test('approval-required invite creates only pending request',async()=>{
 const f=fixture({approval:true});await f.service.issue('admin',req);const result=await f.service.redeem('v',code);
 assert.equal(result.status,'pending');assert.equal(f.records.has(root+'/members/v'),false);assert.equal(f.records.has(team+'/members/v'),false);
 assert.equal(f.records.get(team+'/joinRequests/v').status,'pending');
});
test('expired, revoked issuer, revoked member and rate limited attempts fail closed',async()=>{
 for(const variant of ['expired','issuer','member','rate']){
 const f=fixture({rate:variant!=='rate'});await f.service.issue('admin',req);
 if(variant==='expired')f.advance(25*3600000);
 if(variant==='issuer')f.records.delete(root+'/members/admin');
 if(variant==='member')f.records.set(root+'/members/v',{uid:'v',organizationId:'o',role:'member',status:'revoked'});
 const n=f.records.size;await assert.rejects(()=>f.service.redeem('v',code),variant==='rate'?/RATE_LIMITED/:/INVITE_UNAVAILABLE/);assert.equal(f.records.size,n);
 }
});
test('volunteer cannot issue invites, team leader cannot issue leader invitations',async()=>{
 const f=fixture();f.records.set(root+'/members/v',{uid:'v',organizationId:'o',role:'member',status:'active'});
 f.records.set(team+'/members/v',{uid:'v',organizationId:'o',teamId:'t',role:'volunteer',status:'active'});
 await assert.rejects(()=>f.service.issue('v',req),/FORBIDDEN/);
 f.records.set(team+'/members/v',{uid:'v',organizationId:'o',teamId:'t',role:'leader',status:'active'});
 await assert.rejects(()=>f.service.issue('v',{...req,role:'leader',targetUid:'other',maxUses:1}),/FORBIDDEN/);
 await f.service.issue('v',req);
});
