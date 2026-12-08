'use strict';

const { isActiveMember, canManageTeam } = require('../domain/access-policy');

// Backend adapter: inject Firebase Admin Auth and Firestore from the
// isolated project. No credentials, network calls or initialization at import.
const id = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const fail = code => { const error = new Error(code); error.code = code; throw error; };

function makeContextLoader({auth, db} = {}) {
  if (!auth || typeof auth.verifyIdToken !== 'function' || !db || typeof db.doc !== 'function') throw new TypeError('INVALID_BACKEND');
  const read = async path => {
    const snapshot = await db.doc(path).get();
    return snapshot.exists ? snapshot.data() : null;
  };
  return async function loadContext({authorization, organizationId, teamId, requireManager = false} = {}) {
    if (typeof authorization !== 'string' || authorization.length > 8192 ||
        !/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authorization)) fail('UNAUTHENTICATED');
    if (!id(organizationId) || (teamId !== undefined && !id(teamId)) ||
        typeof requireManager !== 'boolean' || (requireManager && teamId === undefined)) fail('INVALID_SCOPE');

    let verified;
    try { verified = await auth.verifyIdToken(authorization.slice(7), true); }
    catch { fail('UNAUTHENTICATED'); }
    const uid = verified && verified.uid;
    if (!id(uid)) fail('UNAUTHENTICATED');

    // Membership first: no institutional or team data loaded for outsiders.
    const root = 'organizations/' + organizationId;
    const member = await read(root + '/members/' + uid);
    if (!isActiveMember(uid, organizationId, member)) fail('FORBIDDEN');

    const organizationData = await read(root);
    if (!organizationData || organizationData.id !== organizationId || organizationData.active !== true) fail('FORBIDDEN');

    // Explicit, fail-closed operational state. Only trusted server may write.
    const control = await read('platform/control');
    if (!control || control.active !== true) fail('MAINTENANCE');
    const base = {uid, member, organization:organizationData, platformActive:true};
    if (teamId === undefined) return base;

    const team = await read(root + '/teams/' + teamId);
    if (!team || team.id !== teamId || team.organizationId !== organizationId || team.active !== true) fail('FORBIDDEN');
    const teamMembership = await read(root + '/teams/' + teamId + '/members/' + uid);
    const context = {...base,team,teamMembership};
    const scoped = {uid,organizationId,teamId,member,teamMembership};
    const teamMember = !!teamMembership && teamMembership.uid === uid &&
      teamMembership.organizationId === organizationId && teamMembership.teamId === teamId &&
      teamMembership.status === 'active' && ['leader','volunteer'].includes(teamMembership.role);
    if (requireManager ? !canManageTeam(scoped) : !(member.role === 'admin' || teamMember)) fail('FORBIDDEN');
    return context;
  };
}

module.exports = { makeContextLoader };
