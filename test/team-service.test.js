'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {prepareTeamCreation}=require('../src/services/team-service');
const org={id:'church',active:true,enabledModules:['ministries'],entitlements:['ministries']};
const context={uid:'admin',organization:org,platformActive:true,member:{uid:'admin',organizationId:'church',role:'admin',status:'active'}};
const req={organizationId:'church',name:'  Ministério   Infantil ',kind:'general'};
test('admin creates a custom ministry without a fixed nine-team limit',()=>{
 const existing=Array.from({length:30},(_,i)=>({id:'t'+i,organizationId:'church',name:'Equipe '+i}));
 const team=prepareTeamCreation(context,req,existing,'new-id');
 assert.equal(team.name,'Ministério Infantil');assert.equal(team.id,'new-id');assert.equal(team.repertoireEnabled,false);
});
test('worship template enables repertoire regardless of team name',()=>{
 const team=prepareTeamCreation(context,{...req,name:'Adoração Jovem',kind:'worship'},[],'new-id');
 assert.equal(team.repertoireEnabled,true);
});
test('duplicate names including archived teams and equivalent accents or spaces are rejected',()=>{
 assert.throws(()=>prepareTeamCreation(context,req,[{id:'old',organizationId:'church',name:'MINISTERIO INFANTIL',active:false}],'new-id'),/DUPLICATE_TEAM/);
});
test('forged permissions and foreign organization are rejected',()=>{
 assert.throws(()=>prepareTeamCreation({...context,member:{...context.member,role:'member'}},{...req,role:'admin'},[],'new-id'),/FORBIDDEN/);
 assert.throws(()=>prepareTeamCreation(context,{...req,organizationId:'other'},[],'new-id'),/SCOPE_MISMATCH/);
 assert.throws(()=>prepareTeamCreation(context,req,[{id:'t',organizationId:'other',name:'Other'}],'new-id'),/SCOPE_MISMATCH/);
});
test('maintenance, invalid name, invalid template and duplicate IDs are rejected',()=>{
 assert.throws(()=>prepareTeamCreation({...context,platformActive:false},req,[],'new-id'),/MODULE_UNAVAILABLE/);
 assert.throws(()=>prepareTeamCreation(context,{...req,name:' '},[],'new-id'),/INVALID_NAME/);
 assert.throws(()=>prepareTeamCreation(context,{...req,kind:'admin'},[],'new-id'),/INVALID_KIND/);
 assert.throws(()=>prepareTeamCreation(context,req,[{id:'new-id',organizationId:'church',name:'Outra equipe'}],'new-id'),/DUPLICATE_TEAM/);
});
