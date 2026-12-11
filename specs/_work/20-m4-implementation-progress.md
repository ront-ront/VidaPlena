# Implementação M4 — Gestão e medição

Início autorizado09/12/2026. Objetivo integral: nove specs M4, uma por vez, com commits por entrega. M3 concluída no commit2ed3291; repositório limpo no início. Não executar tsc/build, ler .env/caixa de e-mail ou usar banco de usuário. Testes usam PostgreSQL17 descartável `_test`.

## Estado

1/9 concluída localmente: BE-048. Próxima BE-049; ordem BE-048→049→050→051→052→FE-035→036→037→038. O objetivo continua a M4 integral, não somente esta fundação. Auditoria final deve conferir cobertura, telas, dependências e todos os aceites/DoD antes de concluir.

## Leitura confirmada

Da primeira à última linha: Constituição48;AGENTS raiz56;overview47;ordem241 (1–100/101–200/201–241);matriz426 (1–100/101–200/201–300/301–400/401–426). BE-048 e BE-049–052 lidas integralmente; FE futuras ainda não lidas. Contexto BE-048: DRS§3.5.3 e§4.4.5; API§M4; modelo§M4; parâmetros de agenda/report.aggregation_min_subjects; política de acesso45 e P-14. Trecho de leitura ampla do modelo foi truncado, então contexto§M4 foi relido isoladamente; não presumir leitura nova integral do modelo. Os documentos originais completos já têm leitura histórica da Fase1.

Fontes completas antes de alteração: root635 em blocos sequenciais;environment482 (1–200/201–400/401–482);schema Prisma1497 (blocos200 até1497);teleconsultations195;schedule-store153;schedule-snapshot32;catalog-router149;catalog-openapi508 (1–200/201–400/401–508, após truncamento inicial). m1-database98 e m1-bookings195 completos. Access/Authorize/AuditWriter/middleware e erros completos; contagens adicionais a conferir. OpenAPI916/container1203 apenas identificados, não lidos nem alterados; integração seguirá módulo de composição separado como teleconsultations.

## Decisões

Usuário aprovou nesta sessão mínimo provisório5 pacientes distintos para desenvolvimento/testes, configurável; produção continua bloqueada P-14. Context7 skill lida/aplicada, ferramentas indisponíveis; documentação oficial Prisma7/raw queries e PostgreSQL17/ranges consultada. Sem bibliotecas novas nesta spec: SQL parametrizado e Zod já instalados.

P-91 deve registrar antes do código: datas civis inclusivas no fuso da clínica, janela máxima configurável, indicadores administrativos sem Patient/Evolution no payload. Ocupação por minutos reservados/grade elegível (ajuste explícito da fórmula provisória por haver durações diferentes), grade conforme publicação/versionamento, bloqueios e histórico insuficiente. Métricas restantes por estado administrativo de Appointment; cancelamentos e consentimentos retirados fora dos dados agregados. Agrupamentos pequenos e totais complementares suprimidos conservadoramente; sem cache/snapshot. Política não prova anonimização contra toda sequência de consultas; produção bloqueada até P-14. Rota, parâmetros e formatos compartilhados devem ser concretizados antes de implementação.

## BE-048 — código e verificação em andamento

P-91/API/parâmetros registrados antes do código. Composição TSyringe em módulo próprio management.ts, sem alterar container1203/OpenAPI916; paths integrados pelo agregador catalog-openapi508 já lido. Zod valida env/query/resposta; capability management_indicators para admin/manager+MFA, guard HTTP e principal fresco após leitura. SQL Prisma parametrizado agrega no banco, snapshot RepeatableRead; sem objetos Patient/Evolution/IDs de sujeitos no retorno. Publicação de grade histórica, blocos, timezone e duração real compõem ocupação em minutos. Ausência clinic_fault excluída de absenteísmo; dimensão/status/célula e complementos avaliados antes de filtros. Nenhum cache/snapshot/tabela nova. Auditoria guarda filtros técnicos permitidos e ator, sem quantidades/paciente/conteúdo clínico.

Fontes adicionais completas: access-store204;Access145 original (147 após patch);Authorize43;AuditWriter57 original (61 após novos campos técnicos);middleware43;availability-contracts35;consent-state43;AesSecretBox42;prisma.config.ts14;video-config87. .env.example106 lida integralmente antes de acrescentar knobs, não .env real. Novos arquivos revistos após formatação, contagens finais no fechamento. Leituras de migrations de Appointment e Absence explicaram constraints das fixtures. Skill Context7 (53 linhas) lida; referências oficiais Prisma7/raw queries e PostgreSQL17/functions-range, sem biblioteca nova.

Container próprio03df8898cd90/vidaplena-m4-test-20261209,PostgreSQL17,127.0.0.1:25436,base controlevidaplena_m4_test. Fixtures criam/removem bases aleatórias com migrations completas, sem usar banco de usuário. Manter esse recurso até fim da M4.

52982 exit1: primeiro caso não chegou à rota por councilNumber não numérico na fixture. Corrigido CRM sintético e sala presencial obrigatória. Comando via yarn exec foi malformado (CLI removeu flags do Node); repetido corretamente em cwd backend com --import tsx e TEST_DATABASE_URL.30826 exit0: fórmula HTTP/DB real1/1, sem modificar política para passar.1784 exit0:47/47 Node (inclui dois novos de Zod/portão de produção);lint421 aprovado. Busca inicial de migrations usou prefixo de raiz no cwd backend e falhou; corrigida, sem mutação.

34835 exit1:10/12 integrações passaram; falhas só nas fixtures de grade sem histórico (minuto60 gerava Invalid Date) e ausência clinic_fault (recordedAt/revisão/cifra obrigatórios).9133 exit1: grade sem histórico e novo fuso passaram2/3; o caso clinic_fault confirmou constraints da fixture, não falha da aplicação. Corrigidos factory de instantes e criação atômica da ausência/revisão com motivo cifrado.35193 em execução: rodada completa13 casos em /tmp/vidaplena-m4-be048-final.log. Não presumir resultado até coletar. Nenhuma outra spec implementada ainda.


## Fechamento local BE-048

35193 exit0,13/13 integrações na rodada completa.32482 exit0,1/1 adicional com primeira consulta30min e retorno15min, confirmando ocupação por minutos (14 cenários distintos em lotes, sem alegação de rodada única14/14). Nenhuma fonte de produção mudou depois da rodada completa; somente helper/teste de duração e documentação.47/47 Node e lint421 exit0;diff--check. UI/exportação permanecem sem implementação; P-14 produtiva preservada. Spec/ordem/matriz atualizadas para1/9 M4; próximo BE-049.

Critérios BE-048: vazio/denominador0 e grade insuficiente comprovados; célula pequena/sujeitos distintos e complementos com filtros suprimidos; recepção/paciente/profissional403 e MFA401; gestor/admin só agregado, sem ID/CPF/nome de paciente ou nota administrativa; contratos Zod/OpenAPI/auditoria/produção bloqueada conferidos. Todos os cinco itens locais de aceite/DoD fechados. Sem schema/migration necessária nesta leitura; não implementar snapshot opcional sem medição.

Contagens finais de fontes novas abaixo são obtidas diretamente do disco (sem estimativas); todas lidas até o fim após escrita/formatação. Teste grande lido em1–200/201–330 e acréscimo final conferido; .env.example lida antes de editar. container1203/openapi916 não alterados. Recursos de testes permanecem próprios/isolados até fim da M4. Referências: https://www.prisma.io/docs/orm/v7/prisma-client/using-raw-sql/raw-queries e https://www.postgresql.org/docs/17/functions-range.html.

- `apps/backend/src/domain/rules/management-indicators.ts`: 70 linhas.

- `apps/backend/src/application/ports/management-indicators.ts`: 26 linhas.

