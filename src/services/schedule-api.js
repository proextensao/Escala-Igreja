'use strict';

const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const month=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const failures=Object.freeze({
  FORBIDDEN:[403,'FORBIDDEN'],
  MODULE_UNAVAILABLE:[503,'MODULE_UNAVAILABLE'],
  INVALID_SCOPE:[400,'INVALID_SCOPE'],
  INVALID_ASSIGNMENTS:[400,'INVALID_ASSIGNMENTS'],
  CONFIRMATION_REQUIRED:[400,'CONFIRMATION_REQUIRED'],
  STALE_DRAFT:[409,'STALE_DRAFT'],
  EMPTY_SCHEDULE:[409,'EMPTY_SCHEDULE'],
  UNFILLED_SLOTS:[409,'UNFILLED_SLOTS'],
  REST_CONFIRMATION_REQUIRED:[409,'REST_CONFIRMATION_REQUIRED'],
  CANCELLATION_REQUIRED:[409,'CANCELLATION_REQUIRED'],
  LEDGER_NOT_READY:[503,'SCHEDULE_NOT_READY'],
  INPUT_NOT_READY:[409,'SCHEDULE_NOT_READY'],
  INPUT_LIMIT:[409,'INPUT_LIMIT'],
  LEDGER_LIMIT:[409,'LEDGER_LIMIT'],
  'Ineligible draft volunteer':[409,'INVALID_DRAFT'],
  'Unknown draft volunteer':[409,'INVALID_DRAFT'],
  'Unknown draft slot':[409,'INVALID_DRAFT'],
  'Duplicate draft slot':[409,'INVALID_DRAFT'],
  'Incomplete draft':[409,'INVALID_DRAFT']
});
const reply=(status,body)=>({status,body,headers:{'Cache-Control':'no-store','Content-Type':'application/json'}});
const error=(status,code)=>reply(status,{error:code});

// HTTP-independent handler. The host must enforce HTTPS, exact origin/CORS,
// request size, ingress abuse limits and POST routes before invoking this.
function makeScheduleApi({auth,schedules,reserveRequest}={}){
  if(!auth||typeof auth.verifyIdToken!=='function'||!schedules||typeof schedules.draft!=='function'||
    typeof schedules.publish!=='function'||typeof reserveRequest!=='function') throw new TypeError('INVALID_BACKEND');
  return async function handle({operation,authorization,body}={}){
    if(!['draft','publish'].includes(operation))return error(404,'NOT_FOUND');
    if(typeof authorization!=='string'||authorization.length>8192||
      !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authorization))return error(401,'UNAUTHENTICATED');
    let verified;
    try{verified=await auth.verifyIdToken(authorization.slice(7),true);}catch{return error(401,'UNAUTHENTICATED');}
    if(!id(verified?.uid))return error(401,'UNAUTHENTICATED');
    if(!body||typeof body!=='object'||Array.isArray(body)||!id(body.organizationId)||!id(body.teamId)||!month(body.month))return error(400,'INVALID_SCOPE');
    const request={organizationId:body.organizationId,teamId:body.teamId,month:body.month};
    if(operation==='publish'){
      if(body.confirmed!==true)return error(400,'CONFIRMATION_REQUIRED');
      if(!id(body.revision)||!Array.isArray(body.assignments)||body.assignments.length>300||
        !body.assignments.every(a=>a&&id(a.eventId)&&id(a.slotId)&&(a.uid===null||id(a.uid))))return error(400,'INVALID_ASSIGNMENTS');
      Object.assign(request,{revision:body.revision,confirmed:true,confirmUnfilled:body.confirmUnfilled===true,
        confirmRestRelaxation:body.confirmRestRelaxation===true,assignments:body.assignments.map(a=>({eventId:a.eventId,slotId:a.slotId,uid:a.uid}))});
    }
    try{
      if(await reserveRequest({uid:verified.uid,operation})!==true)return error(429,'RATE_LIMITED');
    }catch{return error(503,'RATE_LIMIT_UNAVAILABLE');}
    try{
      const result=await schedules[operation](verified.uid,request);
      // No internal snapshot, membership, ledger, token or stack in the response.
      const projected=operation==='draft'?{
        status:result.status,organizationId:result.organizationId,teamId:result.teamId,month:result.month,
        revision:result.revision,assignments:result.assignments,warnings:result.warnings
      }:{status:result.status,versionId:result.versionId,revision:result.revision};
      return reply(200,projected);
    }catch(e){
      const mapped=Object.prototype.hasOwnProperty.call(failures,e?.message)?failures[e.message]:null;
      return mapped?error(...mapped):error(500,'INTERNAL_ERROR');
    }
  };
}
module.exports={makeScheduleApi};
