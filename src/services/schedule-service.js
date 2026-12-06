'use strict';

const { canManageTeam } = require('../domain/access-policy');
const { isModuleAvailable } = require('../domain/module-policy');
const { generateSchedule, validateSchedule } = require('../domain/schedule-engine');

// Only call with verified UID, records and revision read by the server.
// This service plans writes; it does not authenticate, transact or publish.
function authorize(snapshot) {
  if (!snapshot || !snapshot.input || !snapshot.team || !snapshot.organization) throw new Error('FORBIDDEN');
  const { uid, member, teamMembership, organization, team, input, platformActive } = snapshot;
  if (organization.id !== input.organizationId || team.id !== input.teamId ||
      team.organizationId !== organization.id || team.active !== true ||
      !canManageTeam({uid,member,teamMembership,organizationId:organization.id,teamId:team.id})) throw new Error('FORBIDDEN');
  if (!isModuleAvailable({organization,module:'schedules',platformActive})) throw new Error('MODULE_UNAVAILABLE');
  if (typeof snapshot.revision !== 'string' || !snapshot.revision.trim()) throw new Error('INVALID_REVISION');
}

function createDraft(snapshot) {
  authorize(snapshot);
  return {...generateSchedule(snapshot.input), revision:snapshot.revision,
    organizationId:snapshot.organization.id, teamId:snapshot.team.id};
}

function preparePublication(snapshot, request) {
  authorize(snapshot);
  if (!request || request.confirmed !== true) throw new Error('CONFIRMATION_REQUIRED');
  if (request.revision !== snapshot.revision) throw new Error('STALE_DRAFT');
  if (request.organizationId !== snapshot.organization.id || request.teamId !== snapshot.team.id) throw new Error('SCOPE_MISMATCH');
  const validated = validateSchedule(snapshot.input,request.assignments);
  if (validated.assignments.length === 0) throw new Error('EMPTY_SCHEDULE');
  if (validated.warnings.some(w=>w.code==='UNFILLED') &&
      !(snapshot.team.allowUnfilledPublication === true && request.confirmUnfilled === true)) throw new Error('UNFILLED_SLOTS');
  if (validated.warnings.some(w=>w.code==='REST_RELAXED') && request.confirmRestRelaxation !== true) throw new Error('REST_CONFIRMATION_REQUIRED');
  return {status:'publication-ready',organizationId:snapshot.organization.id,teamId:snapshot.team.id,
    revision:snapshot.revision,confirmedBy:snapshot.uid,assignments:validated.assignments,warnings:validated.warnings};
}

module.exports = { createDraft, preparePublication };
