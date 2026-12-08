'use strict';
const {prepareTeamCreation,nameKey}=require('./team-service');
const {prepareRepertoirePublication}=require('./repertoire-service');
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
function check(ok,reason){if(!ok)throw new Error(reason)}
// UID MUST come from verified, revocation-checked Auth, not a request body.
// Each operation rereads authorization and control inside the write transaction.
function makeInstitutionWrites({db,hashName,newId,now=()=>Date.now()}={}){
  check(db&&typeof db.runTransaction==='function'&&typeof db.doc==='function'&&typeof hashName==='function'&&typeof newId==='function','INVALID_BACKEND');
  const ref=path=>db.doc(path);
  const read=async(tx,path)=>{const s=await tx.get(ref(path));return s.exists?s.data():null;};
  async function context(tx,uid,orgId,teamId){
    check(id(uid)&&id(orgId)&&(teamId===undefined||id(teamId)),'INVALID_SCOPE');
    const root='organizations/'+orgId;
    const member=await read(tx,root+'/members/'+uid);
    check(member&&member.uid===uid&&member.organizationId===orgId&&member.status==='active','FORBIDDEN');
    const organization=await read(tx,root),control=await read(tx,'platform/control');
    check(organization&&organization.id===orgId&&organization.active===true,'FORBIDDEN');
    check(control&&control.active===true,'MAINTENANCE');
    const ctx={uid,member,organization,platformActive:true};
    if(teamId!==undefined){
      ctx.team=await read(tx,root+'/teams/'+teamId);
      ctx.teamMembership=await read(tx,root+'/teams/'+teamId+'/members/'+uid);
      check(ctx.team&&ctx.team.id===teamId&&ctx.team.organizationId===orgId,'FORBIDDEN');
    }
    return {root,ctx};
  }
  async function createTeam(uid,request){
    check(request&&id(request.organizationId),'INVALID_SCOPE');
    const teamId=newId();check(id(teamId),'INVALID_ID');
    // Full, normalized name digest prevents unsafe document paths.
    const key=hashName(nameKey(request.name));check(typeof key==='string'&&/^[a-f0-9]{64}$/.test(key),'INVALID_DIGEST');
    return db.runTransaction(async tx=>{
      const {root,ctx}=await context(tx,uid,request.organizationId);
      const registry=await read(tx,root+'/internal/teamCatalog');
      // Migration must first seed reservations for ALL existing teams, including archived.
      check(registry&&registry.nameIndexReady===true,'CATALOG_NOT_READY');
      const team=prepareTeamCreation(ctx,request,[],teamId);
      const namePath=root+'/teamNames/'+key,teamPath=root+'/teams/'+teamId;
      check(!(await read(tx,namePath))&&!(await read(tx,teamPath)),'DUPLICATE_TEAM');
      tx.create(ref(namePath),{teamId,nameKey:team.nameKey});
      tx.create(ref(teamPath),{...team,createdAtMs:now()});
      return team;
    });
  }
  async function publishRepertoire(uid,request){
    check(request&&id(request.organizationId)&&id(request.teamId)&&id(request.eventId)&&Array.isArray(request.songs)&&request.songs.length<=50,'INVALID_SCOPE');
    const versionId=newId();check(id(versionId),'INVALID_ID');
    const nextRevision=newId();check(id(nextRevision),'INVALID_ID');
    return db.runTransaction(async tx=>{
      const {root,ctx}=await context(tx,uid,request.organizationId,request.teamId);
      const eventPath=root+'/events/'+request.eventId;
      const event=await read(tx,eventPath);
      check(event&&event.id===request.eventId&&typeof event.repertoireRevision==='string','INVALID_EVENT');
      check(event.repertoireRevision!==nextRevision,'INVALID_REVISION');
      const library=[];
      for(const row of request.songs){
        check(row&&id(row.songId),'INVALID_SONG_ID');
        const song=await read(tx,root+'/songs/'+row.songId);
        if(song&&song.id===row.songId)library.push(song);
      }
      const plan=prepareRepertoirePublication({...ctx,event,revision:event.repertoireRevision,library},request);
      const published={...plan,status:'published',versionId,publishedAtMs:now()};
      const versionPath=eventPath+'/repertoireVersions/'+versionId;
      const outboxPath=root+'/notificationJobs/'+versionId;
      check(!(await read(tx,versionPath))&&!(await read(tx,outboxPath)),'DUPLICATE_VERSION');
      // Atomic official record, pointer and outbox. No network calls inside transaction.
      tx.create(ref(versionPath),published);
      tx.update(ref(eventPath),{currentRepertoireVersionId:versionId,repertoireRevision:nextRevision});
      tx.create(ref(outboxPath),{kind:'repertoire',organizationId:request.organizationId,eventId:request.eventId,versionId,status:'pending',createdAtMs:now()});
      return {status:'published',versionId,revision:nextRevision};
    });
  }
  return {createTeam,publishRepertoire};
}
module.exports={makeInstitutionWrites};
