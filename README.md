# Novelo

Plataforma Novelo para uma agência de marketing gerenciar clientes e relatórios
mensais de performance. O MVP inclui autenticação, clientes, configurações de
plataformas e métricas, snapshots mensais, preenchimento, comparações, dashboard,
publicação por link seguro e exportação por impressão do navegador.

Integrações com APIs externas e geração server-side de PDF não fazem parte deste
escopo.

## Cloudflare Turnstile no login

O login interno usa e-mail, senha e Cloudflare Turnstile através da proteção CAPTCHA
nativa do Supabase Auth. Não há cadastro público, OTP ou senha sem login nesta
aplicação.

1. No painel da Cloudflare, crie um widget Turnstile e inclua os domínios permitidos
   (incluindo `localhost` apenas para desenvolvimento).
2. Copie somente a **Site Key** para o `.env.local`:

   ```env
   NEXT_PUBLIC_TURNSTILE_SITE_KEY=
   ```

3. No painel do Supabase, abra **Authentication → Bot and Abuse Protection → CAPTCHA**,
   habilite Cloudflare Turnstile e informe a **Secret Key** do widget diretamente ali.

Nunca coloque a Secret Key em `.env.local`, no navegador ou em qualquer variável
`NEXT_PUBLIC_*`. Para desenvolvimento local, a Cloudflare disponibiliza chaves de teste;
use-as apenas em ambiente local e configure a Secret Key de teste também no Supabase.

## Stack

- Next.js 16 com App Router
- React 19 e TypeScript
- Tailwind CSS 4 e shadcn/ui
- Supabase Auth, Postgres e Storage
- React Hook Form e Zod
- Lucide Icons
- Recharts

## Requisitos

- Node.js 22 LTS (ambiente validado com `22.23.5`)
- npm (ambiente validado com `10.9.9`)
- Um projeto Supabase para autenticação e persistência

## Instalação e execução

```bash
npm ci
```

Crie o arquivo local de ambiente a partir do exemplo:

```powershell
Copy-Item .env.example .env.local
```

Preencha as variáveis e execute:

```bash
npm run dev
```

A aplicação ficará disponível em `http://localhost:3000`.

## Variáveis de ambiente

O `.env.local` deve conter somente as credenciais públicas necessárias ao cliente
Supabase:

```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
```

O arquivo é ignorado pelo Git. Nunca adicione `service_role`, secret keys ou qualquer
outra credencial privilegiada a variáveis `NEXT_PUBLIC_*`.

## Configuração do Supabase

