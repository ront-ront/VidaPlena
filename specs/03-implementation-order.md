# Ordem de implementação e dependências

**Estado:** lotes M0–M4 da Fase 3 redigidos; o usuário autorizou a conclusão dos lotes M2–M4 em 23/10/2026. Esta ordem deriva do plano aprovado em `_work/02-plan.md`. Cada linha é uma sessão de implementação de uma spec; ler primeiro `00-constitution.md`, depois os documentos compartilhados citados pela spec. Contratos de cada marco foram completados em `shared/api-contracts.md` e `shared/data-model.md` antes de redigir e implementar o respectivo lote.

## Milestones e critérios de saída

| Milestone | Valor verificável | Situação documental |
| --- | --- | --- |
| M0 — Fundação | Ambiente, identidade, cadastro, consentimento, autorização, auditoria, arquivos e base operacional. | 26/26 specs redigidas (incluindo FE-042 complementar) e escopo implementável de M0 concluído localmente; API, front, worker e PostgreSQL integrados; 24/24 integrações, 20/20 testes Node, 2/2 Vitest, 3/3 front API, lint e build aprovados. Portões jurídicos/operacionais P-01/P-03/P-07/P-08 e revisão manual de acessibilidade permanecem antes de produção; arquivo genérico P-20 só ativa com recurso M2/M3. |
| M1 — Agenda | Catálogo, grade, salas, reserva concorrente, consultas, lista de espera, lembretes, recepção e CSV. |25/25 specs com implementação local concluída em24/11/2026 (14 BE e11 FE).160/160 integrações HTTP/PostgreSQL,26/26 Node,2/2 Vitest; regressão Firefox124/124 e revisão posterior52/52; cliente7/7, nonce3/3, fuso3/3, lint do escopo e build aprovados. Ensaios RNF-001/004 com pessoas/leitor de tela, carga formal BE-051, jurídico e homologação permanecem explicitamente pendentes. Auditoria histórica em `_work/11-m1-completion-audit.md`; estado da M2 na linha seguinte. |
| M2 — Prontuário | Vínculo, histórico, evolução/adendo, alertas, documentos, acesso de urgência e projeção do paciente. |25/25 specs implementadas/verificadas localmente (14 BE+11 FE).335/335 integrações completas,31/31 Node,2/2 Vitest,restore1/1 e lint. Firefox303/304 na rodada global inicial (1 seletor corrigido), depois21/21 FE-026 e2/2 casos finais.143/146 aceites/DoD locais;3 portões externos/humanos permanecem. Auditoria em `_work/14-m2-completion-audit.md`. |
| M3 — Teleconsulta | Termo, vídeo P2P, arquivos e gravação revogável. | 11/11 specs implementadas/verificadas localmente (seis BE e cinco FE).71/71 integrações,45/45 Node,23/23 cliente/fila;171 casos de engine aprovados em rodadas separadas e9 skips por MediaRecorder ausente no WebKit;lint410/255. Auditoria `_work/19-m3-completion-audit.md`. RNF-014/P-04 parciais, P-03/P-07/RNF-023 e BE-052 permanecem nos portões próprios. |
| M4 — Gestão | Indicadores, relatórios, auditoria consultável e ensaios de desempenho. | 9/9 specs com código/roteiro; sete com aceites locais fechados (BE-048–050 e FE-035–038). BE-051 mantém um aceite de medição oficial parcial; BE-052 mantém três aceites parciais. Complementos BE-045/P-102 e FE-032/P-104 verificados; nova medição de vídeo3/3 por30s com qualidade mínima ainda abaixo da meta, P-105 tentou40pares sob cotas e falhou, sem homologação de referência. Produção depende também dos portões jurídicos e operacionais; auditoria em _work/21-m4-completion-audit.md. |

## Regra de execução

1. Implementar **somente uma spec por vez e nunca fora do escopo dela**.
2. Antes de cada spec, resolver as dependências executáveis e ler o contrato compartilhado correspondente. Uma spec documental redigida não comprova que sua dependência foi implementada.
3. Não iniciar uma spec bloqueada por decisão em `04-open-questions.md`. Os valores provisórios de `shared/parameters.md` permitem testes documentais, mas não substituem validação para produção.
4. Usar `yarn lint` para verificação estática; **nunca executar `tsc` para testes**. Executar os testes funcionais próprios de cada spec quando implementada.
5. Ao fim de cada milestone documental, atualizar `02-traceability-matrix.md`. O usuário autorizou em 23/10/2026 a conclusão dos lotes restantes; registrar cada lote antes de avançar.

## Grafo entre milestones

```mermaid
flowchart LR
    M0["M0 Fundação"] --> M1["M1 Agenda"]
    M1 --> M2["M2 Prontuário"]
    M2 --> M3["M3 Teleconsulta"]
    M1 --> M4["M4 Gestão"]
    M2 --> M4
    M3 --> M4
```

## Sequência topológica

