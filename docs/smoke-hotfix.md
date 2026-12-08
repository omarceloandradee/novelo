# Hotfix de dependências — homologação

O candidato parte de `d36eba8` e mantém o código de aplicação e as 18 migrations da produção. O rollback da aplicação, após uma futura atualização do esquema, usa essa mesma revisão de código com as dependências corrigidas.

## CI isolada

O workflow roda em pull requests para `main` e para as branches de segurança, em pushes nessas branches e por execução manual. O job de qualidade usa Node `22.23.5`, `npm ci`, ESLint, TypeScript, testes, build e as duas auditorias do npm. Os valores públicos usados no build de qualidade são sintéticos.

O job de integração exige runner Linux com Docker local e Supabase CLI `2.113.0`. Ele inicia PostgreSQL 17, Auth, PostgREST e Storage num diretório temporário. Só copia a configuração versionada e as migrations. As chaves da instância ficam em um arquivo local temporário, e o job encerra somente o projeto descartável que criou. A integração recusa origens Supabase fora de loopback.

A instalação limpa verifica a quantidade de migrations, login com senha de identidades sintéticas, RLS, RPCs, publicação, revogação, expiração, Storage real e rotas HTTP do Next.js. Na branch estrutural, o segundo cenário sobe as 18 migrations anteriores, carrega snapshots sintéticos V1 e V2, aplica as duas migrations novas e verifica o esquema atualizado. O smoke de rollback compila a revisão `d36eba8` e usa o novo esquema para abrir rotas administrativas, links públicos, snapshots legados e páginas de impressão.

As asserções SQL exercitam transações, papéis e regras do banco. Os testes unitários incluem verificações com mocks e de contratos. As chamadas HTTP da integração exercitam Auth, Data API, Storage e a aplicação real. A integração por HTTP tem cobertura de sessão e renderização. O widget Turnstile, as interações no navegador e a geração efetiva de PDF fazem parte do roteiro manual.

## Smoke funcional em homologação

Use um Supabase exclusivo, usuários sintéticos identificados como ativo, inativo e sem acesso ao Novelo, uma configuração de teste do Turnstile e duas competências do mesmo cliente fictício. Confira o domínio e a origem da API antes de iniciar.

| Fluxo | Verificação esperada |
|---|---|
| Login | Entrar com usuário ativo e Turnstile válido. Verificar credencial inválida, usuário inativo, usuário sem acesso, redirecionamento autenticado e logout. |
| Dashboard e biblioteca | Conferir carteira, totais, estados, filtros e navegação pelos dados sintéticos. |
| Relatório individual | Criar ou abrir um relatório, preencher valores, concluir, conferir prévia e verificar os valores comparativos permitidos. |
| Consolidado | Selecionar duas competências publicadas, abrir a prévia, publicar e conferir o snapshot. No esquema atualizado, abrir exemplos já publicados em V1 e V2. |
| Links públicos | Abrir em sessão anônima. Conferir estado indisponível antes da publicação, após rotação ou revogação e após expiração configurada. Validar republicação segundo o esquema em teste. |
| Impressão | Conferir as páginas de impressão administrativa e anônima. Salvar um PDF de cada formato e conferir logo, gráfico, quebras de página e retorno à tela anterior. |
| Consistência visual | Comparar com o deployment de referência usando apenas fixtures, em desktop e em tela estreita. |

Registre o SHA testado, a versão efetiva do Node, o esquema usado, os resultados e o identificador do deployment de referência. Só publique branches quando o isolamento do backend de Preview ou a ausência de Preview automático estiver comprovada.
