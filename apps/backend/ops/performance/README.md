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

A ferramenta recusa redirecionamento do alvo (por exemplo login), aguarda conteúdo pronto, usa CDP para o perfil de rede e web-vitals para LCP. Registra versão/viewport/rede/janela de observação, sem texto clínico/cookies. Artefatos ficam em output/playwright dentro do diretório privado do ensaio. O teste automatizado usa HTML sintético apenas para validar a instrumentação. A coleta real local do prontuário médio/pesado foi acrescentada em 11/12/2026: [resultado](../../../../specs/_work/83-lcp-application-results.md). Produção e distribuição representativa continuam pendentes de homologação. Firefox/WebKit/Safari e vídeo pertencem também às evidências BE-052/RNF-023; não inferir compatibilidade completa deste teste Chromium.

## Verificação

```bash
yarn lint src tests prisma ops/performance
yarn test
# TEST_DATABASE_URL é base controle descartável _test, nunca banco clínico.
yarn test:performance
```

Os testes geram/removem bases aleatórias e diretórios próprios; têm custo de cerca de64MiB por massa smoke, reutilizados sequencialmente. Os testes k6/browser são explicitamente skipped quando suas variáveis de binário não forem fornecidas: não declarar esse skip como evidência. PERF_REPORT_OUTPUT e PERF_COLLISION_REPORT_OUTPUT opcionais exportam somente relatórios sanitizados, com flag wx (não sobrescreve). Não há tsc/build na validação.

Referências: [k6 — custom summary](https://grafana.com/docs/k6/latest/results-output/end-of-test/custom-summary/), [release k6](https://github.com/grafana/k6/releases/tag/v1.8.3), [LCP e web-vitals](https://web.dev/articles/lcp). O formato de summary é fixado como legado no k6 usado; não atualizar versão/schema silenciosamente.


## Ensaio local reduzido com limpeza — P-106

`yarn perf:local` cria recursos novos por cenário e os remove antes de iniciar o próximo. Não usa `DATABASE_URL`, bancos ou containers existentes. Requer Docker Linux e a imagem PostgreSQL17 por SHA já presente; `PERF_LOCAL_POSTGRES_IMAGE` permite outro SHA explícito. O padrão corresponde à imagem local verificada neste laboratório. O runner recusa um diretório de relatórios que já existe.

```bash
# apps/backend, Node22. Binário k6 oficial v1.8.3 já verificado.
PERF_K6_BIN='/caminho/do/k6' \
PERF_LOCAL_REPORT_DIR='/caminho/absoluto/novo/relatorios-locais' \
yarn perf:local
# Com pouco disco e RAM disponível, optar explicitamente por tmpfs:
# TMPDIR=/dev/shm <mesmas variáveis> yarn perf:local
```

Perfis `local-5gb-base` e `local-5gb-data-3x`:250/750 pacientes,30 profissionais,5000/15000 evoluções e500/1500 futuros. PDFs reais cifrados1MiB em cada quinta evolução, prontuário pesado300 e identidades distintas20/80. A soma do maior conjunto de anexos é cerca de3,15GB. O orçamento total `perf.local_storage_budget_bytes` inclui arquivos, relatórios, binário k6 e reserva conservadora de todos os tmpfs do PostgreSQL. PostgreSQL usa PGDATA limitado a1GiB, memória2GiB,2CPUs e log Docker desativado; não grava volume permanente. Medições de uso e reserva/capacidade são distintas, ambas registradas. Um guard interrompe a execução antes do teto, com `perf.local_artifact_margin_bytes` de folga. Não encher disco nem apagar recursos alheios para executar.

Cenários padrão `base,peak,load-3x,data-3x`, executados sequencialmente com massa nova e políticas perf.* existentes (120s de aquecimento,600s estáveis,50/150 usuários). `PERF_LOCAL_SCENARIOS` seleciona subconjunto explícito; duração/usuários podem ser configurados pelas chaves existentes, com os valores efetivos no relatório. Perfis reduzidos exigem `PERF_REDUCED_DATASET=true` no runner genérico; `perf:local` já passa essa decisão. Sem esse opt-in, não podem passar por massa oficial. `reference=false`, mesmo quando as metas locais forem atingidas. `growth.json` compara os relatórios existentes, mantendo ausências pendentes.

`cleanup.json` registra tamanho de pico observado e limite superior conservador, cenário, falhas e conferência de remoção do diretório/container. A limpeza ocorre em finally e em SIGINT/SIGTERM; somente UUID/label criados pelo runner podem autorizar remoção. `PERF_LOCAL_TEST_FAILURE=before-seed|after-seed` exercita o caminho de falha controlada, sem executar carga; o teste de integração verifica ambos e a recusa de diretório preexistente. SIGKILL/quebra de energia não executam finally: nesse caso, conferir o label de posse e limpar somente os recursos próprios antes de repetir.

Quando `TMPDIR=/dev/shm`, os arquivos também ficam em memória temporária: é necessário espaço tmpfs e RAM disponíveis. Isso deve constar como característica de laboratório, sem alegar desempenho de disco ou equivalência produtiva. A massa reduzida não fecha o aceite dos cenários originais nem altera BE-052. Preservar apenas os relatórios sanitizados; credenciais, anexos e banco são removidos.


Correção do monitor P-106: a primeira tentativa de massa3× foi interrompida e limpa por uma falha de amostragem indevidamente marcada como orçamento excedido; o maior limite registrado estava abaixo do teto. A causa original da falha de amostragem não foi preservada. O monitor agora repete falhas transitórias de `du` no host e as distingue de excesso real. No PostgreSQL, usa contadores `df -Pk`, evitando percorrer arquivos WAL/temporários mutáveis. PGDATA, socket, `/tmp` e `/dev/shm` têm capacidade explícita total de1157693440 bytes, sempre reservada no orçamento; a telemetria de uso real pode ficar ausente, com contagem de falhas e valor null quando não há amostra. Capacidade divergente ou ausência persistente de medição do host interrompe o teste e limpa os recursos. Não aumentar o teto nem repetir os cenários já válidos para corrigir essa falha de instrumentação.


Resultados da série reduzida de11/12/2026: [resumo](../../../../specs/_work/39-local5gb-results.md) e [limpeza](../../../../specs/_work/40-local5gb-final-cleanup.json). Quatro cenários completos, pico observado3,51GB/limite superior4,40GB, dados e ferramentas temporários próprios removidos. Latências falharam em todos os cenários; resultados são negativos, sem homologação de referência. Três relatórios originais em evidence/local-5gb-20261210; repetição data-3x e comparação combinada com fontes/hashes em evidence/local-5gb-data3x-retry-20261211. A primeira tentativa inválida e sua classificação incorreta continuam preservadas, com correção documentada em38-local5gb-monitor-fix.json.


Repetição base após b4222d7: [comparação](../../../../specs/_work/50-api-after-availability-results.md), com mesma massa/política e limpeza própria. Disponibilidade atingiu p95 local; seis operações continuam acima das metas, sem aceite de referência. Os relatórios anteriores não foram sobrescritos.


Repetição base após1073266 (factory Prisma minimal e snapshot BE-005): [resultado](../../../../specs/_work/72-api-principal-results.md). Mesma massa/política/fontes e50 identidades/120s+600s; disponibilidade local dentro da meta, outras seis latências acima e busca ligeiramente pior. Erro0%,k6 exit99. Recursos próprios removidos; originais e comparação em evidence/local-5gb-after-be005-base-20261211. Não substitui referência, pico/3x ou LCP do produto.