- `apps/backend/src/application/use-cases/read-management-indicators.ts`: 134 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/management-indicator-store.ts`: 192 linhas.

- `apps/backend/src/shared/composition/management.ts`: 25 linhas.

- `apps/backend/src/shared/infra/http/contracts/management-indicators.ts`: 54 linhas.

- `apps/backend/src/shared/infra/http/management-indicator-router.ts`: 32 linhas.

- `apps/backend/src/shared/infra/http/management-indicator-openapi.ts`: 31 linhas.

- `apps/backend/tests/support/m4-indicators.ts`: 201 linhas.

- `apps/backend/tests/integration/management-indicators.test.ts`: 346 linhas.

- `apps/backend/tests/management-config.test.ts`: 56 linhas.


## BE-049 — preparação após commit86145cf

BE-048 concluída antes de iniciar código BE-049. Spec BE-04935 e arquitetura84 lidas integralmente; DRS§3.5.4/Q-16/Q-18/API§M4/parâmetros de relatório/TTL/P-14 relidos. FileStorage/ManageFiles218 (1–200/201–218), ports notifications87 e files completos; storage cifrado131, file-router42, notification rules113, dispatcher136 lidos da primeira à última linha. notification-store660 lido1–200/201–400/401–600/601–660 antes de alterar. container.ts apenas trechos1050–1157 de DI consultados; nenhuma alteração nesse arquivo é necessária. Schema1497 já lido integralmente em BE-048, agora servirá à migration de ReportJob.

P-92/contrato/modelo/parâmetros registrados antes do código: dois tipos operacionais (indicadores e agenda pessoal mínima), ciência/nonce/CSV inerte, stream, job/fencing/timeout, outbox/autor/TTL/expurgo/stamp de consentimento. CSV pessoal não inclui CPF/prontuário/notas; preview cifrada, arquivos FileStorage attachment/trusted_generated_csv com Policy específica. Produção bloqueada P-14. Novas bibliotecas MIT verificadas em npm/documentação oficial: csv-stringify6.9.0,pg-query-stream4.17.1,pg8.23.0 existente e @types/pg8.23.1. Ainda não há implementação BE-049 nem testes novos deste ID; não declarar2/9.


Inspeção de durabilidade BE-049: ConsentEvidenceReconciler42 só limpa FileObject sem vínculo; não cobre blob físico ainda não publicado. Evitar varrer anexos clínicos para limpar órfãos do relatório. P-92 revisada antes do código: root de temporários separado, adaptador FileStorage com prefixo report:UUID mantendo categorias originais, chave derivada e expurgo exclusivamente desse root. CSV não vai ao snapshot clínico; ausência/expiração após restore exige nova emissão. Não há promessa de anonimização/restore de dados revogados além da validação atual do banco; portões P-07/P-14 preservados. FileStorage131 e rotas42 íntegros, snapshots apenas localizados por busca (não alterados). Instalações33412/48073 exit0; csv-stringify6.9.0/pg-query-stream4.17.1/pg8.23.0 e @types/pg8.23.1 nos manifests/lock. Nenhum código BE-049 escrito ainda.


## Fechamento BE-049 — código e evidências

Migration202612090052 cria ReportJob, constraints, origem imutável, fila/lease/runToken/fencing, hash de nonce/payload, prévia cifrada/filePurgedAt. Modelo, portas/use case, CSV em stream com csv-stringify/pg-query-stream, storage segregado/chave derivada, FilePolicy composta, HTTP/OpenAPI, worker com encerramento/limpeza e report.ready na outbox. Sem alterar container1203 ou armazenamento clínico. Fatoração exata de consentSource BE-048 para helper compartilhado, sem mudar SQL;3 regressões reais aprovadas.

44746 exit0 prisma generate;25598 exit0 prisma validate.4326 exit0 primeiro1/1 HTTP/DB.96907 exit1:5/6 passaram, falha na URL de notificações do teste (/notifications em vez de /me/notifications); corrigido só teste.16281 exit0 rodada final7/7, /tmp/vidaplena-m4-be049-final.log;48/48 Node62628 exit0;3/3 regressões27829 exit0;lint60852 exit0,433 arquivos. Primeiro lint só exigiu formatação do teste; regex de controle tem supressão local justificada para segurança CSV. Nenhum tsc/build. Um primeiro comando Node usou cwd raiz com caminho relativo backend e falhou antes de executar; repetido com cwd backend, sem mutação de banco externo.

Aceites fechados: sync/preview/download real; async por volume e timeout de lock PostgreSQL; ciência409 sem job/arquivo; dono/RBAC/MFA; CSV fórmula; outbox/quantidade/auditoria e rollback atômico; lease antigo não publica; expiração/revogação/novo termo retiram link/preview; expurgo remove bytes/preserva metadados. Testes em bases aleatórias próprias no container M4. ReportFileStorage só varre diretório próprio, nunca anexos clínicos; arquivo ausente após restore falha fechado/reemite. Portões P-14/P-07 preservados.7 testes agrupam múltiplos cenários, não declarar7 specs. M4=2/9, objetivo integral ativo; BE-050 próxima.

Fontes novas lidas da primeira à última após escrita/formatação (arquivos maiores em blocos sequenciais até EOF):

- `apps/backend/prisma/migrations/202612090052_reports/migration.sql`: 34 linhas.

- `apps/backend/src/application/ports/reports.ts`: 83 linhas.

- `apps/backend/src/application/use-cases/manage-reports.ts`: 231 linhas.

- `apps/backend/src/domain/rules/reports.ts`: 42 linhas.

- `apps/backend/src/infrastructure/files/report-file-policy.ts`: 60 linhas.

- `apps/backend/src/infrastructure/files/report-file-storage.ts`: 66 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/management-consent.ts`: 15 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/report-csv-renderer.ts`: 254 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/report-store.ts`: 330 linhas.

- `apps/backend/src/shared/infra/http/contracts/reports.ts`: 65 linhas.

- `apps/backend/src/shared/infra/http/report-openapi.ts`: 64 linhas.

- `apps/backend/src/shared/infra/http/report-router.ts`: 58 linhas.

- `apps/backend/tests/integration/management-reports.test.ts`: 526 linhas.

Testes grandes526 linhas lidos1–200/201–400/401–526; store final após formatação lido com trecho adicional conferido; renderer254 em1–200/201–254 e usecase231 em1–200/201–231. Notificação legada221 linhas lida integralmente, mas não executada por exigir base controle já migrada (a nossa é só controle). Sua política de report.ready foi exercitada pelo teste integrado real do worker; não alegar regressão legada executada.

## BE-050 — início após commitcbe96c4

BE-049 commitcbe96c4, banco de usuário intacto. BE-05035 linhas relida integralmente, DRS§3.5.5/§4.4.4 relidos seção por seção, acesso46 completo, API/modelo§M4, Q-20 e arquitetura84 já lidos. Migrationaudit43 lida integralmente, contagem confirmada no disco; nenhuma rota de consulta prévia. P-93/contrato/modelo/parâmetros registrados antes de alterar código: reuse ReportJob, dependência BE-049 explícita, motivo cifrado, cursor/teto de sequência e política audit por tipo. Documentação oficial PG17 ddl-priv/functions-info consultada para separação owner/runtime. Não alegar BE-050 concluída ainda.


## Fechamento BE-050

Migration202612090053 acrescenta sequência interna/índices da trilha e contexto imutável de AuditExportJob em ReportJob; não desabilita triggers M0. Pesquisa SQL parametrizada/cursor JOSE assinado (usuário/filtros/TTL/corte) e projeção segura, auditoria depois da leitura. CSV por cursor usa permissão audit em geração/job/link/download; motivo cifrado, snapshot anterior à solicitação, notificação audit.export_ready e expurgo BE-049. Hash normalizado de nonces operacionais antigos preservado, com teste de compatibilidade. Flags incluem emergency_access.* e authorizationBasis emergency_access:ID, além de alterações de acesso. Nenhum conteúdo clínico ou nome/CPF de paciente na projeção da trilha. Recursos clínicos originais não recebem autorização nova.

92060 generate e84587 validate exit0.57673 exit0 primeiro3/3;3273 exit0 com4/4 e compatibilidade.84855 exit0 fonte final4/4, /tmp/vidaplena-m4-be050-closure.log;78652 exit0 regressão completa BE-0497/7.38646 Node49/49 exit0;49367 lint443 exit0. Primeiro lint89542 exit1 por segunda passagem de formatação da rota, corrigido antes da rodada final. Sem tsc/build. Não alegar regressão de todos os módulos históricos. Role de teste NOLOGIN criada com nome aleatório só no container próprio, SET LOCAL ROLE provou SELECT/INSERT e negação de mutação, depois DROP OWNED/ROLE. Nenhuma credencial/banco de usuário examinado/alterado. P-14/P-08 e provisionamento real de operações continuam pendentes.

Leituras finais das fontes grandes refeitas em blocos sequenciais até EOF: manage-reports259 (1–200/201–259),report-store372 (1–200/201–372),renderer322 (1–200/201–322),teste369 (1–200/201–369). Uma chamada agregada excedeu orçamento de saída na fonte do meio; esse trecho store201–EOF/renderer1–EOF foi relido isoladamente, sem presumir leitura do conteúdo truncado. Novos arquivos menores, migration, composição/patches e runbook lidos integralmente. Contagens abaixo obtidas do disco; confirmação de leitura da primeira à última em cada fonte nova. M4=3/9, sem FE/performance implementadas ainda.

- `apps/backend/ops/audit/README.md`: 13 linhas.

- `apps/backend/ops/audit/runtime-role.sql`: 11 linhas.

- `apps/backend/prisma/migrations/202612090053_audit_queries/migration.sql`: 20 linhas.

- `apps/backend/src/application/ports/audit-queries.ts`: 31 linhas.