1. Crie um projeto em [supabase.com](https://supabase.com), caso ainda não exista.
2. Em **Connect** ou **Project Settings > API Keys**, copie a URL do projeto e a
   Publishable key para o `.env.local`.
3. Em **Authentication**, mantenha o provedor de e-mail e senha habilitado.
4. Crie os usuários internos no painel do Supabase. Não existe cadastro público na
   aplicação. Antes de produção, confirme no Dashboard do Supabase que a criação
   pública de contas está desativada em **Authentication → Sign In / Providers**.
5. Vincule a CLI local ao projeto, usando o Project Ref exibido nas configurações:

```bash
npx supabase@2.113.0 login
npx supabase@2.113.0 link --project-ref SEU_PROJECT_REF
```

6. Confira as migrations pendentes sem alterar o banco:

```bash
npx supabase@2.113.0 db push --linked --dry-run
```

7. Aplique as migrations versionadas:

```bash
npx supabase@2.113.0 db push --linked
```

Não é necessário criar tabelas ou o bucket manualmente no Dashboard. Não utilize
`db reset` em um projeto que já contenha dados.

## Banco e Storage

As migrations em `supabase/migrations/` criam:

- `clients`;
- `platforms`, incluindo o catálogo inicial;
- `client_platforms`;
- `client_lead_sources`;
- gatilhos compartilhados para `updated_at`;
- índices, constraints, permissões e policies RLS;
- bucket `client-logos` e suas policies.

A migration da Fase 3 adiciona:

- `metric_templates` e os 56 templates iniciais por plataforma;
- `client_metrics`, com backfill e clonagem automática por trigger;
- `reports`, `report_platforms`, `report_metrics` e `report_lead_sources`;
- RPC transacional `create_monthly_report`, executada como `SECURITY INVOKER`;
- constraints, índices, triggers de `updated_at`, grants e policies RLS.

Os relatórios guardam snapshots independentes das configurações futuras do cliente.
Alterar plataformas, métricas ou origens depois da criação não modifica relatórios
existentes.

A migration da Fase 6 adiciona snapshots explícitos de nome, logo, cor e site em
`reports`, além de `report_public_links` e das RPCs de publicação. O backfill copia a
identidade atual dos clientes para relatórios existentes. Novos relatórios recebem
essa identidade dentro da transação de `create_monthly_report`, portanto alterações
posteriores no cadastro do cliente não mudam a apresentação histórica.

## Publicação e link público

Somente relatórios com status `complete` podem ser publicados. A publicação muda o
status para `published` e emite um novo token para o link no formato:

```text
/r/<token-aleatório>
```

O token possui 32 bytes gerados criptograficamente no PostgreSQL e codificados em
base64url. Ele não contém ID do relatório, slug do cliente ou outra informação
previsível. A rota pública não exige login, é marcada como `noindex, nofollow` e lê
os dados por uma RPC `SECURITY DEFINER` restrita ao token. O papel `anon` não recebe
`SELECT` direto em nenhuma tabela de relatórios ou links.

Ao despublicar, o link é revogado e o relatório volta para `complete`. Republicar
ou usar **Gerar novo link** emite um novo token. Tokens anteriores permanecem
indisponíveis. Se houver uma data de expiração configurada, ela é preservada.
Excluir o relatório remove o link por `ON DELETE CASCADE`.

As URLs completas são montadas no navegador com o domínio atual, sem `localhost` ou
domínio de produção hardcoded. Para um deploy futuro, basta aplicar as migrations e
configurar as duas variáveis públicas do Supabase no ambiente de hospedagem; nenhum
deploy ou configuração de Vercel está incluído nesta fase.

## Exportação em PDF

O dashboard administrativo e a página pública reutilizam o mesmo componente visual.
O botão **Exportar PDF** chama a impressão nativa do navegador; na janela de
impressão escolha **Salvar como PDF**. O CSS de impressão usa A4 em paisagem, oculta
controles administrativos e preserva cores e gráficos. Não há Puppeteer, Chromium,
canvas, geração server-side ou armazenamento de PDFs nesta versão.

### Checklist manual da publicação

1. Confirme que um relatório `complete` não abre publicamente.
2. Publique o relatório.
3. Copie o link.
4. Abra o link em uma janela anônima ou deslogada.
5. Confirme que o dashboard aparece sem o layout administrativo.
6. Altere e salve um valor internamente.
7. Recarregue a página pública e confirme que ela reflete a alteração.
8. Gere um novo link.
9. Confirme que o link antigo fica indisponível.
10. Confirme que o link novo funciona.
11. Despublique o relatório.
12. Confirme que o link fica indisponível.
13. Publique novamente.
14. Confirme que o novo token funciona e que o anterior permanece revogado.
15. Exporte o relatório para PDF usando a impressão do navegador.
16. Confira logo, gráficos, cores e quebras no PDF em Chrome ou Edge.

O bucket de logos é público porque essas imagens poderão aparecer em relatórios
públicos futuramente. Leitura pública não concede permissão de escrita: upload,
substituição e exclusão continuam restritos a usuários autorizados no Novelo. O banco
guarda somente o caminho do objeto, organizado como `<client-id>/logo-<uuid>.<ext>`, e
não base64. O app aceita PNG, JPG/JPEG e WEBP de até 5 MB, com validação de MIME,
extensão e assinatura no servidor. SVG não é aceito em novos uploads; arquivos legados
não são removidos automaticamente.
Cada upload cria um arquivo novo. Uma logo anterior só pode ser removida após a
gravação da nova referência e quando nenhum cliente ou snapshot depende dela.
Falhas após o upload podem deixar um arquivo órfão para limpeza posterior.

Veja [homologação de segurança e integridade](docs/homologacao-seguranca.md) para
validar as migrations em um ambiente descartável.

## Scripts

```bash
npm run dev
npm test
npm run lint
npm run typecheck
npm run build
npm run start
```

## Estrutura principal

```text
src/
  app/
    (auth)/login/
    (dashboard)/
      dashboard/
      clientes/
        [id]/
        novo/
      relatorios/
        [id]/
        novo/
      configuracoes/
    r/[token]/      # relatório público, sem layout administrativo
  components/
    clients/       # formulários e componentes do domínio de clientes
    reports/       # filtros, formulários e componentes de relatórios
    ui/            # componentes shadcn/ui
    layout/        # shell, sidebar, header e navegação
    shared/        # componentes compartilhados
  lib/
    clients/       # slug e armazenamento de logos
    data/          # consultas server-side
    supabase/      # clients browser/server, autenticação e sessão
    validations/   # schemas Zod
  types/           # tipos do domínio e do banco
  proxy.ts
supabase/
  config.toml
  migrations/      # fonte versionada de todas as alterações do banco
```

O catálogo de plataformas é lido do banco. Origens de leads pertencem a cada cliente
e aceitam nomes livres; nenhuma dessas listas depende de plataformas ou origens
hardcoded na interface.

## Security Gate P0 — autorização e validação manual

A migration `20260809191614_security_gate_authorization.sql` cria `user_access` e
separa autenticação de autorização: somente uma conta com registro ativo nessa tabela
acessa dados administrativos. Durante a aplicação, somente os usuários que já existiam
em `auth.users` recebem acesso administrativo; novos usuários não recebem acesso
automaticamente.

Antes de aplicar em produção, faça uma revisão no Dashboard do Supabase:

1. **Authentication → Sign In / Providers**: desabilite a criação pública de contas,
   confira em **Authentication → Users** que somente os usuários internos esperados
   existem e só então aplique a migration.
2. **Authentication → Bot and Abuse Protection → CAPTCHA**: mantenha o Turnstile
   configurado com a Secret Key somente no Dashboard.
3. **Storage → client-logos**: confira manualmente se existem SVGs legados. Eles não
   serão excluídos pela migration; apenas novos SVGs passam a ser bloqueados.
4. Confirme as policies RLS com um usuário ativo e, sem criar contas reais no remoto,
   valide em ambiente de teste que anon, uma conta sem `user_access` e uma conta inativa
   não leem tabelas administrativas. Verifique também que a RPC pública só retorna o
   payload de um token ativo, não revogado e não expirado.
5. Arquive um cliente e confirme que ele sai da carteira ativa sem remover relatórios,
   snapshots ou links históricos.
6. Altere a senha com a senha atual correta, confirme o logout global e valide que a
   senha anterior deixa de funcionar.

Revise primeiro sem modificar o banco:

```bash
npx supabase@2.113.0 db push --linked --dry-run
```

Após a revisão aprovada, aplique somente com:

```bash
npx supabase@2.113.0 db push --linked
```

### Checklist de RLS e integridade

Em um ambiente local ou de homologação isolado, valide os cenários abaixo sem criar
usuários de teste no projeto remoto de produção:

1. `anon` não consegue `SELECT` em `clients`, `reports` nem `report_metrics`.
2. Uma sessão autenticada sem registro em `user_access` não consegue ler nem alterar
   dados administrativos.
3. Um registro `user_access` com `is_active = false` também não consegue acessar os
   dados nem os próprios objetos de avatar.
4. Um membro ativo consegue operar normalmente clientes, métricas e relatórios.
5. `anon` com token público válido recebe somente o payload reduzido da RPC pública.
6. Tokens inexistente, revogado, inativo ou expirado retornam nenhum payload.
7. Regenerar o link invalida a URL antiga e mantém a nova funcional.
8. Arquivar um cliente não remove `reports`, snapshots, métricas históricas nem links
   públicos; o cliente deixa apenas a carteira ativa.
9. Uploads novos em `client-logos` rejeitam SVG, MIME incompatível ou assinatura de
   arquivo inválida.
10. A alteração de senha exige a senha atual pelo campo nativo `current_password` do
    Supabase Auth, encerra as sessões globais e permite novo login apenas com a senha
    nova. O fluxo não usa Turnstile nem habilita `secure_password_change`, que é o
    fluxo separado de reautenticação por nonce.
11. Uma conta com credenciais válidas e `user_access.is_active = true` entra no
    dashboard normalmente; ao abrir `/login` já autenticada, é redirecionada uma vez
    para o dashboard.
12. Uma conta válida sem registro em `user_access` recebe “Seu acesso ao Novelo não
    está ativo.” após o login, tem a sessão local encerrada e permanece em `/login`,
    sem loop de redirecionamento.
13. Repita o cenário anterior com `user_access.is_active = false`.
