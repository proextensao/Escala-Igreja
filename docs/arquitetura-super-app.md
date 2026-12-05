# Plataforma modular de gestão institucional

Status: arquitetura inicial; não implantada. A branch main permanece como legado em produção.

## Fundamentos
- Uma conta por pessoa (Firebase Auth UID); vínculos por organização e por equipe, nunca por nome.
- Três níveis de gestão: administrador institucional, líder de equipe, integrante (pode ou não servir como voluntário). Proprietário da plataforma é uma função separada e não concede automaticamente acesso a conteúdo pessoal.
- Organizações isoladas por identificador, identidade visual configurável, módulos habilitáveis e permissões verificadas no servidor e no banco.
- Separar direito de uso de módulo, habilitação operacional pela igreja, autorização do usuário e manutenção global pelo PCG.
- A organização inicial Nação Santa terá direito de uso a todos os módulos e personalização completa, sem cobrança da plataforma. Nenhuma função de usuário é elevada por esse direito.
- A Rede Solidária é gratuita para todas as organizações cadastradas, independentemente de assinatura, inclusive gestão, notificações próprias e cooperação interinstitucional. Não confundir com contribuições institucionais. A gratuidade não dispensa controles de segurança e manutenção.
- Cadastro de outras organizações e comercialização ficam para fases futuras.

## Módulos
1. Núcleo: identidade, convites, membros, equipes, branding, auditoria, PCG.
2. Escalas: preservar geração, regras especiais de louvor, disponibilidade, histórico e PDF; adicionar conflitos por UID, publicação, presença e trocas.
3. Comunicação: avisos, notícias, eventos, devocionais, notificações e chat ministerial; compartilhamento assistido via WhatsApp.
4. Vida comunitária: aniversários com adesão voluntária, caronas com contato e localização restritos, atendimento pastoral, pedidos de oração com destinatários autorizados, diário pessoal.
5. Contribuições: cadastro da chave PIX oficial por organização, nome do beneficiário e banco; exibir chave para copiar, sem QR Code na versão inicial, sem intermediação nem confirmação automática de pagamento. Preferir CNPJ ou chave aleatória institucional. Alterações exigem autorização financeira específica, reautenticação, auditoria e confirmação antes de publicar; titularidade não é comprovada por validação de formato. Conciliação automatizada só após avaliação de provedor.
6. Rede Solidária: pedidos confidenciais, moderação, ofertas de bens, logística, cooperação autorizada entre igrejas (doações e pedidos de equipamentos, instrumentos e mobiliário institucional); ver docs/rede-solidaria.md. Gratuidade permanente.
7. Identidade Android: APK institucional da organização inicial; futuro pipeline de ícones adaptativos, assinatura e identificadores por variante; distribuição personalizada sob direito de uso.

## Segurança e privacidade
- Não permitir autoconcessão de cargos ou direitos de uso. Convites revogáveis, expiração, verificação de identidade, limitação de tentativas.
- Conteúdo pastoral, oração e diário não ficam automaticamente acessíveis a administradores. Diário acessível apenas ao titular na aplicação; pedidos e atendimentos limitados aos destinatários autorizados.
- Datas de aniversário e caronas não são públicas por padrão. Evitar endereço residencial, localização contínua e exposição de contatos.
- Notificações de conteúdos privados não incluem texto sensível por padrão.
- PCG controla disponibilidade operacional; não é mecanismo de acesso indiscriminado a dados.
- Validar isolamento de organização e papéis, regras Firestore, operações administrativas e revogação antes de produção.

## Migração e sequência
1. Inventário do legado, backup verificável, homologação isolada e testes de paridade do algoritmo.
2. Fundação multi-organização, autenticação, permissões e direitos de uso; PCG.
3. Migração idempotente dos nove ministérios, cadastros e histórico; associação de identidade verificada.
4. Web responsiva, Android, identidade institucional, escalas e notificações.
5. Comunicação geral, comunidade, pastoral e contribuições em entregas incrementais.
6. Homologação de cada módulo antes de publicação. Não desligar e-mails antes de validar alternativa de notificações.
