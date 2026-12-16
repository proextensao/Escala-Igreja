# Petrus — roteiro funcional e visual
Atualizado em 16/12/2026. Referência: interface oficial de homologação, parâmetro visual=1. Este documento organiza a execução; não certifica funcionalidades.
## Regras de trabalho
- Evoluir a branch petrus-homolog e o mesmo endereço; preservar main, sistema legado e dados. Não exigir edição manual arquivo por arquivo.
- Prévia não acessa dados reais. Não confundir formulário com operação integrada. Manter interface existente e aprimorar por módulo.
- Validar cada fluxo real e segurança antes de marcar como entregue. Revisar escopo e regressão duas vezes nas mudanças relevantes, sem repetir testes manuais desnecessários.
- Prioridade de entrega: meados de janeiro de 2027, sem promessa de completude sem aceite.
## Sequência lógica
1. Identidade, login Google, ativação institucional pelo proprietário, primeiro administrador, associação por UID, múltiplas igrejas, isolamento, permissões granulares e alternância líder/voluntário. Convite de equipe, não código geral compartilhado.
2. Ministérios customizados, líderes, membros, funções, instrumentos, convites com validade/revogação/aprovação e WhatsApp. Unicidade transacional; preservar nove ministérios e histórico legado com migração autorizada e identidades verificadas.
3. Cultos/eventos, início/fim e chegada distintos, calendário dinâmico, disponibilidade mensal confirmada, limites e descanso.
4. Escalas: geração automática, edição manual, conflitos entre equipes, voz+instrumento contando um serviço, revisão, publicação versionada e histórico, presença/trocas/cancelamento, PDF, compartilhamento WhatsApp.
5. Louvor: biblioteca, busca local e explícita YouTube, referência Cifra Club autorizada, versão, tonalidade, BPM, ordem, ensaio, repertório por evento, publicação.
6. Notificações: central, preferências, fila confiável, FCM/push, lembretes e APK. Não desligar sistema legado de e-mail antes de validar substituição.
7. Comunidade: avisos, notícias, informações institucionais, eventos, devocionais, aniversários opt-in, caronas, chat, mídia, diário privado, oração e contato pastoral com acesso específico.
8. Doações e Rede Solidária gratuita: Pix direto e beneficiário autorizado; sem intermediação, confirmação automática ou comissão. Pedidos moderados anônimos, categorias, ofertas parciais, reservas, entrega e acompanhamento; cooperação entre igrejas verificadas para instrumentos/equipamentos. Sem doação direta de medicamentos; encaminhar a serviços autorizados.
9. Gestão: inventário, células, reservas de salas, sequência dos cultos, identidade institucional e administração com papéis específicos.
10. Plataforma: igrejas, planos e módulos, Nação Santa integral e gratuita, Rede Solidária gratuita para todas, personalização de ícone por plano, PCG, manutenção, auditoria, backup, privacidade.
11. APK Android, instalação web quando suportada, marca e ícone, assinatura e atualizações, homologação em aparelho real e ambiente estável separado após aceite.
## Revisão visual
- Identidade: símbolo atual em avaliação; evoluir para sistema de marca consistente (logotipo horizontal, símbolo, monocromático, ícone, splash); não considerar aprovado sem avaliação.
- Mobile: início centrado no próximo compromisso, menu inferior fixo, central de notificações e menu Mais organizado; alvos de toque, safe areas, teclado, botão voltar e navegação responsiva.
- Perfis: voluntário/membro veem consumo e participação; líder vê gestão da própria equipe; admin institucional vê gestão local; proprietário vê plataforma. Não usar seletor fictício de perfil como autorização real. Separar telas de leitura das de criação.
- Dashboard: próximos cultos, escalas, disponibilidade pendente, avisos reais; evitar métricas repetitivas e dados inventados.
- Escalas: calendário navegável por competência e data local, agenda, cartões de serviço, edição por vagas/funções, conflitos destacados, confirmação, status e histórico. Calendário atual fixo em dezembro 2026 é apenas visual.
- Repertório: lista ordenável, busca com sugestões, links oficiais, tonalidade maior e menor, detalhes por música.
- Comunidade: feed de conteúdo e cards de eventos, conversas próprias, pedidos de oração e diário privados; evitar formulários genéricos como tela inicial.
- Solidariedade: catálogo de itens anonimizados, filtros, fluxos de oferta/pedido separados, progresso logístico. Pix: tela de consulta e cópia separada da gestão da chave.
- Administração: tabelas responsivas, busca, filtros, detalhes, permissões, modais ou telas de edição; personalização com upload seguro e prévia.
- Componentes: tipografia, espaçamento, iconografia consistente, contraste, estados de loading/vazio/erro/sucesso reais, confirmações, acessibilidade e animações discretas. Substituir atalhos numerados por ícones semânticos.
- Preferências e instalação: tela própria, download APK somente quando artefato real disponível; manutenção dedicada, sem expor dados.
## Aceite por módulo
Interface adequada ao perfil; operações persistem no backend autorizado; validação de campos e permissões; estados de erro e vazio; comportamento mobile e desktop; regressão; nenhuma operação simulada como sucesso.
## Pendências observadas no código
Formulários da prévia são genéricos e não persistem; calendário estático; perfis líder/voluntário/proprietário são demonstração; criação direta de ministério bloqueada até integração transacional; SDK/serviços de produção ainda precisam de validação ponta a ponta. Validação visual em aparelho real não realizada nesta revisão. As sugestões de acabamento e a sequência são propostas, sujeitas ao aceite do usuário.
