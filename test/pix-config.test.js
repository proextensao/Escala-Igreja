'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizePixKey, buildPixDraft } = require('../src/domain/pix-config');

test('normalizes supported key formats', () => {
  assert.equal(normalizePixKey('cnpj', '12.ABC.345/01DE-35'), '12ABC34501DE35');
  assert.equal(normalizePixKey('cpf', '123.456.789-00'), '12345678900');
  assert.equal(normalizePixKey('email', ' PIX@example.test '), 'pix@example.test');
  assert.equal(normalizePixKey('phone', '+55 (21) 90000-0000'), '+5521900000000');
  assert.equal(normalizePixKey('random', '123e4567-e12b-12d1-a456-426655440000'), '123e4567-e12b-12d1-a456-426655440000');
});
test('rejects invalid or missing key formats', () => {
  for (const type of ['cpf','cnpj','email','phone','random','unknown']) {
    assert.equal(normalizePixKey(type, 'invalid'), null);
  }
  assert.equal(normalizePixKey('email', null), null);
});
test('requires beneficiary and ignores caller supplied publishing status', () => {
  assert.throws(() => buildPixDraft({type:'email', key:'pix@example.test'}), TypeError);
  assert.deepEqual(buildPixDraft({type:'email',key:'pix@example.test',beneficiary:' Example ',bank:' Bank ',status:'published'}), {
    type:'email',key:'pix@example.test',beneficiary:'Example',bank:'Bank',status:'draft'
  });
});
