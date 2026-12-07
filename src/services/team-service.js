'use strict';

const { isActiveMember } = require('../domain/access-policy');
const { isModuleAvailable } = require('../domain/module-policy');

function normalizeName(value) {
  if (typeof value !== 'string' || value.length > 100 || /[\u0000-\u001f\u007f]/.test(value)) throw new TypeError('INVALID_NAME');
  const name=value.normalize('NFC').trim().replace(/\s+/gu,' ');
  if (!name || !/[\p{L}\p{N}]/u.test(name)) throw new TypeError('INVALID_NAME');
  return name;
}
function nameKey(value) {
  return normalizeName(value).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
}
const validId = x => typeof x==='string' && /^[a-zA-Z0-9_-]{1,128}$/.test(x);
// Server supplies trusted membership, organization, new ID and existing name index.
// A transaction must reserve the name key and ID before saving.
function prepareTeamCreation(context, request, existingTeams, newId) {
  const {uid,organization,member,platformActive}=context||{};
  if (!organization || !validId(organization.id) ||
      !isActiveMember(uid,organization.id,member) || member.role!=='admin') throw new Error('FORBIDDEN');
  if (!isModuleAvailable({organization,module:'ministries',platformActive})) throw new Error('MODULE_UNAVAILABLE');
  if (!request || request.organizationId!==organization.id) throw new Error('SCOPE_MISMATCH');
  if (!validId(newId) || !Array.isArray(existingTeams)) throw new TypeError('INVALID_CATALOG');
  const name=normalizeName(request.name), key=nameKey(name);
  if (!['general','worship'].includes(request.kind)) throw new TypeError('INVALID_KIND');
  if (existingTeams.some(t=>t && t.organizationId!==organization.id)) throw new Error('SCOPE_MISMATCH');
  if (existingTeams.some(t=>t && (t.id===newId || nameKey(t.name)===key))) throw new Error('DUPLICATE_TEAM');
  return {id:newId,organizationId:organization.id,name,nameKey:key,kind:request.kind,active:true,
    repertoireEnabled:request.kind==='worship',createdBy:uid};
}

module.exports={normalizeName,nameKey,prepareTeamCreation};
