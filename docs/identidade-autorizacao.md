# Contrato de identidade e autorização (v1)

Estado: proposta de estrutura para homologação; não é configuração implantada.

## Identidade e vínculos
- Firebase Authentication autentica a pessoa. O backend verifica o ID token e usa seu UID; não aceita UID, papel, permissões ou organização de um corpo de requisição como prova de autoridade.
- users/{uid}: perfil pessoal; users/{uid}/diary/{entryId}: entradas acessíveis apenas ao titular por regras do banco e serviços.
- organizations/{orgId}: identidade institucional, situação operacional e direitos de uso administrados pela plataforma. Separar projeção institucional pública de configurações privadas.
- organizations/{orgId}/members/{uid}: uid, organizationId, status (active, suspended, revoked), role (admin ou member), permissions (lista de capacidades específicas atribuídas por servidor autorizado).
- organizations/{orgId}/teams/{teamId}: ministério, situação, configurações e funções.
- organizations/{orgId}/teams/{teamId}/members/{uid}: uid, organizationId, teamId, status, role (leader ou volunteer). Um UID pode possuir múltiplos vínculos. A função leader é local, não global.
- organizations/{orgId}/teams/{teamId}/messages/{messageId}: chat restrito aos vínculos ativos daquela equipe. Administrador sem vínculo não lê chat por padrão.
- organizations/{orgId}/aidCases/{caseId}: caso privado, acessível ao solicitante e equipe autorizada, com dados pessoais separados da publicação.
- organizations/{orgId}/aidListings/{listingId}: anúncio sanitizado, identificador opaco independente, aprovado por responsável; não contém referência pública ao caso ou solicitante. A associação privada é mantida exclusivamente pelo backend.
- Convites de líder e ativação institucional: uso único e destinatário verificado. Convites de equipe: reutilizáveis até expiração/revogação e com aprovação conforme configuração. Segredo aleatório, armazenamento de digest, limitação de tentativas; consumo transacional e registros de auditoria.
- A Rede Solidária não requer assinatura. O acesso operacional a ela e às dependências essenciais não depende de outros módulos pagos. Direitos de uso jamais concedem papéis.

## Regras de integração
- Usar src/domain/access-policy.js somente com registros autorizativos lidos pelo backend e UID verificado; conferir existência e estado dos recursos-alvo, disponibilidade global via PCG e institucional, e direito de uso antes de operações.
- Firebase Admin SDK ignora regras Firestore. Cada serviço administrativo deve aplicar autorização no servidor; regras Firestore protegem acesso direto dos clientes e devem negar por padrão.
- canReviewAid exige capacidade aid.review explícita; administradores podem atribuir capacidades por fluxo protegido, mas não obtêm leitura de casos automaticamente. Alterações de papéis e capacidades não são escritas diretamente pelo cliente.
- Diário privado não é apresentado à administração institucional nem à plataforma. Não prometer criptografia ponta a ponta: este contrato trata de controle de acesso da aplicação.
- Auditoria sem corpo de pedidos de oração, diário, endereço ou dados de saúde. Revogação de vínculo deve retirar acesso a consultas futuras; discutir cache local e notificações na homologação.
- Nação Santa: inicializar identificador reservado nacao-santa somente por procedimento administrativo; não aceitar autocriação desse identificador. Migrar os nove ministérios a partir do inventário existente, preservar dados legados e verificar associação de UID.

## Portões de homologação
1. Projeto Firebase isolado; backup e inventário das coleções e regras vigentes.
2. Implementar regras Firestore e backend; executar testes com emulador, incluindo usuário não autenticado, alteração de papel pelo cliente, acesso entre organizações, chat sem vínculo, diário alheio, assistência sem permissão, suspensão e revogação.
3. Testar convite com corridas simultâneas, expiração, destinatário incorreto, replay e revogação.
4. Testar a Rede Solidária sem assinatura e sem depender de módulos pagos.
5. Integrar PCG, preservar acesso administrativo de recuperação e verificar bloqueio de operações em manutenção.
6. Não alterar produção antes da homologação e da autorização de publicação.

Os testes unitários da política pura não comprovam segurança de endpoints, regras implantadas ou dados reais.