| Ordem | Marco | Spec | Título | Software | Depende de | Situação |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | M0 | [BE-001](backend/BE-001-configuracao-ambientes.md) | Configuração, ambientes e composition root | back | — | Implementada localmente |
| 2 | M0 | [BE-002](backend/BE-002-schema-identidade.md) | Schema Prisma inicial e migrations de identidade | back | BE-001 | Implementada localmente |
| 3 | M0 | [BE-003](backend/BE-003-contrato-http-erros.md) | Contrato HTTP, validação e erros | back | BE-001 | Implementada localmente |
| 4 | M0 | [BE-004](backend/BE-004-escrita-auditoria.md) | Escrita imutável da trilha de auditoria | back | BE-002, BE-003 | Implementada localmente |
| 5 | M0 | [BE-005](backend/BE-005-rbac-dpo.md) | RBAC, privacy.dpo e autorização por recurso | back | BE-002, BE-004 | Implementada localmente |
| 6 | M0 | [BE-006](backend/BE-006-dispatcher-notificacoes.md) | Dispatcher de notificações, EmailSender e portal | back | BE-003, BE-004 | Implementada localmente |
| 7 | M0 | [BE-007](backend/BE-007-seed-convites-internos.md) | Seed do admin e convite de usuários internos | back | BE-005, BE-006 | Implementada localmente |
| 8 | M0 | [BE-008](backend/BE-008-login-mfa-sessoes.md) | Login, MFA, sessões e bloqueio por tentativas | back | BE-005, BE-007 | Implementada localmente; paciente integrado em BE-011 |
| 9 | M0 | [BE-009](backend/BE-009-recuperacao-contatos.md) | Recuperação de senha e confirmação de contato | back | BE-006, BE-008 | Implementada localmente; consentimento de notificações em BE-011 |
| 10 | M0 | [BE-010](backend/BE-010-cadastro-paciente-responsavel.md) | Cadastro de paciente, responsável e dependentes | back | BE-002, BE-003, BE-006 | Implementada localmente; publicação em BE-011 |
| 11 | M0 | [BE-013](backend/BE-013-arquivos-scanner.md) | FileStorage cifrado, links e MalwareScanner de desenvolvimento | back | BE-004, BE-005 | Implementada no escopo M0; POST genérico planejado M2/M3 (P-20) |
| 12 | M0 | [BE-011](backend/BE-011-consentimento-dados.md) | Versões, aceite presencial e revogação de consentimento | back | BE-004, BE-010, BE-013 | Implementada localmente; P-01 jurídico pendente |
| 13 | M0 | [BE-012](backend/BE-012-solicitacoes-titular.md) | Solicitações do titular, exportação e fila do DPO | back | BE-005, BE-011 | Implementada no escopo M0; P-01 e exportação de módulos futuros pendentes |
| 14 | M0 | [BE-014](backend/BE-014-observabilidade.md) | Health, logs, métricas e alertas operacionais | back | BE-001, BE-004 | Implementada localmente; homologação P-07 pendente |
| 15 | M0 | [BE-015](backend/BE-015-backup-restauracao.md) | Backup, restauração e retenção operacional | back | BE-002, BE-014 | Implementada/ensaiada localmente; homologação P-07/P-03/P-01 pendente |
| 16 | M0 | [FE-001](frontend/FE-001-tokens-tema.md) | Tokens, fontes e alternância de tema | front | — | Implementada localmente |
| 17 | M0 | [FE-002](frontend/FE-002-primitives-estados.md) | Primitives, estados e acessibilidade de base | front | FE-001 | Implementada localmente; leitor de tela em fluxo real pendente |
| 18 | M0 | [FE-003](frontend/FE-003-shell-rotas.md) | Shell responsivo, navegação e rotas por perfil | front | FE-001, FE-002, BE-005 | Implementada localmente; browser real 360–1280 px |
| 19 | M0 | [FE-004](frontend/FE-004-cliente-http-sessao.md) | Cliente HTTP, sessão e proteção de rotas | front | FE-003, BE-003, BE-008 | Implementada localmente; cookies/refresh reais verificados |
| 20 | M0 | [FE-005](frontend/FE-005-login-mfa.md) | Tela de login e desafio MFA | front | FE-004, BE-008 | Implementada localmente; TOTP e destino reais verificados |
| 21 | M0 | [FE-006](frontend/FE-006-convite-recuperacao.md) | Telas de convite e recuperação de acesso | front | FE-004, BE-007, BE-009 | Implementada localmente; convite/reset reais verificados |
| 22 | M0 | [FE-007](frontend/FE-007-cadastro-dependentes-consentimento.md) | Autocadastro, dependentes e consentimento inicial | front | FE-002, FE-004, BE-010, BE-011 | Implementada localmente; autocadastro real verificado |
| 23 | M0 | [FE-008](frontend/FE-008-perfil-privacidade.md) | Perfil, contatos, consentimentos e direitos do titular | front | FE-004, BE-009, BE-011, BE-012 | Implementada localmente; pedido/novo termo reais verificados |
| 24 | M0 | [FE-009](frontend/FE-009-administracao-contas.md) | Administração de contas, perfis e convites | front | FE-003, FE-004, BE-005, BE-007 | Implementada localmente; lista/convite reais verificados |
| 25 | M0 | [FE-039](frontend/FE-039-cadastro-presencial-consentimento.md) | Cadastro presencial de paciente e consentimento assinado | front | FE-003, FE-004, BE-010, BE-011, BE-013 | Implementada localmente; menor/termo/recibo reais verificados |
| 26 | M0 | [FE-042](frontend/FE-042-publicacao-termo.md) | Publicação administrativa do termo de dados | front | FE-003, FE-004, BE-011 | Implementada localmente;11 casos Firefox, lote26/26, backend5/5, cliente6/6 e lint; P-52 |
| 27 | M1 | [BE-016](backend/BE-016-profissionais-especialidades.md) | Profissionais, especialidades e duração padrão | back | BE-005, BE-007 | Implementada localmente; duração/impacto/resolução comprovados |
| 28 | M1 | [BE-017](backend/BE-017-salas.md) | Cadastro e inativação de salas | back | BE-005, BE-016 | Implementada localmente; impacto, reserva e resolução comprovados |
| 29 | M1 | [BE-018](backend/BE-018-grade-bloqueios.md) | Grade, férias e bloqueios do profissional | back | BE-016, BE-004 | Implementada localmente; slots, impactos e avisos integrados |
| 30 | M1 | [BE-019](backend/BE-019-disponibilidade.md) | Consulta de disponibilidade e antecedência | back | BE-017, BE-018 | Implementada localmente; ocupação integrada, desempenho BE-051 pendente |
| 31 | M1 | [BE-020](backend/BE-020-reserva-atomica.md) | Reserva atômica sem sobreposição | back | BE-017, BE-018, BE-019 | Barreira integrada/testada; fixtures corrigidas 5/5, corrida HTTP e encaixe BE-024 comprovados |
| 32 | M1 | [BE-021](backend/BE-021-confirmacao-consulta.md) | Confirmação de consulta e alocação de sala | back | BE-010, BE-011, BE-020, BE-006 | Implementada localmente; confirmação 9/9 e impactos administrativos integrados |
| 33 | M1 | [BE-022](backend/BE-022-reagendamento.md) | Reagendamento transacional | back | BE-020, BE-021 | Implementada localmente; 9/9 integrações, planejamento de lembretes BE-025 |
| 34 | M1 | [BE-023](backend/BE-023-cancelamento.md) | Cancelamento e liberação de horário | back | BE-021, BE-006 | Implementada localmente; 9/9 integrações, evento de oportunidade consumido em BE-024 |
| 35 | M1 | [BE-024](backend/BE-024-espera-encaixe.md) | Espera, oferta e encaixe fora da grade | back | BE-020, BE-023, BE-006 | Implementada localmente; 17/17 integrações pertinentes e worker ativo |
| 36 | M1 | [BE-025](backend/BE-025-lembretes.md) | Lembretes, respostas, preferências e retry | back | BE-006, BE-021, BE-023 | Implementada localmente; 14/14 específicas e regressão final 101/101 |
| 37 | M1 | [BE-026](backend/BE-026-checkin-fila.md) | Check-in e fila de atendimento | back | BE-021, BE-022 | Implementada localmente; 9/9 específicas e regressão final 101/101 |
| 38 | M1 | [BE-027](backend/BE-027-ausencia-suspensao.md) | No-show, justificativas e suspensão online | back | BE-025, BE-026 | Implementada localmente; 10/10 específicas, regressão 111/111 |
| 39 | M1 | [BE-028](backend/BE-028-importacao-pacientes.md) | Importação CSV demonstrativa de pacientes | back | BE-010, BE-011, BE-004 | Implementada localmente; 12/12 integrações específicas |
| 40 | M1 | [BE-029](backend/BE-029-importacao-agenda.md) | Importação CSV demonstrativa de agenda | back | BE-016, BE-017, BE-020, BE-028 | Implementada localmente; regressão 136/136 e específicas 14/14 |
| 41 | M1 | [FE-010](frontend/FE-010-catalogo-salas.md) | Gestão de especialidades, profissionais e salas | front | FE-003, FE-004, BE-016, BE-017 | Implementada localmente; 7/7 browser, 4/4 cliente, lint/build |
| 42 | M1 | [FE-011](frontend/FE-011-grade-profissional.md) | Grade e bloqueios do profissional | front | FE-010, BE-018 | Implementada localmente; 7/7 específicas, browser14/14, fuso3/3 e lint/build |
| 43 | M1 | [FE-012](frontend/FE-012-busca-horarios.md) | Busca de especialidade e horários do paciente | front | FE-003, FE-004, BE-019 | Busca implementada; 6/6 específicas, browser20/20 e lint/build; FE-013/017 integradas |
| 44 | M1 | [FE-013](frontend/FE-013-confirmacao-agendamento.md) | Confirmação de agendamento do paciente | front | FE-007, FE-012, BE-021 | Implementada localmente; browser8/8 e regressão28/28, nonce2/2, lint/build; integra FE-014 |
| 45 | M1 | [FE-014](frontend/FE-014-minhas-consultas.md) | Minhas consultas, reagendar e cancelar | front | FE-013, BE-022, BE-023 | Implementada localmente; 9/9 específicas, regressão37/37, nonce3/3, lint/build |
| 46 | M1 | [FE-015](frontend/FE-015-agenda-recepcao.md) | Agenda operacional da recepção | front | FE-003, BE-021, BE-026, BE-027 | Implementada localmente com FE-016/018; ensaio RNF-004 e leitor de tela pendentes |
| 47 | M1 | [FE-016](frontend/FE-016-operacao-consultas-recepcao.md) | Agendar e alterar consulta pela recepção | front | FE-015, BE-021, BE-022, BE-023 | Implementada localmente; 11 casos browser, regressão54/54+1/1, lint/build; backend152/152 |
| 48 | M1 | [FE-017](frontend/FE-017-espera-encaixe.md) | Lista de espera e encaixe | front | FE-012, FE-015, BE-024 | Implementada localmente; 15/15 específicas, regressão70/70, backend156/156 e lint/build; retomada M1 em24/11/2026 |
| 49 | M1 | [FE-018](frontend/FE-018-checkin-atrasos.md) | Check-in, atrasos e no-show na agenda | front | FE-015, BE-026, BE-027 | Implementada localmente;11/11 Firefox,11/11 integração P-53; regressões finais aprovadas |
| 50 | M1 | [FE-019](frontend/FE-019-csv-pacientes.md) | Prévia e confirmação do CSV de pacientes | front | FE-009, BE-028 | Implementada localmente;9/9 específicas, regressão19/19 importações, cliente7/7 e lint |
| 51 | M1 | [FE-020](frontend/FE-020-csv-agenda.md) | Prévia e confirmação do CSV de agenda | front | FE-015, FE-019, BE-029 | Implementada localmente;10 casos específicos, regressão19/19 importações e14/14 backend; regressões finais aprovadas |
| 52 | M2 | [BE-030](backend/BE-030-vinculo-assistencial.md) | Vínculo assistencial, janelas e reconciliação da agenda existente | back | BE-005, BE-021, BE-023, BE-027 | Implementada; autoria real após expiração integrada/testada em BE-036 |
| 53 | M2 | [BE-031](backend/BE-031-acesso-urgencia.md) | Acesso de urgência, expiração e revisão | back | BE-030, BE-004, BE-006 | Implementada localmente; leitura real integrada em BE-032 |
| 54 | M2 | [BE-032](backend/BE-032-leitura-prontuario.md) | Leitura do prontuário e timeline auditada | back | BE-030, BE-004, BE-013 | Implementada localmente; alertas, documentos/resultados M2 integrados; p95 BE-051 pendente |
| 55 | M2 | [BE-033](backend/BE-033-historico-importado.md) | Lançamento manual de histórico importado | back | BE-032, BE-005 | Implementada localmente;43/43 regressão e9/9 específicos, sem acesso clínico administrativo |
| 56 | M2 | [BE-034](backend/BE-034-cid-tuss.md) | Catálogos locais CID-10 e TUSS | back | BE-002, BE-003, BE-004, BE-030 | Catálogos dev implementados; snapshots CID/TUSS BE-035/040 integrados; P-13 real pendente |
| 57 | M2 | [BE-035](backend/BE-035-rascunho-evolucao.md) | Rascunho e salvamento periódico da evolução | back | BE-032, BE-034 | Backend implementado;42/42 regressão; temporizador FE-022 integrado/testado |
| 58 | M2 | [BE-036](backend/BE-036-finalizacao-adendos.md) | Finalização imutável e adendos justificados | back | BE-035, BE-004 | Implementada localmente;12/12 específicas,120/120 regressão e restore1/1 |
| 59 | M2 | [BE-037](backend/BE-037-alertas-clinicos.md) | Alergias, condições críticas e alertas | back | BE-032, BE-004 | Implementada localmente;82/82 regressão e10/10 revisão específica; ciência BE-039 integrada |
| 60 | M2 | [BE-038](backend/BE-038-catalogo-assinatura.md) | Catálogo documental e SignatureProvider | back | BE-013, BE-034, BE-004, BE-032 | Implementada localmente; consumidores BE-039/040/042/043 e FE-041 integrados; P-02 pendente |
| 61 | M2 | [BE-039](backend/BE-039-prescricao.md) | Prescrição e verificação de alergia | back | BE-037, BE-038, BE-036 | Implementada em desenvolvimento; publicação BE-043/FE-027 integrada; catálogo real/assinatura P-02/P-13 pendentes |
| 62 | M2 | [BE-040](backend/BE-040-pedidos-exames.md) | Pedidos de exames assinados | back | BE-038, BE-034, BE-036 | Implementada em desenvolvimento; resultados BE-041 e publicação BE-043 integrados; P-02/P-13 pendentes |
| 63 | M2 | [BE-041](backend/BE-041-resultados-exames.md) | Anexo de resultados e aviso ao profissional | back | BE-040, BE-013, BE-006 | Implementada localmente;13/13 específicas,44/44 regressão,4/4 M0 e lint |
| 64 | M2 | [BE-042](backend/BE-042-documentos-clinicos.md) | Atestados e demais documentos clínicos | back | BE-038, BE-036 | Implementada localmente;9/9 específicas,13/13 revisão,47/47 consumidores e lint |
| 65 | M2 | [BE-043](backend/BE-043-projecao-paciente.md) | Projeção autorizada do histórico do paciente | back | BE-032, BE-039, BE-041, BE-042, BE-012 | Implementada localmente;10/10 específicas,155/155 regressão, restore1/1 e lint |
| 66 | M2 | [FE-021](frontend/FE-021-prontuario-timeline.md) | Agenda clínica, cabeçalho e timeline do prontuário | front | FE-003, BE-030, BE-032, BE-037 | Implementada localmente;10/10 específicas,21/21 lote e lint; urgência FE-028 integrada; ensaio RNF-004 pendente |
| 67 | M2 | [FE-022](frontend/FE-022-editor-evolucao.md) | Editor de evolução, rascunho e adendo | front | FE-021, BE-034, BE-035, BE-036 | Implementada localmente;16/16 próprias,30/30 lote,35/35 backend e lint; P-71 |
| 68 | M2 | [FE-023](frontend/FE-023-alertas-criticos.md) | Alertas clínicos e condições críticas | front | FE-021, BE-037 | Implementada localmente;13/13 específicas,39/39 lote e lint; ligação FE-024 concluída; leitor de tela pendente |
| 69 | M2 | [FE-024](frontend/FE-024-prescricao.md) | Prescrição e assinatura de desenvolvimento | front | FE-021, FE-023, BE-039 | Implementada localmente;16/16 próprias,55/55 lote clínico,12/12 HTTP/arquivos e lint132 |
| 70 | M2 | [FE-025](frontend/FE-025-exames-profissional.md) | Solicitação de exames e resultados | front | FE-021, BE-040, BE-041 | Implementada localmente;18/18 próprias,73/73 lote clínico,72/72 backend da dependência P-74,12/12 HTTP/arquivos e lint |
| 71 | M2 | [FE-026](frontend/FE-026-emissao-documentos-clinicos.md) | Emissão e consulta de documentos clínicos | front | FE-021, BE-042 | Implementada localmente (dev) |
| 72 | M2 | [FE-027](frontend/FE-027-historico-documentos-paciente.md) | Histórico e documentos do paciente | front | FE-008, BE-043 | Implementada localmente (dev) |
| 73 | M2 | [FE-028](frontend/FE-028-acesso-urgencia.md) | Solicitação de acesso de urgência | front | FE-021, BE-031 | Implementada localmente (dev) |
| 74 | M2 | [FE-029](frontend/FE-029-historico-importado.md) | Entrada e conferência de histórico importado | front | FE-021, BE-033 | Implementada localmente (dev) |
| 75 | M2 | [FE-040](frontend/FE-040-envio-resultados.md) | Envio de resultados pelo paciente e recepção | front | FE-003, FE-004, FE-027, BE-041 | Implementada localmente (dev) |
| 76 | M2 | [FE-041](frontend/FE-041-tipos-documentais.md) | Configuração de tipos documentais | front | FE-003, FE-004, BE-038 | Implementada localmente;14/14 Firefox,lint179; P-02 pendente |
| 77 | M3 | [BE-044](backend/BE-044-consentimento-teleconsulta.md) | Consentimento específico de teleconsulta | back | BE-011, BE-021, BE-004 | Implementada/verificada localmente |
| 78 | M3 | [BE-045](backend/BE-045-sinalizacao-video.md) | Sessão, autorização e sinalização WebSocket | back | BE-044, BE-030, BE-006 | Implementada/verificada localmente |
| 79 | M3 | [BE-046](backend/BE-046-arquivos-sessao.md) | Compartilhamento de arquivos na sessão | back | BE-045, BE-013, BE-041 | Implementada/verificada localmente |
| 80 | M3 | [BE-047](backend/BE-047-consentimento-gravacao.md) | Consentimento específico de gravação | back | BE-045, BE-004 | Implementada/verificada localmente |
| 81 | M3 | [BE-053](backend/BE-053-upload-gravacao.md) | Recebimento e guarda de gravação auxiliar | back | BE-047, BE-013 | Implementada/verificada localmente |
| 82 | M3 | [BE-054](backend/BE-054-revogacao-gravacao.md) | Revogação e expurgo de gravação | back | BE-053, BE-004 | Implementada/verificada localmente |
| 83 | M3 | [FE-030](frontend/FE-030-preparo-teleconsulta.md) | Termo, preparo e teste de dispositivos | front | FE-014, BE-044, BE-045 | Implementada/verificada localmente |
| 84 | M3 | [FE-031](frontend/FE-031-sala-paciente.md) | Sala de espera e vídeo do paciente | front | FE-030, BE-045 | Implementada/verificada localmente |
| 85 | M3 | [FE-032](frontend/FE-032-sala-profissional.md) | Sala de vídeo e prontuário do profissional | front | FE-021, FE-022, FE-030, FE-031, BE-045 | Implementada/verificada localmente |
| 86 | M3 | [FE-033](frontend/FE-033-arquivos-teleconsulta.md) | Compartilhamento de arquivos em teleconsulta | front | FE-031, FE-032, BE-046 | Implementada/verificada localmente |
| 87 | M3 | [FE-034](frontend/FE-034-gravacao-revogacao.md) | Controles e aviso de gravação/revogação | front | FE-031, FE-032, BE-054 | Implementada/verificada localmente |
| 88 | M4 | [BE-048](backend/BE-048-indicadores-agregados.md) | Indicadores agregados e proteção contra reidentificação | back | BE-021, BE-027, BE-030 | Implementada/verificada localmente; P-14 bloqueia produção |
| 89 | M4 | [BE-049](backend/BE-049-relatorios-exportacao.md) | Relatórios e exportação síncrona/assíncrona | back | BE-048, BE-006, BE-004 | Implementada/verificada localmente |
| 90 | M4 | [BE-050](backend/BE-050-consulta-auditoria.md) | Consulta/exportação auditada da trilha | back | BE-004, BE-005, BE-031, BE-049 | Implementada/verificada localmente |
| 91 | M4 | [BE-051](backend/BE-051-ensaios-carga.md) | Massa reprodutível e ensaios de carga/concorrência da API | back | BE-020, BE-032, BE-048, BE-049 | Implementada/verificada localmente; referência P-07 pendente |
| 92 | M4 | [BE-052](backend/BE-052-ensaios-video.md) | Ensaios de qualidade/capacidade da teleconsulta | back | BE-045, BE-054 | Scripts/roteiro implementados; metas de vídeo parciais/falha local P-95 |
| 93 | M4 | [FE-035](frontend/FE-035-painel-indicadores.md) | Painel gerencial de indicadores | front | FE-003, BE-048 | Implementada/verificada localmente; P-14 produtiva pendente |
| 94 | M4 | [FE-036](frontend/FE-036-relatorios.md) | Relatórios e exportação | front | FE-035, BE-049 | Implementada/verificada localmente; portões jurídicos/produção preservados |
| 95 | M4 | [FE-037](frontend/FE-037-auditoria.md) | Pesquisa e exportação de auditoria | front | FE-003, BE-050 | Implementada/verificada localmente; portões jurídicos/produção preservados |
| 96 | M4 | [FE-038](frontend/FE-038-fila-dpo.md) | Fila do DPO e revisão de consentimentos | front | FE-008, FE-037, BE-012, BE-050 | Implementada/verificada localmente; portões jurídicos/produção preservados |

