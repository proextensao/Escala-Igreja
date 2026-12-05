'use strict';

// Structural validation only: never proves bank registration or account ownership.
const TYPES = Object.freeze(['cnpj', 'cpf', 'email', 'phone', 'random']);

function normalizePixKey(type, value) {
  if (!TYPES.includes(type) || typeof value !== 'string' || value.length > 254) return null;
  const key = value.trim();
  switch (type) {
    case 'cnpj': {
      const normalized = key.replace(/[./-]/g, '').toUpperCase();
      return /^[A-Z0-9]{12}[0-9]{2}$/.test(normalized) ? normalized : null;
    }
    case 'cpf': {
      const normalized = key.replace(/[.-]/g, '');
      return /^\d{11}$/.test(normalized) ? normalized : null;
    }
    case 'email':
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key) ? key.toLowerCase() : null;
    case 'phone': {
      const normalized = key.replace(/[ ()-]/g, '');
      return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null;
    }
    case 'random':
      return /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key) ? key.toLowerCase() : null;
    default:
      return null;
  }
}

function buildPixDraft(input) {
  if (!input || typeof input !== 'object') throw new TypeError('Invalid Pix configuration');
  const key = normalizePixKey(input.type, input.key);
  const beneficiary = typeof input.beneficiary === 'string' ? input.beneficiary.trim() : '';
  const bank = typeof input.bank === 'string' ? input.bank.trim() : '';
  if (!key || !beneficiary || beneficiary.length > 160 || bank.length > 120 ||
      /[\x00-\x1f\x7f]/.test(beneficiary + bank)) {
    throw new TypeError('Invalid Pix configuration');
  }
  return { type: input.type, key, beneficiary, bank, status: 'draft' };
}

module.exports = { TYPES, normalizePixKey, buildPixDraft };
