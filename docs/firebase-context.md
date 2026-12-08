# Integração de identidade — adaptador inicial

Estado: src/services/firebase-context.js implementado e testado com dependências simuladas. Não conectado a endpoints ou ao Firebase real.

## Contrato
- Injetar Auth e Firestore do projeto de homologação explicitamente inicializado pelo backend. Nunca aceitar credenciais ou instâncias do cliente.
- Extrair Authorization do cabeçalho HTTP e verificar ID token com checkRevoked=true. Não confiar em papéis informados pelo cliente ou claims genéricas para definir autorização institucional.
- organizationId e teamId são seletores de recurso, não provas de acesso. requireManager deve ser constante escolhida pelo endpoint, nunca copiada do corpo da requisição.
- Consultar membership oficial, instituição ativa, platform/control.active e equipe ativa antes de retornar contexto. O documento platform/control ainda é contrato local, não integração PCG efetiva. Ausência bloqueia operações.
- Contexto retornado é interno ao servidor, nunca resposta HTTP integral. Administrador pode gerenciar equipes, mas isso não autoriza acesso a chat, diário, dados pastorais, pedidos de oração ou assistência; aplicar políticas específicas em cada operação.
- As leituras são sequenciais e não constituem transação. Antes de qualquer gravação privilegiada, reler os registros autorizativos e revisão dentro da transação correspondente; tratar concorrência, revogação e manutenção. Não usar contexto armazenado indefinidamente.
- Converter erros em respostas HTTP genéricas, sem expor tokens, identificadores privados ou erros internos de infraestrutura. Implementar rate limiting, auditoria minimizada e monitoramento.
- O adaptador usa formato de ID limitado a letras ASCII, números, hífen e sublinhado, até 128 caracteres. Confirmar compatibilidade da migração; não substituir identificadores de usuários reais automaticamente.

## Próximo portão
Conectar em Firebase de homologação separado; testar tokens reais e revogados, regras Firestore/Storage, autorização negativa e transações em emulador. Nenhum deploy, acesso a dados reais ou alteração de regras de produção nesta rodada.
