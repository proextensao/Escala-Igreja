'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {makeScheduleRateLimiter}=require('../src/services/schedule-rate-limiter');

// Serialized in-memory transaction double. Real Firestore contention must
// still be verified against the isolated emulator before deployment.
function backend(){
  const rows=new Map();
  let tail=Promise.resolve();
  return {rows,doc:path=>path,runTransaction(fn){
    const task=tail.then(async()=>{
      const writes=new Map();
      const result=await fn({
        get:async ref=>({exists:rows.has(ref),data:()=>rows.get(ref)}),
        set:(ref,data)=>writes.set(ref,data)
      });
      for(const [ref,data] of writes)rows.set(ref,data);
      return result;
    });
    tail=task.catch(()=>{});
    return task;
  }};
}
test('limits concurrent requests per UID and operation',async()=>{
  const db=backend();
  const reserve=makeScheduleRateLimiter({db,now:()=>100000});
  const attempts=await Promise.all(Array.from({length:15},()=>reserve({uid:'u1',operation:'draft'})));
  assert.equal(attempts.filter(Boolean).length,10);
  assert.equal(await reserve({uid:'u2',operation:'draft'}),true);
  for(let i=0;i<3;i++)assert.equal(await reserve({uid:'u1',operation:'publish'}),true);
  assert.equal(await reserve({uid:'u1',operation:'publish'}),false);
  assert.equal(db.rows.size,3);
});
test('quota resets at next window without creating more documents',async()=>{
  const db=backend();let clock=59999;
  const reserve=makeScheduleRateLimiter({db,now:()=>clock,limits:{draft:1,publish:1}});
  const request={uid:'u1',operation:'draft'};
  assert.equal(await reserve(request),true);
  assert.equal(await reserve(request),false);
  clock=60000;
  assert.equal(await reserve(request),true);
  assert.equal(db.rows.size,1);
  clock=0;
  await assert.rejects(reserve(request),/INVALID_RATE_LIMIT_STATE/);
});
test('rejects invalid request and configuration without writing',async()=>{
  const db=backend(),reserve=makeScheduleRateLimiter({db});
  for(const request of [{uid:'../bad',operation:'draft'},{uid:'u1',operation:'constructor'},{uid:'u1',operation:'other'},{}])
    assert.equal(await reserve(request),false);
  assert.equal(db.rows.size,0);
  assert.throws(()=>makeScheduleRateLimiter({db,windowMs:0}),/INVALID_RATE_LIMIT_CONFIG/);
});
test('database failures and corrupt state fail closed',async()=>{
  const db=backend(),request={uid:'u1',operation:'draft'};
  const reserve=makeScheduleRateLimiter({db,now:()=>1000});
  await reserve(request);
  for(const key of db.rows.keys())db.rows.set(key,{windowStartMs:0,count:-1});
  await assert.rejects(reserve(request),/INVALID_RATE_LIMIT_STATE/);
  const failing=makeScheduleRateLimiter({db:{doc:p=>p,runTransaction:async()=>{throw new Error('offline')}}});
  await assert.rejects(failing(request),/offline/);
});