## Pontos de atenção na ordem

- **M0:** P-05/P-12 aprovadas pelo usuário: TOTP, bloqueio e histórico parametrizados; publicação de termos por admin, confirmação presencial de telefone e cookie/Origin/CSRF. Ver registro em `04-open-questions.md`.
- **M1:** BE-020 é a barreira transacional de sobreposição para profissional e sala. Confirmação, reagendamento, encaixe e importação da agenda passam por ela.
- **M2:** BE-030 reconcilia consultas já confirmadas no M1 ao criar o vínculo clínico. P-11 resolvida para implementação: BE-033/FE-029 usam entrada cega por admin/gestor; leitura/conferência/adendo são clínicos sob vínculo.
- **M3:** o adaptador de assinatura dev e a solução de mídia P2P não demonstram validade jurídica nem E2E pleno. Ver limites em `04-open-questions.md`.
- **M4:** RNF-006/007/024 exigem ensaio e infraestrutura de homologação/produção; relatório documental, por si, não prova metas operacionais.

## Verificação das dependências

O plano contém **96 IDs únicos** (54 BE, 42 FE). Cada dependência declarada aparece antes da spec dependente na sequência acima. Portanto, o grafo planejado é acíclico. A verificação deve ser refeita se IDs ou dependências mudarem nos lotes seguintes. O estado de cobertura por requisito está em `02-traceability-matrix.md`.

