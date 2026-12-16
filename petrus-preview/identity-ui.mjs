// Identity interface. No browser-supplied role is trusted by the server.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const errorText={IDENTITY_NOT_CONFIGURED:"Serviço de identidade ainda não publicado. Nenhum dado foi enviado.",IDENTITY_UNAVAILABLE:"Serviço de identidade indisponível. Tente novamente.",UNAUTHENTICATED:"Entre novamente com uma conta Google verificada.",MAINTENANCE:"Petrus em manutenção ou aguardando inicialização.",FORBIDDEN:"Sua conta não possui autorização.",REQUEST_EXISTS:"Você já tem uma solicitação de igreja registrada.",REQUEST_UNAVAILABLE:"Solicitação indisponível ou já analisada.",INVALID_TARGET:"O destinatário precisa ter entrado no Petrus com Google.",MEMBER_EXISTS:"Essa pessoa já possui registro nesta igreja.",INVITE_UNAVAILABLE:"Convite inválido, expirado ou indisponível.",INVITE_ALREADY_USED:"Este convite já foi utilizado.",ALREADY_MEMBER:"Você já participa da equipe.",ALREADY_PENDING:"Sua solicitação já está aguardando análise.",RATE_LIMITED:"Muitas tentativas. Aguarde um minuto.",INVALID_FIELDS:"Revise os campos informados.",INVALID_PERMISSIONS:"Permissões inválidas.",ORGANIZATION_EXISTS:"A igreja já existe; nenhuma informação foi alterada."};
export async function identityCall(user,operation,body={}){
 if(!user||!user.emailVerified)throw Error("UNAUTHENTICATED");
 const token=await user.getIdToken();
 const resp=await fetch("/api/identity/"+operation,{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(20000)});
 if(!(resp.headers.get("Content-Type")||"").includes("application/json"))throw Error("IDENTITY_NOT_CONFIGURED");
 const data=await resp.json();if(!resp.ok)throw Error(data.error||"IDENTITY_UNAVAILABLE");return data;
}
export const identityError=e=>errorText[e?.message]||"Não foi possível concluir. Nenhuma confirmação de sucesso foi recebida.";
const dialog=()=>document.getElementById("identityDialog");
let context=null,serial=0,initialCode="";
try{const fragment=new URLSearchParams(location.hash.slice(1));initialCode=fragment.get("convite")||"";if(initialCode){history.replaceState(null,"",location.pathname+location.search)}}catch{}
const button=(text,fn,cls="secondary")=>{const b=el("button",text,cls);b.type="button";b.addEventListener("click",fn);return b};
function field(parent,label,type="text",options=[],value=""){
 const w=el("label",undefined,"field");w.append(el("span",label));const n=el(type==="select"?"select":"input");
 if(type==="select"){for(const o of options){const pair=Array.isArray(o)?o:[o,o];n.add(new Option(pair[1],pair[0]))}}else{n.type=type;if(type==="text"){n.maxLength=128;n.autocomplete="off"}}
 if(value!=="")n.value=value;w.append(n);parent.append(w);return n;
}
function section(root,title,description){const c=el("section",undefined,"card stack");c.append(el("h2",title),el("p",description,"muted"));root.append(c);return c}
function form(root,title,description,build,action,submit,success){
 const box=section(root,title,description),f=el("form",undefined,"stack"),status=el("p",undefined,"module-note");status.setAttribute("role","status");const read=build(f),b=el("button",action,"primary");b.type="submit";f.append(b,status);box.append(f);
 f.addEventListener("submit",async e=>{e.preventDefault();const snapshot=context,epoch=serial;if(!snapshot?.user||b.disabled)return;b.disabled=true;status.textContent="Aguarde a resposta do servidor…";try{const data=await submit(read(),snapshot);if(context!==snapshot||serial!==epoch)return;status.textContent=success?success(data):"Operação confirmada pelo servidor.";if(data?.code){const code=el("p",data.code,"uid");status.after(code);const url=location.origin+"/#convite="+encodeURIComponent(data.code);const link=el("a","Compartilhar convite no WhatsApp","secondary");link.href="https://wa.me/?text="+encodeURIComponent("Você recebeu um convite para servir no Petrus. "+url);link.target="_blank";link.rel="noopener noreferrer";code.after(link,button("Copiar código",()=>navigator.clipboard.writeText(data.code).catch(()=>{})));}else await snapshot.refresh()}catch(err){if(context===snapshot&&serial===epoch)status.textContent=identityError(err)}finally{b.disabled=false}});
 return box;
}
const call=(op)=>(body,c)=>identityCall(c.user,op,body);
export function clearIdentity(){serial++;context=null;if(dialog()?.open)dialog().close();document.getElementById("identityBody")?.replaceChildren();}
export function setIdentity(c){context=c;serial++;if(dialog()?.open)render();if(initialCode&&c.session&&c.user){openIdentity("join")}}
let mode="overview";
export function openIdentity(page="overview"){if(!context?.user)return;mode=page;render();if(!dialog().open)dialog().showModal()}
function render(){
 const root=document.getElementById("identityBody");root.replaceChildren();const c=context;if(!c?.user)return;const data=c.session,org=data?.organizations.find(o=>o.id===c.organizationId);
 const head=section(root,"Sua conta Google","Identidade confirmada pelo provedor. O identificador é usado para convites e autorizações.");
 head.append(el("strong",c.user.displayName||c.user.email||"Conta Google"),el("p",c.user.email||"","muted"),el("p",c.user.uid,"uid"),button("Copiar identificador",()=>navigator.clipboard.writeText(c.user.uid).catch(()=>{})));
 if(!data){head.append(el("p",c.error||"Aguardando conexão com o serviço de identidade.","notice"),button("Atualizar acesso",()=>c.refresh()));return}
 const tabs=el("div",undefined,"form-actions");for(const [k,n] of [["overview","Meus acessos"],["join","Entrar com convite"],["request","Nova igreja"],...(data.owner?[["owner","Gestão Petrus"]]:[]),...(org&&org.role==="admin"?[["permissions","Permissões"]]:[]),...(org&&(org.role==="admin"||org.teams.some(t=>t.role==="leader"))?[["invites","Convites"]]:[])])tabs.append(button(n,()=>{mode=k;render()},mode===k?"primary":"secondary"));root.append(tabs);
 if(mode==="overview"){
  const s=section(root,"Minhas igrejas","As associações abaixo são verificadas no servidor.");
  if(!data.organizations.length)s.append(el("p","Você ainda não possui vínculo ativo. Use um convite de equipe ou solicite a ativação da sua igreja.","muted"));
  for(const o of data.organizations){const row=el("div",undefined,"stack");row.append(el("h3",o.name));const roles=[...(o.role==="admin"?[["admin","Administrador geral"]]:[]),...(o.teams.some(t=>t.role==="leader")?[["leader","Líder"]]:[]),...(o.teams.some(t=>t.role==="volunteer"||t.role==="leader")?[["volunteer","Voluntário"]]:[]),["member","Membro"]];for(const [role,label] of roles)row.append(button(label,()=>{dialog().close();c.choose(o.id,role)}));s.append(row)}
  if(data.owner)s.append(button("Abrir administração Petrus",()=>{mode="owner";render()},"primary"));
  const pending=section(root,"Solicitações","Acompanhe suas associações sem precisar pedir novo código.");
  if(data.request)pending.append(el("p","Igreja: "+data.request.name+" — "+({pending:"Aguardando aprovação",approved:"Aprovada",rejected:"Recusada"}[data.request.status]||data.request.status)));
  for(const j of data.joins)pending.append(el("p","Convite de equipe — "+({pending:"Aguardando aprovação",approved:"Aprovado",rejected:"Recusado"}[j.status]||j.status)));
  if(!data.request&&!data.joins.length)pending.append(el("p","Nenhuma solicitação registrada.","muted"));
 }
 if(mode==="request"){
  if(data.request&&data.request.status!=="rejected"){section(root,"Solicitação registrada",data.request.name+" — "+(data.request.status==="approved"?"Aprovada":"Aguardando análise do proprietário Petrus."));return}
  form(root,"Cadastrar minha igreja","A solicitação não concede privilégios antes da aprovação do proprietário.",f=>{const name=field(f,"Nome da igreja"),city=field(f,"Cidade"),uf=field(f,"UF","select",["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"],"RJ");name.required=city.required=true;return()=>({name:name.value,city:city.value,uf:uf.value})},"Solicitar ativação",call("requestChurch"),()=> "Solicitação registrada. Aguarde a aprovação.");
 }
 if(mode==="join"){
  form(root,"Entrar em um ministério","Cole o código recebido da liderança. Não existe um código geral compartilhado da igreja.",f=>{const code=field(f,"Código do convite","text",[],initialCode);code.required=true;return()=>{initialCode="";return{code:code.value.trim()}}},"Validar convite",call("redeem"),d=>d.status==="pending"?"Solicitação enviada para aprovação.":"Associação confirmada.");
 }
 if(mode==="owner"&&data.owner){
  const queue=section(root,"Ativação de igrejas","Confira a solicitação e a identidade do primeiro administrador antes de aprovar.");
  const status=el("p","Clique para consultar solicitações.","muted");queue.append(status);
  queue.append(button("Consultar solicitações",async()=>{const epoch=serial;try{const d=await identityCall(c.user,"ownerQueue");if(epoch!==serial)return;queue.querySelectorAll("[data-result]").forEach(n=>n.remove());status.textContent=d.requests.length?"Solicitações pendentes":"Nenhuma solicitação pendente";for(const req of d.requests){const box=el("div",undefined,"card stack");box.dataset.result="1";box.append(el("strong",req.name),el("p",req.city+" / "+req.uf),el("p",req.uid,"uid"));const pilot=field(box,"Igreja piloto","select",[["no","Não"],["yes","Nação Santa (acesso integral)"]]);for(const approved of [true,false])box.append(button(approved?"Aprovar e ativar":"Recusar solicitação",async()=>{if(!confirm(approved?"Confirmar a ativação institucional?":"Confirmar a recusa?"))return;try{await identityCall(c.user,"decideChurch",{targetUid:req.uid,approved,pilot:approved&&pilot.value==="yes"});await c.refresh()}catch(e){if(epoch===serial)status.textContent=identityError(e)}},approved?"primary":"outline"));queue.append(box)}}catch(e){if(epoch===serial)status.textContent=identityError(e)}}));
 }
 if(mode==="permissions"&&org?.role==="admin"){
  form(root,"Gerenciar associação e permissões","Use o identificador da conta Google da pessoa. Não é possível promover a si mesmo nem alterar o primeiro administrador por aqui.",f=>{const target=field(f,"Identificador do usuário"),action=field(f,"Operação","select",[["associate","Associar como membro"],["permissions","Atualizar permissões"],["revoke","Revogar acesso institucional"]]);const rights=[];for(const [id,label] of [["aid.review","Moderação solidária"],["pastoral.respond","Atendimento pastoral"],["prayer.review","Pedidos de oração"],["communications.publish","Comunicação"],["finance.manage","Financeiro"]]){const l=el("label"),x=el("input");x.type="checkbox";l.append(x,document.createTextNode(" "+label));f.append(l);rights.push([id,x])}target.required=true;return()=>({organizationId:org.id,targetUid:target.value.trim(),action:action.value,permissions:rights.filter(x=>x[1].checked).map(x=>x[0])})},"Confirmar alteração",call("changeMember"));
 }
 if(mode==="invites"&&org&&(org.role==="admin"||org.teams.some(t=>t.role==="leader"))){
  const teams=org.teams.filter(t=>org.role==="admin"||t.role==="leader").map(t=>[t.id,t.name]);
  if(!teams.length){section(root,"Nenhum ministério disponível","A criação de ministérios será concluída na etapa seguinte. A lógica de convites precisa de uma equipe real para ser homologada.");return}
  form(root,"Gerar convite de equipe","Líderes podem convidar voluntários da própria equipe. Convite de liderança é individual e vinculado a uma conta verificada.",f=>{const team=field(f,"Ministério","select",teams),role=field(f,"Tipo","select",org.role==="admin"?[["volunteer","Voluntário"],["leader","Líder"]]:[["volunteer","Voluntário"]]),target=field(f,"Identificador do destinatário (obrigatório para líder)"),ttl=field(f,"Validade em horas","number",[],"24"),uses=field(f,"Número máximo de usos","number",[],"1");ttl.min=1;ttl.max=168;uses.min=1;uses.max=100;return()=>({organizationId:org.id,teamId:team.value,role:role.value,targetUid:target.value.trim()||null,ttlHours:Number(ttl.value),maxUses:Number(uses.value)})},"Gerar convite",call("issue"),()=> "Convite gerado. Guarde o código: ele não será exibido novamente.");
  form(root,"Revogar convite","Informe o código do convite que deseja desativar.",f=>{const code=field(f,"Código");code.required=true;return()=>({code:code.value.trim()})},"Revogar",call("revoke"));
  const q=section(root,"Aprovar voluntários","Solicitações aguardando análise da equipe.");const team=field(q,"Ministério","select",teams),status=el("p","","muted");q.append(status,button("Consultar solicitações",async()=>{const epoch=serial;const teamId=team.value;try{const d=await identityCall(c.user,"manageQueue",{organizationId:org.id,teamId});if(epoch!==serial)return;q.querySelectorAll("[data-result]").forEach(n=>n.remove());status.textContent=d.requests.length?"Solicitações pendentes":"Nenhuma solicitação pendente";for(const req of d.requests){const box=el("div",undefined,"card stack");box.dataset.result="1";box.append(el("p",req.uid,"uid"));for(const approved of [true,false])box.append(button(approved?"Aprovar":"Recusar",async()=>{try{await identityCall(c.user,"decideJoin",{organizationId:org.id,teamId,targetUid:req.uid,approved});await c.refresh()}catch(e){if(epoch===serial)status.textContent=identityError(e)}}));q.append(box)}}catch(e){if(epoch===serial)status.textContent=identityError(e)}}));
 }
}
