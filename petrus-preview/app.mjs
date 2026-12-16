import {identityCall,identityError,setIdentity,clearIdentity,openIdentity} from "./identity-ui.mjs";
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const config=Object.freeze({apiKey:"AIzaSyAdU_q9C8xy7ebpOAFNm4Qkzcsz-1mbynA",authDomain:"petrus-app-br.firebaseapp.com",projectId:"petrus-app-br",storageBucket:"petrus-app-br.firebasestorage.app",messagingSenderId:"1077586858914",appId:"1:1077586858914:web:f9bc76c3b098db421398fb"});
const state={user:null,epoch:0,org:null,member:null,teams:[],directory:[],screen:"dashboard",scheduleEpoch:0,session:null,view:null};
const screens={dashboard:"Visão geral",teams:"Ministérios",schedules:"Escalas",community:"Comunidade"};
let auth,db,A,F;
const same=(epoch,uid)=>state.epoch===epoch&&state.user?.uid===uid;
const clear=(node)=>node.replaceChildren();
const show=(id,value)=>$(id).hidden=!value;
const text=(id,value)=>$(id).textContent=value;
function gate(title,description,retry=false){show("workspace",false);show("gate",true);text("gateTitle",title);text("gateText",description);show("retry",retry);show("gateUid",retry&&!!state.user);text("gateUid",state.user?"Identificador da conta: "+state.user.uid:"");}
function message(value=""){text("globalMessage",value);show("globalMessage",!!value)}
function go(screen){if(!Object.hasOwn(screens,screen)||!state.org)return;state.screen=screen;document.querySelectorAll(".screen").forEach(n=>n.hidden=n.id!==screen);document.querySelectorAll(".nav [data-screen]").forEach(n=>{if(n.dataset.screen===screen)n.setAttribute("aria-current","page");else n.removeAttribute("aria-current")});text("pageCrumb",screens[screen]);window.scrollTo(0,0);}
const activeOrg=()=>state.org&&state.member&&state.member.status==="active";
function reset(){clearIdentity();state.session=null;state.view=null;show("identityTop",false);show("identityGate",false);state.epoch++;state.scheduleEpoch++;state.org=null;state.member=null;state.teams=[];state.directory=[];state.screen="dashboard";for(const id of ["dashboardTeams","teamCards","scheduleTeam","scheduleResult"])clear($(id));text("accountRole","");text("orgCrumb","Sua igreja");text("orgName","Sua igreja");text("teamTotal","—");text("activeTotal","—");$("orgPicker").replaceChildren(el("option","", "Nenhuma igreja selecionada"));$("orgPicker").disabled=true;show("workspace",false);show("gate",false);message();if($("teamDialog").open)$("teamDialog").close()}
function denyMessage(e){return e?.code==="permission-denied"?"A conta ainda não possui permissão para esta operação.":"Não foi possível concluir agora. Tente novamente."}
function roleLabel(member){return member?.role==="admin"?"Administrador geral":"Membro"}
function populatePicker(){const p=$("orgPicker");p.replaceChildren();for(const entry of state.directory){const option=el("option","",entry.name||entry.id);option.value=entry.id;p.append(option)}p.disabled=state.directory.length<2}
function validViews(org){return org?[...(org.role==="admin"?["admin"]:[]),...(org.teams.some(t=>t.role==="leader")?["leader"]:[]),...(org.teams.some(t=>t.role==="leader"||t.role==="volunteer")?["volunteer"]:[]),"member"]:[]}
const viewLabels={admin:"Administrador geral",leader:"Líder",volunteer:"Voluntário",member:"Membro"};
function identityContext(error=""){setIdentity({user:state.user,session:state.session,organizationId:state.org?.id||null,error,refresh:loadAccess,choose:(id,view)=>loadChurch(id,view)})}
async function loadAccess(){
 if(!state.user)return;const uid=state.user.uid,previous=state.org?.id,previousView=state.view,epoch=++state.epoch;
 state.scheduleEpoch++;state.org=null;state.member=null;state.teams=[];state.session=null;state.directory=[];state.view=null;show("workspace",false);$("orgPicker").disabled=true;
 gate("Verificando seu acesso","Validando a conta Google, as igrejas e as permissões.");show("identityGate",false);show("identityTop",false);
 try{
  const session=await identityCall(state.user,"session");if(!same(epoch,uid))return;
  if(session.uid!==uid||!Array.isArray(session.organizations)||!Array.isArray(session.joins))throw Error("INVALID_SESSION");
  state.session=session;state.directory=session.organizations.map(o=>({id:o.id,name:o.name}));populatePicker();show("identityGate",true);show("identityTop",true);identityContext();
  if(!state.directory.length){gate(session.owner?"Administração Petrus":"Bem-vindo ao Petrus",session.owner?"Acesse Minha conta e acessos para analisar as solicitações institucionais.":"Sua conta está autenticada. Entre com um convite de equipe ou solicite o cadastro da sua igreja.",true);return}
  const next=state.directory.some(x=>x.id===previous)?previous:state.directory[0].id;
  await loadChurch(next,previous===next?previousView:null);
 }catch(e){if(same(epoch,uid)){gate("Acesso ainda não disponível",identityError(e),true);show("identityGate",true);show("identityTop",true);identityContext(identityError(e))}}
}
async function loadChurch(id,requestedView=null){
 if(!state.user||!state.directory.some(x=>x.id===id))return;
 if($("teamDialog").open)$("teamDialog").close();
 const uid=state.user.uid,epoch=++state.epoch;state.scheduleEpoch++;state.org=null;state.member=null;state.teams=[];show("workspace",false);gate("Carregando igreja","Validando sua associação à igreja.");
 try{
  const [org,member,teams]=await Promise.all([F.getDoc(F.doc(db,"organizations",id)),F.getDoc(F.doc(db,"organizations",id,"members",uid)),F.getDocs(F.collection(db,"organizations",id,"teams"))]);
  if(!same(epoch,uid))return;
  if(!org.exists()||!member.exists()||org.data().active!==true||member.data().status!=="active"||member.data().uid!==uid||member.data().organizationId!==id||!["admin","member"].includes(member.data().role)){gate("Acesso indisponível","Sua associação à igreja não está ativa.",true);return}
  const access=state.session?.organizations.find(o=>o.id===id);const views=validViews(access);if(!views.length||access.role!==member.data().role)throw Error("INVALID_SESSION");
  state.view=views.includes(requestedView)?requestedView:views[0];
  state.org={...org.data(),id};state.member=member.data();state.teams=teams.docs.filter(d=>d.data().organizationId===id&&d.data().id===d.id).map(d=>({...d.data(),id:d.id})).sort((a,b)=>String(a.name).localeCompare(String(b.name),"pt-BR"));
  show("gate",false);show("workspace",true);text("orgName",state.org.name||id);text("orgCrumb",state.org.name||id);text("accountRole",viewLabels[state.view]);identityContext();$("orgPicker").value=id;const canCreate=state.view==="admin"&&state.member.role==="admin"&&state.org.enabledModules?.includes("ministries")&&(id==="nacao-santa"||state.org.entitlements?.includes("ministries"));document.querySelectorAll(".admin-only").forEach(n=>n.hidden=!canCreate);
  renderTeams();renderScheduleOptions();renderCommunity();message();go(state.screen);
 }catch(e){if(same(epoch,uid))gate("Não foi possível abrir a igreja",denyMessage(e),true)}
}
function empty(node,title,description){const d=el("div","empty");d.append(el("h2","",title),el("p","",description));node.append(d)}
function renderTeams(){
 text("teamTotal",state.teams.length);text("activeTotal",state.teams.filter(t=>t.active===true).length);const root=$("dashboardTeams");clear(root);
 if(!state.teams.length)empty(root,"Nenhum ministério cadastrado","Os ministérios criados pela administração aparecerão aqui.");
 for(const team of state.teams.slice(0,5)){const row=el("div","listrow");const labels=el("div");labels.append(el("strong","",team.name),el("small","",team.active===true?"Ativo":"Inativo"));row.append(el("span","iconbox","♧"),labels);root.append(row)}
 const cards=$("teamCards");clear(cards);const search=$("teamSearch").value.trim().toLocaleLowerCase("pt-BR");const filtered=state.teams.filter(t=>String(t.name).toLocaleLowerCase("pt-BR").includes(search));
 if(!filtered.length)empty(cards,"Nenhum ministério encontrado",search?"Tente outro nome.":"Aparecerão aqui quando cadastrados.");
 for(const team of filtered){const c=el("article","card team");c.append(el("span","iconbox","♧"),el("h2","",team.name),el("span","tag"+(team.active===true?"":" off"),team.active===true?"Ativo":"Inativo"));cards.append(c)}
}
function renderScheduleOptions(){const select=$("scheduleTeam");clear(select);for(const t of state.teams.filter(t=>t.active===true)){const opt=el("option","",t.name);opt.value=t.id;select.append(opt)}select.disabled=!select.options.length;$("scheduleSearch").disabled=select.disabled;const now=new Date();$("scheduleMonth").value=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");clear($("scheduleResult"));$("scheduleResult").append(el("p","muted","Selecione o ministério e a competência."))}
function renderCommunity(){const list=$("communityModules");clear(list);const available=[["announcements","Avisos da igreja"],["events","Agenda e eventos"],["prayerRequests","Pedidos de oração"],["pastoralCare","Fale com a liderança"],["devotionals","Mensagens diárias"],["birthdays","Aniversariantes"],["rides","Caronas"],["donations","Doações"],["solidarityNetwork","Rede de solidariedade"]];for(const [key,name] of available){if(!state.org.enabledModules?.includes(key))continue;const row=el("div","listrow");row.append(el("span","iconbox","◇"),el("strong","",name),el("span","tag","Integração pendente"));list.append(row)}if(!list.children.length)empty(list,"Nenhum serviço habilitado","A administração poderá liberar os módulos da sua igreja.")}
function openTeam(){if(!activeOrg()||state.view!=="admin"||state.member.role!=="admin")return;text("teamError","");$("teamForm").reset();$("teamDialog").showModal();$("teamName").focus()}
async function createTeam(e){
 e.preventDefault();if(!activeOrg()||state.member.role!=="admin")return;const uid=state.user.uid,epoch=state.epoch,org=state.org.id,name=$("teamName").value.trim();if(name.length<2||name.length>70){text("teamError","Informe de 2 a 70 caracteres.");return}if(state.teams.some(t=>String(t.name).toLocaleLowerCase("pt-BR")===name.toLocaleLowerCase("pt-BR"))){text("teamError","Já existe um ministério com esse nome.");return}
 $("saveTeam").disabled=true;text("teamError","");
 try{const ref=F.doc(F.collection(db,"organizations",org,"teams"));await F.setDoc(ref,{id:ref.id,organizationId:org,name,active:true,createdBy:uid,createdAt:F.serverTimestamp(),allowUnfilledPublication:false});if(!same(epoch,uid))return;$("teamDialog").close();await loadChurch(org);if(state.org?.id===org&&state.user?.uid===uid){go("teams");message("Ministério cadastrado com sucesso.");}}
 catch(err){if(same(epoch,uid))text("teamError",denyMessage(err));}finally{$("saveTeam").disabled=false}
}
async function readSchedule(e){
 e.preventDefault();if(!activeOrg())return;const uid=state.user.uid,epoch=state.epoch,request=++state.scheduleEpoch,org=state.org.id,team=$("scheduleTeam").value,month=$("scheduleMonth").value;
 if(!state.teams.some(t=>t.id===team)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))return;
 const current=()=>same(epoch,uid)&&state.scheduleEpoch===request;
 const root=$("scheduleResult");clear(root);root.append(el("p","muted","Consultando escala…"));
 try{
  const base=F.doc(db,"organizations",org,"teams",team,"scheduleMonths",month);const s=await F.getDoc(base);if(!current())return;clear(root);
  if(!s.exists()){empty(root,"Nenhuma escala publicada","A escala aparecerá após a publicação pelo líder.");return}
  const pointer=s.data();if(pointer.organizationId!==org||pointer.teamId!==team||pointer.month!==month||typeof pointer.currentVersionId!=="string"||pointer.currentVersionId.includes("/"))throw new Error("INVALID_POINTER");
  const v=await F.getDoc(F.doc(base,"versions",pointer.currentVersionId));if(!current())return;if(!v.exists())throw new Error("INVALID_VERSION");const data=v.data();if(data.organizationId!==org||data.teamId!==team||data.month!==month||data.status!=="published"||!Array.isArray(data.events))throw new Error("INVALID_VERSION");
  root.append(el("h2","","Escala publicada"));const list=el("div","event-list");for(const event of data.events){const item=el("div","event-card");const mine=(Array.isArray(data.assignments)?data.assignments:[]).filter(x=>x.eventId===event.id&&x.uid===uid);item.append(el("strong","",event.date||"Data não informada"),el("small","",[event.start,event.end].filter(Boolean).join(" – ")),el("p","muted",mine.length? "Você está escalado para "+mine.length+" função(ões).":"Consulte as funções com a liderança."));list.append(item)}root.append(list)
 }catch(err){if(current()){clear(root);empty(root,"Escala indisponível",denyMessage(err))}}
}
document.addEventListener("click",e=>{const target=e.target.closest("[data-screen],[data-action]");if(!target)return;if(target.dataset.screen)go(target.dataset.screen);if(target.dataset.action==="new-team")openTeam();if(target.dataset.action==="logout"&&auth)A.signOut(auth).catch(()=>message("Não foi possível sair. Tente novamente."));});
document.addEventListener("click",e=>{const b=e.target.closest("[data-identity-open]");if(b)openIdentity(b.dataset.identityOpen)});document.addEventListener("petrus:identity-open",e=>openIdentity(e.detail));
$("retry").addEventListener("click",loadAccess);$("orgPicker").addEventListener("change",e=>loadChurch(e.target.value));$("teamSearch").addEventListener("input",renderTeams);$("closeTeam").addEventListener("click",()=>$("teamDialog").close());$("teamForm").addEventListener("submit",createTeam);$("scheduleForm").addEventListener("submit",readSchedule);
$("googleLogin").addEventListener("click",async()=>{if(!auth)return;$("googleLogin").disabled=true;text("loginStatus","Abrindo login Google…");show("loginStatus",true);try{await A.signInWithPopup(auth,new A.GoogleAuthProvider())}catch(e){text("loginStatus",e?.code==="auth/popup-closed-by-user"?"A janela de login foi fechada. Tente novamente.":e?.code==="auth/unauthorized-domain"?"O domínio ainda precisa ser autorizado no Firebase.":"Não foi possível entrar. Tente novamente.");}finally{$("googleLogin").disabled=false}});
async function boot(){try{
 const [app,authSdk,firestoreSdk]=await Promise.all([import("https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js"),import("https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"),import("https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js")]);
 A=authSdk;F=firestoreSdk;const instance=app.initializeApp(config);auth=A.getAuth(instance);db=F.getFirestore(instance);await A.setPersistence(auth,A.browserSessionPersistence);
 A.onAuthStateChanged(auth,user=>{reset();state.user=user;if(!user){show("shell",false);show("login",true);show("loginStatus",false);$("googleLogin").disabled=false;return}show("login",false);show("shell",true);text("accountName",user.displayName||user.email||"Conta Google");text("avatar",String(user.displayName||user.email||"P").slice(0,2).toUpperCase());loadAccess()});
 }catch(e){text("loginStatus","Não foi possível conectar à autenticação. Recarregue a página para tentar novamente.");show("loginStatus",true)}}
boot();