**Complemento M0/P-52 concluído em13/11/2026:** BE-011 e FE-042/007/039 corrigidas e verificadas.26/26 browser (APIs simuladas),5/5 integrações HTTP/PostgreSQL de consentimento,6/6 clienteHTTP e lint221/91 aprovados. Sem build/tsc/commit. FE-042 é complemento autorizado à ordem original; M1 permanece pausada após FE-017, com FE-018–020 pendentes.

**Fechamento de implementação local M1 —24/11/2026:** retomada solicitada revogou a pausa histórica após FE-017. FE-018–020 e integração FE-015 concluídas, sem iniciar M2. Ver auditoria por spec/requisito, resultados e critérios de homologação ainda abertos em `_work/11-m1-completion-audit.md`. Nenhum staging/commit nesta continuação; solicitação posterior de commits ficou limitada ao índice, que estava vazio.

**M2 em implementação —BE-031 (24/11/2026):** urgência com grant temporário cifrado, aviso admin/DPO transacional, revisão imutável e guard fresco por leitura.22/22 integrações BE-030/031/006 e28/28 Node aprovados; próximo BE-032 integra leitura clínica. Permanecem23 specs M2 ainda sem implementação, além das integrações de autoria BE-030 e leitura BE-031 registradas como parciais. M2 completa não declarada.

**M2 — leitura BE-032 verificada (25/11/2026):**31/31 integrações e revisão final10/10,28/28 Node e lint238. BE-031 fecha leitura real; BE-030 aguarda autoria própria e BE-032 aguarda alertas BE-037/conteúdo das próximas specs.22 specs M2 ainda sem código (BE-033–043 e11 FE). Próxima BE-033, sem iniciar M3.

**M2 —BE-033 verificada (25/11/2026):** entrada cega, conferência/adendo, arquivo imutável e download sob vínculo/urgência integrados à timeline.43/43 regressão HTTP/PostgreSQL M0+M2 e revisão1/1 de expiração,28/28 Node e lint247.21 specs M2 ainda sem código (BE-034–043 e11 FE), além das integrações parciais de autoria/alertas já registradas. Próxima BE-034, com dados de desenvolvimento conforme P-13.

**M2 —BE-034 demonstrativa verificada (25/11/2026):** catálogos/loader/versões/snapshot locais com dados sintéticos conforme P-13.49/49 integrações,28/28 Node,2/2 Vitest e lint260.20 specs M2 ainda sem código (BE-035–043 e11 FE). Persistência clínica do snapshot integra BE-035/040; fonte oficial/produção permanece pendente. Próxima BE-035.

