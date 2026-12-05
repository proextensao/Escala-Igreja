# LGPD e segurança — requisitos obrigatórios de publicação

Status: requisitos de projeto, não certificação de conformidade nem controles implantados.

## Governança de dados
- Inventariar dados, finalidades, titulares, destinatários, operadores, bases legais dos arts. 7 e 11 da LGPD, retenção e transferências internacionais por fluxo. Definir responsabilidades reais da plataforma e de cada igreja (controlador/operador conforme atividade), contratos, canal de privacidade e encarregado quando aplicável. Avaliar relatório de impacto antes de fluxos de alto risco.
- Dados de filiação religiosa e saúde são sensíveis. Minimizar coleta; não usar legítimo interesse como base para dados sensíveis. Quando consentimento for a base adequada, registrar finalidade, versão, data, revogação e alternativa; não condicionar assistência a consentimentos desnecessários.
- Direitos dos titulares: acesso, correção, eliminação quando aplicável, revogação e demais direitos legais, com verificação de identidade. Definir retenção e exclusão segura, inclusive backups por ciclo de expiração; manter somente dados necessários para obrigações legais.
- Crianças/adolescentes: melhor interesse, avaliação da base legal e participação de responsável quando cabível. Não publicar dados identificadores de menores beneficiários. Sem venda de dados nem publicidade baseada em religião, saúde ou vulnerabilidade.

## Controles técnicos e operacionais
- Firebase Auth, UID verificado, privilégio mínimo, regras Firestore/Storage negam por padrão, autorização também no servidor, testes de isolamento e revogação. Proprietário e administradores não têm acesso automático a diários, atendimento ou pedidos de assistência.
- Criptografia em trânsito e repouso, MFA para contas privilegiadas quando disponível, reautenticação para ações críticas, gerenciamento de segredos fora do código e rotação. Não prometer criptografia ponta a ponta sem implementação específica.
- Separar fisicamente registros privados e projeções públicas; verificar texto livre, anexos, metadados de imagens e risco de reidentificação antes de publicar. Endereço residencial somente quando necessário, autorizado, com acesso temporário; sem dados sensíveis em push, logs, analytics, URLs ou mensagens públicas.
- Sem dados reais em repositório público, testes ou ambiente de desenvolvimento. Dados sintéticos, backup protegido, restauração testada, monitoramento de dependências e acesso, trilha de auditoria sem conteúdo confidencial.
- Plano de incidentes: conter, investigar, registrar e avaliar risco; comunicar ANPD e titulares nos casos e prazos aplicáveis conforme regulamentação vigente. Definir responsáveis antes do piloto.
- Portão de publicação: revisão jurídica e técnica proporcional ao risco, inventário, política de privacidade, emulador de regras, testes negativos de autorização, revisão de dependências, teste de recuperação e procedimento de incidentes. Segurança e direitos do titular independem de assinatura.

## Rede Solidária: medicamentos
- Na primeira versão não oferecer publicação, reserva, transporte, estoque ou repasse direto de medicamentos entre membros ou igrejas, inclusive medicamentos sem receita. Bloqueio também em categorias genéricas e texto livre por moderação humana e validações no servidor; não confiar apenas no menu.
- Apoio à saúde limita-se a orientação de acesso a serviços de saúde, SUS e farmácias/programas habilitados; não recomendar tratamento, divulgar prescrição, diagnóstico ou dados de saúde. Não coletar documentos médicos na versão inicial.
- Qualquer futura integração farmacêutica exige avaliação sanitária e jurídica local, parceiro habilitado, responsabilidade profissional e fluxos de privacidade e segurança próprios antes de ativação.
- A gratuidade integral da Rede Solidária permanece inalterada.

## Referências oficiais
- LGPD (Lei 13.709/2018, texto compilado): https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm
- ANPD, guia de segurança da informação: https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-guia-de-seguranca-para-agentes-de-tratamento-de-pequeno-porte
- ANPD, comunicação de incidentes: https://www.gov.br/anpd/pt-br/canais_atendimento/agente-de-tratamento/comunicado-de-incidente-de-seguranca-cis