- `apps/backend/src/application/use-cases/read-audit-events.ts`: 28 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/audit-query-store.ts`: 142 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/audit-runtime-role.ts`: 27 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/audit-selection.ts`: 51 linhas.

- `apps/backend/src/infrastructure/persistence/prisma/audit-writer.ts`: 30 linhas.

- `apps/backend/src/shared/infra/http/audit-query-openapi.ts`: 70 linhas.

- `apps/backend/src/shared/infra/http/audit-query-router.ts`: 62 linhas.

- `apps/backend/src/shared/infra/http/contracts/audit-queries.ts`: 54 linhas.

- `apps/backend/tests/integration/audit-queries.test.ts`: 369 linhas.

- `apps/backend/tests/support/m4-audit.ts`: 92 linhas.

## BE-051 — início após commitfbad129

BE-050 commitfbad129. Spec34 e performance-scenario36 lidos integralmente; DRS§4.3.1–2 e Q-22 relidos, parâmetros perf.* e rotas compartilhadas pertinentes em revisão. Migrations clínicas39/44/53 e CareLink43 lidas integralmente. Helperm2-clinical137,portsevolution-drafts e evolution-integrity completos; evolution-draft-store176 completo. clinical-evolution-store264 foi lido inteiro em uma saída, mas precisa releitura em blocos1–200/201–264 para fechar protocolo; apenas consultado, sem edição. Container segue parcial apenas para domínio das chaves (clinical-record/clinical-evolution), sem modificação.

P-94 registrado antes do código. Preflight detectou disco de137GB com1,6GB livres (99% usado); referência exige20GB/60GB só em anexos, portanto não executar carga/massa oficiais aqui nem limpar dados de usuário. Scripts devem permitir ensaio posterior e reportar pendente de ambiente; smoke isolado pode provar funcionamento sem alegar metas. Nenhum código BE-051 criado ainda. k6 CLI não instalado (command -v vazio); documentação oficial Grafana consultada e diferenças do summary entre versões detectadas, versão deverá ser fixada/verificada antes de execução. Não escolher número de versão de memória.


BE-051 em andamento: plan.ts implementa perfis e distribuição exata/heavy300, UUID customv8 determinístico e CPF sintético normalizado; dois testes2/2 exit0 (40533), /tmp/vidaplena-m4-be051-plan.log. safety.ts/foundation.ts recém-escritos, ainda NÃO verificados nem seed completo. Diretório próprio do k6 /tmp/vidaplena-m4-k6-bRjgTI4A: v1.8.3 baixado da release oficial GitHub, SHA-256 conferido com checksums oficiais, binário executou version commit58bbfd8e48/go1.26.11. CLI não adicionado como pacote npm, sem binário versionado. Remover somente esse recurso próprio no encerramento M4. Sem servidor de carga em execução. clinical-evolution-store264 relido1–200/201–264 integralmente; evolution-integrity lido integralmente, contagem a obter do disco no fechamento. k6 usa summary legado explicitamente fixável por --new-machine-readable-summary=false; docs online já mencionam formato2, portanto não inferir schema sem teste real do binário instalado.

Continuação BE-051: gerador agora tem safety/foundation/clinical/future/seed em ops/performance, ainda não validado com DB. Mantém PDF real1MiB em FileStorage cifrado, cria draft antes do anexo e finaliza usando finalizedEvolutionHash existente; retenção/timeline/vínculo preservam constraints, sem desativar triggers. Futuro com reserva atômica e careWindow compartilhada. Recursos temporários por paciente para leitura de carga são grants substitution explícitos com justificativa cifrada/gestor e intervalo de2dias em torno baseDate; não são bypass de autorização. Execuções devem usar baseDate de amanhã e sessões sintéticas/MFA provisionadas somente na base isolada; ensaio não mede login. Tokens precisam ser renovados antes de cada cenário e ter validade suficiente para aquecimento+carga (recusar configuração incompatível, sem alterar política). Isso ainda precisa ser documentado no runbook e testado. CLI/runner k6/relatório/sampler/LCP ainda não implementados. Disco permanece1,5GB; não gerar referência. Uncommitted somente BE-051, não marcar4/9 nem criar commit incompleto.

90101 exit0:2/2 integração do gerador real, /tmp/vidaplena-m4-be051-fixture-first.log. Duas bases limpas tiveram IDs/links/hash/contagens idênticos; PDF cifrado de1MiB abriu via pdf-lib; header e detalhe clínico reais200 com vínculo/MFA. Referência sem espaço/banco existente recusados sem writes. Ainda não há CLI/runner de carga, amostrador/relatório ou LCP. Novo policy.ts valida parâmetros perf.* por Zod; workload.js tem operações/categorias/warmup separado, ainda em preparação. k6 inspect107 porque inspect não herda env por padrão; repetido com -e PERF_RUN_MANIFEST=... exit0, /tmp/vidaplena-m4-be051-k6-inspect-final.log. Inspeção não é teste de carga real. Biome check --write ops/performance/testplan exit0, sem configuração adicional de globals necessária. M4 continua3/9. Plano de identidade20/80 registrado P-94; ainda NÃO implementado em foundation/workload/manifest. Deve ser concluído antes de declarar ensaio de usuários distintos. Sem comandos ativos após coleta90101/40533/34027. Não repetir suíte completa até mudanças finais justificarem; após implementar identidade/runner, testes próprios pertinentes e lint.

85407 exit0: smoke k6 real1/1 contra servidor isolado, /tmp/vidaplena-m4-be051-k6-first.log. Sete operações com p50/p95/p99 e zero erro inesperado;3 amostras por operação, prontuário pesado percorreu20 páginas. Artefato sanitizado /tmp/vidaplena-m4-be051-smoke-report.json593 linhas; ainda não copiado/versionado nem lido integralmente (somente campos de métricas extraídos diretamente). Não declarar meta sob50/150 usuários por esse smoke1VU. Campos servidor/Pino e recursos ps/pg_stat_database separados; LCP null/pendente. Runner+serverprocess/sessionsetup/report/sampler/CLIrun agora escritos, ainda precisam leitura final/testes completos. Runner foi ajustado após esse teste para usar config k6 vazia própria (evitar configuração implícita do usuário); testar esse ajuste na rodada final.

23466 exit0:2/2 gerador após identidades20/80 e grants amostrais; hashes/IDs permanecem determinísticos.31945 exit0: corrida real3casos×16HTTP concorrentes, uma reserva e15conflitos por caso, zero parcial/overlap,3BookingCommand/3CareLink. Arquivo /tmp/vidaplena-m4-be051-collision-first.log; aviso pg de client.query concorrente é legado da transação, não foi mascarado. M1-bookings195 relido integralmente para montar corrida. Não implementar correção de arquitetura fora BE-051 sem evidência/registro.

Skill Playwright147 linhas lida integralmente e anunciada; referênciaCLI116 e wrapper25 completos. npx disponível; não alterar CODEX_HOME.1972 helpCLI exit0;54186 helpopen/runcode/version em execução (coletar resultado). Skill pede CLI-first, snapshot antes de refs, artefatos de navegador no output/playwright quando em repo. Usar run-code só para PerformanceObserver necessário, com snapshot fresco; não usar biblioteca @playwright/test para a medição. Sessões de browser devem ter nome novo/isolado e ser fechadas; nenhuma aberta ainda. /tmp/vidaplena-m4-k6-bRjgTI4A/browser-work criado para trabalho privado. K6tar32MB próprio removido após SHA-256/extrair, binário/checksums seguem até encerramento M4. Ainda faltam comparação3x/relatório consolidado/runbook, LCP reproduzível, testes finais/lint/revisão BE-051. Não marcar4/9 nem commitar como concluída. Objetivo M4 inteiro ativo.

SkillCLI54186 coletado exit0: PlaywrightCLI0.1.25; open aceita chrome/firefox/webkit/msedge, --config, --raw global devolve somente JSON do run-code.61000 aberto Chromium ownsessionvp-m4-lcp-instrument-20261209 about:blank com configisolatedtrue/binary de playwrightcache; snapshot fresco e probePerformanceObserver retornaram supportedtrue. Valor69800ms é só tempo desde about:blank, NÃO medição do produto; não versionar como LCP clínico. Sessão fechada por66215 (coletar resultado), não tocar outras sessões. Para helper reproduzível, navegar URL de fixture nova depois de instrumentar e usar web-vitals em vez de reimplementar a lógica completa de LCP. npm verificouweb-vitals6.2.3 Apache-2.0 (~1,2MB), instalação dev exata em andamento (coletar sessão). Referências oficiais Grafana custom-summary/metrics, web.dev/articles/lcp e CDP Network consultadas. URL antiga developer.chrome.com de LCP inacessível; usada referência Google web.dev atual.


## Fechamento BE-051

4032 exit0,seed2/2 com login/MFA202 pelo fluxo normal;7896 exit0,k6 real1/1 após validação Zod do manifest/sessões atômicas. Logs /tmp/vidaplena-m4-be051-fixture-final.log e /tmp/vidaplena-m4-be051-k6-validated.log. Corrida30728 exit0 (três casos×16 requisições), navegador25390 exit0 (somente instrumentação).50964 exit0,54/54 Node; lint final exit0,471 arquivos. Lint anterior exigiu somente formatação do novo JSON sanitizado, corrigida sem alterar métricas. Sem tsc/build.

Evidência final local-smoke.json corresponde à última execução:10s/1VU/3 amostras por operação/0% erros inesperados. P95 pesado3406,1ms, demais no JSON; não usar isso como conformidade das cargas oficiais. Recursos/cache/tempos servidor separados; LCP clínico null. Reference-status mantém cinco cenários sem medições e comparação3x pendentes P-07. Disco insuficiente; não gerar referência nem limpar dados do usuário. Roteiro/browser/grants de fixture documentados, contas privadas0600 e sessões revogadas. Nenhuma rota/schema de produto foi alterada. BE-051 fecha seus quatro aceites locais, incluindo registro explícito de pendência ambiental; M4=4/9, objetivo integral segue ativo. Próxima BE-052.

Revisão final das fontes abaixo da primeira à última linha, contagens diretamente do disco. Arquivos grandes lidos em blocos sequenciais1–200/201–400/401–EOF; relatório passou somente por formatação posterior sem mudança de conteúdo. Evolution-integrity56 e patient-identity41 tinham leitura integral anterior confirmada. Dois documentos base relidos nesta continuação:constitution48,overview47. Não alegar releitura completa de arquivos históricos quando saída agregada foi truncada.

- `apps/backend/ops/performance/README.md`: 73 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/browser-lcp.ts`: 156 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/cli.ts`: 106 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/clinical.ts`: 281 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/collision.ts`: 142 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/evidence/README.md`: 19 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/evidence/local-collision.json`: 55 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/evidence/local-smoke.json`: 545 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/evidence/reference-status.json`: 324 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/fixture-access.ts`: 37 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/foundation.ts`: 182 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/future.ts`: 83 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/growth.ts`: 135 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/plan.ts`: 84 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/policy.ts`: 60 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/report.ts`: 128 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/run.ts`: 254 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/runtime.ts`: 228 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/safety.ts`: 87 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/samples.ts`: 49 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/seed.ts`: 121 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/server-process.ts`: 88 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/server.ts`: 30 linhas; leitura integral confirmada.
- `apps/backend/ops/performance/workload.js`: 244 linhas; leitura integral confirmada.
- `apps/backend/tests/performance-plan.test.ts`: 51 linhas; leitura integral confirmada.
- `apps/backend/tests/performance-report.test.ts`: 160 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/performance-browser.test.ts`: 46 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/performance-collision.test.ts`: 78 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/performance-fixture.test.ts`: 190 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/performance-k6.test.ts`: 81 linhas; leitura integral confirmada.


## BE-052 — início após commitfa3055e

Spec34 e cenário44 lidos integralmente; DRS§4.3.2–3/4.4.3, API§M3/Q-12/Q-22/P-04/P-10/parâmetros consultados por seção. m3-video156,m2-clinical137,m1-bookings195,m1-database98,ops/video/README54/compose31 e frontendAGENTS completo lidos antes de implementação. Provider cliente832 lido1–200/201–400/401–600/601–800/801–832; api-client288 em1–200/201–288,video-sessions128/teleconsultations148/env completos. Não alterar produto frontend nessa spec; bundle de ensaio reutiliza sua implementação. P-95 registrado antes do código. esbuild0.28.2/MIT já transitivo, será dependência dev explícita; API oficial esbuild e MDN getStats consultadas. CLI0.1.25 run-code aceita --filename, permitindo script privado0600 sem credenciais nos argumentos de processo. Relatórios devem diferenciar áudio-prioritário instrumentado de banda UDP real e registrar conflito2Mbps/1,5Mbps como risco, sem afrouxar RNF-011.


BE-052: esbuild65592 exit0 (dependência antes transitiva, agora dev explícita0.28.2/MIT),56/56 Node20315 exit0 e lint480 exit0. Primeiro teste49781 falhou no cleanup do harness: startServer e helper tentavam fechar a mesma composição duas vezes, mascarando a saída anterior. Corrigido ownership local por fachada cujo close é no-op; a composição continua fechada uma vez pelo helper. Banco exclusivo vp_84f09d14cf4449c29ab2eb130218f171_test e root /tmp/vida-m1-oDznsJ desse teste removidos após verificar propriedade. Nenhuma mudança de produto necessária. CLI71813 exit0 em40,11s com par real, adaptação instrumentada verificada e reconexão3026ms. Metas locais de vídeo não atingidas (320×180/19–21fps em mídia sintética); não confundir com evidência de câmera/rede clínica.5101 testa agora três pares/seis contextos, incluindo criação de terceiro profissional. Ainda não marcar5/9 ou commitar até coletar e revisar evidência.


5101 exit1: teste exigindo três pares falhou (zero conectados ao fim da espera); cleanup corrigido encerrou/removou base corretamente. CLI37789 também falhou com três pares. Diagnóstico57040 conectou3 inicialmente, mas capacidade caiu para1/3 durante a janela. Isso revelou necessidade de medir falha sustentada, não somente handshake inicial: relatório e exitcode agora refletem ambos; teste unitário cobre interrupção após conexão. Não alterar produto/limites para mascarar resultado.52038 exit1 agrega auditoria técnica segura:3×message_limit/3×authorization_or_state, capacidade estável0, sem conteúdo/IDs. Possible global lock775001 é hipótese registrada, sem alteração de persistência/arquitetura. Funcionalidade do harness será validada com um par, mantendo artefato separado de falha de três pares.23160 teste positivo final,57461 Node,75993 lint aguardam coleta.


## Fechamento da implementação BE-052

23160 exit0,funcional1/1 com um par, /tmp/vidaplena-m4-be052-positive-final.log; adaptação instrumentada e reconexão3027ms.57461 exit0,56/56 Node;75993 exit0,lint480 antes da inclusão dos dois JSON de evidência. Nenhuma fonte funcional mudou depois desses testes; apenas projeções/documentação. CLI distingue falha inicial/sustentada (exit1) de meta local de mídia abaixo do alvo (exit99); não há conformidade produtiva inferida. Falhas de três pares preservadas em evidence/local-three-pairs-failed.json, não reclassificadas como sucesso.

Scripts/roteiro BE-052 concluídos e revisados; três primeiros aceites permanecem parciais/de homologação, quarto/DoD locais fechados. M4=5/9 com código; quatro FE restantes. Produto backend/frontend inalterado nesta spec. Sem alteração de mídia/SDP/ICE, política ou autorização para mascarar ensaio. ws-provider358 e video-session-store362 lidos1–200/201–EOF; manage-video-sessions589 em1–200/201–400/401–589; authorize-video-room51 completo, somente diagnóstico, sem edição. Global lock observado é hipótese de gargalo, não conclusão causal.

Fontes finais abaixo lidas integralmente da primeira à última; grandes em blocos sequenciais até EOF. Contagens diretas do disco. Ambos os relatórios compactos lidos integralmente (239 em1–200/201–239;455 em1–200/201–400/401–455). Root CLI próprio e banco controle M4 serão removidos somente ao fim dos trabalhos M4; bases aleatórias dos testes finais já foram removidas, sem tocar base do usuário.

- `apps/backend/ops/video/PERFORMANCE.md`: 42 linhas; leitura integral confirmada.
- `apps/backend/ops/video/evidence/README.md`: 12 linhas; leitura integral confirmada.
- `apps/backend/ops/video/evidence/local-one-pair.json`: 239 linhas; leitura integral confirmada.
- `apps/backend/ops/video/evidence/local-three-pairs-failed.json`: 455 linhas; leitura integral confirmada.
- `apps/backend/ops/video/performance-browser-entry.ts`: 237 linhas; leitura integral confirmada.
- `apps/backend/ops/video/performance-cli.ts`: 27 linhas; leitura integral confirmada.
- `apps/backend/ops/video/performance-driver.ts`: 123 linhas; leitura integral confirmada.
- `apps/backend/ops/video/performance-fixture.ts`: 169 linhas; leitura integral confirmada.
- `apps/backend/ops/video/performance-policy.ts`: 70 linhas; leitura integral confirmada.
- `apps/backend/ops/video/performance-report.ts`: 206 linhas; leitura integral confirmada.
- `apps/backend/ops/video/performance.ts`: 222 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/video-performance.test.ts`: 61 linhas; leitura integral confirmada.
- `apps/backend/tests/video-performance.test.ts`: 107 linhas; leitura integral confirmada.

