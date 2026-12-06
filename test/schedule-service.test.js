'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createDraft, preparePublication } = require('../src/services/schedule-service');

const date='2027-01-03';
const input={organizationId:'o',teamId:'t',events:[{id:'e',organizationId:'o',teamId:'t',date,start:date+'T17:00:00-03:00',end:date+'T19:00:00-03:00',slots:[{id:'s',role:'sound',group:'general'}]}],volunteers:[{uid:'v',organizationId:'o',teamId:'t',roles:['sound'],availableDates:[date],monthlyLimit:2,active:true}]};
function snapshot(overrides={}) {
  return {uid:'leader',member:{uid:'leader',organizationId:'o',role:'member',status:'active'},teamMembership:{uid:'leader',organizationId:'o',teamId:'t',role:'leader',status:'active'},organization:{id:'o',active:true,entitlements:['schedules'],enabledModules:['schedules']},team:{id:'t',organizationId:'o',active:true},platformActive:true,revision:'r1',input,...overrides};
}
function request(s,changes={}) {return {...createDraft(s),confirmed:true,...changes};}
test('authorized leader generates draft and prepares but does not publish',()=>{
  const s=snapshot(), d=createDraft(s);
  assert.equal(d.status,'draft');
  const p=preparePublication(s,request(s));
  assert.equal(p.status,'publication-ready');assert.equal(p.confirmedBy,'leader');
  assert.equal(p.assignments[0].uid,'v');
});
test('volunteer, revoked leader, cross-tenant and inactive team are denied',()=>{
  const s=snapshot();
  assert.throws(()=>createDraft(snapshot({teamMembership:{...s.teamMembership,role:'volunteer'}})),/FORBIDDEN/);
  assert.throws(()=>createDraft(snapshot({teamMembership:{...s.teamMembership,status:'revoked'}})),/FORBIDDEN/);
  assert.throws(()=>createDraft(snapshot({team:{...s.team,organizationId:'other'}})),/FORBIDDEN/);
  assert.throws(()=>createDraft(snapshot({team:{...s.team,active:false}})),/FORBIDDEN/);
});
test('maintenance and disabled entitlement prevent draft and publication',()=>{
  const s=snapshot(), r=request(s);
  assert.throws(()=>createDraft(snapshot({platformActive:false})),/MODULE_UNAVAILABLE/);
  assert.throws(()=>preparePublication(snapshot({platformActive:false}),r),/MODULE_UNAVAILABLE/);
  assert.throws(()=>createDraft(snapshot({organization:{...s.organization,entitlements:[]}})),/MODULE_UNAVAILABLE/);
});
test('confirmation, revision and scope are required',()=>{
  const s=snapshot(), r=request(s);
  assert.throws(()=>preparePublication(s,{...r,confirmed:false}),/CONFIRMATION_REQUIRED/);
  assert.throws(()=>preparePublication(snapshot({revision:'r2'}),r),/STALE_DRAFT/);
  assert.throws(()=>preparePublication(s,{...r,teamId:'other'}),/SCOPE_MISMATCH/);
});
test('manual edits are revalidated and do not trust supplied role or group',()=>{
  const s=snapshot(), r=request(s), row=r.assignments[0];
  assert.throws(()=>preparePublication(s,{...r,assignments:[{...row,uid:'unknown'}]}),/Unknown draft volunteer/);
  assert.throws(()=>preparePublication(s,{...r,assignments:[row,row]}),/Duplicate draft slot/);
  assert.throws(()=>preparePublication(s,{...r,assignments:[]}),/Incomplete draft/);
  const result=preparePublication(s,{...r,assignments:[{...row,role:'forged',group:'voice'}]});
  assert.equal(result.assignments[0].role,'sound');assert.equal(result.assignments[0].group,'general');
});
test('new official conflict blocks publication even for an existing draft',()=>{
  const s=snapshot(), r=request(s);
  const p={uid:'v',organizationId:'o',teamId:'other',eventId:'p',date,start:date+'T18:00:00-03:00',end:date+'T20:00:00-03:00',status:'published'};
  assert.throws(()=>preparePublication(snapshot({input:{...input,publishedAssignments:[p]}}),r),/Ineligible draft volunteer/);
});
test('unfilled slots require institutional policy and separate acknowledgment',()=>{
  const s=snapshot({input:{...input,volunteers:[]}}), r=request(s);
  assert.throws(()=>preparePublication(s,{...r,confirmUnfilled:true}),/UNFILLED_SLOTS/);
  const enabled={...s,team:{...s.team,allowUnfilledPublication:true}};
  assert.throws(()=>preparePublication(enabled,r),/UNFILLED_SLOTS/);
  assert.equal(preparePublication(enabled,{...r,confirmUnfilled:true}).assignments[0].uid,null);
});
test('relaxed rest requires separate acknowledgment',()=>{
  const next='2027-01-05', e=input.events[0];
  const s=snapshot({input:{...input,allowRestRelaxation:true,events:[e,{...e,id:'f',date:next,start:next+'T17:00:00-03:00',end:next+'T19:00:00-03:00'}],volunteers:[{...input.volunteers[0],availableDates:[date,next]}]}});
  const r=request(s);
  assert.throws(()=>preparePublication(s,r),/REST_CONFIRMATION_REQUIRED/);
  assert.equal(preparePublication(s,{...r,confirmRestRelaxation:true}).warnings[0].code,'REST_RELAXED');
});
