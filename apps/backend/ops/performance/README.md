# Massa e ensaios de desempenho — BE-051

O harness gera dados fictícios, usa a API normal (autorização/auditoria/constraints ativas) e separa tempos do cliente, servidor e navegador. A massa oficial exige cerca de20GB base/60GB3x apenas em anexos. O preflight recusa disco insuficiente, banco não vazio ou diretório reutilizado; nunca apaga banco existente. Medições locais estão em evidence/, com limites explícitos. Nenhuma meta de referência é certificada por existir o script.

## Preparar uma massa

Usar Node22/Yarn e PostgreSQL17 descartável com nome terminado em _test. Criar o banco vazio pelo procedimento de operações e aplicar migrations com a credencial de migration. Definir PERF_DATABASE_URL explicitamente; o gerador não lê DATABASE_URL nem .env da clínica. Escolher uma data civil futura próxima em America/Fortaleza e reutilizar a mesma seed/data nos cenários comparados.

```bash
# No diretório apps/backend; substituir somente por banco/diretório próprios de ensaio.
export PERF_DATABASE_URL='<URL PostgreSQL do banco descartável _test>'
export PERF_OUTPUT_DIR='/caminho/absoluto/novo/vida-perf-smoke'
export PERF_BASE_DATE='2026-12-11'
export PERF_PROFILE='smoke'
DATABASE_URL="$PERF_DATABASE_URL" yarn db:migrate
yarn perf:plan
yarn perf:seed
```

Perfis: reference-base=5000 pacientes/30 profissionais/100000 históricos+evoluções/10000 futuros; reference-data-3x=15000/30/300000/30000. Um prontuário tem300 evoluções; os demais compensam para média20 exata. Smoke=16 pacientes/2 profissionais/320 evoluções/16 futuros, somente diagnóstico. Cada quinta evolução tem PDF válido1MiB em arquivo cifrado próprio (sem deduplicação). ClinicalEvolution é criada draft, recebe anexo e é finalizada com o hash real; timeline, retenção, grade, vínculos e reservas respeitam constraints. Não há trigger desabilitado.

IDs/relacionamentos/conteúdo/hash clínico são determinísticos por seed/data/schema; IVs, chaves físicas e credenciais são aleatórios. dataset.json contém contagens iniciais, fingerprint, schema/migrations. private-config.json, fixture-access.json, manifest de execução e estado do navegador são privados0600 e não devem ser versionados. Contas de UI sintéticas (admin/profissional/operador) têm senha aleatória; usar login/MFA normais para preparar estado do browser. Grants temporários explícitos aos prontuários amostrais duram o intervalo documentado de fixture e não valem fora da base _test.

## Executar k6

Instalar k6 v1.8.3 da release oficial, conferindo o SHA-256 do arquivo pelos checksums da mesma release. Não instalar o pacote npm chamado k6 como substituto da CLI. PERF_K6_BIN pode apontar para binário local verificado. O harness usa configuração k6 própria vazia, sem carregar configuração pessoal do usuário.

```bash
export PERF_K6_BIN='/caminho/do/k6'
PERF_SCENARIO=smoke PERF_SMOKE_SECONDS=10 yarn perf:run
# Para cada caso oficial, gerar uma NOVA base/diretório de massa correspondente:
PERF_SCENARIO=base yarn perf:run
PERF_SCENARIO=peak yarn perf:run
PERF_SCENARIO=load-3x yarn perf:run
# Apenas com reference-data-3x:
PERF_SCENARIO=data-3x yarn perf:run
PERF_SCENARIO=internal yarn perf:run
```

O runner sobe servidor HTTP filho em porta local livre e o encerra, provisiona sessões sintéticas/MFA só na fixture, revoga-as ao fim e registra p50/p95/p99 por operação/phase. Não mede login. Tokens são emitidos depois do startup e precisam cobrir toda a carga; a política não é ampliada automaticamente. Reference usa20% de identidades profissionais e80% de operadores manager+receptionist, até30+120 identidades distintas. Não reutilizar identidades e alegar mais usuários; mistura provisória depende P-07/P-94. Smoke1VU pode alternar sessões por função e não prova concorrência humana.