Lint final com evidências JSON:482 arquivos,exit0 (/tmp/vidaplena-m4-be052-lint-evidence.log);diff--check limpo. Inventário de bases descartáveis vp_*_test vazio no container próprio. Nenhum browser do harness permanece aberto após finally. Pronto para commit específico dos ensaios BE-052, sem alegação de metas atendidas.


## FE-035 — preparação após commitd7e4b49

BE-052 commitd7e4b49. Spec35 lida integralmente; DRS§3.5.3/Q-14/P-14/P-91/API§M4 e concretização BE-048 lidos por seção. FrontendAGENTS76,design-system83,screens-map87 lidos integralmente (mapa relido1–50/51–87 após uma saída agregada truncada). Context7 skill53 relida; ferramenta indisponível, usando documentação instalada exata. Next16.3.6 hoisted na raiz: guia server/client604 lido1–200/201–400/401–600/601–604 antes de código Next; caminho apps/frontend/node_modules/next não existe por hoisting, não tratar isso como ausência da documentação.

Skill taste encontrada após resolver alias stale em /home/yan/.codex/plugins/cache/taste-skill/taste-skill/2.5.1/skills/taste-skill/SKILL.md,381 linhas lidas1–200/201–381. Avaliação: receitas/gates de marketing (hero full-screen, efeitos, kit próprio, static export/build) conflitam com o escopo operacional/AGENTS/design system e comando sem build; não aplicar esses geradores/gates à tela clínica autenticada. Aplicar as fontes de produto e verificação visual funcional já autorizadas. Nenhuma aprovação ou alteração de stack necessária. P-96 registra decisões antes do código.

Fontes consultadas integralmente: auth-provider105,catalog70,administration-workspace inteiro,work-areas inteiro,navigation146,app-shell280 em1–200/201–280,layout protegido inteiro,waitlist inteiro,services/session/feedback/card/field/forbidden/panel-heading completos. api-client288 lido em BE-052; não duplicar fetch. Catálogos e contexto existentes atendem filtros/fuso sem mudar backend. Próxima implementação somente FE-035, ainda sem código/testes novos ou cobertura6/9.


FE-035: serviço Zod/ApiClient, período mensal via scheduling/context, catálogos administrativos paginados, filtros/scope-match/abort e painel com cards, barras+tabelas e produtividade implementados. Supressão de família tem precedência até sobre payload inconsistente; células protegidas/sem base não mostram valor/denominador. Navegação administrativa registra somente a rota implementada; sem exportação FE-036.19171 primeira rodada13/15: falhas somente de seletores do teste (alert do anunciante Next e segmentos internos de input date Firefox). Seletores corrigidos para o formulário e Tab entre selects nativos, sem mudar produto.24095 roda15 próprias+16 regressões da administração. Lint253 exit0; capturas1440/360px inspecionadas, sem colisão/overflow, tokens e hierarquia consistentes. Sem build/tsc. Nenhuma alegação de ensaio humano com leitor de tela.


## Fechamento FE-035

24095 exit0,31/31 Firefox em rodada final (15 próprios+16 regressões FE-044), /tmp/vidaplena-m4-fe035-final.log; lint253 exit0. Somente seletores do teste mudaram após a primeira rodada13/15, sem alteração funcional. Capturas /tmp/vidaplena-fe035-1440.png e360.png inspecionadas;820px também verificado pelo teste. Sem tsc/build. UI usa contratos reais via ApiClient; testes de tela usam mocks validados pelo Zod do backend, sem alegar integração produtiva ou sessão humana de leitor de tela. Primeiro guia Next604 lido inteiro da primeira à última; design-system83/screens-map87 também completos.

Cinco aceites locais e DoD conferidos: sem zeros inventados, supressão dominante sem valores/denominadores, fora do papel sem chamada protegida, alteração de filtro com período/base atuais, tabelas equivalentes semanticamente nomeadas. Remoção em403, erro503, resposta atrasada, catálogo paginado/inativo e contrato inválido também verificados. Sem exportação ou dado de paciente. M4=6/9 com código, próximo FE-036.

Fontes novas abaixo lidas integralmente após formatação, da primeira à última; arquivos grandes em1–200/201–EOF. Contagens diretas do disco. Arquivos de navegação e layout pré-existentes foram lidos integralmente antes das adições e os patches conferidos.

- `apps/frontend/src/app/(app)/gestao/indicadores/page.tsx`: 5 linhas; leitura integral confirmada.
- `apps/frontend/src/components/management/indicator-metrics.tsx`: 273 linhas; leitura integral confirmada.
- `apps/frontend/src/components/management/indicators-page.tsx`: 358 linhas; leitura integral confirmada.
- `apps/frontend/src/services/management-indicators.ts`: 165 linhas; leitura integral confirmada.
- `apps/frontend/tests/e2e/management-indicators.spec.ts`: 231 linhas; leitura integral confirmada.
- `apps/frontend/tests/support/management-api.ts`: 175 linhas; leitura integral confirmada.


## FE-036 em preparação / complemento BE-049 P-97

