'use strict';

const { canManageTeam } = require('../domain/access-policy');
const { isModuleAvailable } = require('../domain/module-policy');

const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const QUERY_LIMIT = 120;
function normalizeQuery(value) {
  if (typeof value !== 'string' || value.length > QUERY_LIMIT ||
      /[\u0000-\u001f\u007f]/.test(value)) throw new TypeError('INVALID_QUERY');
  return value.trim().replace(/\s+/g,' ');
}
function fold(value) {
  return value.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
}
function authorize(context) {
  const { organization, team, uid, member, teamMembership, platformActive } = context || {};
  if (!organization || !team || team.organizationId !== organization.id ||
      team.active !== true || team.repertoireEnabled !== true ||
      !canManageTeam({uid,member,teamMembership,organizationId:organization.id,teamId:team.id})) throw new Error('FORBIDDEN');
  if (!isModuleAvailable({organization,module:'schedules',platformActive})) throw new Error('MODULE_UNAVAILABLE');
}
function youtubeWatchUrl(id) {
  if (typeof id !== 'string' || !VIDEO_ID.test(id)) throw new TypeError('INVALID_VIDEO');
  return 'https://www.youtube.com/watch?v='+id;
}
function suggestMusic(context, query, library) {
  authorize(context);
  const q = fold(normalizeQuery(query));
  if (!Array.isArray(library)) throw new TypeError('INVALID_LIBRARY');
  if (q.length < 2) return [];
  return library.filter(s=>s && s.organizationId===context.organization.id && s.active===true &&
      typeof s.id==='string' && typeof s.title==='string' && typeof s.artist==='string')
    .map(s=>({id:s.id,title:s.title,artist:s.artist,
      videoId:typeof s.videoId==='string' && VIDEO_ID.test(s.videoId)?s.videoId:null}))
    .filter(s=>q.split(' ').every(word=>fold(s.title+' '+s.artist).includes(word)))
    .sort((a,b)=>Number(fold(b.title).startsWith(q))-Number(fold(a.title).startsWith(q)) ||
      a.title.localeCompare(b.title,'pt-BR') || a.id.localeCompare(b.id))
    .slice(0,10).map(s=>({...s,source:'library'}));
}
function makeMusicSearch({apiKey, fetchImpl=globalThis.fetch, reserveSearch, timeoutSignal=()=>AbortSignal.timeout(8000)}={}) {
  // reserveSearch must atomically enforce per-user, organization and project limits
  // before the outbound request. Fail closed without this dependency.
  return async function searchYouTube(context, request) {
    authorize(context);
    if (!request || request.explicit !== true) throw new Error('EXPLICIT_SEARCH_REQUIRED');
    const query=normalizeQuery(request.query);
    if (query.length<2) throw new TypeError('INVALID_QUERY');
    const fallbackUrl='https://www.youtube.com/results?search_query='+encodeURIComponent(query);
    const fallback=reason=>({status:'fallback',reason,results:[],fallbackUrl});
    if (typeof apiKey!=='string'||!apiKey.trim()||typeof fetchImpl!=='function'||typeof reserveSearch!=='function') return fallback('NOT_CONFIGURED');
    try {
      if (await reserveSearch({organizationId:context.organization.id,uid:context.uid}) !== true) return fallback('LIMIT_REACHED');
    } catch { return fallback('LIMIT_UNAVAILABLE'); }
    // Only the search terms are sent to YouTube; never append organization or member IDs.
    const url='https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=10&relevanceLanguage=pt&q='+encodeURIComponent(query)+'&key='+encodeURIComponent(apiKey);
    try {
      const response=await fetchImpl(url,{method:'GET',redirect:'error',signal:timeoutSignal()});
      if (!response.ok) return fallback([403,429].includes(response.status)?'PROVIDER_LIMIT_OR_ACCESS':'PROVIDER_UNAVAILABLE');
      const data=await response.json();
      if (!Array.isArray(data.items)) return fallback('PROVIDER_UNAVAILABLE');
      const seen=new Set(), results=[];
      for (const item of data.items) {
        const id=item?.id?.videoId, title=item?.snippet?.title, channel=item?.snippet?.channelTitle;
        if (typeof id!=='string'||!VIDEO_ID.test(id)||seen.has(id)||typeof title!=='string'||typeof channel!=='string') continue;
        seen.add(id);
        // Treat provider strings as plain text, not markup. Do not infer song title or artist.
        results.push({source:'youtube',videoId:id,videoTitle:title,channelTitle:channel,watchUrl:youtubeWatchUrl(id)});
        if(results.length===10) break;
      }
      return {status:'ok',results,fallbackUrl};
    } catch { return fallback('PROVIDER_UNAVAILABLE'); } // never expose URL, raw errors or key
  };
}

module.exports={suggestMusic,makeMusicSearch,youtubeWatchUrl};
