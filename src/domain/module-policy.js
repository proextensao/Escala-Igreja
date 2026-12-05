'use strict';

// Domain policy only. Call with trusted server-side organization data.
// Module entitlement is not user authorization or operational availability.
const MODULES = Object.freeze([
  'schedules', 'ministries', 'announcements', 'news', 'donations',
  'devotionals', 'birthdays', 'rides', 'pastoralCare', 'prayerRequests',
  'solidarityNetwork', 'teamChat', 'personalDiary', 'events', 'media', 'notifications', 'administration'
]);
const FREE_MODULES = Object.freeze(['solidarityNetwork']);
const FEATURES = Object.freeze([...MODULES, 'customAndroidIcon', 'whiteLabel']);
const INITIAL_ORGANIZATION_ID = 'nacao-santa';

function hasEntitlement(organization, feature) {
  if (!organization || typeof organization.id !== 'string' ||
      !organization.id.trim() || !FEATURES.includes(feature)) return false;
  if (FREE_MODULES.includes(feature) || organization.id === INITIAL_ORGANIZATION_ID) return true;
  return Array.isArray(organization.entitlements) &&
    organization.entitlements.includes(feature);
}

function isModuleAvailable({ organization, module, platformActive } = {}) {
  return platformActive === true &&
    MODULES.includes(module) &&
    hasEntitlement(organization, module) &&
    organization.active === true &&
    Array.isArray(organization.enabledModules) &&
    organization.enabledModules.includes(module);
}

module.exports = { MODULES, FREE_MODULES, FEATURES, INITIAL_ORGANIZATION_ID, hasEntitlement, isModuleAvailable };
