# Escalas premium — inventário e critérios de aceite

Estado: motor inicial de rascunhos implementado em src/domain/schedule-engine.js; não conectado à aplicação legada, ao Firebase ou ao APK.

## Inventário do legado (index.html)
- 9 ministérios: Fotografia, Iluminação, Projeção, Produção, Rede Social, Som, Transmissão, Louvor Principal, Louvor Sábado.
- Escala geral: domingo, terça e sábado configuráveis por seleção; horários de chegada legados 16:40, 19:00 e 17:00 respectivamente; vagas por dia e limite mensal; preferência por intervalo de sete dias com flexibilização; datas indisponíveis e restrições por dia da semana.
- Louvor Principal: domingo e terça; chegadas padrão 16:00 e 18:30. Louvor Sábado: sábado, chegada padrão 18:00. Horários são de chegada, não de encerramento; não inferir duração ou horários oficiais dos cultos.
- Colunas fixas do louvor: Bateria, Baixo, Guitarra, Violão, Teclado, Ministro e quantidade configurável de Vocal. Uma pessoa pode exercer uma função vocal (incluindo Ministro) e uma instrumental no mesmo evento; não duas do mesmo grupo. Contagem mensal por evento, não por coluna. Preservar edição manual, histórico, cores e exportação PDF.
- Achados: conflitos por nome e por data, escala geral pode tratar vários nomes juntos como um identificador, histórico sem distinção explícita de versão vigente, filtro de conflito ausente no gerador do louvor, desempate aleatório no geral, número de versão por contagem sem transação. Senhas comparadas no cliente; revisar regras vigentes sem pressupor exposição pública.
- Preservar dados e comportamento validados; corrigir falhas e transformar parâmetros em configurações institucionais. Não migrar nomes para UID sem verificação.

## Motor inicial
- Entrada autorizada e normalizada pelo backend: uma organização, uma equipe e um mês, eventos com início e fim explícitos incluindo fuso, vagas identificadas, funções, voluntários ativos com UID, datas de disponibilidade confirmadas e limites mensais; compromissos de todas as equipes da organização somente das versões oficiais vigentes, incluindo datas adjacentes para descanso.
- Não supor disponibilidade ausente. Adaptador deve converter restrições semanais e datas, e suportar disponibilidades específicas por equipe e por horário no próximo incremento.
- Conflito temporal é impeditivo, inclusive de outras equipes. Horários devem incluir chegada e demais compromissos; intervalo semiaberto permite eventos adjacentes sem margem, que será configurável posteriormente. Regra de descanso de 7 dias por equipe é proposta inicial, flexibilizável somente se autorizada, com aviso. Louvor pode configurar descanso distinto.
- Heurística determinística por escassez de candidatos, menor contagem mensal e UID para desempate; não garante solução ótima global. Melhorar cobertura via busca/otimização, rodízio entre meses, preferências, prioridade a quem serviu menos e explicação dos conflitos. Limites e indisponibilidades nunca são flexibilizados automaticamente.
- Rascunho: vagas não preenchidas ficam explícitas; combinações voz/instrumento somente quando habilitadas; limite mensal conta eventos distintos. Não publicar automaticamente.
- Validação da publicação e de ajustes manuais deve reutilizar as regras, verificar papéis, situação atual e concorrência em transação; não confiar na saída de um cliente. Permitir publicação com vagas explicitamente pendentes apenas por política autorizada e decisão consciente do líder.
- Não confundir versão histórica com compromissos vigentes; manter histórico auditável, revisões, rollback controlado e identificação de alterações. Conflitos podem surgir entre rascunho e publicação; reler e revalidar.

## Experiência e fluxos pendentes
- Login Google; conta única, vários códigos e links de convite; líder autorizado por ministério pode também servir, área do membro e administração separadas. Cadastro legado reconciliado por identidade verificada.
- Calendário pessoal consolidado, recorrência configurável e eventos excepcionais, disponibilidade única com exceções por ministério, prazos de resposta e lembretes.
- Geração mensal, prévia editável, rodízio, alertas de vaga e conflito, confirmação de publicação, histórico, PDF com identidade institucional.
- Notificações FCM por UID/dispositivo após publicação confirmada; atualização direcionada a afetados, lembretes, confirmação de presença, troca solicitada pelo voluntário e aprovada pelo líder, revalidação de conflitos e auditoria. Deduplicação e caixa de entrada; não desativar e-mail até homologação.
- WhatsApp: convite e escala com texto/link/PDF compartilháveis; link de grupo opcional, envio confirmado pelo líder, sem promessa de envio automático a grupos comuns.
- Integração PCG, segurança multi-organização, regras Firestore e backend, testes de concorrência, migração de dados e Android; nenhuma alteração em produção antes de homologação.

## Testes
- Casos unitários iniciais: determinismo, qualificação/disponibilidade/ativo, conflito/adjacência, dupla função, limite mensal, descanso e alerta, prioridade de função escassa, entrada inválida.
- Pendentes: paridade com amostras sintéticas de todos os ministérios, regras específicas confirmadas pela igreja, virada de mês e fuso, edição manual, algoritmo de maior cobertura, corrida de publicação, versões vigentes, trocas, segurança em emulador, entrega FCM e APK.