Base/pico/carga3x/massa3x e internos usam perf.* do documento compartilhado: aquecimento e carga estável separados. Chart mede header e todas as páginas da timeline, com erro se truncar; report_request mede200/202, não o worker terminar. Slots de carga são distintos;409 inesperado é erro. Colisões deliberadas são medidas pelo teste separado. A carga altera a fixture; cenário oficial recusa reaproveitar base já exercitada. Nenhuma rotina limpa dados para simular desempenho.

Cada execução gera *.report.json sanitizado e arquivos privados de diagnóstico. Métricas do servidor vêm de Pino (janela estável); ps informa CPU média desde o startup/RSS e pg_stat_database informa conexões/commits/cache/deadlocks/tamanho. São amostras, não prova de isolamento/infraestrutura; LCP não deriva de HTTP. growth.ts compara relatórios de base/carga3x/massa3x com mesma política/schema e massas coerentes, exige limites absoluto e de degradação. Qualquer ausência permanece null/pendente, sem zero fictício. A aprovação de P-07, perfil50Mbps/40ms e equivalência de ambiente devem ser documentados antes de homologação.

## LCP separado

PlaywrightCLI0.1.25 e Chromium local, com web-vitals6.2.3. É CLI-first: sessão isolada, snapshot fresco e run-code somente para instrumentação. Não usar perfil pessoal do navegador. PERF_BROWSER_STORAGE_STATE deve ser um state-save privado de conta da fixture, pelo login/MFA normal; sem esse arquivo, só instrumentation é permitido e nunca representa o produto. Para preparar uma tela real, manter perf:serve em execução, configurar frontend local para essa API e Origin na private-config.json da fixture; usar uma instância própria do front já iniciada. Não executar build como verificação desta tarefa.

```bash
# Sessão CLI/global verificada ou caminho do wrapper Playwright do ambiente.
export PERF_PLAYWRIGHT_CLI='/caminho/playwright-cli'
export PERF_CHROMIUM_EXECUTABLE='/caminho/chromium'
export PERF_FRONT_URL='<URL local da tela autenticada da fixture>'
export PERF_FRONT_READY_SELECTOR='<seletor do conteúdo clínico pronto>'
export PERF_BROWSER_STORAGE_STATE='/diretorio-privado/estado-da-fixture.json'
yarn perf:browser
```

A ferramenta recusa redirecionamento do alvo (por exemplo login), aguarda conteúdo pronto, usa CDP para o perfil de rede e web-vitals para LCP. Registra versão/viewport/rede/janela de observação, sem texto clínico/cookies. Artefatos ficam em output/playwright dentro do diretório privado do ensaio. O teste automatizado usa HTML sintético apenas para validar a instrumentação; o LCP real do VidaPlena permanece pendente de ambiente. Firefox/WebKit/Safari e vídeo pertencem também às evidências BE-052/RNF-023; não inferir compatibilidade completa deste teste Chromium.

## Verificação

```bash
yarn lint src tests prisma ops/performance
yarn test
# TEST_DATABASE_URL é base controle descartável _test, nunca banco clínico.
yarn test:performance
```

Os testes geram/removem bases aleatórias e diretórios próprios; têm custo de cerca de64MiB por massa smoke, reutilizados sequencialmente. Os testes k6/browser são explicitamente skipped quando suas variáveis de binário não forem fornecidas: não declarar esse skip como evidência. PERF_REPORT_OUTPUT e PERF_COLLISION_REPORT_OUTPUT opcionais exportam somente relatórios sanitizados, com flag wx (não sobrescreve). Não há tsc/build na validação.

Referências: [k6 — custom summary](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/), [release k6](https://github.com/grafana/k6/releases/tag/v1.8.3), [LCP e web-vitals](https://web.dev/articles/lcp). O formato de summary é fixado como legado no k6 usado; não atualizar versão/schema silenciosamente.
