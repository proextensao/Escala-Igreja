'use strict';
const {canManageTeam}=require('../domain/access-policy');
const {isModuleAvailable}=require('../domain/module-policy');
const {createDraft,preparePublication}=require('./schedule-service');
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const month=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(v);
function check(ok,code){if(!ok)throw new Error(code)}
// All writes affecting availability, events, roles or current assignments MUST
// participate in this same organization revision protocol before enabling production.
// Initial bounded single-document ledger, not intended for unlimited church size.
function makeScheduleWrites({db,newId,now=()=>Date.now()}={}){
  check(db&&typeof db.doc==='function'&&typeof db.runTransaction==='function'&&typeof newId==='function','INVALID_BACKEND');
  const ref=p=>db.doc(p);
  const read=async(tx,p)=>{const s=await tx.get(ref(p));return s.exists?s.data():null};
  async function snapshot(tx,uid,request){
    check(id(uid)&&request&&id(request.organizationId)&&id(request.teamId)&&month(request.month),'INVALID_SCOPE');
    const {organizationId,teamId}=request,root='organizations/'+organizationId;
    const member=await read(tx,root+'/members/'+uid);
    const team=await read(tx,root+'/teams/'+teamId);
    const teamMembership=await read(tx,root+'/teams/'+teamId+'/members/'+uid);
    check(team&&team.id===teamId&&team.organizationId===organizationId&&team.active===true&&canManageTeam({uid,organizationId,teamId,member,teamMembership}),'FORBIDDEN');
    const organization=await read(tx,root),control=await read(tx,'platform/control');
    check(organization&&organization.id===organizationId&&isModuleAvailable({organization,module:'schedules',platformActive:control?.active===true}),'MODULE_UNAVAILABLE');
    const ledgerPath=root+'/internal/scheduleLedger';
    const ledger=await read(tx,ledgerPath);
    check(ledger&&ledger.ready===true&&ledger.organizationId===organizationId&&id(ledger.revision)&&Array.isArray(ledger.assignments)&&ledger.assignments.length<=2000,'LEDGER_NOT_READY');
    const inputPath=root+'/teams/'+teamId+'/scheduleInputs/'+request.month;
    const doc=await read(tx,inputPath);
    check(doc&&doc.organizationId===organizationId&&doc.teamId===teamId&&doc.month===request.month&&Array.isArray(doc.events)&&Array.isArray(doc.volunteers),'INPUT_NOT_READY');
    check(doc.events.length>0&&doc.events.length<=62&&doc.volunteers.length<=200,'INPUT_LIMIT');
    check(doc.events.every(e=>e&&id(e.id)&&typeof e.date==='string'&&e.date.slice(0,7)===request.month&&Array.isArray(e.slots)&&e.slots.every(s=>s&&id(s.id)&&id(s.role))&&e.slots.length<=30)&&doc.events.reduce((n,e)=>n+e.slots.length,0)<=300,'INPUT_LIMIT');
    check(doc.volunteers.every(v=>v&&id(v.uid)&&Array.isArray(v.roles)&&v.roles.length<=30&&v.roles.every(id)&&Array.isArray(v.availableDates)&&v.availableDates.length<=31),'INPUT_LIMIT');
    check(ledger.assignments.every(a=>a&&id(a.uid)&&id(a.teamId)&&id(a.eventId)&&a.organizationId===organizationId&&a.status==='published'),'LEDGER_INVALID');
    // Replace the entire team's month. Refuse removed events rather than silently
    // dropping existing commitments; cancellation requires an explicit audited flow.
    const eventIds=new Set(doc.events.map(e=>e.id));
    const replaced=ledger.assignments.filter(a=>a.teamId===teamId&&typeof a.date==='string'&&a.date.slice(0,7)===request.month);
    check(replaced.every(a=>eventIds.has(a.eventId)),'CANCELLATION_REQUIRED');
    const retained=ledger.assignments.filter(a=>!replaced.includes(a));
    // Re-read live membership for each candidate; stale projections cannot authorize a revoked person.
    const volunteers=[];
    for(const v of doc.volunteers){
      const m=await read(tx,root+'/members/'+v.uid);
      const tm=await read(tx,root+'/teams/'+teamId+'/members/'+v.uid);
      const active=!!m&&m.uid===v.uid&&m.organizationId===organizationId&&m.status==='active'&&['admin','member'].includes(m.role)&&
        !!tm&&tm.uid===v.uid&&tm.organizationId===organizationId&&tm.teamId===teamId&&tm.status==='active'&&['leader','volunteer'].includes(tm.role);
      volunteers.push({...v,active:v.active===true&&active});
    }
    const input={organizationId,teamId,events:doc.events,volunteers,publishedAssignments:retained,
      minRestDays:doc.minRestDays??7,allowRestRelaxation:doc.allowRestRelaxation===true,
      allowDualRole:doc.allowDualRole===true,minTransitionMinutes:doc.minTransitionMinutes??0};
    return {root,ledgerPath,ledger,retained,snapshot:{uid,member,teamMembership,organization,team,input,platformActive:true,revision:ledger.revision}};
  }
  async function draft(uid,request){
    return db.runTransaction(async tx=>{
      const s=await snapshot(tx,uid,request);
      return {...createDraft(s.snapshot),month:request.month};
    });
  }
  async function publish(uid,request){
    check(request&&Array.isArray(request.assignments)&&request.assignments.length<=300,'INVALID_ASSIGNMENTS');
    const versionId=newId(),nextRevision=newId();
    check(id(versionId)&&id(nextRevision)&&versionId!==nextRevision,'INVALID_ID');
    return db.runTransaction(async tx=>{
      const s=await snapshot(tx,uid,request);
      const plan=preparePublication(s.snapshot,request);
      check(nextRevision!==s.ledger.revision,'INVALID_REVISION');
      const additions=plan.assignments.filter(a=>a.uid!==null).map(a=>{
        const e=s.snapshot.input.events.find(e=>e.id===a.eventId);
        return {uid:a.uid,organizationId:plan.organizationId,teamId:plan.teamId,eventId:e.id,slotId:a.slotId,group:a.group,date:e.date,start:e.start,end:e.end,status:'published'};
      });
      const assignments=[...s.retained,...additions];
      check(assignments.length<=2000&&JSON.stringify(assignments).length<=500000,'LEDGER_LIMIT');
      const base=s.root+'/teams/'+plan.teamId+'/scheduleMonths/'+request.month;
      const versionPath=base+'/versions/'+versionId,jobPath=s.root+'/notificationJobs/'+versionId;
      check(!(await read(tx,versionPath))&&!(await read(tx,jobPath)),'DUPLICATE_VERSION');
      tx.create(ref(versionPath),{...plan,month:request.month,status:'published',versionId,publishedAtMs:now(),events:s.snapshot.input.events});
      tx.set(ref(base),{organizationId:plan.organizationId,teamId:plan.teamId,month:request.month,currentVersionId:versionId});
      tx.update(ref(s.ledgerPath),{assignments,revision:nextRevision});
      tx.create(ref(jobPath),{kind:'schedule',organizationId:plan.organizationId,teamId:plan.teamId,month:request.month,versionId,status:'pending',createdAtMs:now()});
      return {status:'published',versionId,revision:nextRevision};
    });
  }
  return {draft,publish};
}
module.exports={makeScheduleWrites};
