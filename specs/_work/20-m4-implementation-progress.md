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
