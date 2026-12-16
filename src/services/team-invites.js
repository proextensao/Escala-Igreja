'use strict';
const {isActiveMember,canManageTeam}=require('../domain/access-policy');
const {isModuleAvailable}=require('../domain/module-policy');
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v);
const secret=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(v);
const digest=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
function check(ok,code){if(!ok)throw new Error(code)}
// Dependencies must be server-owned; UID is obtained from verified Auth.
// newSecret must use a CSPRNG (>= 192 bits); hashSecret must use SHA-256.
// reserveAttempt must enforce distributed rate limits before lookup, fail closed.
function makeTeamInvites({db,newSecret,hashSecret,reserveAttempt,now=()=>Date.now()}={}){
  check(db&&typeof db.doc==='function'&&typeof db.runTransaction==='function'&&
    [newSecret,hashSecret,reserveAttempt,now].every(x=>typeof x==='function'),'INVALID_BACKEND');
  const ref=p=>db.doc(p);
  const read=async(tx,p)=>{const s=await tx.get(ref(p));return s.exists?s.data():null};
  async function state(tx,orgId,teamId){
    check(id(orgId)&&id(teamId),'INVALID_SCOPE');
    const root='organizations/'+orgId;
    const organization=await read(tx,root),team=await read(tx,root+'/teams/'+teamId),control=await read(tx,'platform/control');
    check(organization&&organization.id===orgId&&team&&team.id===teamId&&team.organizationId===orgId&&team.active===true,'INVITE_UNAVAILABLE');
    check(isModuleAvailable({organization,module:'ministries',platformActive:control?.active===true}),'INVITE_UNAVAILABLE');
    return {root,team,organization};
  }
  async function canIssue(tx,s,uid,role){
    const {root,organization,team}=s;
    const member=await read(tx,root+'/members/'+uid), teamMembership=await read(tx,root+'/teams/'+team.id+'/members/'+uid);
    const ctx={uid,organizationId:organization.id,teamId:team.id,member,teamMembership};
    return role==='leader' ? isActiveMember(uid,organization.id,member)&&member.role==='admin' : canManageTeam(ctx);
  }
  async function issue(uid,request){
    check(id(uid)&&request&&id(request.organizationId)&&id(request.teamId)&&['leader','volunteer'].includes(request.role),'INVALID_SCOPE');
    const role=request.role;
    const targetUid=request.targetUid??null;
    check(targetUid===null||id(targetUid),'INVALID_TARGET');
    check(role!=='leader'||targetUid!==null,'TARGET_REQUIRED');
    const maxUses=request.maxUses??1;
    check(Number.isInteger(maxUses)&&maxUses>=1&&maxUses<=100&&(role!=='leader'||maxUses===1),'INVALID_USES');
    const ttlHours=request.ttlHours??24;
    check(Number.isInteger(ttlHours)&&ttlHours>=1&&ttlHours<=168,'INVALID_EXPIRY');
    const code=newSecret();check(secret(code),'INVALID_SECRET');
    const key=hashSecret(code);check(digest(key),'INVALID_DIGEST');
    await db.runTransaction(async tx=>{
      const s=await state(tx,request.organizationId,request.teamId);
      check(await canIssue(tx,s,uid,role),'FORBIDDEN');
      const path='teamInvites/'+key;
      check(!(await read(tx,path)),'INVITE_COLLISION');
      const createdAtMs=now();
      tx.create(ref(path),{organizationId:request.organizationId,teamId:request.teamId,role,targetUid,
        issuerUid:uid,uses:0,maxUses,status:'active',createdAtMs,expiresAtMs:createdAtMs+ttlHours*3600000,
        requireApproval:role==='volunteer'&&s.team.inviteApprovalRequired===true});
    });
    return {code,expiresInHours:ttlHours}; // never return digest or write plaintext code to storage
  }
  async function redeem(uid,code){
    check(id(uid)&&secret(code),'INVITE_UNAVAILABLE');
    check(await reserveAttempt(uid)===true,'RATE_LIMITED');
    const key=hashSecret(code);check(digest(key),'INVITE_UNAVAILABLE');
    return db.runTransaction(async tx=>{
      const invitePath='teamInvites/'+key,invite=await read(tx,invitePath);
      check(invite&&invite.status==='active'&&Number.isFinite(invite.expiresAtMs)&&now()<invite.expiresAtMs&&
        Number.isInteger(invite.uses)&&Number.isInteger(invite.maxUses)&&invite.uses>=0&&invite.uses<invite.maxUses&&
        ['leader','volunteer'].includes(invite.role)&&id(invite.issuerUid)&&
        (invite.targetUid===null||invite.targetUid===uid)&&
        (invite.role!=='leader'||(invite.targetUid===uid&&invite.maxUses===1)),'INVITE_UNAVAILABLE');
      const s=await state(tx,invite.organizationId,invite.teamId);
      check(await canIssue(tx,s,invite.issuerUid,invite.role),'INVITE_UNAVAILABLE');
      const memberPath=s.root+'/members/'+uid,teamPath=s.root+'/teams/'+invite.teamId+'/members/'+uid;
      const receiptPath=invitePath+'/redemptions/'+uid;
      const member=await read(tx,memberPath),teamMember=await read(tx,teamPath),receipt=await read(tx,receiptPath);
      check(!receipt,'INVITE_ALREADY_USED');
      check(!member||isActiveMember(uid,invite.organizationId,member),'INVITE_UNAVAILABLE');
      check(!teamMember||(teamMember.uid===uid&&teamMember.organizationId===invite.organizationId&&teamMember.teamId===invite.teamId&&teamMember.status==='active'),'INVITE_UNAVAILABLE');
      // A leader invite never replaces an existing team role; explicit promotion is separate.
      check(!teamMember,'ALREADY_MEMBER');
      const identity={uid,organizationId:invite.organizationId,teamId:invite.teamId};
      const directory=await read(tx,'users/'+uid+'/organizations/'+invite.organizationId);
      const requestIndex='users/'+uid+'/accessRequests/'+invite.organizationId+'~'+invite.teamId;
      const previousRequest=await read(tx,requestIndex);
      check(!previousRequest||previousRequest.status!=='pending','ALREADY_PENDING');
      const approval=invite.role==='volunteer'&&(invite.requireApproval===true||s.team.inviteApprovalRequired===true);
      // Pending approval creates no active membership or privilege.
      if(approval){
        const pending=s.root+'/teams/'+invite.teamId+'/joinRequests/'+uid;
        check(!(await read(tx,pending)),'ALREADY_PENDING');
        tx.create(ref(pending),{...identity,status:'pending',requestedAtMs:now()});
        tx.set(ref(requestIndex),{...identity,status:'pending',requestedAtMs:now()});
      }else{
        if(!member)tx.create(ref(memberPath),{uid,organizationId:invite.organizationId,role:'member',status:'active',permissions:[]});
        tx.create(ref(teamPath),{...identity,role:invite.role,status:'active'});
        if(!directory)tx.create(ref('users/'+uid+'/organizations/'+invite.organizationId),{organizationId:invite.organizationId});
        tx.set(ref(requestIndex),{...identity,status:'approved',decidedAtMs:now()});
      }
      tx.create(ref(receiptPath),{uid,redeemedAtMs:now()});
      tx.update(ref(invitePath),{uses:invite.uses+1,status:invite.uses+1>=invite.maxUses?'exhausted':'active'});
      return {...identity,status:approval?'pending':'active'};
    });
  }
  async function revoke(uid,code){
    check(id(uid)&&secret(code),'INVITE_UNAVAILABLE');
    const key=hashSecret(code);check(digest(key),'INVITE_UNAVAILABLE');
    return db.runTransaction(async tx=>{
      const path='teamInvites/'+key,invite=await read(tx,path);
      check(invite&&['leader','volunteer'].includes(invite.role),'INVITE_UNAVAILABLE');
      const s=await state(tx,invite.organizationId,invite.teamId);
      check(await canIssue(tx,s,uid,invite.role),'FORBIDDEN');
      if(invite.status==='active')tx.update(ref(path),{status:'revoked',revokedAtMs:now(),revokedBy:uid});
      return {status:invite.status==='active'?'revoked':invite.status};
    });
  }
  async function decideJoin(uid,request){
    check(id(uid)&&request&&id(request.organizationId)&&id(request.teamId)&&id(request.targetUid)&&
      typeof request.approved==='boolean','INVALID_SCOPE');
    return db.runTransaction(async tx=>{
      const s=await state(tx,request.organizationId,request.teamId);
      check(await canIssue(tx,s,uid,'volunteer'),'FORBIDDEN');
      const {root}=s, target=request.targetUid;
      const pendingPath=root+'/teams/'+request.teamId+'/joinRequests/'+target;
      const memberPath=root+'/members/'+target,teamPath=root+'/teams/'+request.teamId+'/members/'+target;
      const pending=await read(tx,pendingPath),member=await read(tx,memberPath),teamMember=await read(tx,teamPath);
      const directory=await read(tx,'users/'+target+'/organizations/'+request.organizationId);
      check(pending&&pending.uid===target&&pending.organizationId===request.organizationId&&pending.teamId===request.teamId&&pending.status==='pending','REQUEST_UNAVAILABLE');
      if(request.approved){
        check(!member||isActiveMember(target,request.organizationId,member),'FORBIDDEN');
        check(!teamMember,'ALREADY_MEMBER');
        if(!member)tx.create(ref(memberPath),{uid:target,organizationId:request.organizationId,role:'member',status:'active',permissions:[]});
        tx.create(ref(teamPath),{uid:target,organizationId:request.organizationId,teamId:request.teamId,role:'volunteer',status:'active'});
        if(!directory)tx.create(ref('users/'+target+'/organizations/'+request.organizationId),{organizationId:request.organizationId});
      }
      const status=request.approved?'approved':'rejected';
      tx.update(ref(pendingPath),{status,decidedBy:uid,decidedAtMs:now()});
      tx.set(ref('users/'+target+'/accessRequests/'+request.organizationId+'~'+request.teamId),{uid:target,organizationId:request.organizationId,teamId:request.teamId,status,decidedAtMs:now()});
      return {status};
    });
  }
  return {issue,redeem,revoke,decideJoin};
}
module.exports={makeTeamInvites};