**M2 —BE-035 backend verificado (25/11/2026):** draft cifrado, recuperação/autoria, nonce/HMAC e versão, com snapshot CID integrado e guard da consulta.42/42 integrações,28/28 Node e lint266; autosave temporal integra FE-022.19 specs M2 sem implementação (BE-036–043 e11 FE). Próxima BE-036, sem iniciar M3.

**M2 —BE-036 verificada (25/11/2026):** finalização/adendo/retenção e autoria após expiração integrados;12/12 específicas,120/120 regressão, restore lógico1/1,28/28 Node,2/2 Vitest e lint aprovados.18 specs M2 sem código (BE-037–043 e11 FE). Próxima BE-037; M2 inteira permanece ativa.

**M2 —BE-037 verificada (25/11/2026):** alertas/header e eventos de confirmação/desativação aprovados em82/82 regressão e10/10 revisão específica;28/28 Node,2/2 Vitest e lint285.17 specs sem código (BE-038–043 e11 FE). Próxima BE-038; prescrição integra alergias em BE-039.

**M2 —BE-038 fundação verificada (25/11/2026):** catálogo/engine/assinatura dev, anulação e verificação pública aprovados em13/13 específicas,53/53 regressão,31/31 Node,2/2 Vitest e lint297.16 specs sem código (BE-039–043 e11 FE). Templates/validação concreta/PDF integram BE-039/040/042; P-02 permanece antes de produção. Próxima BE-039.

**M2 —BE-039 backend verificado (25/11/2026):** prescrição/reuso/medicamentos dev, ciência de alergia e PDF cifrado/imutável aprovados em14/14 específicas,110/110 regressão,4/4 arquivos/consentimento M0,31/31 Node,2/2 Vitest e lint314.15 specs sem implementação (BE-040–043 e11 FE); publicação do paciente integra BE-043. Próxima BE-040, sem M3.

**M2 —BE-041 verificada (26/11/2026):** upload cego/próprio/dependente, resultado/pedido/retenção/auditoria/outbox atômicos e download clínico revalidado;13/13 específicas,44/44 regressão,4/4 M0,31/31 Node,2/2 Vitest e lint331.13 specs permanecem sem fechamento (BE-042/043 e11 FE). Próxima BE-042; M2 inteira continua ativa.

**M2 —BE-042 verificada (26/11/2026):** modelos/contexto e emissão após conclusão de RF-021 integrados, com retenção e anulação imutáveis.9/9 específicas,13/13 revisão da fundação e47/47 consumidores,31/31 Node,2/2 Vitest e lint335. Restam BE-043 e11 FE (12 specs). Assinatura real/modelos clínicos P-02 pendentes; próxima BE-043.

**Backend M2 fechado —26/11/2026:**14/14 BE com código e verificação local, incluindo BE-043 allowlist/publicações/revogação.155/155 integrações,31/31 Node,2/2 Vitest, lint344 e restore clínico/publicações1/1 aprovados. Restam FE-021–029/040/041 (11 specs); M2 continua ativa. Preparação da FE-021 leu integralmente fontes do frontend e docs locais Next16.3.6. Sem iniciar M3.

**FE-022 verificada em03/12/2026:** editor/autosave/conflito/recuperação e original/adendo/autoria implementados;16/16 específicas,30/30 Firefox no lote FE-021/MFA,35/35 integrações da dependência BE-036 e lint. Restam9 FE (FE-023–029/040/041). M2 continua ativa; sem M3.

**FE-023 verificada em03/12/2026:**13/13 específicas,39/39 no lote clínico e revisão visual1/1, lint114. Header/alertas versionados e histórico preservados sem desmontar evolução em edição; faltam8 FE (FE-024–029/040/041), além das integrações/homologações explícitas.

**P-73/FE-024:** dependência BE-038 de lista documental verificada (18/18 específicas,59/59 consumidores,31/31 Node,2/2 Vitest e lint344). Próximo passo é a UI de prescrição; FE-024 permanece pendente de implementação completa/testes, sem avançar M3.


**FE-024 verificada em04/12/2026:**16/16 específicas e55/55 na regressão clínica,12/12 HTTP/arquivos e lint132. Código c14713d preservado; retomada/ciência/PDF/reuso/anulação e nova autorização do buffer verificados.7 FE M2 ainda sem fechamento (FE-025–029/040/041); próxima FE-025, sem M3. P-02/P-13 e homologações humanas continuam explícitos.


**FE-025 verificada em04/12/2026:**18/18 próprias e73/73 na regressão clínica,72/72 integrações da dependência P-74,12/12 HTTP/arquivos e lint. Pedidos/TUSS/indicação, rascunho/assinatura dev/PDF, resultados autorizados e pendência na agenda integrados. Restam6 FE (026–029/040/041); próxima FE-026. Upload/publicação e homologações mantêm escopos explícitos, sem M3.

**FE-026 verificada em04/12/2026:**94/94 Firefox clínicos e21/21 específicas após ajuste da correção,12/12 HTTP/arquivos,lint148; dependência P-75 com75/75 integrações. Restam5 FE:027/028/029/040/041; M2 integral ativa, sem M3.

**FE-027 verificada em04/12/2026:**12/12 próprias,9/9 consultas existentes e lint154. Histórico publicado/pessoas/filtros/blocos/documentos com acesso renovado. Restam4 FE:028/029/040/041. M2 integral ativa, sem M3.

**FE-028 verificada em04/12/2026:**13/13 próprias na regressão101/101 e18/18 exames separadamente,63/63 integrações P-76 e lint. Urgência FE-021 integrada; encerramento append-only não dispensa revisão. Restam3 FE:029/040/041. M2 integral ativa, sem M3.

**FE-029 verificada em04/12/2026:**17/17 específicas após correção de troca de paciente,42/42 regressão FE-021/022/029 anterior,28/28 integrações P-77 e lint. Entrada cega/original/conferência/adendo integrados; restam FE-040/041. M2 integral ativa, sem M3.

**FE-040 verificada em04/12/2026:**19/19 próprias finais,65/65 regressão anterior e lint174; P-78 com41/41 integrações e P-79 com formatos efetivos/31 Node/arquivos separados. Upload integrado ao portal e recepção, sem leitura administrativa/publicação automática. Resta FE-041; M2 integral ativa, sem M3.


**FE-041 verificada em04/12/2026:**14/14 próprias,lint179 e visual820/360px.25/25 specs M2 têm código local; auditoria e regressões finais ainda necessárias antes do fechamento do marco. P-02/homologação humana preservadas; sem M3.

**Fechamento local M2 —04/12/2026:**25/25 specs com implementação,26 requisitos/diretrizes M2 rastreados,96 IDs/ordem topológica/template conferidos.335/335 integrações completas M0/M1/M2,31/31 Node,2/2 Vitest,restore1/1,HTTP12/12,fuso3/3,nonce3/3 e lint354/179 aprovados. A rodada Firefox global teve303/304; único seletor ambíguo corrigido e FE-02621/21 mais2/2 casos finais aprovados depois, sem nova rodada única304/304. Permanecem3 itens externos/humanos de aceite/DoD (BE-039/FE-021/FE-023) e portões clínicos/jurídicos/operacionais. Ver auditoria `_work/14-m2-completion-audit.md`. Sem M3/push/deploy.


## Complemento UX — prioridade solicitada em04/12/2026

Antes de iniciar M3, executar FE-043 (áreas/shell), FE-044 (administração), FE-045 (portal) e FE-046 (clínica), uma por vez. São quatro complementos ao plano original96, sem renumerar seu histórico. Escopo, dependências e critérios em `frontend/FE-043-areas-por-perfil.md` e seguintes; plano/checkpoints em `_work/16-ux-role-consolidation.md`. Status inicial: pendentes, FE-043 iniciando. Nenhuma cobertura de implementação nova presumida.