Spec FE-03635 lida integralmente; DRS§3.5.4/§4.6.2,Q-16/Q-18,API§M4/P-92/report.sync_* consultados por seção. Next useRouter187 e useSearchParams384 lidos1–200/201–384; guia604 já conferido. ManageReports259 e ReportStore372 relidos sequencialmente até EOF, contracts65/ports83/router63/openapi64/auditqueries54 e composition/management164 completos. Config backend543 lida1–200/201–400/401–543 antes de alteração. NotificationStore apenas método list594–650 consultado: não fornece aggregateId; aviso genérico não permite recuperar UUID por si só. Lacuna P-97 registrada na matriz/API/perguntas antes de código. Implementar primeiro este complemento BE-049 e verificar; só então começar código de UI FE-036.


## Fechamento P-97 / BE-049

Integração11101 exit0,13/13 (2 novas+7 relatórios+4 auditoria), log /tmp/vidaplena-m4-p97-reports.log. Node56/56, lint483 exit0. ReportStore465 e ManageReports284 relidos integralmente em blocos sequenciais até EOF; report-history143/contratos82 completos. Listagem não descriptografa prévias (teste usa ciphertext inválido), exclui outros donos/audit e revalida MFA/papel com auditoria. Sem migração: índice já existente. Escopo FE-036 ainda sem código, pronto para retomada após commit deste complemento.

## FE-036 — implementação após complemento6467def

P-97 concluído e commitado. P-98 registra escolhas de UI antes de código. FrontendAGENTS76/design-system83 relidos completos; indicators-page358 em1–200/201–358 e service165/env46/clinical-files39 completos. Next16 instalado e guias obrigatórios já lidos; nenhum build/tsc será usado. Apenas FE-036 nesta etapa; auditoria/DPO permanecem FE-037/038. Serviços Zod e ApiClient existentes serão reutilizados, sem dependência nova.

FE-036 primeira rodada61460 exit0,31/31 Firefox (16 próprios+15 indicadores), /tmp/vidaplena-m4-fe036-first.log. Revisão acrescentou cancelamento de navegação tardia ao perder permissão e exibição nominal dos filtros originais; teste adicional cobre saída durante POST e recuperação de histórico.35015 executa rodada final17 próprios+16 administração, lint261 exit0. Capturas360/1440 inspecionadas: layout consistente, tabela com scroll local, sem overflow de viewport;820 também automatizado. Sem ensaio humano de leitor de tela. Sem criação de central global de mensagens; avisos portal/e-mail já cobertos por BE-049 e texto inline acompanha job.


## Fechamento FE-036

35015 exit0,33/33 Firefox finais (17 próprios+16 administração), /tmp/vidaplena-m4-fe036-final.log. Primeira rodada31/31 também verificou15 indicadores;23/23 cliente HTTP/fila e lint261 exit0. Nenhuma fonte funcional mudou após a rodada final. Aceites4/4 e DoD locais conferidos. M4=7/9 com implementação, ainda FE-037/038 e auditoria final. Sem build/tsc.

Fontes novas/finais abaixo lidas integralmente da primeira à última; grandes em blocos1–200/201–400/401–EOF, patches finais também conferidos. Contagens diretas do disco:
- `apps/frontend/src/app/(app)/gestao/relatorios/page.tsx`: 11 linhas; leitura integral confirmada.
- `apps/frontend/src/components/management/reports-page.tsx`: 418 linhas; leitura integral confirmada.
- `apps/frontend/src/components/management/report-form.tsx`: 172 linhas; leitura integral confirmada.
- `apps/frontend/src/components/management/report-result.tsx`: 247 linhas; leitura integral confirmada.
- `apps/frontend/src/components/management/use-report-job.ts`: 119 linhas; leitura integral confirmada.
- `apps/frontend/src/services/reports.ts`: 186 linhas; leitura integral confirmada.
- `apps/frontend/src/services/env.ts`: 61 linhas; leitura integral confirmada.
- `apps/frontend/tests/support/reports-api.ts`: 190 linhas; leitura integral confirmada.
- `apps/frontend/tests/e2e/management-reports.spec.ts`: 327 linhas; leitura integral confirmada.

## FE-037 — preparação após commit8e8b6c4

Spec FE-037 inteira lida (36linhas); DRS§3.5.5 completo1459–1490 e§4.4.4 consultados por seção. access-policy46 completa, Q-20/P-93/API§M4 e contratosaudit54/router62 lidos integralmente; ReadAuditEvents28 e PrismaAuditQueryStore142 completos. AppShell280 relido1–200/201–280 antes de alteração, navegação/layout/workareas completos em FE-036. Next16 guias instalados já integralmente lidos, fontes frontendAGENTS/DS mantidas. P-99 registrado antes de código. Implementar somente FE-037; FE-038 ainda pendente.

FE-037 primeira69520 exit1:27/28 passaram (10 próprios+17 relatórios). Única falha era seletor do título antigo na preparação da página administrativa, corrigido para o h1 real; guard/ocultação estavam corretos na snapshot. Adicionados3 casos de papel sem autorização mesmo com permissão isolada. Revisão visual360 identificou coluna do ator comprimida excessivamente: adicionada largura mínima à tabela/ator, preservando scroll local e legibilidade dos UUIDs. Pesquisa aplicada agora explicita também ator/paciente/evento; exemplo de código usa access.roles_changed real.53634 executa14 próprios+16 administração; lint267 exit0 antes do último ajuste exclusivamente de largura. Sem tsc/build.


## Fechamento FE-037

53634 exit0,30/30 Firefox finais (14 próprios+16 administração), /tmp/vidaplena-m4-fe037-final.log. Primeira69520:27/28, única falha no seletor já corrigido;17/17 relatórios nessa rodada passaram. Lint final267 exit0 após ajuste de largura. Capturas finais360/1440 inspecionadas: ator legível, tabela com scroll local, sem overflow do viewport;820 automatizado. Sem tsc/build ou alegação de validação humana assistiva. Aceites6/6 e DoD locais conferidos; consulta/exportação auditadas pela dependência BE-050/P-97 previamente testada, sem mutação de backend. M4=8/9, falta FE-038 e auditoria final.

Fontes abaixo lidas integralmente da primeira à última, grandes em1–200/201–400/401–EOF e patches finais conferidos. Contagens diretas do disco:
- `apps/frontend/src/app/(app)/admin/auditoria/page.tsx`: 11 linhas; leitura integral confirmada.
- `apps/frontend/src/components/audit/audit-page.tsx`: 402 linhas; leitura integral confirmada.
- `apps/frontend/src/components/audit/audit-export.tsx`: 314 linhas; leitura integral confirmada.
- `apps/frontend/src/services/audit.ts`: 159 linhas; leitura integral confirmada.
- `apps/frontend/tests/support/audit-api.ts`: 182 linhas; leitura integral confirmada.
- `apps/frontend/tests/e2e/audit.spec.ts`: 291 linhas; leitura integral confirmada.


## FE-038 em preparação / complemento BE-012 P-100

FE-037 commit a5c40f8. FE-03835 e BE-01245 lidas integralmente; DRS§3.1.4–5 e§3.5.5 consultados por seção, Q-20/acesso/DS já integrais. ConsentRouter216 lido1–200/201–216; SubjectRequestRouter108,contracts43,ports49,ManageSubjectRequests66 completos; SubjectRequestStore346 lido1–200/201–346. P-100 e contrato/matriz registrados antes do código. Ainda nenhum código FE-038. Complemento necessário BE-012 primeiro: filtro kind/resumo/fallback sem contagem parcial e corrida de resolve serializada. Mantido pacote mínimo M0 e portão P-01, sem ampliar direitos ou permitir exclusão clínica.

P-100: OpenAPI916 lido integralmente1–200/201–400/401–600/601–800/801–916 antes de edição; AccessStore inteiro e SubjectStore346 antes/depois lidos em blocos até EOF. Primeira30728:2 novas passaram (fila55 registros/contagem52 além da página50 e corrida6 decisões com1×200/5×409), regressão antiga falhou no startup por usar var/files padrão com chave aleatória. Nenhuma alteração ou remoção desse diretório; teste legado corrigido para criar/limpar diretório temporário exclusivo de arquivos e e-mail. Teste legado relido1–200/201–EOF antes da edição.83745 repete3 integrações.56/56 Node e lint484 passaram, sem tsc/build; ainda não fechar/commitar dependência até coleta final.


## Fechamento P-100 / BE-012

83745 exit0,3/3 integrações finais, /tmp/vidaplena-m4-p100-final.log.56/56 Node e lint484 exit0. Teste legado agora usa somente diretório temporário exclusivo (arquivo/e-mail), sem enfraquecer assertivas. Summary usa RepeatableRead, cursor não altera contagem e filtro fora do recorte400. Linha FOR UPDATE antes do pacote evita corrida de unicidade; critérios concorrentes comprovados. Sem migração: alteração apenas de consulta/contrato/serialização. M4 segue8/9 e nenhum código FE-038 ainda. Pacote M0 continua limitado a identificação/consentimentos; ampliação clínica/exportação integral e canal assistido P-01 não são declarados concluídos.

Fontes alteradas lidas integralmente da primeira à última, grandes em blocos sequenciais até EOF e patches revisados. Contagens finais diretas:
- `apps/backend/src/infrastructure/persistence/prisma/access-store.ts`: 208 linhas; leitura integral confirmada.
- `apps/backend/src/infrastructure/persistence/prisma/subject-request-store.ts`: 377 linhas; leitura integral confirmada.
- `apps/backend/src/shared/infra/http/contracts/subject-requests.ts`: 83 linhas; leitura integral confirmada.
- `apps/backend/src/shared/infra/http/subject-request-router.ts`: 129 linhas; leitura integral confirmada.
- `apps/backend/src/shared/infra/http/openapi.ts`: 921 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/privacy-queue.test.ts`: 176 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/subject-requests.test.ts`: 263 linhas; leitura integral confirmada.

## FE-038 — UI após commit e216846

P-100 concluído (3/3 integração,56/56 Node,lint484); retomar somente FE-038. P-101 registrado antes do código. Fontes frontendAGENTS/DS/acesso e Next16 guias exatos já lidos; contratos mínimos da fila/consentimentos/decisão agora Zod/OpenAPI compartilhados. Usar resumos do servidor, não contagem da página; admin fallback não chama consentimentos. Sem novos parâmetros/prazos jurídicos e sem ampliar pacote M0. Ao terminar ainda executar auditoria final M4 e limpar somente recursos próprios.


