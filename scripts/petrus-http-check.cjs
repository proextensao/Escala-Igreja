'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {createHttpApp}=require('../petrus-server.cjs');
test('Petrus HTTP boundary rejects unsafe origin, method, content and oversized bodies',async()=>{
 const requests=[];const app=createHttpApp({handle:async input=>{requests.push(input);return {status:200,body:{status:'ok'},headers:{'Cache-Control':'no-store'}}}});
 const server=app.listen(0,'127.0.0.1');try{await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject)});
 const root='http://127.0.0.1:'+server.address().port,origin='https://petrus-homolog.pages.dev',headers={Origin:origin,'Content-Type':'application/json'};
 assert.equal((await fetch(root+'/health')).status,200);
 assert.equal((await fetch(root+'/api/schedules/draft',{method:'POST',headers:{...headers,Origin:'https://example.com'},body:'{}'})).status,403);
 assert.equal((await fetch(root+'/api/schedules/draft',{headers})).status,405);
 assert.equal((await fetch(root+'/api/schedules/draft',{method:'POST',headers:{Origin:origin,'Content-Type':'text/plain'},body:'{}'})).status,415);
 assert.equal((await fetch(root+'/api/schedules/draft',{method:'POST',headers,body:'{'})).status,400);
 assert.equal((await fetch(root+'/api/schedules/draft',{method:'POST',headers,body:JSON.stringify({x:'x'.repeat(110000)})})).status,413);
 const good=await fetch(root+'/api/schedules/draft',{method:'POST',headers:{...headers,Authorization:'Bearer a.b.c'},body:JSON.stringify({organizationId:'nacao-santa'})});assert.equal(good.status,200);assert.equal(good.headers.get('access-control-allow-origin'),origin);assert.equal(requests.length,1);assert.equal(requests[0].operation,'draft');
 }finally{await new Promise(resolve=>server.close(resolve))}
});