**Complemento UX:** FE-043 concluída/verificada localmente (44/44 lote,18/18 final,lint186). Próxima FE-044; FE-045/046 pendentes. Sem iniciar M3.

**Complemento UX —FE-044:** administração consolidada/verificada em148/148 Firefox (16 próprios),33/33 anterior e lint199. Próxima FE-045, depois FE-046; M3 não iniciada.

**Complemento UX —FE-045:** portal consolidado/verificado em72/72 Firefox (10 próprios) e lint206. Próxima FE-046, ainda sem conclusão global ou M3.


**Fechamento do complemento UX — 04/12/2026:** FE-043→FE-044→FE-045→FE-046 implementadas e verificadas localmente, uma por vez. A consolidação usa funções reais nas áreas `/administracao`, `/paciente`, `/clinico` e no prontuário integrado.173 casos distintos aprovados em lotes (duas execuções interrompidas por SIGTERM, sem alegação de rodada única completa);lint210 aprovado.100 IDs únicos, dependências existentes/sem ciclo e template preservado. Matriz, mapa de telas e design system atualizados. Auditoria `_work/17-ux-completion-audit.md`. Objetivo de reorganização concluído localmente; M3/M4 e validações humanas/jurídicas continuam pendentes. Sem staging/commit/push/deploy.


**M3 iniciada —06/12/2026:** BE-044 tem fundação implementada,23/23 integrações do lote,32/32 unitários e lint354. Pedidos de encerramento são duráveis; abrir/fechar vídeo será integrado em BE-045, sem declarar esses critérios satisfeitos antes. P-10 aprovada para coturn próprio e aferição pela API. Próxima BE-045, uma spec por vez, com contratos/limites registrados antes do código. Ledger `_work/18-m3-implementation-progress.md`.

**Checkpoint M3 —06/12/2026:** BE-044→BE-045 implementadas/verificadas localmente (2/11); integração de fechamento real de consentimento concluída.24/24 lote e10/10 WS/HTTP final;35/35 Node,lint367, smoke TURN próprio. Próxima BE-046 (arquivos da sessão), depois BE-047→053→054→FE-030→031→032→033→034. RNF-014/P-04 e qualidade cliente/BE-052 continuam parciais. Não declarar M3 completa.

**BE-046 concluída localmente —06/12/2026:**3/11 M3 verificadas.7/7 próprias e18/18 com vídeo,31 regressões evolução/exames +2/2 arquivos,35/35 Node,lint377. Incorporação explícita/imutável e leitura clínica posterior, sem publicar automaticamente ou editar evolução assinada; P-82 registrado. Próxima BE-047→BE-053→BE-054→FE-030→031→032→033→034. Ainda sem frontend M3/gravação/M4/commits.

**BE-047 fundação verificada —06/12/2026:**7/7 próprias/21/21 com consentimento/publicação,35/35 Node,lint386; sem mídia recebida. Próxima BE-053 para recebimento/guarda e verificação do portão real de aceite, depois BE-054 e cinco FE M3. Não marcar BE-047 integral ou M3 completa antes de testar esses gates;3/11 integrais + fundação da quarta. Contrato P-83 e ledger atualizados.

**BE-047→BE-053 verificadas —06/12/2026:**5/11 M3 com escopo local cumprido;58/58 integrações finais (M3/auth/acesso/prontuário),38/38 Node,lint398. Gate real sem grant, gravação auxiliar cifrada/validada e download restrito, sem transcrição ou evolução automática. Snapshot de autorização remove inversão de locks com clínica; atividade WS renovada fora da transação. Próxima BE-054→FE-030→031→032→033→034. Meta M3 ainda ativa; sem staging/commit/deploy.

**BE-054 verificada localmente —06/12/2026:**6/11 M3 com backend concluído no escopo local.12/12 próprias finais; lote ampliado69/70 (import de teste corrigido, caso e arquivo repetidos nas12/12; nenhuma falha de aplicação nessa rodada),2/2 arquivos,43/43 Node,lint408. Supressão cifrada corrente/replicada, revogação tardia/idempotente, corrida de upload, expurgo/derivados/backup e preservação clínica; P-03/P-07 e RNF-014/P-04 permanecem limites de produção. Próxima FE-030→031→032→033→034. Frontend M3 ainda pendente; M4 não iniciada.

**FE-030 verificada localmente —06/12/2026:**7/11 M3. Preparo versionado/aceite/recusa, pré-teste reutilizado na confirmação e na nova entrada, negações/fallback presencial, cleanup de mídia/cancelamento/expiração, probes pelo clienteHTTP e navegação por perfil.13/13 próprias finais,13/13 HTTP/probe,lint217;39/40 no lote ampliado, único caso corrigido/repetido nas13/13 (sem alegação de rodada única40/40). Próxima FE-031→032→033→034; sala real ainda pendente. Backend commit00ad1d6; frontend em commit específico autorizado pelo usuário.

**FE-031 verificada localmente —06/12/2026:**8/11 M3. Sala paciente com handoff efêmero, RTC nativo, sinalização validada/ritmada, espera/controles/reconexão limitada, término/cleanup e estados360px/teclado.72 casos de engine aprovados em execuções separadas (24 por engine, incluindo preparo/transporte HTTP nativo),14/14 backend probes/WS,13/13 HTTP/probe,lint229/408. RNF-023 produto/versões e BE-052 permanecem homologações externas; RNF-014 continua parcial. Próxima FE-032→033→034.

**FE-032 verificada localmente —06/12/2026:**9/11 M3. Contexto por consulta, grant clínico exclusivo do profissional, vídeo/painel FE-021/022 reutilizado, alternância sem desmontagem, negativas/cleanup e áudio prioritário por política.97/99 globais e repetição dos casos afetados em9/9 entradas +9/9 cleanup;3/3 negativas clínicas com RTC nativo conectado,14/14 backend,13/13 HTTP/probe e lint235/408. Sem alegar rodada única99/99 ou homologação RNF-011/023. Próximas FE-033→034.

**FE-033 verificada localmente —07/12/2026:**10/11 M3. Arquivos entre participantes, policy compartilhada, validação/feedback, links novos, progresso indeterminado, incorporação explícita/imutável e origem na timeline com guard do recordId.132/132 regressão em três engines,3/3 limpeza após negativa,47/47 backend M3,43/43 Node,13/13 HTTP/probe e lint243/409. Próxima e última spec M3: FE-034 (MediaRecorder/consentimento/revogação), seguida da revisão integrada. M4 não iniciada.

**FE-034/P-90 em implementação —07/12/2026:** controle de captura/lease, metadados de arquivos autorizados e cliente HTTP/protocolo preparados e verificados no backend. Aceites históricos são suprimidos na revogação para restauração segura. M3 permanece10/11 até concluir MediaRecorder, controles visuais/revogação offline e auditoria final; nenhum marco posterior iniciado.


**Fechamento local M3 —09/12/2026:**11/11 specs (BE-044/045/046/047/053/054 e FE-030–034) concluídas no escopo local. Gravação revogável FE-034 completa;71/71 integrações M3,45/45 Node,23/23 cliente/fila e lint410/255 aprovados. Regressão frontend164 aprovadas/1 falha de massa/9 skips, seguida por9/9 finais após corrigir o probe do caso;171 casos distintos aprovados em rodadas separadas,9 de captura não executados no WebKit WPE sem MediaRecorder. Auditoria `_work/19-m3-completion-audit.md` registra cobertura/limites e68 itens de aceite/DoD. Sem declarar homologação de produção ou iniciar M4.


**M4/BE-048 verificada localmente —09/12/2026:**1/9 specs. RF-030/RNF-016 cobertos no escopo backend de agregação/supressão/filtros, sem conteúdo clínico ou cache, e fórmula de ocupação por minutos explicitada em P-91.13/13 integrações completas +1/1 adicional de duração,47/47 Node e lint421. Usuário aprovou mínimo5 apenas dev/testes; P-14 continua portão de produção. Próxima BE-049→050→051→052→FE-035→036→037→038, uma por vez; objetivo M4 integral ativo.


