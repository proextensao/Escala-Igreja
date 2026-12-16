'use strict';
// Operator-only. No service account keys in GitHub or in chat.
const {initializeApp,applicationDefault,cert}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore}=require('firebase-admin/firestore');
const fs=require('node:fs');
const PROJECT='petrus-app-br';
async function main(){
 const email=process.argv[2]?.trim();
 if(!email||!email.includes('@')||process.argv[3]!=='--confirm-owner-petrus')throw new Error('Uso: node scripts/petrus-owner.cjs EMAIL --confirm-owner-petrus');
 if(process.env.GCLOUD_PROJECT&&process.env.GCLOUD_PROJECT!==PROJECT)throw new Error('Projeto ativo inesperado.');
 let credential=applicationDefault();
 if(process.env.GOOGLE_APPLICATION_CREDENTIALS){
  const key=JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS,'utf8'));
  if(key.type==='service_account'){if(key.project_id!==PROJECT)throw new Error('Credencial de outro projeto.');credential=cert(key)}
 }
 const instance=initializeApp({projectId:PROJECT,credential}),auth=getAuth(instance),db=getFirestore(instance);
 const u=await auth.getUserByEmail(email);
 if(u.disabled||!u.emailVerified||!u.providerData.some(x=>x.providerId==='google.com'))throw new Error('Entre primeiro com Google no Petrus.');
 const control=db.doc('platform/control'),owner=db.doc('platform/control/owners/'+u.uid);
 await db.runTransaction(async tx=>{
  const [p,o,existing]=await Promise.all([tx.get(control),tx.get(owner),tx.get(db.collection('platform/control/owners').limit(2))]);
  if(o.exists){if(o.data().uid===u.uid&&o.data().active===true&&p.exists)return;throw new Error('Registro de proprietário inválido ou inativo.')}
  if(!existing.empty)throw new Error('Já há proprietário configurado; nenhuma alteração feita.');
  if(p.exists&&p.data().active!==true)throw new Error('Plataforma suspensa; nenhuma alteração feita.');
  if(!p.exists)tx.create(control,{active:true,version:1,createdAtMs:Date.now()});
  tx.create(owner,{uid:u.uid,active:true,createdAtMs:Date.now()});
 });
 console.log('Proprietário configurado no Petrus. Nenhum usuário ou dado legado foi alterado.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
