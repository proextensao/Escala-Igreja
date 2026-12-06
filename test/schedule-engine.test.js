'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateSchedule } = require('../src/domain/schedule-engine');

function cases(test, assert, generateSchedule) {
  const org='org1', team='som', d='2027-01-03';
  const slot=(id,role='som',group='general')=>({id,role,group});
  const event=(id,date=d,slots=[slot('s')],start='17:00:00',end='19:00:00')=>({id,organizationId:org,teamId:team,date,start:date+'T'+start+'-03:00',end:date+'T'+end+'-03:00',slots});
  const volunteer=(uid,roles=['som'],availableDates=[d],monthlyLimit=3)=>({uid,organizationId:org,teamId:team,roles,availableDates,monthlyLimit,active:true});
  const run=(events,volunteers,extra={})=>generateSchedule({organizationId:org,teamId:team,events,volunteers,...extra});
  test('deterministic and independent of volunteer input order',()=>{
    const events=[event('e')], volunteers=[volunteer('b'),volunteer('a')];
    assert.deepEqual(run(events,volunteers),run(events,[...volunteers].reverse()));
    assert.equal(run(events,volunteers).assignments[0].uid,'a');
  });
  test('no qualification, missing availability or inactive volunteer produces vacancy',()=>{
    const r=run([event('e')],[volunteer('a',['other']),volunteer('b',['som'],[]),{...volunteer('c'),active:false}]);
    assert.equal(r.assignments[0].uid,null); assert.equal(r.warnings[0].code,'UNFILLED');
  });
  test('published conflict by UID blocks overlapping time, not adjacent time',()=>{
    const p={uid:'a',organizationId:org,teamId:'louvor',eventId:'x',date:d,start:d+'T16:00:00-03:00',end:d+'T18:00:00-03:00',status:'published'};
    assert.equal(run([event('e')],[volunteer('a')],{publishedAssignments:[p]}).assignments[0].uid,null);
    assert.equal(run([event('e',d,[slot('s')],'18:00:00','20:00:00')],[volunteer('a')],{publishedAssignments:[p]}).assignments[0].uid,'a');
  });
  test('dual voice/instrument counts one event and prohibits second voice',()=>{
    const r=run([event('e',d,[slot('i','guitar','instrument'),slot('v1','vocal','voice'),slot('v2','vocal','voice')])],[volunteer('a',['guitar','vocal'],[d],1)],{allowDualRole:true});
    assert.equal(r.assignments.filter(a=>a.uid==='a').length,2);
    assert.equal(r.assignments.filter(a=>a.uid==='a'&&a.group==='voice').length,1);
    assert.equal(r.warnings.length,1);
  });
  test('monthly cap cannot be relaxed',()=>{
    const d2='2027-01-10';
    const r=run([event('e'),event('f',d2)],[volunteer('a',['som'],[d,d2],1)],{allowRestRelaxation:true});
    assert.equal(r.assignments.filter(a=>a.uid==='a').length,1);
  });
  test('rest relaxation requires explicit option and emits warning',()=>{
    const d2='2027-01-05', es=[event('e'),event('f',d2)],vs=[volunteer('a',['som'],[d,d2])];
    assert.equal(run(es,vs).assignments[1].uid,null);
    const r=run(es,vs,{allowRestRelaxation:true});
    assert.equal(r.assignments[1].uid,'a'); assert.equal(r.warnings[0].code,'REST_RELAXED');
  });
  test('scarce qualified role is assigned before flexible role',()=>{
    const r=run([event('e',d,[slot('a','general'),slot('z','special')])],[volunteer('a',['general','special']),volunteer('b',['general'])]);
    assert.equal(r.warnings.length,0); assert.equal(r.assignments.find(a=>a.role==='special').uid,'a');
  });
  test('invalid organization, duplicated identity, draft history or regenerated history is rejected',()=>{
    const p={uid:'a',organizationId:org,teamId:team,eventId:'e',date:d,start:d+'T16:00:00-03:00',end:d+'T18:00:00-03:00',status:'published'};
    assert.throws(()=>run([event('e')],[{...volunteer('a'),organizationId:'org2'}]));
    assert.throws(()=>run([event('e')],[volunteer('a'),volunteer('a')]));
    assert.throws(()=>run([event('e')],[volunteer('a')],{publishedAssignments:[{...p,status:'draft'}]}));
    assert.throws(()=>run([event('e')],[volunteer('a')],{publishedAssignments:[p]}));
  });
}

cases(test, assert, generateSchedule);

test('transition buffer blocks adjacent commitments only when configured', () => {
  const org='o', team='t', date='2027-01-03';
  const event={id:'e',organizationId:org,teamId:team,date,start:date+'T18:00:00-03:00',end:date+'T19:00:00-03:00',slots:[{id:'s',role:'sound',group:'general'}]};
  const volunteer={uid:'a',organizationId:org,teamId:team,roles:['sound'],availableDates:[date],monthlyLimit:2,active:true};
  const previous={uid:'a',organizationId:org,teamId:'other',eventId:'p',date,start:date+'T17:00:00-03:00',end:date+'T18:00:00-03:00',status:'published'};
  const input={organizationId:org,teamId:team,events:[event],volunteers:[volunteer],publishedAssignments:[previous]};
  assert.equal(generateSchedule(input).assignments[0].uid,'a');
  assert.equal(generateSchedule({...input,minTransitionMinutes:15}).assignments[0].uid,null);
  assert.throws(()=>generateSchedule({...input,minTransitionMinutes:-1}));
  assert.throws(()=>generateSchedule({...input,events:[{...event,start:date+'T24:00:00-03:00',end:'2027-01-04T01:00:00-03:00'}]}));
});
test('prior published service breaks equal monthly workload ties', () => {
  const date='2027-01-10', org='o', team='t';
  const event={id:'e',organizationId:org,teamId:team,date,start:date+'T18:00:00-03:00',end:date+'T19:00:00-03:00',slots:[{id:'s',role:'sound',group:'general'}]};
  const volunteer={organizationId:org,teamId:team,roles:['sound'],availableDates:[date],monthlyLimit:2,active:true};
  const previous={uid:'a',organizationId:org,teamId:team,eventId:'p',date:'2026-12-20',start:'2026-12-20T17:00:00-03:00',end:'2026-12-20T18:00:00-03:00',status:'published'};
  assert.equal(generateSchedule({organizationId:org,teamId:team,events:[event],volunteers:[{...volunteer,uid:'a'},{...volunteer,uid:'b'}],publishedAssignments:[previous]}).assignments[0].uid,'b');
});