## Fechamento FE-038 —10/12/2026

39464 exit0,77/77 Firefox conjuntos (15FE035+17FE036+14FE037+15FE038+16admin), /tmp/vidaplena-m4-frontend-recheck.log. Reexecução após reinicialização do ambiente/remoção de /tmp; nenhuma mudança funcional desde a primeira rodada77/77 observada.67845 exit0,3/3 integrações de privacidade,37659 exit0,56/56 Node; lint274/484 exit0. Evidência compacta persistida em22-m4-verification.json com hashes e comandos identificados por caso. Capturas novas de detalhe360/1440 inspecionadas, sem overflow;820 e teclado automatizados. Sem tsc/build. Container próprio M4 retomado somente para testes; bancos/diretórios aleatórios removidos pelo harness, preservar controle enquanto investigar BE-052. Recursos privados de /tmp anteriores já não existem após reinicialização.

5aceites/DoD FE-038 locais conferidos. M4:9 com código/roteiro,8 aceites locais fechados eBE-052 parcial (3 aceites); não marcar objetivo completo com essas lacunas. Ler21-m4-completion-audit.md antes de nova alteração. Fontes abaixo lidas integralmente da primeira à última, grandes em1–200/201–400/401–EOF, patches finais conferidos; contagens diretas:
- `apps/frontend/src/app/(app)/privacidade/solicitacoes/page.tsx`: 5 linhas; leitura integral confirmada.
- `apps/frontend/src/components/privacy/privacy-page.tsx`: 486 linhas; leitura integral confirmada.
- `apps/frontend/src/components/privacy/request-detail.tsx`: 207 linhas; leitura integral confirmada.
- `apps/frontend/src/components/privacy/consent-history.tsx`: 142 linhas; leitura integral confirmada.
- `apps/frontend/src/services/privacy.ts`: 129 linhas; leitura integral confirmada.
- `apps/frontend/tests/e2e/privacy.spec.ts`: 315 linhas; leitura integral confirmada.
- `apps/frontend/tests/support/privacy-api.ts`: 195 linhas; leitura integral confirmada.

## Investigação BE-052 / complemento BE-045 P-102

Baseline reexecutada10/12/2026, processo87866 exit1:3pares,0conectados/sustentados,3message_limit+3authorization_or_state, sem falhas HTTP/mídia declaradas. Relatório sanitizado em /tmp/vp-m4-video-recheck-20261210-1/video.report.json; dados privados não publicados. P-102 registrado antes do código; BE-052 suspensa durante complemento coeso BE-045, sem aumentar limites/retirar autorização. PostgreSQL17 documenta compatibilidade shared/shared e conflito shared/exclusive; conferir barreiras reais, não inferir segurança apenas do texto.

Leitura integral confirmada da primeira à última (grandes em blocos sequenciais de até200): video-sessions.ts182 (antes do patch); video-session-store.ts362; manage-video-sessions.ts589; ws-video-session-provider.ts358; teleconsult-context.ts113; frontend/session-provider.ts832; performance-driver.ts123; performance-policy.ts70; performance.ts222; performance-fixture.ts169; performance-browser-entry.ts237; tests/support/m1-bookings.ts195; tests/support/m3-video.ts156 (antes do patch). Contagens serão conferidas no fechamento; fontes já lidas no ciclo anterior permanecem válidas até alteração.

Regressão55827 revelou incompatibilidades do harness M3 com M4: JSON.stringify de AuditEvent.sequence bigint falha antes das assertivas; fechar servidor e fixture fecha o mesmo worker/pool duas vezes. Ajustes sóde teste: serializador bigint preserva todos os campos e assertivas de ausência de conteúdo; servidor emprestado não fecha runtime que pertence à fixture, cleanup em finally. Mesma política já usada no harness de desempenho. Não alterar produto de gravação/arquivos. Fontes de teste lidas integralmente até EOF antes dos patches: video-sessions638;session-files455;recording-consent235;recordings398;recording-deletion570;m3-video156, blocos sequenciais de até200.

## Fechamento complemento BE-045 P-102

80324 exit0:75/75 integrações finais, zero skips/falhas;56/56 Node e lint486 exit0. Quatro barreiras reais comprovam consultas independentes, serialização por consulta, exclusão dos adaptadores de ciclo e revogação de sessão visível após commit. Regressão cobre consentimento, tickets/replay/Origin/CSRF/tamanho/taxa, reconexão/shutdown, arquivos, gravação, revogação/expurgo e restauração de auxiliares. Primeira55827 68/79 falhou por setup da nova fixture e harness legado (bigint/duplo close), sem falha funcional atribuída ao lock; corrigidos e nova rodada integral sem mudança durante execução. Evidência/hash em23-video-concurrency-verification.json. Sem tsc/build; nenhum contrato/schema/limite alterado. BE-052 será retomada depois do commit, sem alegar capacidade ainda.

