'use strict';

// Inputs must come from verified authentication and authoritative database reads.
// This pure policy does not authenticate a caller or replace Firestore rules.
function validId(value) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && !value.includes('/');
}

function isActiveMember(uid, organizationId, member) {
  return validId(uid) && validId(organizationId) && !!member &&
    member.uid === uid && member.organizationId === organizationId &&
    member.status === 'active' && ['admin', 'member'].includes(member.role);
}

function isTeamMember(context) {
  const { uid, organizationId, member, teamId, teamMembership } = context;
  return isActiveMember(uid, organizationId, member) && validId(teamId) &&
    !!teamMembership && teamMembership.uid === uid &&
    teamMembership.organizationId === organizationId && teamMembership.teamId === teamId &&
    teamMembership.status === 'active' && ['leader', 'volunteer'].includes(teamMembership.role);
}

function canManageTeam(context = {}) {
  if (!context || !validId(context.teamId) ||
      !isActiveMember(context.uid, context.organizationId, context.member)) return false;
  return context.member.role === 'admin' ||
    (isTeamMember(context) && context.teamMembership.role === 'leader');
}

function canReadTeamChat(context = {}) {
  return !!context && isTeamMember(context);
}

function canReadDiary(uid, ownerUid) {
  return validId(uid) && validId(ownerUid) && uid === ownerUid;
}

function canReviewAid(context = {}) {
  if (!context || !isActiveMember(context.uid, context.organizationId, context.member)) return false;
  return Array.isArray(context.member.permissions) && context.member.permissions.includes('aid.review');
}

module.exports = { isActiveMember, canManageTeam, canReadTeamChat, canReadDiary, canReviewAid };
