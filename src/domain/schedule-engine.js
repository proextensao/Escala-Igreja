'use strict';

// Pure draft generator: inputs must be authorized, normalized and scoped by backend.
// Greedy heuristic, not a global optimization solver. Publication must revalidate transactionally.
function runSchedule(input, selections) {
  const { organizationId, teamId, events, volunteers, publishedAssignments = [], minRestDays = 7, allowRestRelaxation = false, allowDualRole = false, minTransitionMinutes = 0 } = input || {};
  const id = x => typeof x === 'string' && x.length > 0 && x === x.trim() && !x.includes('/');
  const requireThat = (ok, reason) => { if (!ok) throw new TypeError(reason); };
  const date = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x+'T00:00:00Z')) && new Date(x+'T00:00:00Z').toISOString().slice(0,10) === x;
  const instant = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:Z|[+-]\d{2}:\d{2})$/.test(x) && date(x.slice(0,10)) && Number.isFinite(Date.parse(x));
  const interval = x => x && date(x.date) && instant(x.start) && instant(x.end) && x.start.slice(0,10) === x.date && Date.parse(x.start) < Date.parse(x.end);
  const overlap = (a,b) => Date.parse(a.start) < Date.parse(b.end) + minTransitionMinutes * 60000 && Date.parse(b.start) < Date.parse(a.end) + minTransitionMinutes * 60000;
  const days = (a,b) => Math.abs(Date.parse(a+'T00:00:00Z') - Date.parse(b+'T00:00:00Z')) / 86400000;
  const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  requireThat(id(organizationId) && id(teamId) && Array.isArray(events) && Array.isArray(volunteers) && Array.isArray(publishedAssignments), 'Invalid schedule scope');
  requireThat(Number.isInteger(minRestDays) && minRestDays >= 0 && typeof allowRestRelaxation === 'boolean' && typeof allowDualRole === 'boolean' && Number.isInteger(minTransitionMinutes) && minTransitionMinutes >= 0 && minTransitionMinutes <= 1440,'Invalid scheduling policy');
  const eventIds = new Set(), people = new Set(), assigned = [], output = [], warnings = [];
  for (const e of events) {
    requireThat(interval(e) && id(e.id) && !eventIds.has(e.id) && e.organizationId === organizationId && e.teamId === teamId && Array.isArray(e.slots) && e.slots.length > 0,'Invalid or duplicated event');
    eventIds.add(e.id);
    const slots = new Set();
    for (const s of e.slots) {
      requireThat(s && id(s.id) && id(s.role) && ['general','voice','instrument'].includes(s.group) && !slots.has(s.id),'Invalid or duplicated slot');
      slots.add(s.id);
    }
  }
  requireThat(new Set(events.map(e=>e.date.slice(0,7))).size <= 1,'Generate one month at a time');
  for (const v of volunteers) {
    requireThat(v && id(v.uid) && !people.has(v.uid) && v.organizationId === organizationId && v.teamId === teamId &&
      Array.isArray(v.roles) && v.roles.every(id) && Array.isArray(v.availableDates) && v.availableDates.every(date) &&
      Number.isInteger(v.monthlyLimit) && v.monthlyLimit >= 0 && typeof v.active === 'boolean','Invalid or duplicated volunteer');
    people.add(v.uid);
  }
  for (const a of publishedAssignments) {
    requireThat(interval(a) && id(a.uid) && id(a.eventId) && id(a.teamId) && a.organizationId === organizationId && a.status === 'published','Only current published assignments in this organization are accepted');
    requireThat(!(a.teamId === teamId && eventIds.has(a.eventId)),'Remove superseded assignments for events being regenerated');
    assigned.push(a);
  }
  const selected = new Map();
  if (selections !== undefined) {
    requireThat(Array.isArray(selections), 'Invalid draft assignments');
    for (const row of selections) {
      requireThat(row && id(row.eventId) && id(row.slotId) && (row.uid === null || id(row.uid)), 'Invalid draft assignment');
      const e = events.find(e => e.id === row.eventId);
      requireThat(e && e.slots.some(s => s.id === row.slotId), 'Unknown draft slot');
      const key = JSON.stringify([row.eventId,row.slotId]);
      requireThat(!selected.has(key), 'Duplicate draft slot');
      selected.set(key,row.uid);
    }
    requireThat(selected.size === events.reduce((n,e)=>n+e.slots.length,0), 'Incomplete draft');
  }
  const monthCount = (uid,e) => new Set(assigned.filter(a=>a.uid===uid && a.teamId===teamId && a.date.slice(0,7)===e.date.slice(0,7)).map(a=>a.eventId)).size;
  const previousCount = (uid,e) => new Set(publishedAssignments.filter(a=>a.uid===uid && a.teamId===teamId && a.date.slice(0,7)<e.date.slice(0,7)).map(a=>a.date.slice(0,7)+'/'+a.eventId)).size;
  const sameEvent = (a,e) => a.teamId===teamId && a.eventId===e.id;
  const eligible = (v,e,s,relax) => {
    if (!v.active || !v.roles.includes(s.role) || !v.availableDates.includes(e.date)) return false;
    const own = assigned.filter(a=>a.uid===v.uid);
    const current = own.filter(a=>sameEvent(a,e));
    if (current.length) {
      if (!allowDualRole || s.group==='general' || current.some(a=>a.group==='general' || a.group===s.group)) return false;
    } else if (monthCount(v.uid,e) >= v.monthlyLimit) return false;
    if (own.some(a=>!sameEvent(a,e) && overlap(a,e))) return false;
    if (!relax && own.some(a=>a.teamId===teamId && !sameEvent(a,e) && days(a.date,e.date)<minRestDays)) return false;
    return true;
  };
  for (const e of [...events].sort((a,b)=>Date.parse(a.start)-Date.parse(b.start)||cmp(a.id,b.id))) {
    const pending = [...e.slots];
    while (pending.length) {
      const pool = s => volunteers.filter(v=>eligible(v,e,s,false));
      pending.sort((a,b)=>pool(a).length-pool(b).length||cmp(a.id,b.id));
      const s = pending.shift();
      let candidates = pool(s), relaxed = false;
      if (!candidates.length && allowRestRelaxation) {
        candidates = volunteers.filter(v=>eligible(v,e,s,true));
        relaxed = candidates.length > 0;
      }
      candidates.sort((a,b)=>monthCount(a.uid,e)-monthCount(b.uid,e)||previousCount(a.uid,e)-previousCount(b.uid,e)||cmp(a.uid,b.uid));
      let v = candidates[0];
      if (selections !== undefined) {
        const uid = selected.get(JSON.stringify([e.id,s.id]));
        v = uid === null ? undefined : volunteers.find(v=>v.uid===uid);
        relaxed = false;
        if (uid !== null) {
          requireThat(v, 'Unknown draft volunteer');
          if (!eligible(v,e,s,false)) {
            requireThat(allowRestRelaxation && eligible(v,e,s,true), 'Ineligible draft volunteer');
            relaxed = true;
          }
        }
      }
      const row = {eventId:e.id,slotId:s.id,role:s.role,group:s.group,uid:v?v.uid:null};
      output.push(row);
      if (!v) warnings.push({eventId:e.id,slotId:s.id,code:'UNFILLED'});
      else {
        if (relaxed) warnings.push({eventId:e.id,slotId:s.id,code:'REST_RELAXED'});
        assigned.push({uid:v.uid,organizationId,teamId,eventId:e.id,date:e.date,start:e.start,end:e.end,group:s.group});
      }
    }
  }
  return { status:'draft', assignments:output, warnings };
}

function generateSchedule(input) { return runSchedule(input); }
function validateSchedule(input, selections) {
  if (!Array.isArray(selections)) throw new TypeError('Draft assignments required');
  return runSchedule(input, selections);
}

module.exports = { generateSchedule, validateSchedule };
