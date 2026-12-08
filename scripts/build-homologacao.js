'use strict';

const HEADERS = [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  X-Frame-Options: DENY',
  '  Referrer-Policy: no-referrer',
  '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
  '  X-Robots-Tag: noindex, nofollow',
  "  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  ''
].join('\n');

function verifyBranch(branch) {
  if (branch !== undefined && branch !== 'escala-premium-v1') throw new Error('WRONG_BRANCH');
}

function prepareAssets(html, engine) {
  if (typeof html !== 'string' || typeof engine !== 'string' || !engine.trim()) throw new Error('INVALID_SOURCE');
  if (!html.includes('Ambiente de demonstração') || !html.includes('sem login ou dados reais')) throw new Error('NOT_DEMO');
  const scripts = [...html.matchAll(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi)];
  if (scripts.length !== 1 || !scripts[0][0].startsWith('<script>')) throw new Error('UNEXPECTED_SCRIPTS');
  const script = scripts[0][0].slice('<script>'.length, -'</script>'.length);
  if (!script.includes(engine)) throw new Error('STALE_ENGINE');
  if (/\son[a-z]+\s*=/i.test(html.slice(0,scripts[0].index) + html.slice(scripts[0].index+scripts[0][0].length))) throw new Error('INLINE_HANDLER');
  const page = html.replace(scripts[0][0], '<script src="./app.js" defer></script>');
  return {'index.html':page, 'app.js':script, '_headers':HEADERS, 'robots.txt':'User-agent: *\nDisallow: /\n'};
}

if (require.main === module) {
  const fs = require('node:fs');
  const path = require('node:path');
  const vm = require('node:vm');
  const root = path.resolve(__dirname,'..');
  verifyBranch(process.env.CF_PAGES_BRANCH);
  const assets = prepareAssets(fs.readFileSync(path.join(root,'preview/index.html'),'utf8'),
    fs.readFileSync(path.join(root,'src/domain/schedule-engine.js'),'utf8'));
  new vm.Script(assets['app.js'], {filename:'app.js'});
  const output = path.join(root,'dist-homologacao');
  fs.rmSync(output,{recursive:true,force:true});
  fs.mkdirSync(output,{recursive:true});
  for (const [name,contents] of Object.entries(assets)) fs.writeFileSync(path.join(output,name),contents,'utf8');
  console.log('Homologation assets built: '+Object.keys(assets).join(', '));
}

module.exports = {prepareAssets,verifyBranch};
