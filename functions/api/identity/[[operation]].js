// Cloudflare Pages Function. Configure PETRUS_IDENTITY_API as the trusted HTTPS origin of the Petrus server.
export async function onRequest({request,env,params}){
 const headers={'Content-Type':'application/json','Cache-Control':'no-store'};
 const fail=(status,error)=>new Response(JSON.stringify({error}),{status,headers});
 if(request.method!=='POST')return fail(405,'METHOD_NOT_ALLOWED');
 const allowed=new Set(['memberDirectory','changeTeamMember','session','requestChurch','ownerQueue','decideChurch','changeMember','manageQueue','issue','redeem','revoke','decideJoin']);
 const op=Array.isArray(params.operation)?params.operation.join('/'):params.operation;
 if(!allowed.has(op))return fail(404,'NOT_FOUND');
 if(request.headers.get('Origin')!==new URL(request.url).origin)return fail(403,'ORIGIN_FORBIDDEN');
 if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))return fail(415,'UNSUPPORTED_MEDIA_TYPE');
 let target;
 try{target=new URL(env.PETRUS_IDENTITY_API);if(target.protocol!=='https:'||target.username||target.password||target.pathname!=='/'||target.search||target.hash||target.origin===new URL(request.url).origin)throw Error()}catch{return fail(503,'IDENTITY_NOT_CONFIGURED')}
 const authorization=request.headers.get('Authorization');if(!authorization||!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(authorization))return fail(401,'UNAUTHENTICATED');
 const declared=Number(request.headers.get('Content-Length')||0);if(declared>16384)return fail(413,'PAYLOAD_TOO_LARGE');
 let body;try{const reader=request.body?.getReader();if(!reader)return fail(400,'INVALID_BODY');let n=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>16384){await reader.cancel();return fail(413,'PAYLOAD_TOO_LARGE')}chunks.push(value)}const bytes=new Uint8Array(n);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}body=new TextDecoder().decode(bytes);JSON.parse(body)}catch{return fail(400,'INVALID_BODY')}
 try{const upstream=await fetch(new URL('/api/identity/'+op,target),{method:'POST',headers:{Authorization:authorization,'Content-Type':'application/json',Origin:'https://petrus-homolog.pages.dev'},body,redirect:'error',signal:AbortSignal.timeout(15000)});if(!(upstream.headers.get('Content-Type')||'').includes('application/json'))return fail(502,'IDENTITY_UNAVAILABLE');return new Response(upstream.body,{status:upstream.status,headers})}catch{return fail(502,'IDENTITY_UNAVAILABLE')}
}
