'use strict';

const {createHash}=require('node:crypto');
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);

// Server-only, transactional fixed-window quota. One document per UID and
// operation, not per request. Inject into makeScheduleApi as reserveRequest.
// Ingress/IP limits and Firebase rules remain separate requirements.
function makeScheduleRateLimiter({db,now=Date.now,windowMs=60000,limits={draft:10,publish:3}}={}){
  if(!db||typeof db.doc!=='function'||typeof db.runTransaction!=='function'||
    typeof now!=='function'||!Number.isSafeInteger(windowMs)||windowMs<1000||
    windowMs>3600000||!limits||!['draft','publish'].every(k=>
      Number.isSafeInteger(limits[k])&&limits[k]>=1&&limits[k]<=1000))
    throw new TypeError('INVALID_RATE_LIMIT_CONFIG');
  const quota=Object.freeze({draft:limits.draft,publish:limits.publish});
  return async function reserveRequest({uid,operation}={}){
    if(!id(uid)||!Object.hasOwn(quota,operation))return false;
    const timestamp=now();
    if(!Number.isSafeInteger(timestamp)||timestamp<0)throw new Error('INVALID_CLOCK');
    const windowStartMs=Math.floor(timestamp/windowMs)*windowMs;
    const key=createHash('sha256').update(uid+'\0'+operation).digest('hex');
    const ref=db.doc('platform/control/scheduleRateLimits/'+key);
    return db.runTransaction(async tx=>{
      const snapshot=await tx.get(ref);
      let count=0;
      if(snapshot.exists){
        const previous=snapshot.data();
        if(!previous||!Number.isSafeInteger(previous.windowStartMs)||previous.windowStartMs<0||
           !Number.isSafeInteger(previous.count)||previous.count<1||
           previous.windowStartMs>windowStartMs)throw new Error('INVALID_RATE_LIMIT_STATE');
        if(previous.windowStartMs===windowStartMs)count=previous.count;
      }
      if(count>=quota[operation])return false;
      tx.set(ref,{windowStartMs,count:count+1});
      return true;
    });
  };
}

module.exports={makeScheduleRateLimiter};
