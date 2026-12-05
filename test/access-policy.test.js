'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { isActiveMember, canManageTeam, canReadTeamChat, canReadDiary, canReviewAid } = require('../src/domain/access-policy');

const member = { uid: 'u1', organizationId: 'org1', status: 'active', role: 'member' };
const teamMembership = { uid: 'u1', organizationId: 'org1', teamId: 'sound', status: 'active', role: 'leader' };
const ctx = { uid: 'u1', organizationId: 'org1', member, teamId: 'sound', teamMembership };

test('leader manages only assigned team; volunteer cannot manage', () => {
  assert.equal(canManageTeam(ctx), true);
  assert.equal(canManageTeam({...ctx, teamId:'media'}), false);
  assert.equal(canManageTeam({...ctx, teamMembership:{...teamMembership, role:'volunteer'}}), false);
});
test('institutional administrator manages teams only inside own organization', () => {
  const admin = {...ctx, member:{...member, role:'admin'}, teamMembership:null};
  assert.equal(canManageTeam(admin), true);
  assert.equal(canManageTeam({...admin, organizationId:'org2'}), false);
  assert.equal(canManageTeam({...admin, teamId:''}), false);
});
test('inactive membership or mismatched identities fail closed', () => {
  assert.equal(isActiveMember('u2','org1',member), false);
  assert.equal(canManageTeam({...ctx, member:{...member,status:'suspended'}}), false);
  assert.equal(canManageTeam({...ctx, teamMembership:{...teamMembership,uid:'u2'}}), false);
  assert.equal(canManageTeam({...ctx, teamMembership:{...teamMembership,organizationId:'org2'}}), false);
  assert.equal(canManageTeam(null), false);
});
test('chat requires active team membership, even for administrators', () => {
  assert.equal(canReadTeamChat(ctx), true);
  assert.equal(canReadTeamChat({...ctx, teamMembership:{...teamMembership,status:'revoked'}}), false);
  assert.equal(canReadTeamChat({...ctx, member:{...member,role:'admin'}, teamMembership:null}), false);
  assert.equal(canReadTeamChat({...ctx, organizationId:'org2'}), false);
  assert.equal(canReadTeamChat(null), false);
});
test('personal diary is accessible only to its owner', () => {
  assert.equal(canReadDiary('u1','u1'), true);
  assert.equal(canReadDiary('admin','u1'), false);
  assert.equal(canReadDiary(undefined,undefined), false);
});
test('aid review requires explicit permission in active organization', () => {
  assert.equal(canReviewAid(ctx), false);
  assert.equal(canReviewAid({...ctx,member:{...member,role:'admin'}}), false);
  const reviewer = {...ctx,member:{...member,permissions:['aid.review']}};
  assert.equal(canReviewAid(reviewer), true);
  assert.equal(canReviewAid({...reviewer,organizationId:'org2'}), false);
  assert.equal(canReviewAid({...reviewer,member:{...reviewer.member,status:'revoked'}}), false);
});