BE-049 concluída/verificada localmente09/12/2026:7/7 integrações,48/48 Node,3/3 regressões BE-048,lint433; commit por entregável autorizado. M4=2/9. Seguir BE-050 antes de BE-051/052 e FE-035–038, sem antecipar escopo.


BE-050 concluída/verificada localmente09/12/2026, dependência técnica adicional BE-049 documentada P-93 (reuso do motor de exportação).4/4 integrações,7/7 regressões BE-049,49/49 Node e lint443. M4=3/9; próxima BE-051, sem antecipar código de outras specs.


**BE-051 concluída no escopo local:**4/9 M4. Gerador determinístico, k6 real, corrida de reservas, comparação3x e instrumentação LCP versionados;54/54 Node,2/2 seed,1/1 carga,1/1 corrida,1/1 navegador e lint471. Massa/carga de referência e LCP do produto permanecem pendentes de ambiente, sem conformidade declarada. Próxima BE-052, depois FE-035–038.


**BE-052 — implementação dos ensaios concluída:**5/9 M4 com código. Harness reutiliza cliente real/HTTP/WS, relatório seguro e roteiro TURN/rede/compatibilidade. Funcional1/1 (um par),56/56 Node e lint; diagnóstico3pares falhou, preservado sem alterar limites. RNF-010/011 não comprovados; três aceites de homologação continuam parciais. Próxima FE-035→036→037→038, uma por vez; objetivo M4 integral ativo.


**FE-035 verificada localmente:**6/9 M4 com código. Painel agregado em /gestao/indicadores, mês/fuso do servidor, filtros/denominadores/supressão, tabelas equivalentes e estados de erro/negação.31/31 Firefox (15 próprios+16 administração),lint253 e visual360/1440px. Restam FE-036/037/038; metas externas e falha de vídeo P-95 preservadas.


**FE-036 verificada localmente:**7/9 M4 com código. Relatórios/histórico próprio, ciência, prévia paginada e download com autorização atual;33/33 Firefox finais,23 cliente/fila e lint261. Complemento BE-049/P-97 commit6467def. Próxima FE-037, seguida de FE-038 e auditoria final, uma spec por vez. Falha de vídeo/metas externas permanecem registradas.


**FE-037 verificada localmente:**8/9 M4 com código. Auditoria somente metadados, filtros/cursor/flags, exportação justificada e autorização atual;30/30 Firefox finais,17 relatórios em rodada anterior,lint267. Próxima FE-038 e auditoria final da M4. P-95 e metas de homologação continuam pendentes/falhas, sem conformidade presumida.

**FE-038 verificada localmente10/12/2026:** as9 specs M4 possuem implementação/roteiro,8 com aceites locais fechados; BE-052 mantém3 aceites parciais. Quatro telas concluídas,77/77 Firefox conjuntos,3/3 privacidade,56/56 Node e lint274/484. P-100 commit e216846. Não há M5 no plano. Prosseguir apenas na investigação/validação dos critérios remanescentes BE-052/P-07/P-95, sem declarar qualidade/capacidade integralmente atendidas.


Complemento BE-051/P-106: usuário autorizou ensaio local até5GB e limpeza dos dados próprios (_work/34-local-5gb-goal.md). Runner/perfis implementados e testes de planos/limpeza aprovados; medição completa local em andamento. BE-052 só será retomada depois deste complemento, uma spec por vez. Resultados reduzidos não substituem relatórios oficiais nem homologação.


BE-051/P-106 concluída em 11/12/2026: quatro cenários reduzidos com 120 s de aquecimento/600 s estáveis e 50/150 identidades distintas. Sete latências falharam em todos os cenários; taxa de erro dentro da meta na base/massa 3×, acima dela no pico/carga 3×. Pico observado máximo 3.513.065.472 bytes, limite superior conservador 4.404.285.440 bytes, abaixo de 5 GB. Limpeza independente confirmou ausência de todos os dados/containers/processos próprios; k6 e 17 logs temporários removidos. Resultado `_work/39-local5gb-results.md`, prova `_work/40-local5gb-final-cleanup.json`. 60/60 Node e 2/2 integrações (um caso reexecutado 1/1) passaram. Nenhuma alteração de API/workload ou meta; aceite oficial BE-051 e BE-052 permanecem parciais.


**Complemento BE-019 —11/12/2026:** geração de disponibilidade reduz repetições de calendário/salas no mesmo snapshot e indexa ocupação por profissional/sala, sem cache entre requisições. 66/66 Node (nove disponibilidade), lint/formatter do escopo e código510 aprovados. Regressão73/74 inicial, único teste com JSON.stringify/BigInt corrigido e arquivo14/14 repetido;74 casos distintos aprovados em lotes. Benchmark do use case com respostas idênticas: mediana presencial267,34→33,46ms, remoto123,91→25,52ms. Não comprova p95 HTTP; próximo BE-051 mede o mesmo perfil até5GB com limpeza. Plano/evidências `_work/41-availability-optimization.md`,42–45.


**BE-051 — repetição base após BE-019 (11/12/2026):** mesmo fingerprint/política,50 identidades,120s+600s. Disponibilidade p95=1383,45ms (antes2655,75ms; redução observada47,91%), atingindo perf.availability_p95_ms somente neste cenário reduzido. Erro0%; seis operações ainda acima das metas, k6 exit99. Pico observado1,38GB/limite superior2,31GB, todos os temporários próprios/k6 removidos e ausência independente conferida. Comparação integral/hashes em `_work/50-api-after-availability-results.md`, registros46/47. Aceites oficiais BE-019/051 e BE-052 permanecem parciais; próxima ação é diagnóstico separado das latências restantes e LCP real, sem enfraquecer controles.


**BE-051 — diagnóstico CPU em11/12/2026:** carga diagnóstica interrompida por corrida do wrapper du, sem relatório HTTP final/aceite. Perfil exato API/thread0 preservado e analisado offline:172.561amostras,43,08% das ativas em frames próprios Prisma. Limpeza dos recursos próprios confirmada após concluir remoção do pai temporário; nenhum excesso5GB demonstrado. Estado/evidências52–55, resultado `_work/55-cpu-diagnostic-results.md`. Nenhuma alteração de produto/contrato ou aceite novo; P-107 solicita esclarecimento da unidade de abertura, mantendo critério atual até resposta.


**Complemento BE-002 —11/12/2026:** factory Prisma com errorFormat=minimal, preservando códigos/metadados de erro em benchmark real P2002/P2003/P2025. Consultas equivalentes; mediana5,25→5,06ms em microensaio, sem ganho HTTP/SLO comprovado.48 casos distintos de integração aprovados em lotes (42/48 inicial com falhas de preparação/fixture,8/8 afetados após correção),66/66 Node e lint518/escopo3 aprovados. Fixture auth isolado; dois containers/diretórios próprios removidos. Fontes/resultados `_work/56-prisma-error-format.md`,57–59. Sem mudança de esquema ou contrato; demais metas M4 continuam parciais.


**Complemento BE-005 —11/12/2026:** leitura de sessão/conta/grants em um SELECT parametrizado, sem cache ou mudança de política. Contagem4→1 (5→2 com touch), mediana sequencial5,420→2,181ms /4,939→2,162ms; respostas equivalentes, sem ganho HTTP/SLO presumido.125 casos distintos de integração aprovados em lotes,66/66 Node,lint520 e sete arquivos com formatter. Registros iniciais preservam falhas de teste (BigInt e escolha de evento de desconexão); não houve rodada única125/125. Cinco ambientes próprios (incluindo sondagem) removidos; teto conservador das verificações <0,90GB. Plano/resultados60–67 e `_work/61-principal-snapshot-plan.md`. Aceites M4/BE-051/052 permanecem parciais; próxima medição mantém workload e metas.


