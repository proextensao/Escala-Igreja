# Cloudflare — ambiente de homologação isolado

Status: build preparado; projeto Cloudflare e endereço ainda não criados/verificados.

## Configuração proposta (Cloudflare Pages)
Criar um projeto independente da produção, com integração GitHub ao repositório proextensao/Escala-Igreja. Nome sugerido: escala-igreja-homolog (sujeito a disponibilidade). Não reutilizar nem modificar a hospedagem atual.

- Production branch DO PROJETO DE HOMOLOGAÇÃO: escala-premium-v1. A branch main continua a produção legada da igreja, fora deste projeto.
- Framework preset: None.
- Root directory: raiz do repositório.
- Build command: node scripts/build-homologacao.js
- Build output directory: dist-homologacao
- Desabilitar builds automáticos das outras branches no projeto de homologação.
- Node.js 22 (ou versão suportada compatível); nenhuma credencial Firebase, YouTube ou PCG necessária nesta fase.
- Não habilitar APIs, serviços pagos, analytics ou acesso a dados reais. Não usar a raiz do repositório como pasta pública.
- O endereço estável pages.dev será confirmado pelo painel após o primeiro deploy bem-sucedido. Futuro endereço de produção separado, somente após autorização e homologação.

## Build e segurança
O script extrai o JavaScript da prévia para app.js, verifica se o motor embarcado corresponde ao código-fonte atual e gera somente index.html, app.js, _headers e robots.txt. Rejeita outra branch se CF_PAGES_BRANCH estiver definido. A política CSP permite scripts locais e estilos inline existentes, mas bloqueia conexões de API, frames, formulários e objetos. Links externos de pesquisa continuam disponíveis; não há autenticação, dados pessoais ou persistência nesta demonstração. As regras de cabeçalhos e noindex não constituem autenticação nem garantem privacidade. Não colocar dados reais nessa prévia pública. Para homologação com dados privados, exigir Firebase separado, autorização e acesso autenticado, com nova revisão da CSP.

## Verificação antes de liberar o endereço
Executar node --test e node scripts/build-homologacao.js. Conferir os quatro arquivos gerados e testar localmente. No painel Cloudflare confirmar branch, commit e diretório publicados; testar GET HTTPS e cabeçalhos, navegação, geração/revisão de escala, cadastro de ministérios e repertório. Testar celular e desktop, incluindo 320/360/390 px, nomes longos e datas. Conferir que main e servidor original não mudaram. Se o deploy falhar, corrigir somente a branch de homologação. Não enviar segredos por chat.

Referências oficiais:
- https://developers.cloudflare.com/pages/get-started/git-integration/
- https://developers.cloudflare.com/pages/configuration/build-configuration/
- https://developers.cloudflare.com/pages/configuration/branch-build-controls/
- https://developers.cloudflare.com/pages/configuration/headers/
