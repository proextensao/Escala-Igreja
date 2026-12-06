'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const {createRepertoireDraft,prepareRepertoirePublication,planRepertoireNotices,chordUrl}=require('../src/services/repertoire-service');
const org={id:'o',active:true,enabledModules:['schedules'],entitlements:['schedules']};
const member=uid=>({uid,organizationId:'o',role:'member',status:'active'});
const snapshot={uid:'leader',member:member('leader'),teamMembership:{uid:'leader',organizationId:'o',teamId:'w',status:'active',role:'leader'},organization:org,team:{id:'w',organizationId:'o',active:true,repertoireEnabled:true},event:{id:'e',organizationId:'o',repertoireTeamId:'w',status:'scheduled'},platformActive:true,revision:'r1',library:[{id:'a',organizationId:'o',active:true,title:'Música A',artist:'Grupo A',videoId:'abcdefghijk',chordUrl:'https://www.cifraclub.com.br/grupo-a/musica-a/'},{id:'b',organizationId:'o',active:true,title:'Música B',artist:'Grupo B'},{id:'c',organizationId:'other',active:true,title:'Privada'}]};
const request={organizationId:'o',teamId:'w',eventId:'e',revision:'r1',songs:[{songId:'b',key:'Bb',title:'forged'},{songId:'a',key:'F#m',bpm:90}]};
test('draft preserves order, event key and authoritative music metadata',()=>{
  const d=createRepertoireDraft(snapshot,request);
  assert.equal(d.status,'draft');assert.equal(d.songs[0].title,'Música B');assert.equal(d.songs[0].position,1);assert.equal(d.songs[1].key,'F#m');assert.equal(d.songs[1].watchUrl,'https://www.youtube.com/watch?v=abcdefghijk');
});
test('other church, team, revoked leader, disabled module and cancelled event cannot edit',()=>{
  for(const s of [{...snapshot,team:{...snapshot.team,organizationId:'other'}},{...snapshot,teamMembership:{...snapshot.teamMembership,teamId:'other'}},{...snapshot,member:{...snapshot.member,status:'revoked'}},{...snapshot,event:{...snapshot.event,status:'cancelled'}}]) assert.throws(()=>createRepertoireDraft(s,request),/FORBIDDEN/);
  assert.throws(()=>createRepertoireDraft({...snapshot,platformActive:false},request),/MODULE_UNAVAILABLE/);
});
test('cross-tenant music, duplicates, invalid keys and tempo rejected',()=>{
  for(const songs of [[{songId:'c'}],[{songId:'a'},{songId:'a'}],[{songId:'a',key:'invalid'}],[{songId:'a',bpm:999}]]) assert.throws(()=>createRepertoireDraft(snapshot,{...request,songs}));
});
test('external chords accept only approved host and song path, reject tracking and credentials',()=>{
  assert.equal(chordUrl('https://cifraclub.com.br/artist/song/'),'https://cifraclub.com.br/artist/song/');
  for(const url of ['http://cifraclub.com.br/a/b/','https://cifraclub.com.br.evil.test/a/b/','https://user@cifraclub.com.br/a/b/','https://cifraclub.com.br/a/b/?uid=x','https://cifraclub.com.br/search/','javascript:alert(1)','https://cifraclub.com.br/a/b/\n']) assert.throws(()=>chordUrl(url),/INVALID_CHORD_URL/);
});
test('publish requires confirmation, current revision and nonempty repertoire',()=>{
  assert.throws(()=>prepareRepertoirePublication(snapshot,request),/CONFIRMATION_REQUIRED/);
  assert.throws(()=>prepareRepertoirePublication(snapshot,{...request,confirmed:true,revision:'r0'}),/STALE_DRAFT/);
  assert.throws(()=>prepareRepertoirePublication(snapshot,{...request,confirmed:true,songs:[]}),/EMPTY_REPERTOIRE/);
  assert.equal(prepareRepertoirePublication(snapshot,{...request,confirmed:true}).status,'publication-ready');
});
const published={status:'published',organizationId:'o',eventId:'e',versionId:'v1'};
const participant=uid=>({uid,organizationId:'o',eventId:'e',member:member(uid),canReadRepertoire:true,notify:true,assigned:true});
test('notice plan ignores drafts, other churches, revoked and unauthorized participants; deduplicates',()=>{
  const participants=[participant('a'),participant('a'),{...participant('b'),organizationId:'other'},{...participant('c'),member:{...member('c'),status:'revoked'}},{...participant('d'),canReadRepertoire:false},{...participant('f'),assigned:false},{...participant('g'),assigned:false,explicitParticipant:true},{...participant('h'),eventId:'other'}];
  const args={organization:org,platformActive:true,published,participants};
  const rows=planRepertoireNotices(args);
  assert.deepEqual(rows.map(r=>r.uid),['a','g']);
  assert.deepEqual(planRepertoireNotices({...args,published:{...published,status:'draft'}}),[]);
  assert.deepEqual(planRepertoireNotices({...args,platformActive:false}),[]);
  assert.equal(rows[0].dedupeKey,planRepertoireNotices(args)[0].dedupeKey);
  assert.equal(JSON.stringify(rows).includes('Música A'),false);
});
