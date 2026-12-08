'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {makeContextLoader}=require('../src/services/firebase-context');
const root='organizations/church';
const request={authorization:'Bearer abc.def.ghi',organizationId:'church',teamId:'sound',requireManager:true};
function fixture(overrides={},decoded={uid:'leader',role:'admin'}) {
  const records={
    [root]:{id:'church',active:true},
    [root+'/members/leader']:{uid:'leader',organizationId:'church',role:'member',status:'active'},
    [root+'/teams/sound']:{id:'sound',organizationId:'church',active:true},
    [root+'/teams/sound/members/leader']:{uid:'leader',organizationId:'church',teamId:'sound',role:'leader',status:'active'},
    'platform/control':{active:true},...overrides
  };
  const reads=[], checks=[];
  const auth={verifyIdToken:async(token,revoked)=>{checks.push({token,revoked});if(decoded instanceof Error)throw decoded;return decoded;}};
  const db={doc:path=>({get:async()=>{reads.push(path);return {exists:!!records[path],data:()=>records[path]};}})};
  return {load:makeContextLoader({auth,db}),reads,checks};
}
test('verified identity and trusted records determine leader context',async()=>{
  const f=fixture(), c=await f.load({...request,uid:'forged',role:'admin'});
  assert.equal(c.uid,'leader');assert.equal(c.member.role,'member');assert.equal(c.teamMembership.role,'leader');
  assert.deepEqual(f.checks,[{token:'abc.def.ghi',revoked:true}]);
});
test('invalid and revoked tokens never read institutional records',async()=>{
  const f=fixture({},new Error('revoked'));
  await assert.rejects(()=>f.load(request),/UNAUTHENTICATED/);assert.equal(f.reads.length,0);
  await assert.rejects(()=>f.load({...request,authorization:'Bearer invalid'}),/UNAUTHENTICATED/);
});
test('foreign, suspended and missing membership stop before loading institution',async()=>{
  for (const member of [null,{uid:'leader',organizationId:'other',role:'admin',status:'active'},{uid:'leader',organizationId:'church',role:'admin',status:'suspended'}]) {
    const f=fixture({[root+'/members/leader']:member});
    await assert.rejects(()=>f.load(request),/FORBIDDEN/);assert.deepEqual(f.reads,[root+'/members/leader']);
  }
});
test('rejects path manipulation and missing team in manager context',async()=>{
  const f=fixture();
  await assert.rejects(()=>f.load({...request,organizationId:'../other'}),/INVALID_SCOPE/);
  await assert.rejects(()=>f.load({...request,teamId:undefined}),/INVALID_SCOPE/);
  assert.equal(f.reads.length,0);
});
test('disabled institution or missing operational state fails closed',async()=>{
  await assert.rejects(()=>fixture({[root]:{id:'church',active:false}}).load(request),/FORBIDDEN/);
  await assert.rejects(()=>fixture({'platform/control':null}).load(request),/MAINTENANCE/);
});
test('volunteer may enter own team but cannot use manager context',async()=>{
  const f=fixture({[root+'/teams/sound/members/leader']:{uid:'leader',organizationId:'church',teamId:'sound',role:'volunteer',status:'active'}});
  await assert.rejects(()=>f.load(request),/FORBIDDEN/);
  assert.equal((await f.load({...request,requireManager:false})).teamMembership.role,'volunteer');
});
test('foreign team or missing membership rejected; institutional admin can manage own team',async()=>{
  await assert.rejects(()=>fixture({[root+'/teams/sound']:{id:'sound',organizationId:'other',active:true}}).load(request),/FORBIDDEN/);
  await assert.rejects(()=>fixture({[root+'/teams/sound/members/leader']:null}).load(request),/FORBIDDEN/);
  const f=fixture({[root+'/members/leader']:{uid:'leader',organizationId:'church',role:'admin',status:'active'},[root+'/teams/sound/members/leader']:null});
  assert.equal((await f.load(request)).member.role,'admin');
});
