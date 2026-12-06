'use strict';

const { canManageTeam, isActiveMember } = require('../domain/access-policy');
const { isModuleAvailable } = require('../domain/module-policy');
const { youtubeWatchUrl } = require('./music-search');

const validId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(v);
function requireThat(ok, reason) { if (!ok) throw new TypeError(reason); }
function plain(v, max, required=false) {
  requireThat(typeof v === 'string' && v.length <= max && !/[\u0000-\u001f\u007f]/.test(v),'INVALID_TEXT');
  const text=v.trim();
  requireThat(!required || text.length>0,'REQUIRED_TEXT');
  return text;
}
function chordUrl(value) {
  if (value===undefined || value===null || value==='') return null;
  requireThat(typeof value==='string' && value.length<=500 && !/\s/.test(value) &&
    /^https:\/\/(?:www\.)?cifraclub\.com\.br\/[a-z0-9_-]+\/[a-z0-9_-]+\/?$/i.test(value),'INVALID_CHORD_URL');
  return value.endsWith('/')?value:value+'/';
}
function authorize(snapshot) {
  const {uid,member,teamMembership,organization,team,event,platformActive,revision}=snapshot||{};
  if(!organization || !team || !event || !validId(organization.id) || !validId(team.id) || !validId(event.id) ||
      team.organizationId!==organization.id || event.organizationId!==organization.id ||
      event.repertoireTeamId!==team.id || event.status!=='scheduled' ||
      team.active!==true || team.repertoireEnabled!==true ||
      !canManageTeam({uid,member,teamMembership,organizationId:organization.id,teamId:team.id})) throw new Error('FORBIDDEN');
  if(!isModuleAvailable({organization,module:'schedules',platformActive})) throw new Error('MODULE_UNAVAILABLE');
  requireThat(typeof revision==='string' && revision.length>0,'INVALID_REVISION');
}
// Trusted server snapshot only. Never use client-supplied membership or library.
function createRepertoireDraft(snapshot,request) {
  authorize(snapshot);
  const {organization,team,event,library,revision}=snapshot;
  requireThat(request && request.organizationId===organization.id && request.teamId===team.id && request.eventId===event.id,'SCOPE_MISMATCH');
  requireThat(request.revision===revision,'STALE_DRAFT');
  requireThat(Array.isArray(library) && Array.isArray(request.songs) && request.songs.length<=50,'INVALID_REPERTOIRE');
  const seen=new Set();
  const songs=request.songs.map((row,index)=>{
    requireThat(row && validId(row.songId) && !seen.has(row.songId),'INVALID_OR_DUPLICATE_SONG');
    seen.add(row.songId);
    const song=library.find(s=>s && s.id===row.songId && s.organizationId===organization.id && s.active===true);
    requireThat(song,'SONG_NOT_AVAILABLE');
    const key=plain(row.key??'',8);
    requireThat(key==='' || /^[A-G](?:#|b)?m?$/.test(key),'INVALID_KEY');
    const bpm=row.bpm??null;
    requireThat(bpm===null || (Number.isInteger(bpm) && bpm>=20 && bpm<=300),'INVALID_BPM');
    return {position:index+1,songId:song.id,title:plain(song.title,180,true),artist:plain(song.artist??'',180),
      key,bpm,notes:plain(row.notes??'',500),watchUrl:song.videoId?youtubeWatchUrl(song.videoId):null,
      chordUrl:chordUrl(song.chordUrl)};
  });
  return {status:'draft',organizationId:organization.id,teamId:team.id,eventId:event.id,revision,songs};
}
function prepareRepertoirePublication(snapshot,request) {
  const draft=createRepertoireDraft(snapshot,request);
  requireThat(request.confirmed===true,'CONFIRMATION_REQUIRED');
  requireThat(draft.songs.length>0,'EMPTY_REPERTOIRE');
  return {...draft,status:'publication-ready',confirmedBy:snapshot.uid};
}
// Call only after a committed official version is read from storage, using
// current authoritative participant access records. Produces intents, not sends.
function planRepertoireNotices({organization,platformActive,published,participants}={}) {
  if(!organization || !published || published.status!=='published' ||
      published.organizationId!==organization.id || !validId(published.eventId) ||
      !validId(published.versionId) || !Array.isArray(participants) ||
      !isModuleAvailable({organization,module:'schedules',platformActive})) return [];
  const eligible=new Set();
  for(const p of participants) {
    if(!p || !validId(p.uid) || p.organizationId!==organization.id || p.eventId!==published.eventId ||
      p.canReadRepertoire!==true || p.notify!==true ||
      !(p.assigned===true || p.explicitParticipant===true) ||
      !isActiveMember(p.uid,organization.id,p.member)) continue;
    eligible.add(p.uid);
  }
  return [...eligible].sort().map(uid=>({uid,organizationId:organization.id,eventId:published.eventId,
    versionId:published.versionId,dedupeKey:JSON.stringify(['repertoire',organization.id,published.eventId,published.versionId,uid]),
    title:'Repertório disponível',body:'Confira o repertório atualizado no aplicativo.'}));
}
module.exports={createRepertoireDraft,prepareRepertoirePublication,planRepertoireNotices,chordUrl};
