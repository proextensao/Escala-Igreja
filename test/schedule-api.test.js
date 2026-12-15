'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {makeScheduleApi}=require('../src/services/schedule-api');
const body={organizationId:'o',teamId:'t',month:'2027-01'};
function fixture({verified={uid:'real'},reserve=true,serviceError=null}={}){
 const calls=[];
 const handler=makeScheduleApi({
   auth:{verifyIdToken:async(token,revoked)=>{calls.push(['auth',token,revoked]);if(verified instanceof Error)throw verified;return verified}},
   reserveRequest:async x=>{calls.push(['limit',x]);if(reserve instanceof Error)throw reserve;return reserve},
   schedules:{draft:async(uid,req)=>{calls.push(['draft',uid,req]);if(serviceError)throw serviceError;return {...req,status:'draft',revision:'r0',assignments:[],warnings:[],privateLedger:'secret'}},
     publish:async(uid,req)=>{calls.push(['publish',uid,req]);if(serviceError)throw serviceError;return {status:'published',versionId:'v1',revision:'r1',internal:'secret'}}}
 });
 return {calls,handle:(operation,data=body,authorization='Bearer abc.def.ghi')=>handler({operation,body:data,authorization})};
}
test('verified UID is used and client-supplied role, ledger and UID ignored',async()=>{
 const f=fixture(),r=await f.handle('draft',{...body,uid:'forged',member:{role:'admin'},ledger:[]});
 assert.equal(r.status,200);assert.equal(r.body.privateLedger,undefined);assert.deepEqual(f.calls[2],['draft','real',body]);
 assert.deepEqual(f.calls[0],['auth','abc.def.ghi',true]);assert.equal(r.headers['Cache-Control'],'no-store');
});
test('invalid token cannot call backend and revoked token is rejected',async()=>{
 const f=fixture({verified:new Error('revoked')});
 assert.equal((await f.handle('draft')).status,401);assert.equal(f.calls.length,1);
 const g=fixture();assert.equal((await g.handle('draft',body,'bad')).status,401);assert.equal(g.calls.length,0);
});
test('publication requires explicit confirmation and bounded assignments',async()=>{
 const f=fixture();assert.equal((await f.handle('publish',body)).body.error,'CONFIRMATION_REQUIRED');
 assert.equal((await f.handle('publish',{...body,confirmed:true,revision:'r0',assignments:Array(301).fill({eventId:'e',slotId:'s',uid:null})})).status,400);
 assert.equal(f.calls.some(c=>c[0]==='publish'),false);
});
test('publication forwards only authoritative scope and selected slots',async()=>{
 const f=fixture(),r=await f.handle('publish',{...body,confirmed:true,revision:'r0',assignments:[{eventId:'e',slotId:'s',uid:'v',role:'forged'}]});
 assert.equal(r.status,200);assert.equal(r.body.internal,undefined);
 assert.deepEqual(f.calls[2][2].assignments,[{eventId:'e',slotId:'s',uid:'v'}]);
});
test('rate limit fails closed and backend errors never leak sensitive text',async()=>{
 for(const reserve of [false,new Error('private')]){
 const f=fixture({reserve});assert.equal((await f.handle('draft')).status,reserve===false?429:503);
 assert.equal(f.calls.some(c=>c[0]==='draft'),false);
 }
 const f=fixture({serviceError:new Error('token=secret')});assert.deepEqual((await f.handle('draft')).body,{error:'INTERNAL_ERROR'});
 const g=fixture({serviceError:new Error('STALE_DRAFT')});assert.equal((await g.handle('draft')).status,409);
});
