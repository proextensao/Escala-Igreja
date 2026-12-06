'use strict';

// Convert verified monthly availability to explicit dates for the draft engine.
// confirmed/month must be supplied by the trusted backend, never assumed from a legacy profile.
function expandAvailability(input) {
  const { month, eventDates, response } = input || {};
  const validDate = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x+'T00:00:00Z')) && new Date(x+'T00:00:00Z').toISOString().slice(0,10) === x;
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !Array.isArray(eventDates) ||
      !eventDates.every(d=>validDate(d)&&d.slice(0,7)===month)) throw new TypeError('Invalid month or event dates');
  if (!response || response.confirmed !== true || response.month !== month) return { availableDates:[], status:'pending' };
  const mode = String(response.disponibilidade ?? '');
  const allowed = new Set(['todos','nenhum','0','2','6','nao_domingo','nao_terca','nao_sabado']);
  if (!allowed.has(mode)) throw new TypeError('Unknown availability mode');
  let exceptions = response.datasIndisponiveis ?? [];
  if (typeof exceptions === 'string') exceptions = exceptions.split(',').map(x=>x.trim()).filter(Boolean);
  if (!Array.isArray(exceptions) || !exceptions.every(d=>validDate(d)&&d.slice(0,7)===month)) throw new TypeError('Invalid unavailable dates');
  const blocked = new Set(exceptions);
  const excluded = {nao_domingo:0,nao_terca:2,nao_sabado:6};
  const availableDates = [...new Set(eventDates)].sort().filter(d=>{
    if (blocked.has(d) || mode==='nenhum') return false;
    const weekday = new Date(d+'T00:00:00Z').getUTCDay();
    if (mode==='todos') return true;
    if (Object.prototype.hasOwnProperty.call(excluded,mode)) return weekday!==excluded[mode];
    return weekday===Number(mode);
  });
  return { availableDates, status:'confirmed' };
}

module.exports = { expandAvailability };
