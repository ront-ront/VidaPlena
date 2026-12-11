# Instruções do repositório VidaPlena

## Ordem de leitura obrigatória

1. `specs/00-constitution.md` primeiro.
2. `specs/01-overview.md`, `specs/03-implementation-order.md` e `specs/02-traceability-matrix.md`.
3. A spec BE ou FE escolhida; em seguida, apenas as seções compartilhadas que ela indica em “Contexto necessário”.
4. Para frontend, ler também `apps/frontend/AGENTS.md`, `specs/frontend/design-system.md` e `specs/frontend/screens-map.md`. Antes de escrever código Next.js, consultar a documentação da versão instalada: neste workspace, o hoisting resolve para `node_modules/next/dist/docs/` na raiz; se a instalação mudar, resolver o pacote instalado.

**Implemente somente uma spec por vez e nunca fora do escopo dela.** Não trate arquivos de referência compartilhados como autorização para implementar outras specs. Respeite dependências e registre divergências nas perguntas/matriz antes de alterar contratos.

## Stack e arquitetura

- Monorepo Yarn 1 workspaces e Turbo.
- Backend: TypeScript, Express 5, PostgreSQL 17, Prisma 7, Redis 7; Zod 4 para entrada/ambiente, TSyringe no composition root, OpenAPI 3.1 gerado por `zod-openapi` com referência Scalar. Clean Architecture descrita em `specs/backend/architecture.md`.
- Observabilidade backend: Pino para logs JSON e `@prometheus-io/client` para métricas; backup PostgreSQL com pgBackRest e arquivos com snapshot cifrado. Ver `apps/backend/ops/backup/README.md`.
- Frontend: Next.js 16 App Router, React 19, Tailwind CSS 4, Shadcn/Base UI e Lucide.
- API REST/JSON e sinalização WebSocket conforme `specs/shared/api-contracts.md`.
- Contratos, modelo de dados, regras de negócio, acesso e parâmetros têm fonte única em `specs/shared/`; não os redefina em BE/FE.

## Comandos existentes

| Ação | Comando no diretório raiz |
| --- | --- |
| Desenvolvimento conjunto | `yarn dev` |
| Desenvolvimento backend | `yarn dev:backend` |
| Desenvolvimento frontend | `yarn dev:frontend` |
| Build frontend | `yarn workspace vida-plena-frontend build` |
| Lint do monorepo | `yarn lint` |
| Lint por aplicação | `yarn workspace vida-plena-backend lint src tests prisma ops/performance ops/video ops/demo` ou `yarn workspace vida-plena-frontend lint src tests` |
| Dados fictícios para apresentação | `yarn workspace vida-plena-backend db:seed:demo` (separado do admin, somente development); guia em `apps/backend/ops/demo/README.md` |
| Testes backend existentes | `yarn workspace vida-plena-backend test` e `yarn workspace vida-plena-backend test:integration` (com `TEST_DATABASE_URL` de banco isolado `_test`) |
| Testes de fuso/validação da grade frontend | `yarn workspace vida-plena-frontend test:schedule` |
| Testes do cliente HTTP frontend | `yarn workspace vida-plena-frontend test:api` |
| Testes de idempotência do agendamento frontend | `yarn workspace vida-plena-frontend test:booking` |
| Testes funcionais frontend | `yarn workspace vida-plena-frontend test:e2e` (Playwright/Firefox; servidor isolado na porta 3400, APIs simuladas) |
| Testes HTTP novos | `yarn workspace vida-plena-backend test:vitest` |
| Restore lógico clínico isolado | `yarn workspace vida-plena-backend test:clinical-restore` (`TEST_DATABASE_URL` descartável; `TEST_POSTGRES_CONTAINER` opcional para ferramentas PostgreSQL17 via Docker) |
| Reconciliar vínculos da agenda | `yarn workspace vida-plena-backend care-links:reconcile` (automático no startup; repetição idempotente) |
| Catálogos sintéticos dev (CID/TUSS) | `yarn workspace vida-plena-backend terminologies:demo` (somente development/test) |
| Medicamentos sintéticos dev | `yarn workspace vida-plena-backend medications:demo` ou `medications:load <arquivo.json>` (somente development/test; controlados não emitem) |
| Carregar versão local demonstrativa | `yarn workspace vida-plena-backend terminologies:load <arquivo.json>` |
| Ciclo de backup operacional | `yarn workspace vida-plena-backend backup:cycle full` ou `backup:cycle incremental` (ambiente protegido; runbook em `apps/backend/ops/backup/README.md`) |
| Restauração de arquivos | `yarn workspace vida-plena-backend backup:files restore <repo> <diretório-vazio>` |
| Planejar/gerar/medir massa M4 | `yarn workspace vida-plena-backend perf:plan`, `perf:seed`, `perf:run`; preparar `PERF_DATABASE_URL`/diretório novos conforme `apps/backend/ops/performance/README.md` |
| Ensaio local M4 até 5 GB e limpeza | `yarn workspace vida-plena-backend perf:local`; configurar k6/diretório novo conforme `apps/backend/ops/performance/README.md`; `TMPDIR=/dev/shm` somente com espaço/RAM disponíveis |
| Testes dos ensaios API/LCP M4 | `yarn workspace vida-plena-backend test:performance` (k6/Chromium explícitos; skips não comprovam metas) |
| Conferência documental e grafo das specs | `python3 specs/_work/check-structure.py` (estrutura/cobertura, não homologação) |
| Ensaios de vídeo M4 | `yarn workspace vida-plena-backend perf:video` e `test:video-performance`; preparar ambiente conforme `apps/backend/ops/video/PERFORMANCE.md` |

