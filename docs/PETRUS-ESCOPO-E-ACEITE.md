# Petrus — escopo de entrega e critérios de aceite

Meta: 15 de janeiro de 2027. Produto comercial independente, marca Petrus, slogan "Juntos em um Só Propósito". Nome de trabalho sujeito à pesquisa de marca. Não substituir o sistema original da Nação Santa nem usar suas credenciais. Firebase exclusivo `petrus-app-br`; Cloudflare de homologação `https://petrus-homolog.pages.dev`; branch `petrus-homolog`. Produção em endereço separado após aceite.

## Requisitos consolidados
- Login Google, cadastro/associação segura de igrejas e múltiplos ministérios customizados, sem limite fixo de nove equipes. Administrador geral por igreja, líder por equipe e voluntário; a mesma pessoa pode participar de múltiplas equipes e igrejas. Código/convite por igreja ou equipe conforme o fluxo aprovado, vinculação e revogação controladas.
- Agenda e escalas mensais, funções, disponibilidade confirmada, geração e edição de rascunho, conflitos e descanso, confirmação e publicação, histórico oficial, comunicação por WhatsApp, aviso push e APK.
- Repertório por escala, busca, tonalidade, referência externa para YouTube e Cifra Club respeitando termos e disponibilidade.
- Comunidade: anúncios, notícias, agenda, mensagens diárias, aniversariantes, caronas, contato com pastor/líder, pedidos de oração, diário pessoal, chat de equipe; permissões e privacidade específicas.
- Doações/solidariedade entre igrejas, categorias, anonimato quando cabível, dízimo e oferta por chave Pix; não intermediar pagamentos sem decisão posterior. Rede de solidariedade gratuita.
- Planos de acesso e personalização da igreja, identidade e ícone do APK conforme plano, Nação Santa com acesso liberado. Administração Petrus global separada da gestão local. Painel de Controle Geral, bloqueio de manutenção e endereço estável.
- Design premium azul forte, responsivo, interface real sem registros inventados, aplicativo e web, identidade visual coerente, tela de manutenção e opção de download do APK.

## Revisão de implementação — 15/12/2026
- Código legado e motor já testados isoladamente; não confundir testes unitários com fluxo publicado.
- Infraestrutura nova provisionada; página de autenticação e painel real já no GitHub. OAuth, associação e gravação reais ainda precisam de teste ponta a ponta com as regras publicadas e a igreja piloto inicializada.
- Existem serviços de domínio que validam nomes de ministérios e reservam unicidade atomicamente. A criação direta pelo navegador apresentada na primeira integração não aplica automaticamente o mesmo índice de unicidade; corrigir essa diferença antes de aceitar cadastros reais. Não liberar escrita ampla para contornar.
- API de escalas separada escrita, sem hospedagem e integração funcional de publicação concluídas. Vincular inputs e revisões ao ledger; manter backend como fonte de verdade.
- Relatórios locais apresentados: 95 testes de regressão e um HTTP aprovados na atualização do Admin; seis testes do emulador aprovados após atualização das dependências; zero vulnerabilidades nos audits informados do servidor e pacote de testes. Fixar versões e lockfiles antes de tratar a atualização como versionada.
- Integrações de convites, membros, líder/voluntário, edição e publicação, repertório, demais módulos comunitários, push, APK e produção ainda exigem implementação e homologação. Não anunciar como concluído antes do aceite real.

## Critérios de aceite e ordem de execução
1. Congelar dependências auditadas; testar dois ciclos de regressão e emulador, testar fronteira HTTP e confirmar o projeto alvo.
2. Integrar autenticação, administração piloto, cadastro transacional de ministérios e convites; testar administrador, líder, voluntário, segunda igreja, usuário revogado, manutenção e duas sessões concorrentes.
3. Integrar disponibilidade, calendário, geração/edição/publicação de escalas, repertório e avisos; verificar rascunho, confirmação, conflito, histórico, ausência de vaga e concorrência real.
4. Implementar módulos comunitários com acesso específico, privacidade e limites; testar comunicações externas e opt-in.
5. Aplicativo mobile/desktop, personalização, APK, notificações, manutenção e PCG; executar revisão visual em ambos os formatos e teste em aparelho real.
6. Ambiente estável separado: regressão completa, segurança, backup e reversão, verificação de marca, custos/quotas, LGPD, experiência real. A meta de janeiro é uma data-alvo, não uma garantia de que todo módulo avançado estará pronto sem aceite.

## Método de trabalho
Os ajustes de código são preparados no GitHub; o operador usa o VS Code/terminal principalmente para ações que exigem suas contas, credenciais ou ambiente de teste. Evitar instruções manuais arquivo por arquivo. Nenhuma credencial, chave privada, log ou node_modules deve ser versionado. Não fazer alterações na branch main. Se um requisito não for claro, registrar pendência ao invés de alterar comportamento silenciosamente. Revisar escopo e evidências antes de cada entrega.
