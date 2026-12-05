'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { MODULES, FEATURES, hasEntitlement, isModuleAvailable } = require('../src/domain/module-policy');

test('initial organization has every known feature without a subscription', () => {
  for (const feature of FEATURES) assert.equal(hasEntitlement({id:'nacao-santa'}, feature), true);
  assert.equal(hasEntitlement({id:'nacao-santa'}, 'unknown'), false);
});
test('other organizations receive only explicit entitlements', () => {
  const organization = {id:'other', entitlements:['schedules']};
  assert.equal(hasEntitlement(organization, 'schedules'), true);
  assert.equal(hasEntitlement(organization, 'whiteLabel'), false);
  assert.equal(hasEntitlement(null, 'schedules'), false);
});
test('entitlement does not bypass maintenance or institutional settings', () => {
  const organization = {id:'nacao-santa', active:true, enabledModules:[...MODULES]};
  const state = {organization, module:'schedules', platformActive:true};
  assert.equal(isModuleAvailable(state), true);
  assert.equal(isModuleAvailable({...state, platformActive:false}), false);
  assert.equal(isModuleAvailable({...state, organization:{...organization, active:false}}), false);
  assert.equal(isModuleAvailable({...state, organization:{...organization, enabledModules:[]}}), false);
  assert.equal(isModuleAvailable({...state, module:'whiteLabel'}), false);
  assert.equal(isModuleAvailable(), false);
});
test('enabled module without entitlement stays unavailable', () => {
  assert.equal(isModuleAvailable({organization:{id:'other',active:true,enabledModules:['news']}, module:'news',platformActive:true}), false);
});

test('solidarity network is free independently of paid entitlements', () => {
  for (const entitlements of [undefined, [], ['schedules']]) {
    const organization = {id:'partner', active:true, enabledModules:['solidarityNetwork'], entitlements};
    assert.equal(hasEntitlement(organization, 'solidarityNetwork'), true);
    assert.equal(isModuleAvailable({organization, module:'solidarityNetwork', platformActive:true}), true);
    assert.equal(isModuleAvailable({organization, module:'solidarityNetwork', platformActive:false}), false);
    assert.equal(hasEntitlement(organization, 'whiteLabel'), false);
  }
  assert.equal(hasEntitlement(null, 'solidarityNetwork'), false);
  assert.equal(hasEntitlement({id:''}, 'solidarityNetwork'), false);
});
