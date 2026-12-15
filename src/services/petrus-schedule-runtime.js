'use strict';
const {randomUUID}=require('node:crypto');
const {makeScheduleApi}=require('./schedule-api');
const {makeScheduleWrites}=require('./schedule-writes');
const {makeScheduleRateLimiter}=require('./schedule-rate-limiter');
function makePetrusScheduleRuntime({auth,db,newId=randomUUID,now=Date.now}={}){
 const schedules=makeScheduleWrites({db,newId,now});
 const reserveRequest=makeScheduleRateLimiter({db,now});
 return makeScheduleApi({auth,schedules,reserveRequest});
}
module.exports={makePetrusScheduleRuntime};
