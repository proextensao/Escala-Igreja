'use strict';
const {randomUUID,randomBytes,createHash}=require('node:crypto');
const {isActiveMember,canManageTeam}=require('../domain/access-policy');
const {MODULES}=require('../domain/module-policy');
const {makeTeamInvites}=require('./team-invites');
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const validText=(v,min,max)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\u0000-\u001f\u007f]/.test(v);
const permissions=['aid.review','pastoral.respond','prayer.review','communications.publish','finance.manage'];
function check(x,code){if(!x)throw new Error(code)}
function makeIdentity({auth,db,now=Date.now,newId=randomUUID,newSecret=()=>randomBytes(32).toString('base64url')}={}){
 check(auth&&db,'INVALID_BACKEND');
 const ref=p=>db.doc(p),read=async(tx,p)=>{const x=await tx.get(ref(p));return x.exists?x.data():null};
 const get=async p=>{const x=await ref(p).get();return x.exists?x.data():null};
 const list=async p=>(await db.collection(p).get()).docs;
 const hash=s=>createHash('sha256').update(s).digest('hex');
 async function reserve(uid,op){
  const p='platform/control/identityRateLimits/'+hash(uid+'\0'+op),window=Math.floor(now()/60000);
  return db.runTransaction(async tx=>{const old=await read(tx,p);if(old&&(!Number.isSafeInteger(old.window)||!Number.isSafeInteger(old.count)||old.count<1||old.window>window))throw new Error('INVALID_RATE_STATE');
   const n=old?.window===window?old.count:0;if(n>=(op==='session'?30:8))return false;
   tx.set(ref(p),{window,count:n+1});return true});
 }
 const invites=makeTeamInvites({db,newSecret,hashSecret:hash,reserveAttempt:uid=>reserve(uid,'redeem-code'),now});
 async function verified(authorization){
  check(typeof authorization==='string'&&/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authorization),'UNAUTHENTICATED');
  let t;try{t=await auth.verifyIdToken(authorization.slice(7),true)}catch{throw new Error('UNAUTHENTICATED')}
  check(id(t.uid)&&t.email_verified===true&&t.firebase?.sign_in_provider==='google.com','UNAUTHENTICATED');return t.uid;
 }
 async function active(tx){const p=await read(tx,'platform/control');check(p?.active===true,'MAINTENANCE')}
 async function owner(tx,uid){await active(tx);const x=await read(tx,'platform/control/owners/'+uid);check(x?.uid===uid&&x.active===true,'FORBIDDEN')}
 async function orgAdmin(tx,uid,org){check(id(org),'INVALID_SCOPE');await active(tx);const root='organizations/'+org;const [o,m]=await Promise.all([read(tx,root),read(tx,root+'/members/'+uid)]);check(o?.id===org&&o.active===true&&isActiveMember(uid,org,m)&&m.role==='admin','FORBIDDEN');return root}
 async function targetGoogle(uid){check(id(uid),'INVALID_TARGET');let u;try{u=await auth.getUser(uid)}catch{throw new Error('INVALID_TARGET')}check(u.uid===uid&&!u.disabled&&u.emailVerified&&u.providerData.some(x=>x.providerId==='google.com'),'INVALID_TARGET');return u}
 async function session(uid){
  const control=await get('platform/control');check(control?.active===true,'MAINTENANCE');
  const o=await get('platform/control/owners/'+uid),ownerAccess=o?.uid===uid&&o.active===true;
  const directory=await list('users/'+uid+'/organizations');
  const organizations=[];
  for(const entry of directory){const orgId=entry.id;if(!id(orgId)||entry.data().organizationId!==orgId)continue;
   const root='organizations/'+orgId;const [org,m]=await Promise.all([get(root),get(root+'/members/'+uid)]);
   if(org?.id!==orgId||org.active!==true||!isActiveMember(uid,orgId,m))continue;
   const rows=await list(root+'/teams');
   const teams=[];
   for(const row of rows){const t=row.data();if(!id(row.id)||t.id!==row.id||t.organizationId!==orgId||t.active!==true)continue;
    const membership=await get(root+'/teams/'+row.id+'/members/'+uid);
    const teamRole=membership?.uid===uid&&membership.organizationId===orgId&&membership.teamId===row.id&&membership.status==='active'&&['leader','volunteer'].includes(membership.role)?membership.role:null;
    if(teamRole||m.role==='admin')teams.push({id:row.id,name:String(t.name||row.id),role:teamRole});
   }
   organizations.push({id:orgId,name:String(org.name||orgId),role:m.role,permissions:(Array.isArray(m.permissions)?m.permissions:[]).filter(x=>permissions.includes(x)),teams});
  }
  const request=await get('organizationRequests/'+uid);
  const requests=await list('users/'+uid+'/accessRequests');
  return {uid,owner:ownerAccess,organizations,request:request?{name:request.name,status:request.status}:null,joins:requests.map(x=>x.data()).filter(x=>x.uid===uid).map(({organizationId,teamId,status})=>({organizationId,teamId,status}))};
 }
 async function requestChurch(uid,b){
  check(validText(b.name,2,100)&&validText(b.city,2,100)&&/^[A-Z]{2}$/.test(b.uf),'INVALID_FIELDS');
  return db.runTransaction(async tx=>{await active(tx);const p='organizationRequests/'+uid;const old=await read(tx,p);check(!old||['rejected','approved'].includes(old.status),'REQUEST_EXISTS');
   tx.set(ref(p),{uid,name:b.name.trim(),city:b.city.trim(),uf:b.uf,status:'pending',requestedAtMs:now()});return {status:'pending'}});
 }
 async function ownerQueue(uid){const rows=await db.runTransaction(async tx=>{await owner(tx,uid);return (await tx.get(db.collection('organizationRequests').where('status','==','pending').limit(100))).docs});
  return {requests:rows.map(x=>x.data()).filter(x=>id(x.uid)&&x.status==='pending').map(({uid,name,city,uf})=>({uid,name,city,uf}))};}
 async function decideChurch(uid,b){
  check(id(b.targetUid)&&typeof b.approved==='boolean','INVALID_FIELDS');
  await db.runTransaction(tx=>owner(tx,uid));if(b.approved)await targetGoogle(b.targetUid);
  const orgId=b.pilot===true?'nacao-santa':newId();check(id(orgId),'INVALID_ID');
  return db.runTransaction(async tx=>{await owner(tx,uid);const p='organizationRequests/'+b.targetUid;const request=await read(tx,p);check(request?.uid===b.targetUid&&request.status==='pending','REQUEST_UNAVAILABLE');
   if(!b.approved){tx.update(ref(p),{status:'rejected',decidedAtMs:now(),decidedBy:uid});return {status:'rejected'}}
   const root='organizations/'+orgId,member=root+'/members/'+b.targetUid,directory='users/'+b.targetUid+'/organizations/'+orgId;
   const paths=[root,member,directory,root+'/internal/teamCatalog',root+'/internal/scheduleLedger'];
   const existing=await Promise.all(paths.map(p=>read(tx,p)));check(existing.every(x=>!x),'ORGANIZATION_EXISTS');
   tx.create(ref(root),{id:orgId,name:b.pilot===true?'Nação Santa':request.name,city:request.city,uf:request.uf,active:true,primaryAdminUid:b.targetUid,enabledModules:b.pilot===true?[...MODULES]:['ministries','schedules','solidarityNetwork'],entitlements:b.pilot===true?[]:['ministries','schedules'],createdAtMs:now()});
   tx.create(ref(member),{uid:b.targetUid,organizationId:orgId,role:'admin',status:'active',permissions:[]});
   tx.create(ref(directory),{organizationId:orgId});
   tx.create(ref(root+'/internal/teamCatalog'),{nameIndexReady:true});
   tx.create(ref(root+'/internal/scheduleLedger'),{organizationId:orgId,ready:true,revision:newId(),assignments:[]});
   tx.create(ref(root+'/accessAudit/'+newId()),{actorUid:uid,targetUid:b.targetUid,action:'activateChurch',atMs:now()});
   tx.update(ref(p),{status:'approved',organizationId:orgId,decidedAtMs:now(),decidedBy:uid});return {status:'approved',organizationId:orgId};
  });
 }
 async function changeMember(uid,b){
  check(id(b.targetUid)&&b.targetUid!==uid&&id(b.organizationId)&&['associate','revoke','permissions'].includes(b.action),'INVALID_FIELDS');
  if(b.action==='permissions')check(Array.isArray(b.permissions)&&b.permissions.length<=permissions.length&&b.permissions.every(x=>permissions.includes(x)),'INVALID_PERMISSIONS');
  await db.runTransaction(tx=>orgAdmin(tx,uid,b.organizationId));if(b.action==='associate')await targetGoogle(b.targetUid);
  return db.runTransaction(async tx=>{const root=await orgAdmin(tx,uid,b.organizationId),p=root+'/members/'+b.targetUid,d='users/'+b.targetUid+'/organizations/'+b.organizationId;
   const m=await read(tx,p),entry=await read(tx,d);
   if(b.action==='associate'){check(!m,'MEMBER_EXISTS');tx.create(ref(p),{uid:b.targetUid,organizationId:b.organizationId,role:'member',status:'active',permissions:[]});if(!entry)tx.create(ref(d),{organizationId:b.organizationId});}
   else{check(isActiveMember(b.targetUid,b.organizationId,m)&&m.role==='member','FORBIDDEN');if(b.action==='revoke')tx.update(ref(p),{status:'revoked',permissions:[],revokedAtMs:now(),revokedBy:uid});else tx.update(ref(p),{permissions:[...new Set(b.permissions)]});}
   tx.create(ref(root+'/accessAudit/'+newId()),{actorUid:uid,targetUid:b.targetUid,action:b.action,atMs:now()});return {status:'ok'};
  });
 }
 async function manageQueue(uid,b){check(id(b.organizationId)&&id(b.teamId),'INVALID_SCOPE');
  const root='organizations/'+b.organizationId;await db.runTransaction(async tx=>{await active(tx);const [o,m,t,tm]=await Promise.all([read(tx,root),read(tx,root+'/members/'+uid),read(tx,root+'/teams/'+b.teamId),read(tx,root+'/teams/'+b.teamId+'/members/'+uid)]);check(o?.active===true&&t?.active===true&&t.id===b.teamId&&t.organizationId===b.organizationId&&canManageTeam({uid,organizationId:b.organizationId,teamId:b.teamId,member:m,teamMembership:tm}),'FORBIDDEN')});
  const rows=(await db.collection(root+'/teams/'+b.teamId+'/joinRequests').where('status','==','pending').limit(100).get()).docs;return {requests:rows.map(x=>x.data()).filter(x=>id(x.uid)).map(({uid,status})=>({uid,status}))};
 }
 async function memberDirectory(uid,b){
  const rows=await db.runTransaction(async tx=>{const root=await orgAdmin(tx,uid,b.organizationId);return (await tx.get(db.collection(root+'/members'))).docs});
  const members=rows.map(x=>x.data()).filter(x=>id(x.uid)&&x.organizationId===b.organizationId).map(({uid,role,status,permissions:p})=>({uid,role,status,permissions:Array.isArray(p)?p.filter(x=>permissions.includes(x)):[]}));
  return {members};
 }
 async function changeTeamMember(uid,b){
  check(id(b.organizationId)&&id(b.teamId)&&id(b.targetUid)&&b.targetUid!==uid&&['promote','demote','revoke'].includes(b.action),'INVALID_FIELDS');
  return db.runTransaction(async tx=>{
   await active(tx);const root='organizations/'+b.organizationId,teamRoot=root+'/teams/'+b.teamId,p=teamRoot+'/members/'+b.targetUid;
   const [org,team,actor,actorTeam,target,targetTeam]=await Promise.all([read(tx,root),read(tx,teamRoot),read(tx,root+'/members/'+uid),read(tx,teamRoot+'/members/'+uid),read(tx,root+'/members/'+b.targetUid),read(tx,p)]);
   check(org?.id===b.organizationId&&org.active===true&&team?.id===b.teamId&&team.organizationId===b.organizationId&&team.active===true&&canManageTeam({uid,organizationId:b.organizationId,teamId:b.teamId,member:actor,teamMembership:actorTeam}),'FORBIDDEN');
   check(isActiveMember(b.targetUid,b.organizationId,target)&&targetTeam?.uid===b.targetUid&&targetTeam.organizationId===b.organizationId&&targetTeam.teamId===b.teamId&&targetTeam.status==='active'&&['leader','volunteer'].includes(targetTeam.role),'FORBIDDEN');
   if(b.action!=='revoke'||targetTeam.role==='leader')check(actor.role==='admin','FORBIDDEN');
   if(b.action==='promote')check(targetTeam.role==='volunteer','INVALID_FIELDS');
   if(b.action==='demote')check(targetTeam.role==='leader','INVALID_FIELDS');
   tx.update(ref(p),b.action==='revoke'?{status:'revoked',revokedAtMs:now(),revokedBy:uid}:{role:b.action==='promote'?'leader':'volunteer'});
   tx.create(ref(root+'/accessAudit/'+newId()),{actorUid:uid,targetUid:b.targetUid,teamId:b.teamId,action:b.action,atMs:now()});return {status:'ok'};
  });
 }
 const ops={memberDirectory,changeTeamMember,session:uid=>session(uid),requestChurch,ownerQueue:uid=>ownerQueue(uid),decideChurch,changeMember,manageQueue,
  issue:async(uid,b)=>{if(b.role==='leader'){await db.runTransaction(tx=>orgAdmin(tx,uid,b.organizationId));await targetGoogle(b.targetUid)}return invites.issue(uid,b)},redeem:(uid,b)=>invites.redeem(uid,b.code),revoke:(uid,b)=>invites.revoke(uid,b.code),decideJoin:(uid,b)=>invites.decideJoin(uid,b)};
 return async function handle({operation,authorization,body}={}){
  const headers={'Cache-Control':'no-store'};try{check(Object.hasOwn(ops,operation)&&body&&typeof body==='object'&&!Array.isArray(body),'INVALID_FIELDS');const uid=await verified(authorization);check(await reserve(uid,operation),'RATE_LIMITED');const data=await ops[operation](uid,body);return {status:200,headers,body:data}}
  catch(e){const code=e?.message;const statuses={UNAUTHENTICATED:401,FORBIDDEN:403,MAINTENANCE:503,RATE_LIMITED:429,INVALID_FIELDS:400,INVALID_SCOPE:400,INVALID_TARGET:400,INVALID_PERMISSIONS:400,INVALID_USES:400,INVALID_EXPIRY:400,TARGET_REQUIRED:400,INVITE_UNAVAILABLE:409,INVITE_ALREADY_USED:409,ALREADY_MEMBER:409,ALREADY_PENDING:409,REQUEST_UNAVAILABLE:409,REQUEST_EXISTS:409,ORGANIZATION_EXISTS:409,MEMBER_EXISTS:409,CATALOG_LIMIT:503};return {status:statuses[code]||500,headers,body:{error:statuses[code]?code:'INTERNAL_ERROR'}}}
 };
}
module.exports={makeIdentity};
