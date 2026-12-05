# Rede Solidária — proposta de requisitos

Status: especificação inicial, não implementada. Separada das contribuições institucionais via PIX.

## Fluxo
- Membro autenticado solicita ajuda em itens, com descrição, quantidade, unidade e modalidade de recebimento (igreja, residência, ambas).
- Equipe de assistência autorizada pelo administrador revisa o caso, remove informações identificadoras, confirma o texto a publicar com o solicitante e aprova ou devolve para ajuste. Sem aprovação não há anúncio.
- Publicação com identificador opaco próprio, categorias e quantidades; não contém UID do solicitante, nome, contato, endereço, fotos identificadoras, diagnóstico, nem vínculo com perfil. Separar fisicamente documentos privados e publicados.
- Doadores autenticados oferecem quantidades parciais; reservas transacionais, cancelamento e expiração evitam duplicidade. Distinguir prometido, recebido, entregue. Encerrar apenas após confirmação de atendimento ou cancelamento explícito.
- Doador pode entregar na igreja, oferecer transporte ou solicitar retirada de doação; equipe coordena pontos de encontro, horários e responsável. Retirada discreta na igreja ou entrega por voluntário autorizado são padrão. Entrega direta opcional somente com autorização específica do solicitante, avaliação da equipe e acesso temporário aos dados estritamente necessários.
- Permitir ofertas espontâneas de bens, também moderadas. Sem venda, comissão, ranking de necessitados ou exposição pública de beneficiários.
- Categorias: alimentos, roupas e calçados de todas as idades, brinquedos, itens de bebê, higiene, material escolar, móveis e outros bens seguros. Alimentos não perecíveis íntegros e dentro da validade na fase inicial; perecíveis exigem política de conservação. Itens infantis devem passar por triagem de segurança.
- Apoio à saúde é privado e encaminhado a serviço de saúde/farmácia habilitada. Não publicar ou intermediar doação direta de medicamentos entre membros; avaliar regras sanitárias locais e parceiros habilitados antes de qualquer funcionalidade farmacêutica.

## Rede entre organizações
- Local por padrão. Futuro compartilhamento de anúncios sanitizados entre instituições verificadas e parceiras, por consentimento específico do solicitante e aprovação institucional. Revogação, bloqueio e auditoria.
- Cada instituição mantém sua identidade e seu controle de casos. Parceria não concede acesso ao cadastro, dados pessoais, casos privados ou banco de outra igreja. A igreja de origem coordena a logística; parceiros podem oferecer itens e transporte.
- Nenhuma exportação em massa de dados de beneficiários. Métricas agregadas e proteção contra reidentificação. Notificações genéricas, sem informações privadas.

## Cooperação institucional — equipamentos e instrumentos
- Frente integrante da Rede Solidária, permanentemente gratuita para todas as igrejas cadastradas, sem assinatura, comissão, venda, anúncio comercial ou intermediação financeira. Não é módulo comercial separado.
- Igrejas verificadas podem oferecer bens próprios em desuso ou publicar necessidades institucionais (inclusive congregações novas ou pequenas). Categorias: instrumentos musicais, sonorização, microfones, iluminação, projeção, audiovisual, informática, mobiliário e outros bens seguros.
- Cadastro de oferta ou pedido: categoria, descrição, quantidade, condição real, funcionamento, defeitos conhecidos, fotos sem informações pessoais, município/UF, opções de retirada ou transporte e prazo opcional. Dados de contato privados, endereço detalhado e números de série ficam restritos à coordenação autorizada quando necessários.
- Publicação e aceite por representantes com capacidade institucional específica, verificação da instituição e autorização administrativa. Membros podem sugerir itens, mas não comprometer patrimônio institucional. Igreja doadora declara propriedade e autorização para desfazimento; não aceitar bens sem procedência ou inseguros.
- Fluxo de correspondência: pesquisar e filtrar por categoria, região e disponibilidade; manifestar interesse; igreja doadora avalia solicitações com critérios transparentes, sem leilão ou prioridade paga; reservar de forma transacional; confirmar entrega/recebimento pelas duas instituições; cancelar ou reabrir quando necessário. Permitir atendimento parcial e registro de responsabilidades logísticas.
- Doação não condicionada a pagamento, adesão religiosa ou exposição pública de beneficiários. Sem cobrança de frete pela plataforma; transporte voluntário ou custos externos acordados com transparência sem transformar a doação em venda. Denúncia e moderação contra revenda abusiva, fraude e anúncios impróprios.
- Separar anúncios institucionais de pedidos confidenciais de membros. Identidade institucional pode ser exibida mediante autorização; nenhuma permissão cruzada sobre dados privados. Reutilizar infraestrutura de catálogo, moderação, reservas, logística e notificações da Rede Solidária, mantendo autorização e fluxos específicos.
- Equipamentos elétricos e eletrônicos exigem declaração de estado e inspeção apropriada antes do uso; itens perigosos, defeitos omitidos e bens de terceiros sem autorização não são aceitos.
- Testes de aceite: gratuidade sem plano, instituição não verificada sem publicação, membro comum sem autorização patrimonial, tentativa de acesso entre organizações, reserva concorrente, cancelamento, confirmação bilateral, proteção de contatos e ausência de campos pessoais nas publicações. Implementação após fundação de identidade e piloto local; expansão entre instituições após homologação.

## Segurança e aceite
- Papéis específicos: solicitante, doador, transportador e equipe de assistência; permissões verificadas no servidor, isolamento por organização, mínimo acesso, auditoria, retenção limitada, denúncia e revisão humana.
- Não publicar casos de menores identificáveis; solicitações por adulto responsável. Sem fotos obrigatórias ou provas de pobreza públicas.
- LGPD: informações religiosas e de saúde podem ser sensíveis; definir base legal, transparência, direitos do titular, prazos de retenção e responsabilidades antes de produção.
- Testes obrigatórios: não membro sem acesso; publicação sem aprovação impossível; ausência de campos privados na leitura pública; parceiro não lê caso privado; concorrência de reservas; cancelamentos; confirmação de entrega; revogação de compartilhamento; bloqueio de doação direta de medicamentos.
- A Rede Solidária é permanentemente gratuita para todas as organizações cadastradas, inclusive sem plano pago. Sem comissão, publicidade comercial no módulo, cobrança por pedido, doação, entrega, administração ou conexão entre igrejas. Cadastro, verificação institucional, moderação, privacidade e manutenção continuam obrigatórios; serviços essenciais de notificações e gestão da rede não podem depender de módulos pagos. Implementação após fundação de identidade e autorização; rede interinstitucional após piloto local.

## Referências públicas consultadas (2026-12-05)
- iHope: https://ihopebrasil.org/como-doar — moderação, pontos parceiros e confirmação de entrega.
- ChurchBridge: https://apps.apple.com/br/app/church-bridge/id6743928340 — pedidos comunitários, ajuda prática e chat dedicado.
- Olio: https://help.olioapp.com/en/articles/12258491-how-can-i-safely-share-items-with-others-on-olio — cuidados na retirada; não pressupor que o serviço ofereça entrega.
- Planning Center: https://www.planningcenter.com/changelog/people/request-access-to-lists-workflows-and-forms — restrição de acesso a fluxos sensíveis.
- ANPD: https://www.gov.br/anpd/pt-br/documentos-e-publicacoes/glossario-anpd — dados sensíveis.
- Farmácia Solidária (RS): https://saude.rs.gov.br/programa-farmacia-solidaria — triagem e dispensação organizadas; não é autorização para repasse direto.