Fontes finais lidas integralmente da primeira à última, blocos sequenciais de até200 e patches revisados; contagens diretas:
- `apps/backend/src/application/ports/video-sessions.ts`: 190 linhas; leitura integral confirmada.
- `apps/backend/src/application/use-cases/manage-video-sessions.ts`: 587 linhas; leitura integral confirmada.
- `apps/backend/src/infrastructure/persistence/prisma/video-session-store.ts`: 383 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/recording-consent.test.ts`: 236 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/recording-deletion.test.ts`: 571 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/recordings.test.ts`: 399 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/session-files.test.ts`: 462 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/video-concurrency.test.ts`: 152 linhas; leitura integral confirmada.
- `apps/backend/tests/integration/video-sessions.test.ts`: 645 linhas; leitura integral confirmada.
- `apps/backend/tests/support/database-json.ts`: 6 linhas; leitura integral confirmada.
- `apps/backend/tests/support/m3-video.ts`: 168 linhas; leitura integral confirmada.

## BE-052 retomada após0e20a87

10311 exit99 (qualidade abaixo da meta), três pares conectados/sustentados3/3, áudio/DTLS nos seis participantes e zero recusas durantecinco segundos. Mesmo perfil smoke da baseline87866 (3pares/5s/sem intervenção); não é referência40pares. Fonte cliente inalterada; revisão backend0e20a87 registrada na projeção. P-103 registra limite artificial da câmera20fps e achado de adaptação precoce do cliente. Ajustar apenas configuração de mídia sintética do harness nesta spec, preservando métricas/metas e as evidências negativas.

Fechamento P-103:63719 exit0,1/1 funcional real com recuperação/estimativa instrumentada;41141 exit0,56/56 Node;lint486 exit0. Três projeções sanitizadas preservam baseline, comparação apósP102 e câmera fps explícito; hashes em24-video-measurement-verification.json. Leituras integrais confirmadas: performance.ts223 (1–200/201–223, fonte222 antes do patch), performance-policy70, video-performance.test.ts115 (fonte107 antes do patch), tests/integration/video-performance.test.ts61, PERFORMANCE.md44 e evidence/README.md22, incluindo patches finais. Sem tsc/build; aguardar complemento FE-032 para tratar adaptação, nenhuma meta declarada atendida.

## Complemento FE-032 P-104 — preparação

Após commitc6a78fa, somente FE-032 nesta etapa; BE-052 suspensa. P-104/parameters/matriz registrados antes do código. Provider832 integral lido em blocos até EOF no ciclo anterior e trechos de qualidade/cleanup conferidos; teste339 lido1–200/201–339. Env61/example9/FE-03239/AGENTS76/DS83 lidos completos; mapa já integral. Guia Next16.3.6 environment-variables289 lido1–200/201–289, além dos guias cliente/servidor já completos. Sem alteração de layout/rotas/editor, somente adaptação do transporte e configuração pública. Sem build/tsc.

## Fechamento FE-032 P-104

Firefox10/10 (68953 exit0), Chromium10/10 na rodada6879 exit1 que teve10 WebKit sem iniciar por dependências; primeira tentativa WebKit73041 exit1 ainda libyuv ausente. Restauradas quatro bibliotecas oficiais Ubuntu somente em /tmp, sem instalação de sistema/cache alterado;15261 exit0,WebKit10/10 final. São30 casos distintos aprovados em rodadas, incluindo novo cenário nas três engines;24/24 cliente e lint275 exit0. Nenhuma mudança funcional após os testes. Evidência25-video-adaptation-verification.json preserva falhas de ambiente. Histerese/retorno/tentativa e câmera manual comprovados; estimativa1,5Mbps mantém vídeo, NaN não inventa banda e mic permanece ativo. Sem tsc/build; sem afirmar qualidade em rede real.

Fontes finais lidas integralmente da primeira à última, grandes em blocos sequenciais até EOF e patches finais conferidos; contagens diretas:
- `apps/frontend/.env.example`: 13 linhas; leitura integral confirmada.
- `apps/frontend/package.json`: 49 linhas; leitura integral confirmada.
- `apps/frontend/src/services/env.ts`: 95 linhas; leitura integral confirmada.
- `apps/frontend/src/services/env.test.ts`: 34 linhas; leitura integral confirmada.
- `apps/frontend/src/lib/video/session-provider.ts`: 844 linhas; leitura integral confirmada.
- `apps/frontend/tests/e2e/video-professional.spec.ts`: 438 linhas; leitura integral confirmada.

Conferência final dos aceites corrigiu BE-051: terceiro checkbox não pode estar fechado sem medir os cenários oficiais, mesmo com quarto aceite de registrar ambiente pendente. Portanto M4=9 entregas de código/roteiro e7 specs com todos os aceites locais; BE-051 tem1 parcial e BE-052 tem3. Esta revisão prevalece sobre contagem8/9 de fechamentos anteriores; sem apagar histórico ou afrouxar requisitos.

## Nova medição BE-052 após8d49c7e e auditoria final

62689 exit99:3/3 mantidos30s,0falha/recusa na janela, áudio/DTLS nos seis,0amostras de prioridade de áudio antes das intervenções; adaptação instrumentada e recuperação3037ms verificadas. Captura sintética30fps; todos alcançaram720p em amostras, mas mínimos da janela abaixo dos alvos. Preservados exit99 e três aceites parciais. _work/26-video-recheck-verification.json e relatório sanitizado versionado. Nenhuma fonte funcional mudou desde8d49c7e. Conferência estrutural independente lê100specs/85requisitos/36linhas de telas, sem ciclos/dependências ou rotas ausentes; script120linhas integralmente lido1–120 (contagem anterior às duas linhas de validação adicional). JSON27 será regenerado depois de todos os ajustes documentais. AGENTS60 lido integralmente antes do ajuste factual/comando; final61linhas, leitura primeira–última confirmada.

Pergunta de ambiente/armazenamento enviada enquanto havia trabalho independente; sem resposta até aqui. Disco atual insuficiente para massas oficiais20/60GB de anexos mais banco; não gerar arquivos vazios/deduplicar para declarar aprovação. Laboratório com banda UDP controlada/NAT/TURN/40pares/latência óptica e produtos/versões ainda necessário. Objetivo não marcado completo.

Fechamento operacional deste ciclo: quatro bases descartáveis órfãs da primeira rodada falha removidas somente do container próprio, sem sessões ativas; vidaplena-m4-test-20261209 parado (mesmo estado em que foi encontrado após reinicialização). Fixtures finais já removidas em finally. Scripts/configurações privadas e estado CLI retirados dos três diretórios de ensaio próprios, preservando somente video.report.json sanitizado; bibliotecas WebKit temporárias ficam disponíveis para os links preexistentes. Nenhum container/banco/aplicação do usuário alterado. Script estrutural final124linhas lido integralmente (duas linhas finais de contagem/hash também conferidas); AGENTS61, auditoria21 com62linhas e specs BE-05138/BE-05240linhas conferidas na primeira e última, com alterações finais revisadas. Este ciclo fez progresso efetivo (P-102/P-103/P-104 e nova medição); não marca objetivo completo nem declara aprovação de infraestrutura.

## Continuação BE-052/P-105 — quarenta pares com isolamento de recursos

Turno anterior classificado como progresso efetivo: commits0e20a87/c6a78fa/8d49c7e/323226f, testes e medição mudaram o estado. Revalidação atual: worktree limpo,1,3GB disco/9,5GiB RAM disponível, sem novo volume; container próprio parado, demais serviços não pertencem ao ensaio. systemd-run --user --scope com MemoryMax/MemorySwapMax/CPUQuota/TasksMax foi executado com true e terminou0; cgroupv2 delega cpu/memory/pids. Há próximo passo seguro antes de declarar impasse: tentativa real40 com limites e telemetria, P-105 registrado antes da execução. Skill Playwright147, policy70, fixture169 e specs BE-05138/BE-05240/auditoria62 lidos integralmente da primeira à última; nenhuma fonte de produto alterada.

P-105 tentativaA:7068 exit1; scopeResult=oom-kill antes do relatório. Sete amostras observaram memory.current até5.367.730.176bytes e memory.peak5.368.709.120 (=limite5GiB), sem limite de pids atingido. MemoryPeak final do manager3.114.577.920 diverge do pico do arquivo cgroup; preservar ambos. Host recuperou9,3GiB disponíveis; limites ancestrais memory.max/high=max. Limite do laboratório atingido, não falha de capacidade do produto comprovada. TentativaB72568 iniciada após terminal A confirmado:6GiB físicos+2GiB swap (host11GiB livre),4CPUs, mesmo40pares e PostgreSQL1GiB. A primeira gravação desta nota falhou por cwd; esta nota é posterior ao início B, sem código de produto alterado. Orçamento do laboratório diferente, sem alterar validações/taxas/TTL do produto.

TentativaB terminou72568 exit1 com relatório válido:40pares solicitados,0/40 conectados/sustentados,79 pré-testes concluídos;34 endpoints com NotReadableError,10 com HTTP500. Cgroup semOOM, mas pids.events max238: teto4096 foi atingido; memória até6GiB e swap observado~660MiB. Não atribuir essas falhas apenas ao produto. Próximo passoC mantém RAM/swap/CPU e usa8192threads, com diagnóstico temporário que observa códigos padronizados e duração das transações, sem conteúdo/IDs/SDP/tokens e sem mudar resultados/erros. Nenhuma taxa/permissão/TTL de produto muda. Resultado B deve permanecer versionado mesmo se C melhorar.

TentativaC87662 exit1, relatório40pares/0sustentados;80pré-testes,32NotReadableError e8HTTP500. Não atingiu teto8192pids nemOOM, mas memória bateu6GiB com swap/CPU sob pressão; sem inferir causa única. Diagnóstico temporário C teve0chamadas observadas apesar de16grants auditados: instrumentação não se aplicou à instância usada (possível separação ESM/CJS), portanto errors={} NÃO comprova ausência de falhas transacionais. Próximo diagnóstico deve carregar instâncias via mesma cadeia CJS e validar contador>0. Nenhuma fonte de produto alterada.

DiagnósticoD, separado do ensaio de vídeo:80POSTs de grants em40consultas elegíveis, sem navegador/mídia/sonda real. Objetivo é isolar erros HTTP500 da pressão do gerador. Carrega fixture e classe pela mesma cadeia CJS, exige contador de instrumentação>0 e preserva/repropaga erros, registrando apenas status/código padronizado/durações/contagens. Não será contado como40vídeos nem aceite RNF-011. Executar somente após terminalC, confirmado87662 exit1/escopo inactive e sampler35621 exit0. Escopo2CPUs/1GiB temporário.

D64306 exit0:80/80 grants201,40salas,81transações realmente observadas viaCJS, zero códigos de erro. HTTPtotalp95~3,90s no burst80, sem promessa de meta/tempo servidor. C:24medições de rede abaixo do mínimo2Mbps (23upload/1download), além das32falhas de captura/8HTTP500. Próximo perfilE usa mais CPU disponível para o gerador (8de16lógicas),6,5GiB RAM+2GiB swap e8192threads, sem mexer emmínimos/limites de produto. Host voltou a~9GiB disponíveis; orçamento deixa margem física para aplicações existentes. É nova tentativa de laboratório, não troca do requisito40 nem validação de produção. Cotas anteriores foram conservadoras e suas falhas permanecem.

Fechamento P-105: AOOM sem relatório; B/C/E relatórios40tentativas/0sustentadas. Dcontrole80/80HTTP201 sem mídia,81transações observadas. E79435 exit1/sampler91930 exit0,41NotReadableError/1HTTP500/22pré-testes abaixo de pelo menos um mínimo; sem alteração de fonte de produto. Recursos e relatórios completos (JSONGZip sem mídia/PII, round-trip/hash conferidos) persistidos em ops/video/evidence; resumo28 e análise29. Script sample-lab-resources.py47linhas integralmente lido1–47, executado em scope real e três negativas (scope alheio/travessia/inativo) recusadas exit2 sem criar arquivo. Diagnóstico29 com48linhas lido integralmente1–48. Samples.ts49linhas consultado integralmente para conferir ausência de SQL/endereços/identificadores no relatório bruto.

Cleanup: um DB órfão deA removido sódo container próprio sem sessões ativas. docker update com zeros não removeu cotas (inspeção conferida); definição do container próprio recriada reversivelmente usando exatamente a mesma imagem, volume e porta, sem apagar volume/dados. PostgreSQL ficou pronto, configuração sem cotas validada e container parado, rollback disponível durante a operação.59067 exit0. Scripts de instrumentação/estado privado dos quatro diretórios próprios removidos depois de persistir somente métricas sanitizadas. Nenhuma aplicação do usuário reconfigurada. Sem tsc/build, sem mudança de fontes que justifique repetir suítes já aprovadas.

Próximo trabalho requerido depende do ambiente de referência/volume solicitado: não há processo pendente do ensaio a aguardar nem fonte de produto comprovadamente defeituosa por estes diagnósticos. Este turno fez progresso (novas tentativas40/telemetria/isolamentoHTTP), mas encerra com primeiro registro explícito de impasse de ambiente após esgotar estes perfis seguros. Não marcar objetivo completo; revalidar ambiente/resposta antes de repetir.

## Terceira revalidação do impedimento externo

Após P-105, três auditorias consecutivas confirmaram falta de ambiente/volume de referência, sem resposta nova. Último turno classificado como sem progresso, não espera verificada; nenhum processo de ensaio ativo e container próprio parado/sem cotas. Disco persistente continua com~1,2GiB disponíveis, insuficiente para anexos oficiais20/60GB mais banco. Worktree sótinha alteração administrativa do registro31, fontes de produto inalteradas. Não repetir perfis locais nem usar controle HTTP como quarenta vídeos. Auditoria de bloqueio satisfeita; solicitar status blocked ao gerenciador de objetivo, nunca complete. M4 continua7/9 aceites locais, BE-051/052 parciais; nenhuma meta reduzida. Detalhes/timestamps em31-m4-environment-blocker.json.


## Retomada — BE-052, navegadores distribuídos pelos fabricantes

Após retomada explícita, disco livre aumentou para 8,8 GB: insuficiente para massa oficial, suficiente para extrair temporariamente três pacotes oficiais. Plano 32-browser-compatibility.md persistido antes do ensaio; skills Context7/Playwright relidas integralmente (53/147 linhas), sem ferramentas Context7 disponíveis, documentação oficial Playwright consultada. Chrome 159 e Edge 157/158 Stable tiveram tamanho/SHA-256 do pacote e versão/binário conferidos. Nenhuma instalação global/perfil real usado; Firefox 161.0.1 foi apenas inventariado.

79254 exit 0: 99/99 (33 por versão: 13 preparo, 10 paciente, 10 profissional), sem retries/skips, 4,9 min. Testes existentes usam API/WS simulados e tracks sintéticos; casos próprios exercitam peer WebRTC nativo. Fonte src/tests permanece com 736 arquivos/hash 4f0d127c551227269f2782b207051ddb7f13ef557a77a2b0903d69da76435036. Não alterar produto/metas nem repetir lint sem fonte modificada; sem tsc/build. Relatório e log integrais compactados preservados, projeção de 99 linhas, hashes/round-trip conferidos em 33-vendor-browser-verification.json. Diretório temporário próprio removido após persistência; portas 3400/3434 liberadas. Banco próprio permaneceu parado.

Compatibilidade RNF-023 avançou para uma versão Chrome/duas Edge; segunda Chrome e duas Firefox/Safari distribuídos continuam pendentes. Não inferir quarenta sessões, qualidade/banda/rede real, TURN/NAT ou latência óptica. BE-051/052 continuam com quatro aceites parciais no total; sete das nove specs com todos os aceites locais. Registro 31 reinicia contagem após retomada e classifica este turno como progresso efetivo, mantendo snapshots anteriores literalmente. Ambiente/volume de referência ainda solicitado, sem resposta; não declarar objetivo completo.

Leituras integrais confirmadas da primeira à última neste complemento, grandes em blocos sequenciais até EOF: video-patient.spec.ts com 292 linhas (1–200/201–292), video-professional.spec.ts com 438 linhas (1–200/201–400/401–438), teleconsultation-preparation.spec.ts com 275 linhas (1–200/201–275), warm-video-routes.ts com 21 linhas, package.json com 49 linhas, playwright.config.ts com 17 linhas e playwright.video.config.ts com 16 linhas. BE-052 com 44 linhas, auditoria21 com 66, README com 28, registro31 com 96, plano32 com 21, manifesto33 com 249 e casos com 99 linhas foram lidos integralmente e patches finais conferidos; manifesto33 em 1–200/201–249 e casos em 1–50/51–99. Matriz/progresso já lidos integralmente em ciclos anteriores, trechos finais e complemento conferidos. Relatórios binários descompactados e verificados integralmente por leitura programática. Nenhum conteúdo truncado contabilizado como leitura completa.


## Impedimento confirmado após o complemento de compatibilidade

Após193f2ff, três turnos consecutivos revalidaram o mesmo impedimento externo. O primeiro turno anterior foi progresso (99/99 novos casos); os três seguintes foram sem progresso, sem processo vivo a aguardar. Disco persistente continua com8,8GB, nenhum novo volume/ambiente fornecido; banco próprio parado sem cotas e portas de teste livres. Somente o registro administrativo31 mudou; nenhuma fonte de produto alterada. Auditoria de bloqueio satisfeita novamente após retomada; solicitar blocked, nunca complete. BE-051/052 conservam os quatro aceites de referência parciais. Registro31 foi lido integralmente,140linhas antes da última atualização, e sua alteração final conferida. Sem repetir suítes já aprovadas ou perfis40 já falhos.


## BE-051/P-106 — implementação do ensaio reduzido

Retomada explícita com plano34 autorizado. Criados perfis locais250/750 pacientes, preservando30profissionais, média20, pesado300, PDFs reais e identidades20/80. Nova CLI perf:local cria PostgreSQL17 por SHA em container novo com PGDATA tmpfs1GiB; arquivos, relatórios, binário k6 e reserva dos tmpfs entram no orçamento5GB com margem. Cenários sequenciais com limpeza em finally/SIGINT/SIGTERM, somente por nome UUID/label próprios; timeout encerra grupo de filhos. Código de produto/contratos e perfis oficiais não mudaram.

65888 exit0,6/6 planos/relatórios (inclui novo perfil);97378 exit0,57/57 Node. Teste inicial recusou disco insuficiente antes da falha controlada; raiz caiu de8,8GB para1,1GB sem alocação relevante deste trabalho (k6 próprio70MiB). Não limpar outros arquivos. Usado TMPDIR=/dev/shm explícito,8,2GB disponíveis e10GB RAM disponível; característica de laboratório será registrada.36145 exit0 limpeza antes do seed;50072 exit0 teste final com falhas antes/depois do seed e diretório preexistente preservado,1/1. Lint de escopo25arquivos e código backend492arquivos passam; lint completo com formatter aponta quatro JSON de vídeo congelados preexistentes, não alterados para preservar hashes. Nenhum tsc/build.

52373 é a série de carga viva: base/pico/carga3x/massa3x com120s de aquecimento e600s estáveis por cenário,50/150identidades. Relatórios em apps/backend/ops/performance/evidence/local-5gb-20261210; não interpretar ausência de relatório parcial como terminal. Um único cenário/dataset/container ativo; dados removidos antes do seguinte. k6 oficial1.8.3 baixado com SHA c4f9525c6fbd544a27e9bd72edbb318627ecdb16a4b9cd0ffd8b6ea1006bd8a3; binário próprio em /tmp/vidaplena-perf5g-k6-gapqd9yq, remover somente após a série. Não fechar o objetivo nem os aceites oficiais enquanto a evidência faltar.


Commit ae10aa0 preserva o launcher da série viva (hashc3bbcb54;52373). Revisão da conferência de remoção corrigida separadamente: erro de inspect/daemon não pode provar ausência. Helper local-cleanup.ts exige docker ps bem-sucedido e resultado vazio para nome UUID exato; teste1/1 usa falha do daemon/presença/ausência/nome alheio, e probes reais retornaram false para container ativo/true para UUID inexistente. Lint3arquivos aprovado. Nenhuma operação/identidade/carga/meta do benchmark foi alterada; parent vivo já carregou o launcher antigo, que será conferido externamente ao final. Snapshot leve de erros do cenário base preservado antes do expurgo dos logs, sem IDs/conteúdo/segredos e explicitamente intermediário.


52373 terminou exit1: três relatórios completos, tentativa data3× interrompida por erro de amostragem classificado incorretamente como orçamento excedido. A própria condição numérica não foi atingida (limite registrado4.336GB, threshold4.732GB); a exceção original não foi preservada, portanto não atribuir causa única a WAL/du. Todos os dados/container foram removidos. Corrigido monitor: hostdu com retry e erro próprio, PostgreSQLdf com ausência explícita de observação, reserva kernel independente da telemetria e SHM64MiB explícito no total1157693440bytes. Regressão real força falha assíncrona de du e comprova failure=STORAGE_MEASUREMENT_FAILED, guard=false e cleanup=true. Node60/60, regressões9/9, integração2/2 e repetição final do caso assíncrono1/1 após incluir SHM. Sem alteração de API/workload/metas. Nova execução será somente data3×; três cenários válidos não serão repetidos. Evidência38-local5gb-monitor-fix.json. Binário k6 próprio mantido apenas para esta repetição; remover ao fim.


## BE-051/P-106 — quatro cenários e limpeza concluídos em11/12/2026

Sessão57822 terminou0; relatório k6 massa3× terminou99 por sete latências acima das metas, com erro0,1038%. 50 identidades,120s aquecimento/600s estáveis;750 pacientes/15000 evoluções/3000 anexos reais. Monitor sem falhas/amostras ausentes; pico observado3.513.065.472bytes e limite superior4.404.285.440bytes. Docker por nome/label confirmou ausência de todos os containers próprios; cinco diretórios de massa removidos, nenhum processo próprio remanescente. Binário/pointer k6 e17 logs de trabalho removidos após arquivar apenas evidências sanitizadas.

Comparação combinada preserva originais e distingue a repetição; API/workload inalterados. Todas as latências dos quatro cenários falharam; pico/carga3× também falharam na taxa de erro. 60/60 Node,2/2 integrações e1/1 caso final reexecutado, lint de código aprovados. Resultado39-local5gb-results.md, recursos/proveniência35/38, limpeza40-local5gb-final-cleanup.json. P-106 entregue; BE-051/BE-052 permanecem parciais na referência. Sem iniciar otimização BE-019 nem outra spec durante o ensaio.


**Complemento BE-019 —11/12/2026:** geração de disponibilidade reduz repetições de calendário/salas no mesmo snapshot e indexa ocupação por profissional/sala, sem cache entre requisições. 66/66 Node (nove disponibilidade), lint/formatter do escopo e código510 aprovados. Regressão73/74 inicial, único teste com JSON.stringify/BigInt corrigido e arquivo14/14 repetido;74 casos distintos aprovados em lotes. Benchmark do use case com respostas idênticas: mediana presencial267,34→33,46ms, remoto123,91→25,52ms. Não comprova p95 HTTP; próximo BE-051 mede o mesmo perfil até5GB com limpeza. Plano/evidências `_work/41-availability-optimization.md`,42–45.


**BE-051 — repetição base após BE-019 (11/12/2026):** mesmo fingerprint/política,50 identidades,120s+600s. Disponibilidade p95=1383,45ms (antes2655,75ms; redução observada47,91%), atingindo perf.availability_p95_ms somente neste cenário reduzido. Erro0%; seis operações ainda acima das metas, k6 exit99. Pico observado1,38GB/limite superior2,31GB, todos os temporários próprios/k6 removidos e ausência independente conferida. Comparação integral/hashes em `50-api-after-availability-results.md`, registros46/47. Aceites oficiais BE-019/051 e BE-052 permanecem parciais; próxima ação é diagnóstico separado das latências restantes e LCP real, sem enfraquecer controles.


**BE-051 — diagnóstico CPU em11/12/2026:** carga diagnóstica interrompida por corrida do wrapper du, sem relatório HTTP final/aceite. Perfil exato API/thread0 preservado e analisado offline:172.561amostras,43,08% das ativas em frames próprios Prisma. Limpeza dos recursos próprios confirmada após concluir remoção do pai temporário; nenhum excesso5GB demonstrado. Estado/evidências52–55, resultado `55-cpu-diagnostic-results.md`. Nenhuma alteração de produto/contrato ou aceite novo; P-107 solicita esclarecimento da unidade de abertura, mantendo critério atual até resposta.


**Complemento BE-002 —11/12/2026:** factory Prisma com errorFormat=minimal, preservando códigos/metadados de erro em benchmark real P2002/P2003/P2025. Consultas equivalentes; mediana5,25→5,06ms em microensaio, sem ganho HTTP/SLO comprovado.48 casos distintos de integração aprovados em lotes (42/48 inicial com falhas de preparação/fixture,8/8 afetados após correção),66/66 Node e lint518/escopo3 aprovados. Fixture auth isolado; dois containers/diretórios próprios removidos. Fontes/resultados `56-prisma-error-format.md`,57–59. Sem mudança de esquema ou contrato; demais metas M4 continuam parciais.
