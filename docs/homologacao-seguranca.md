# Homologação de segurança e integridade

Use um checkout dedicado, Node.js `22.23.5`, npm `10.9.9` e Supabase CLI `2.113.0`. No Windows, a stack completa precisa de um engine de contêineres compatível com a API Docker e capaz de rodar contêineres Linux. Docker Desktop com backend WSL 2 é uma opção. Um engine Docker já provisionado em uma máquina Linux isolada também serve. Não vincule o checkout a um projeto hospedado.

## Instalação limpa

1. Confirme que o engine está iniciado, o contexto Docker aponta para a máquina descartável e as portas locais declaradas em `supabase/config.toml` estão livres.
2. A partir da branch, execute `npm ci` e `npx --yes supabase@2.113.0 start`. O config seleciona PostgreSQL 17 e mantém o seed automático desativado. As migrations aplicam o catálogo versionado. Os cenários SQL criam suas próprias fixtures sintéticas.
3. Aponte a aplicação para a API local com valores locais de Auth, Data API e Storage. Configure uma instância de teste do Turnstile para o login. Guarde os valores do ambiente local fora do Git.
4. No banco descartável, aplique os testes SQL com `psql -X -v ON_ERROR_STOP=1 -f supabase/tests/phase04_integrity.sql`, usando a conexão local. O banco portátil exige as definições mínimas de Auth e Storage para rodar esse arquivo. Ele usa transações e SQL sobre metadados sintéticos. O teste de objetos físicos deve passar pelos endpoints de Storage, como descrito abaixo.

## Atualização do esquema anterior

1. Use um worktree temporário na revisão `d36eba8`. Inicie uma stack local nova com as migrations dessa revisão.
2. Carregue `supabase/tests/fixtures/phase04-upgrade.sql` no banco descartável. A fixture inclui snapshots V1 e V2, links válidos e estados inconsistentes permitidos pelo esquema anterior.
3. Copie apenas as duas migrations da Fase 04 para o worktree, aplique `npx --yes supabase@2.113.0 migration up --local` e rode novamente o arquivo `phase04_integrity.sql` com o mesmo banco. O teste verifica a leitura dos snapshots legados e a preservação de tokens e datas de expiração válidos.

## Verificações pelos serviços

- Crie identidades sintéticas pelo Auth local. Verifique login com Turnstile, acesso ativo, acesso inativo e identidade autenticada sem registro em `user_access`. Repita as consultas e as RPCs pela Data API com as sessões correspondentes e com o cliente anônimo.
- Faça upload de duas imagens sintéticas pelo Storage API. Grave a primeira como logo, crie um relatório mensal que capture a logo e substitua a identidade com a segunda. Verifique que ambas as referências válidas continuam servidas e que o Storage impede a remoção de um arquivo referenciado. Teste a remoção repetida de um arquivo sintético sem referências.
- Publique relatórios individuais e consolidados. Em sessão anônima, abra as rotas públicas e de impressão antes e após rotação, despublicação e republicação. Verifique que um período anterior concluído aparece apenas com a opção explícita e que um consolidado guarda o valor autorizado na publicação.
- Rode as verificações de `lint`, `typecheck`, `test`, `build`, `audit` e `audit --omit=dev` em checkout limpo com a configuração sintética. Registre versões, estado e resultado de cada cenário.

## Consistência de logos

O app envia o arquivo com um nome novo e confirma a referência, a identidade e a seleção de plataformas em uma transação PostgreSQL. A limpeza da logo anterior só começa após essa confirmação. Triggers nas referências de clientes, relatórios e Storage serializam alterações por caminho, e a exclusão verifica também os caminhos gravados nos payloads consolidados. A operação física permanece sob responsabilidade do Storage API.

O upload e o commit no PostgreSQL não compartilham uma transação. Uma falha de comunicação após o upload pode deixar um arquivo órfão. O app preserva o arquivo nesse caso, pois uma falha HTTP também pode ocorrer depois de um commit bem-sucedido. A limpeza posterior deve revalidar as referências antes de chamar o Storage API. Uma repetição de cadastro após uma resposta ambígua exige conferir primeiro se o cliente já foi criado.
