'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {prepareAssets,verifyBranch}=require('../scripts/build-homologacao');
const engine='function generateSchedule() {}';
const html='<html><body>Ambiente de demonstração · sem login ou dados reais<script>'+engine+'</script></body></html>';
test('build outputs only approved static files and external script',()=>{
  const assets=prepareAssets(html,engine);
  assert.deepEqual(Object.keys(assets),['index.html','app.js','_headers','robots.txt']);
  assert.equal(assets['app.js'],engine);
  assert.equal(assets['index.html'].includes('<script src="./app.js" defer></script>'),true);
  assert.equal(assets['index.html'].includes(engine),false);
  assert.equal(assets._headers.includes("connect-src 'none'"),true);
});
test('build refuses outdated engine and non-demo HTML',()=>{
  assert.throws(()=>prepareAssets(html,'different engine'),/STALE_ENGINE/);
  assert.throws(()=>prepareAssets('<script>'+engine+'</script>',engine),/NOT_DEMO/);
});
test('build refuses additional scripts or inline event handlers',()=>{
  assert.throws(()=>prepareAssets(html+'<script src="https://example.com/x.js"></script>',engine),/UNEXPECTED_SCRIPTS/);
  assert.throws(()=>prepareAssets(html.replace('<body>','<body onclick="x()">'),engine),/INLINE_HANDLER/);
});
test('build refuses any other Cloudflare branch',()=>{
  verifyBranch(undefined);verifyBranch('escala-premium-v1');
  assert.throws(()=>verifyBranch('main'),/WRONG_BRANCH/);
});
