# Novelo

O Novelo é uma plataforma de relatórios de marketing para gerenciar a carteira de clientes, relatórios mensais de desempenho, relatórios consolidados e compartilhamento público controlado.

[Abrir a demonstração hospedada](https://novelo-demo.vercel.app)

> A demonstração utiliza dados fictícios e um perfil visitante somente de leitura. Ela está hospedada separadamente do ambiente operacional.

## Escopo do produto

- Dashboard com seleção de período, indicadores mensais e histórico de relatórios dos últimos seis meses.
- Carteira de clientes com perfis, configuração de plataformas e origens de leads e métricas dos relatórios.
- Criação de relatórios mensais, preenchimento de métricas, comparação entre períodos, conclusão e publicação.
- Relatórios consolidados compostos por relatórios mensais publicados, com payload publicado congelado.
- Visualizações públicas de relatórios mensais e consolidados por token.
- Exportação para PDF pelo navegador, utilizando os layouts de impressão dos relatórios.
- Temas claro e escuro, layouts responsivos e acesso visitante somente de leitura na demonstração.

Os valores das plataformas são inseridos e gerenciados no Novelo. Integrações diretas com APIs de redes sociais, mídia paga, analytics ou CRM não fazem parte do escopo atual.

## Tecnologias

- Next.js 16 App Router, React 19 e TypeScript.
- Tailwind CSS 4, shadcn/ui, Radix UI e ícones Lucide.
- Supabase Auth, PostgreSQL, Storage, Row Level Security (RLS) e RPCs do banco.
- React Hook Form e Zod para estado e validação de formulários.
- Recharts para visualizações do dashboard e dos relatórios.
- Playwright para verificações de integração em navegador.
- Migrations do Supabase CLI; o repositório contém atualmente 26 migrations ordenadas.

## Arquitetura

A aplicação é organizada pelo App Router do Next.js. Rotas renderizadas no servidor carregam dados autorizados pelo cliente Supabase de servidor; componentes de cliente cuidam de formulários interativos, filtros, gráficos e seleção de tema. Server Actions usam RPCs de escopo restrito quando uma operação precisa de limites transacionais.

O banco armazena clientes, plataformas configuradas, definições de métricas, origens de leads, relatórios, snapshots, relatórios consolidados e registros de links públicos. A criação de um relatório copia a configuração ativa do cliente para linhas próprias do relatório, evitando que alterações futuras no cadastro reescrevam relatórios históricos. A publicação de consolidados armazena um payload congelado.

```text
src/app/                 Rotas e páginas
src/components/          Componentes compartilhados e de domínio
src/lib/                 Clientes Supabase, consultas, ações e funções de domínio
src/types/               Tipos TypeScript gerados e da aplicação
supabase/migrations/     Alterações ordenadas de esquema e políticas
scripts/ci/              Verificações de integração em stack descartável
```

## Segurança e separação de ambientes

- O acesso interno utiliza Supabase Auth com e-mail e senha, protegido pelo Cloudflare Turnstile.
- A autorização é aplicada por verificações no servidor, RPCs restritas, constraints e RLS. Ocultar controles na interface não é a fronteira de autorização.
- O acesso público a relatórios utiliza tokens opacos e revogáveis. O papel anônimo não recebe acesso direto às tabelas de relatórios ou de links públicos.
- Exclusões de clientes e relatórios aplicam suas regras de dependência no banco. Exclusões de relatórios geram auditoria na mesma transação. A limpeza de logos usa uma fila com novas tentativas e confirma a ausência do objeto no Storage.
- A demonstração usa projetos próprios na Vercel e no Supabase. Os registros são fictícios; visitantes têm acesso somente de leitura, imposto pelo banco. Credenciais e dados operacionais não são usados pela demonstração.
- Variáveis expostas ao navegador limitam-se à URL do Supabase, uma chave publishable/anon e a site key do Turnstile. Nunca coloque `service_role` do Supabase, secret do Turnstile, senha do banco ou outro valor privilegiado em uma variável `NEXT_PUBLIC_*` ou no Git.

## Desenvolvimento local

Requisitos: Node.js 22, npm e Docker Desktop para a stack Supabase local.

```bash
npm ci
npx supabase@2.113.0 start
```

Aplicar as migrations somente ao banco local:

```bash
npx supabase@2.113.0 db reset
```

Esse comando substitui os dados do banco Supabase local. Use-o somente na stack sintética local e nunca adicione `--linked`.

Crie um arquivo local de ambiente, ignorado pelo Git:

```powershell
Copy-Item .env.example .env.local
```

Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `NEXT_PUBLIC_TURNSTILE_SITE_KEY` com valores **exclusivos da stack sintética local**. Obtenha a URL da API e a chave pública pelo status do Supabase local; não copie a chave service-role. Para testar autenticação, configure credenciais de teste compatíveis do Cloudflare Turnstile na Auth local. Não desative o CAPTCHA para fazer o login passar.

Inicie a aplicação:

```bash
npm run dev
```

A aplicação local ficará disponível em `http://localhost:3000`. Não vincule esse fluxo a um projeto Supabase operacional e não use neste README um comando remoto de `db push`.

## Verificações

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

O workflow do GitHub Actions também executa instalação lockfile, auditorias de dependências, instalação limpa das migrations, verificação de upgrade, testes de aplicação em stack descartável e rejeição de CAPTCHA em Auth isolada. Os scripts em `scripts/ci/` destinam-se a stacks sintéticas descartáveis; siga suas proteções e não os aponte para um projeto hospedado com dados operacionais.

## Exportação PDF

A exportação usa a impressão do navegador com layout de impressão próprio para A4 paisagem. O usuário escolhe **Salvar como PDF** na janela de impressão. O servidor não gera nem armazena arquivos PDF.

## Capturas de tela

As capturas abaixo mostram o Novelo Demo hospedado com registros fictícios. Os arquivos ficam em [`docs/screenshots/`](docs/screenshots/), mantendo a documentação autocontida.

### Temas do dashboard

<p align="center">
  <img src="docs/screenshots/dashboard-dark.webp" width="49%" alt="Dashboard do Novelo no tema escuro" />
  <img src="docs/screenshots/dashboard-light.webp" width="49%" alt="Dashboard do Novelo no tema claro" />
</p>

### Carteira de clientes e relatórios mensais

<p align="center">
  <img src="docs/screenshots/clients.webp" width="49%" alt="Carteira de clientes fictícios no Novelo Demo" />
  <img src="docs/screenshots/monthly-report.webp" width="49%" alt="Biblioteca de relatórios mensais no Novelo Demo" />
</p>

<p align="center">
  <img src="docs/screenshots/monthly-report-overview.webp" width="49%" alt="Visão executiva de um relatório mensal" />
  <img src="docs/screenshots/monthly-report-detail.webp" width="49%" alt="Detalhes de métricas de um relatório mensal" />
</p>

<p align="center">
  <img src="docs/screenshots/monthly-report-charts.webp" width="75%" alt="Gráficos comparativos de um relatório mensal" />
</p>

### Relatórios consolidados e PDF

<p align="center">
  <img src="docs/screenshots/consolidated-report.webp" width="49%" alt="Biblioteca de relatórios consolidados" />
  <img src="docs/screenshots/consolidated-report-detail.webp" width="49%" alt="Visão geral de um relatório consolidado" />
</p>

<p align="center">
  <img src="docs/screenshots/consolidated-report-charts.webp" width="75%" alt="Gráficos de evolução de um relatório consolidado" />
</p>

<p align="center">
  <img src="docs/screenshots/pdf-preview.webp" width="75%" alt="Prévia A4 paisagem do relatório na impressão do navegador" />
</p>

### Login

<p align="center">
  <img src="docs/screenshots/login.webp" width="75%" alt="Tela de login do Novelo com a opção de acesso demonstrativo" />
</p>

## Licença e estado do repositório

O repositório é privado e ainda não possui licença pública selecionada. Não redistribua o código-fonte nem os assets até que o proprietário escolha uma licença e aprove a visibilidade pública.

Antes de qualquer mudança futura de visibilidade, o proprietário precisa confirmar como tratar o e-mail histórico presente nos metadados dos commits Git. Este trabalho não reescreve o histórico nem substitui esse e-mail.
