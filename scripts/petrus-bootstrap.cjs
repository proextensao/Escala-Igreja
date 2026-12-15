'use strict';
// Local operator tool. Never run against the legacy Nação Santa project.
const {initializeApp,cert,applicationDefault}=require('firebase-admin/app');
const {getAuth}=require('firebase-admin/auth');
const {getFirestore,FieldValue}=require('firebase-admin/firestore');
const fs=require('node:fs');
const {randomUUID}=require('node:crypto');
const PROJECT='petrus-app-br', ORG='nacao-santa';
const modules=['schedules','ministries','announcements','news','donations','devotionals','birthdays','rides','pastoralCare','prayerRequests','solidarityNetwork','teamChat','personalDiary','events','media','notifications','administration'];
async function main(){
 const email=process.argv[2]?.trim();
 if(!email||!email.includes('@')||process.argv[3]!=='--confirm-petrus')throw new Error('Uso: node scripts/petrus-bootstrap.cjs EMAIL --confirm-petrus');
 let credential=applicationDefault();
 if(process.env.GOOGLE_APPLICATION_CREDENTIALS){
  const key=JSON.parse(fs.readFileSync(process.env.GOOGLE_APPLICATION_CREDENTIALS,'utf8'));
  if(key.type==='service_account'){
   if(key.project_id!==PROJECT)throw new Error('Credencial de outro projeto: operação recusada.');
   credential=cert(key);
  }
 }
 if(process.env.GCLOUD_PROJECT&&process.env.GCLOUD_PROJECT!==PROJECT)throw new Error('Projeto ativo inesperado.');
 const app=initializeApp({projectId:PROJECT,credential});
 const user=await getAuth(app).getUserByEmail(email);
 if(user.disabled||!user.emailVerified||!user.providerData.some(p=>p.providerId==='google.com'))throw new Error('Primeiro entre no Petrus com a conta Google confirmada.');
 const db=getFirestore(app);
 const org=db.doc('organizations/'+ORG), member=org.collection('members').doc(user.uid);
 const directory=db.doc('users/'+user.uid+'/organizations/'+ORG),ledger=org.collection('internal').doc('scheduleLedger'),control=db.doc('platform/control');
 const result=await db.runTransaction(async tx=>{
  const [o,m,d,l,p]=await Promise.all([org,member,directory,ledger,control].map(ref=>tx.get(ref)));
  if(o.exists||m.exists||d.exists||l.exists){
   if(o.exists&&m.exists&&d.exists&&l.exists&&m.data().uid===user.uid&&m.data().role==='admin'&&m.data().status==='active'&&d.data().organizationId===ORG&&o.data().id===ORG&&l.data().organizationId===ORG&&p.exists)return 'Já inicializado; nenhum dado alterado.';
   throw new Error('Há dados prévios ou incompletos. Nenhuma alteração foi feita.');
  }
  if(p.exists&&p.data().active!==true)throw new Error('Plataforma suspensa ou controle inválido. Nenhuma alteração feita.');
  const timestamp=FieldValue.serverTimestamp();
  if(!p.exists)tx.create(control,{active:true,version:1,createdAt:timestamp});
  tx.create(org,{id:ORG,name:'Nação Santa',active:true,enabledModules:modules,entitlements:[],createdAt:timestamp});
  tx.create(member,{uid:user.uid,organizationId:ORG,role:'admin',status:'active',createdAt:timestamp});
  tx.create(directory,{organizationId:ORG,createdAt:timestamp});
  tx.create(ledger,{organizationId:ORG,ready:true,revision:randomUUID(),assignments:[]});
  return 'Igreja piloto inicializada no Petrus. Nenhum dado legado copiado.';
 });
 console.log(result);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
