'use strict';
const { test }=require('node:test');
const assert=require('node:assert/strict');
const {suggestMusic,makeMusicSearch,youtubeWatchUrl}=require('../src/services/music-search');
const context={uid:'leader',member:{uid:'leader',organizationId:'o',status:'active',role:'member'},teamMembership:{uid:'leader',organizationId:'o',teamId:'w',status:'active',role:'leader'},organization:{id:'o',active:true,enabledModules:['schedules'],entitlements:['schedules']},team:{id:'w',organizationId:'o',active:true,repertoireEnabled:true},platformActive:true};
const library=[{id:'1',organizationId:'o',active:true,title:'Canção de Teste',artist:'Grupo Alfa',videoId:'abcdefghijk',privateNotes:'not returned'},{id:'2',organizationId:'other',active:true,title:'Canção de Teste',artist:'Grupo Alfa'},{id:'3',organizationId:'o',active:false,title:'Canção de Teste',artist:'Grupo Alfa'}];
const req={query:'Canção & Alfa',explicit:true};
const result={id:{videoId:'abcdefghijk'},snippet:{title:'Versão de teste',channelTitle:'Canal de teste'}};
const config={apiKey:'synthetic-key',reserveSearch:async()=>true,timeoutSignal:()=>undefined,fetchImpl:async()=>({ok:true,json:async()=>({items:[result]})})};
test('local suggestions normalize accents and case, scope tenant, and minimize returned data',()=>{
  const rows=suggestMusic(context,'CANCAO alfa',library);
  assert.equal(rows.length,1);assert.equal(rows[0].id,'1');assert.equal(rows[0].privateNotes,undefined);
  assert.deepEqual(suggestMusic(context,'a',library),[]);
});
test('revoked, other ministry and maintenance contexts cannot search',()=>{
  assert.throws(()=>suggestMusic({...context,teamMembership:{...context.teamMembership,status:'revoked'}},'teste',library),/FORBIDDEN/);
  assert.throws(()=>suggestMusic({...context,team:{...context.team,id:'other'}},'teste',library),/FORBIDDEN/);
  assert.throws(()=>suggestMusic({...context,platformActive:false},'teste',library),/MODULE_UNAVAILABLE/);
});
test('invalid queries and unsafe video identifiers are rejected',()=>{
  assert.throws(()=>suggestMusic(context,'a'.repeat(121),library),/INVALID_QUERY/);
  assert.throws(()=>youtubeWatchUrl('https://evil.example'),/INVALID_VIDEO/);
  assert.equal(youtubeWatchUrl('abcdefghijk'),'https://www.youtube.com/watch?v=abcdefghijk');
});
test('external search requires explicit action and does not spend quota otherwise',async()=>{
  let calls=0;const search=makeMusicSearch({...config,reserveSearch:async()=>{calls++;return true}});
  await assert.rejects(()=>search(context,{query:'teste'}),/EXPLICIT_SEARCH_REQUIRED/);assert.equal(calls,0);
});
test('missing configuration and exhausted budget never call provider',async()=>{
  let calls=0;const fetchImpl=async()=>{calls++;throw Error('unexpected')};
  assert.equal((await makeMusicSearch({fetchImpl})(context,req)).reason,'NOT_CONFIGURED');
  assert.equal((await makeMusicSearch({...config,fetchImpl,reserveSearch:async()=>false})(context,req)).reason,'LIMIT_REACHED');
  assert.equal((await makeMusicSearch({...config,fetchImpl,reserveSearch:async()=>{throw Error('offline')}})(context,req)).reason,'LIMIT_UNAVAILABLE');
  assert.equal(calls,0);
});
test('official search encodes query, deduplicates videos and returns no private data or inferred metadata',async()=>{
  let called=0;const search=makeMusicSearch({...config,fetchImpl:async(url,options)=>{
    called++;assert.equal(url.includes('q=Can%C3%A7%C3%A3o%20%26%20Alfa'),true);assert.equal(url.includes('leader'),false);assert.equal(options.redirect,'error');
    return {ok:true,json:async()=>({items:[result,result,{id:{videoId:'bad'},snippet:{title:'bad',channelTitle:'bad'}}]})};
  }});
  const data=await search(context,req);assert.equal(called,1);assert.equal(data.status,'ok');assert.equal(data.results.length,1);
  assert.equal(data.results[0].videoTitle,'Versão de teste');assert.equal(data.results[0].artist,undefined);
  assert.equal(JSON.stringify(data).includes('synthetic-key'),false);
});
test('provider quota, network and malformed data give safe fallback without exposing credentials',async()=>{
  for(const fetchImpl of [async()=>({ok:false,status:429}),async()=>{throw Error('synthetic-key')},async()=>({ok:true,json:async()=>({})})]){
    const data=await makeMusicSearch({...config,fetchImpl})(context,req);
    assert.equal(data.status,'fallback');assert.equal(data.fallbackUrl.startsWith('https://www.youtube.com/'),true);assert.equal(JSON.stringify(data).includes('synthetic-key'),false);
  }
});
