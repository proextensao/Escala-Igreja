# Petrus — execução e homologação

Projeto Firebase exclusivo: `petrus-app-br`. Cloudflare: `https://petrus-homolog.pages.dev`. Branch: `petrus-homolog`. Não usar `main` nem as credenciais da Nação Santa.

## Fluxo local (Windows PowerShell / terminal VS Code)

```powershell
git clone --single-branch --branch petrus-homolog https://github.com/proextensao/Escala-Igreja.git petrus
cd petrus
npm install
npm test
npm test
npm install --prefix firebase/test
npx firebase-tools emulators:exec --only firestore --project demo-petrus --config firebase.petrus.json "npm --prefix firebase/test test"
npx firebase-tools emulators:exec --only firestore --project demo-petrus --config firebase.petrus.json "npm --prefix firebase/test test"
node --test scripts/petrus-http-check.cjs
```

Use Node LTS e Java JDK 21 para o emulador. O emulador usa ID `demo-petrus`, nunca o projeto real. Se algum teste falhar, não publique regras.

## Após aprovação das regras

```powershell
npx firebase-tools login --reauth
npx firebase-tools projects:list
npx firebase-tools deploy --only firestore:rules --project petrus-app-br --config firebase.petrus.json
```

Confirme que a conta Google selecionada é exclusiva do Petrus. O deploy acima só publica regras, não importa dados e não altera o projeto legado. Para reversão de emergência, use as regras iniciais de bloqueio total no console do Petrus.

## Inicializar a igreja piloto

Entre no Petrus com Google antes de executar o bootstrap. A conta fica aguardando associação. O script usa as credenciais administrativas do novo projeto (preferencialmente Application Default Credentials de operador autorizado; uma chave de serviço, se utilizada, deve permanecer fora do repositório e não ser enviada por chat). Nunca reutilize chave da Nação Santa. O script recusa credencial de serviço de outro projeto, não sobrescreve organização existente e cria o documento de controle, igreja piloto, associação de administrador, índice do usuário e registro inicial de escalas sem copiar dados reais.

```powershell
node scripts/petrus-bootstrap.cjs EMAIL_DA_CONTA_GOOGLE --confirm-petrus
```

Recarregue o site e consulte a página de ministérios. Teste com segunda conta sem associação. Não cadastre dados reais de outras igrejas até a revisão das permissões.

## Servidor de escalas

`petrus-server.cjs` conecta o motor anterior ao Firebase novo, com autenticação, limite de corpo, CORS e cota de operações. Não é o servidor legado de e-mails. Ainda necessita de hospedagem própria com HTTPS, limites de ingresso e credenciais administrativas dedicadas; não há endpoint publicado nesta etapa. Antes da publicação, integrar inputs e revisões à transação do ledger, testar funções de líder, voluntário, cancelamento e reprocessamento de notificações.

O site não contém dados de demonstração. A tela de login e os fluxos de leitura e cadastro de ministérios só passam a operar plenamente após regras aprovadas e bootstrap. O acesso a módulos não integrados está claramente indicado.
