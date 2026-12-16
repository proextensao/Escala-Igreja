'use strict';
// The standard node --test runner can discover this file. Keep the emulator
// suite opt-in and do not load optional dependencies outside an emulator run.
const emulatorHost=process.env.FIRESTORE_EMULATOR_HOST;
if(!emulatorHost){
 require('node:test').test('Firestore emulator authorization suite',{skip:'Run via firebase emulators:exec'},()=>{});
}else{
 if(!/^(?:127\.0\.0\.1|localhost|\[::1\]):\d+$/.test(emulatorHost))throw new Error('Refusing a non-local Firestore emulator');
const {test,before,after,beforeEach}=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,collection,getDoc,getDocs,setDoc,serverTimestamp}=require('firebase/firestore');
let env;
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-petrus',firestore:{rules:readFileSync(join(__dirname,'../petrus.firestore.rules'),'utf8')}})});
after(async()=>{if(env)await env.cleanup()});
beforeEach(async()=>{
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore();
 const seed={
 'platform/control':{active:true},
 'organizations/nacao-santa':{id:'nacao-santa',active:true,enabledModules:['ministries','schedules']},
 'organizations/other':{id:'other',active:true,entitlements:['ministries'],enabledModules:['ministries']},
 'organizations/nacao-santa/members/admin':{uid:'admin',organizationId:'nacao-santa',role:'admin',status:'active'},
 'organizations/nacao-santa/members/vol':{uid:'vol',organizationId:'nacao-santa',role:'member',status:'active'},
 'organizations/nacao-santa/members/revoked':{uid:'revoked',organizationId:'nacao-santa',role:'admin',status:'revoked'},
 'organizations/other/members/otherAdmin':{uid:'otherAdmin',organizationId:'other',role:'admin',status:'active'},
 'users/admin/organizations/nacao-santa':{organizationId:'nacao-santa'},
 'organizations/nacao-santa/teams/music':{id:'music',organizationId:'nacao-santa',name:'Louvor',active:true},
 'organizations/nacao-santa/teams/music/members/vol':{uid:'vol',organizationId:'nacao-santa',teamId:'music',role:'volunteer',status:'active'},
 'organizations/nacao-santa/teams/music/scheduleMonths/2027-01':{organizationId:'nacao-santa',teamId:'music',month:'2027-01',currentVersionId:'v2'},
 'organizations/nacao-santa/teams/music/scheduleMonths/2027-01/versions/v2':{status:'published'},
 'organizations/nacao-santa/teams/music/scheduleMonths/2027-01/versions/v1':{status:'published'},
 'organizations/nacao-santa/internal/scheduleLedger':{ready:true}
 };
 await Promise.all(Object.entries(seed).map(([path,data])=>setDoc(doc(db,path),data)));
 });
});
const user=uid=>env.authenticatedContext(uid).firestore(), teamPath='organizations/nacao-santa/teams/new';
const team=(uid='admin')=>({id:'new',organizationId:'nacao-santa',name:'Recepção',active:true,createdBy:uid,createdAt:serverTimestamp(),allowUnfilledPublication:false});
test('authenticated directory owner, no anonymous or cross user',async()=>{await assertSucceeds(getDocs(collection(user('admin'),'users/admin/organizations')));await assertFails(getDocs(collection(user('vol'),'users/admin/organizations')));await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'organizations/nacao-santa')))});
test('all direct team creation denied, including administrators',async()=>{await assertFails(setDoc(doc(user('vol'),teamPath),team('vol')));await assertFails(setDoc(doc(user('otherAdmin'),teamPath),team('otherAdmin')));await assertFails(setDoc(doc(user('revoked'),teamPath),team('revoked')));await assertFails(setDoc(doc(user('admin'),teamPath),team()))});
test('reject forged org, creator, additional fields, and client role elevation',async()=>{const db=user('admin');await assertFails(setDoc(doc(db,teamPath),{...team(),organizationId:'other'}));await assertFails(setDoc(doc(db,teamPath),{...team(),createdBy:'vol'}));await assertFails(setDoc(doc(db,teamPath),{...team(),role:'admin'}));await assertFails(setDoc(doc(user('vol'),'organizations/nacao-santa/members/vol'),{role:'admin'},{merge:true}))});
test('organization directory isolated and protected ledger not exposed',async()=>{await assertSucceeds(getDocs(collection(user('admin'),'organizations/nacao-santa/teams')));await assertFails(getDocs(collection(user('otherAdmin'),'organizations/nacao-santa/teams')));await assertFails(getDoc(doc(user('admin'),'organizations/nacao-santa/internal/scheduleLedger')))});
test('schedule current version for team member, not historic or cross organization; client cannot publish',async()=>{const p='organizations/nacao-santa/teams/music/scheduleMonths/2027-01';await assertSucceeds(getDoc(doc(user('vol'),p)));await assertSucceeds(getDoc(doc(user('vol'),p+'/versions/v2')));await assertFails(getDoc(doc(user('vol'),p+'/versions/v1')));await assertFails(getDoc(doc(user('otherAdmin'),p)));await assertFails(setDoc(doc(user('admin'),p),{currentVersionId:'v3'},{merge:true}))});
test('platform suspended denies access and write',async()=>{await env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),'platform/control'),{active:false}));await assertFails(getDoc(doc(user('admin'),'organizations/nacao-santa')));await assertFails(setDoc(doc(user('admin'),teamPath),team()))});

test('clients cannot grant platform ownership, organization membership, directory or invitation',async()=>{
 const db=user('admin');for(const path of ['platform/control/owners/admin','organizationRequests/admin','users/admin/organizations/other','organizations/other/members/admin','teamInvites/forged','organizations/nacao-santa/teams/music/members/admin','users/admin/accessRequests/nacao-santa~music'])await assertFails(setDoc(doc(db,path),{uid:'admin',active:true,role:'admin'}));
});
}