O backend e a raiz não possuíam script de build ou test no estado examinado em 23/10/2026; scripts de teste do backend foram adicionados na implementação M0. **NUNCA rode o comando `tsc` para fazer testes; use somente o lint para verificação estática.** Testes funcionais previstos pelas specs usam as ferramentas e scripts que a spec implementar, sem `tsc`.

## Convenções

- Código de domínio não importa Express, Prisma, Next.js, WebSocket ou provedores. Portas ficam internas; adaptadores concretos ficam na infraestrutura.
- No HTTP, declare schemas Zod por recurso e compartilhe os mesmos schemas com a geração OpenAPI. O container de DI é criado por instância de aplicação, com portas registradas na composição; domínio e use cases não acessam o container. Veja `specs/_work/04-library-adoption.md`.
- Uma migração de banco acompanha cada mudança de schema. Não tomar código Prisma gerado como fonte de verdade; o schema será criado do zero.
- Serviços HTTP e contratos são definidos em `specs/shared/api-contracts.md`; autorização ocorre no servidor, inclusive por paciente e vínculo assistencial. Toda leitura/alteração sensível relevante é auditada.
- Interface em pt-BR; tokens, estados, responsividade e acessibilidade seguem o design system. Não usar cor como único indicador clínico.
- Parâmetros de política são lidos de `specs/shared/parameters.md`; specs e testes referenciam a chave. Valores provisórios permanecem identificados.
- Adaptadores de desenvolvimento de assinatura e malware são bloqueados em produção. Cobertura parcial e portões constam em `specs/04-open-questions.md`.
- Ao concluir uma spec, confira os critérios de aceite, testes pertinentes, lint e escopo. Atualize a matriz de rastreabilidade somente para cobertura efetivamente implementada.
- Estado local M4 e limites de conformidade: `specs/_work/21-m4-completion-audit.md`. Não interpretar scripts ou smoke como aprovação de capacidade/qualidade; a baseline de três pares falhou; após P-102/P-104 foram mantidos 3/3 por 30 s, com qualidade mínima ainda abaixo da meta. Tentativas de40pares sob cotas locais falharam (P-105, análise29); controle somenteHTTP80grants201 não comprova vídeo. BE-051 e BE-052 mantêm aceites de medição parciais.