**BE-051 — repetição base após BE-002/BE-005 (11/12/2026):** revisão1073266, mesma massa/fingerprint/schema/política/fontes do workload,50 identidades e120s+600s. Erro0%; disponibilidade p95=1249,50ms atende esta base. Seis outras latências ainda falham: prontuário3358,10ms,pesado20244,90ms,busca2182ms,reserva1656ms,agenda1983ms,relatório5788ms. Busca piorou4,09%; não atribuir causalidade isolada dos ajustes. k6 exit99 preservado. Pico observado1,39GB/conservador2,31GB, overhead amostrado/margem ainda abaixo de5GB; banco, arquivos, k6 e processos próprios removidos com prova independente. Plano68,proveniência69–71 e resultado `_work/72-api-principal-results.md`. Sem novo código de produto; aceites oficiais BE-051/052 e LCP do produto permanecem parciais/pendentes.


**BE-051 — LCP real local (11/12/2026):** seis navegações autenticadas do prontuário médio/pesado, três de cada. Medianas 1156/1124 ms; Next16.3.6 development/Turbopack aquecido, Chromium156, viewport1365×768, CDP50Mbps/40ms, um usuário e contexto novo por amostra. Mesmos220 arquivos src/public e dependências; seis logins UI/TOTP auditados. Primeira tela real com histórico não vazio, sem alterar a medição HTTP integral/P-107. Não existe meta LCP definida; sem p95/SLO ou homologação. Limite conservador2.773.512.192bytes <5GB; banco, fonte/cache, ferramentas e estado privado removidos e ausência conferida. Apoio terminou por timeout depois das coletas, sem apagar esse resultado negativo do encerramento. Evidências73–83 em `_work/83-lcp-application-results.md`. Aceites oficiais BE-051/052, seis latências HTTP e qualidade/capacidade de vídeo continuam parciais.


**Complemento BE-032 — 11/12/2026:** projeção SQL da página com nomes de profissional/usuário e especialidade; cursor lê somente ID/tipo/data. Leituras SQL4→1 na primeira página e5→2 com cursor, resposta dos70 itens e erros de paciente/filtros iguais à classe anterior. Microensaio de médias por lote11,623→8,461ms /13,812→10,444ms, sem ganho HTTP/SLO presumido.156 integrações distintas aprovadas em lotes (155/156 inicial com uma asserção BigInt antiga; repetição dos três arquivos afetados38/38),66 Node e lint535/escopo7. Três containers/diretórios próprios removidos; teto conservador máximo897.028.096bytes. Plano/provas84–87 e resultado `_work/88-timeline-projection-results.md`. Contrato, autorização, locks e auditoria inalterados; próxima etapa mede o mesmo cenário BE-051, mantendo P-107/aceites oficiais parciais.


**BE-051 — repetição base após BE-032 (11/12/2026):** revisão3fe822f, mesma massa/fingerprint/política/workload,50 identidades e120s+600s. Erro0%; disponibilidade p95=1333,75ms ainda atende somente esta base, mas piorou6,74%. Prontuário médio3231,50ms/pesado19315,90ms, busca2125ms,reserva1634ms,agenda1900,75ms,relatório5571ms: seis metas falham, k6 exit99. Melhoras observadas sem inferir causalidade/estabilidade. Pico observado1.389.395.968bytes, teto conservador2.306.248.704; overhead amostrado mais margem resulta2.651.222.016bytes <5GB. Container/banco/diretórios/k6/processos próprios removidos com prova independente. Observador auxiliar de locks/vínculos explicitado, inclusive erro de sintaxe e limitação da comparação. Plano/provas89–92 e resultado `_work/93-api-timeline-results.md`. BE-051/052 oficiais e P-107 continuam parciais; LCP real local já documentado em83.


**Complemento BE-010/P-108 — 11/12/2026:** consulta de elegibilidade do convite usa porta estreita e lock775001 compartilhado, mantendo sessão/MFA/papéis/status/consentimento frescos. Escritas/reenvio seguem exclusivos e revalidam regras; sem mudança HTTP/schema/política.14 cenários iguais ao adapter766f754; nove testes novos de barreira PostgreSQL. Regressão final31/31 integrações,66/66 Node,lint542 e escopo7 aprovados. Microensaio sequencial18,285→16,853ms e lote8atores128,133→45,938ms; não é p95 HTTP. Duas tentativas anteriores preservam falhas do script/fixture, corrigidas; três ambientes próprios removidos com prova independente, teto máximo896.286.720bytes <5GB. Plano/provas95–97 e resultado `_work/98-invitation-status-results.md`. BE-051/052 oficiais continuam parciais, aguardando nova medição equivalente.


**BE-051 — base após BE-010/P-108 (11/12/2026):** revisão d7928a8, mesma massa, fingerprint, política e workload; 50 identidades, 120 s de aquecimento e 600 s estáveis. Erro 0%; disponibilidade p95 de 1117,20 ms e reserva de 1405 ms atendem apenas esta base reduzida. Busca de pacientes caiu 22,09% para 1655,65 ms, ainda acima da meta; prontuário médio piorou 2,21%. Cinco metas de latência falham, k6 exit99. Pico observado 1.396.588.544 bytes; teto conservador com overhead/margem de 2.654.269.440 bytes, abaixo de 5 GB. Dados, container, diretórios, k6 e processos próprios removidos com conferência independente. Plano/provas99–102 e resultado `_work/103-api-invitation-results.md`. Comparação explicita observador auxiliar só na baseline; sem causalidade isolada presumida. BE-051/052 oficiais e P-107 permanecem parciais.


**Complemento BE-030/P-109 — 11/12/2026:** seleção por prioridade potencial e expiração estável, com validação integral do primeiro candidato elegível; sem cache, mudança de política, corte de vínculos, query, lock ou auditoria. Use case/regra antiga a1636ec: 1.200 cenários equivalentes,708 autorizações/492 negações.165 integrações distintas aprovadas em lotes (164/165 inicial; asserção BigInt antiga corrigida e arquivo12/12),73/73 Node,lint549 e escopo6. Microensaio20 vínculos1,729→0,097ms;304 vínculos21,110→0,116ms, medianas de médias por lote, sem ganho HTTP/SLO presumido. Dois ambientes próprios removidos com prova independente; teto máximo instrumentado897.888.256bytes <5GB. Plano/provas105–107 e resultado `_work/108-care-basis-results.md`. BE-051/052 oficiais continuam parciais; próxima etapa mede a mesma base integral.


**BE-051 — base após BE-030/P-109 (11/12/2026):** revisão 4f65e8c, mesma massa/fingerprint/política/workload,50 identidades,120s+600s. Erro 0%; 5 metas de latência ainda falham; k6 exit99. Pico observado 1397346304bytes; teto conservador com overhead/margem 2654556160bytes <5GB. Dados/container/diretórios/k6/processos próprios removidos e ausência conferida independentemente. Plano/provas109–112 e resultado `_work/113-api-care-basis-results.md`. Comparação sem observador SQL auxiliar em ambas as execuções; não inferir causalidade isolada. BE-051/052 oficiais e P-107 permanecem parciais.


## Encerramento para apresentação local — 11/12/2026

Usuário definiu finalidade exclusiva de apresentação acadêmica local e pediu esclarecimento sobre a necessidade dos ensaios. As nove specs M4 têm código; sete fecham aceites locais, e BE-051/052 conservam resultados/aceites de referência parciais. Encerrar a sequência de medições/otimizações para esse uso, sem iniciar o candidato114. Funcionalidades da M4 entregues para demonstração; nenhuma meta original foi declarada aprovada por esta decisão. Último ensaio coletado e todos os recursos próprios removidos, teto conservador2,65GB. Estado final e evidências em `_work/115-local-demo-closeout.md`. Não retomar novos ensaios sem novo pedido.
