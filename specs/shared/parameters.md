# Parâmetros compartilhados

**Regra:** esta é a fonte única de chaves, defaults, dono, origem e estado. Specs e seus critérios de aceite citam a **chave**; testes usam default aprovado/provisório. `—` significa **sem valor decidido**: a spec dependente pode ser redigida, mas não declarada pronta para implementar. Valores mínimos legais do DRS não podem ser reduzidos por configuração.

## Identidade e privacidade

| Chave | Default | Origem | Dono / estado |
| --- | --- | --- | --- |
| `auth.password_min_length` | 10 | Q-15, RF-001/003 | Equipe técnica; decidido, configurável |
| `auth.password_common_list_enabled` | true | Q-15 | Equipe técnica; decidido |
| `auth.password_hash` | bcrypt | Q-15, RNF-013 | Equipe técnica; decidido |
| `auth.password_history_count` | 5 | RF-003, decisão P-05 | Usuário; aprovado, configurável |
| `patient.legal_adult_age_years` | 18 | RF-001, Q-05; Código Civil art. 5º | Jurídico/clínica; padrão legal de referência, exceções de representação/emancipação em P-01 |
| `auth.access_token_minutes` | 15 | Q-15 | Equipe técnica; decidido |
| `auth.refresh_token_days` | 7 | Q-15 | Equipe técnica; decidido, rotação obrigatória |
| `auth.internal_idle_minutes` | 30 | Q-15 | Clínica/segurança; decidido, desvio RNF-013 (15 min no DRS) |
| `auth.patient_idle_minutes` | 60 | Q-15 | Clínica/segurança; decidido |
| `auth.reset_link_minutes` | 30 | Q-15 | Equipe técnica; decidido, uso único |
| `auth.invite_link_hours` | 48 | Q-15 | Equipe técnica; decidido |
| `auth.email_verify_link_hours` | 48 | Q-15 | Equipe técnica; decidido |
| `auth.reset_requests_per_hour` | 3 | Q-15 | Equipe técnica; decidido |
| `auth.failed_login_limit` | 5 | RF-002, RNF-013 | Clínica/segurança; decidido |
| `auth.lock_minutes` | 15 | RF-002, decisão P-05 | Usuário; aprovado, configurável |
| `auth.mfa_method` | TOTP | RF-002, RNF-013, decisão P-05 | Usuário; aprovado |
| `privacy.clinical_retention_years` | 20 mínimo | RN-012, RNF-017 | Jurídico/DPO; mínimo obrigatório |
| `privacy.audit_retention_years` | 5 mínimo | RNF-015 | Jurídico/DPO; mínimo obrigatório |
| `privacy.min_identity_retention_years` | — | Q-09 | Jurídico/DPO; pendente P-01, sujeito à base legal |
| `privacy.consent_evidence_retention_years` | — | Q-09 | Jurídico/DPO; pendente P-01, sujeito à base legal |
| `privacy.fiscal_retention_years` | — | Q-09 | Jurídico/DPO; pendente P-01, sujeito à base legal |
| `privacy.subject_request_days` | 15 | RNF-016 | Jurídico/DPO; fonte DRS |

## Evolução clínica

| Chave | Default | Origem | Dono / estado |
| --- | --- | --- | --- |
| `clinical.evolution_required_fields` | `["complaint","conduct"]` | RF-017, resposta P-62 | Usuário aprovou para implementação; configurável por EVOLUTION_REQUIRED_FIELDS; responsável técnico valida antes de produção |

`privacy.clinical_retention_years` usa CLINICAL_RETENTION_YEARS, mínimo obrigatório RN-012; cada finalização registra âncora/prazo UTC sem permitir exclusão física do original. Prazo maior é permitido; redução não apaga evidências ou encurta eventos já gravados.

## Agenda e operação

Todos os defaults deste quadro foram autorizados como **provisórios e aguardando decisão** em Q-16; não são políticas finais da clínica.

| Chave | Default provisório | Origem | Quem decide / observação |
| --- | --- | --- | --- |
| `clinic.time_zone` | `America/Fortaleza` | RF-011, P-23 | Clínica; padrão técnico local, aguardando confirmação da localização |
| `schedule.max_window_days` | 93 | RF-006/011, P-23 | Equipe técnica; limite de janela, aguardando medição |
| `availability.max_window_days` | 31 | RF-006, P-24 | Equipe técnica; limite de consulta, aguardando medição |
| `availability.lookahead_days` | 30 | RF-006, P-24 | Equipe técnica; busca posterior verificada, aguardando medição |
| `reservation.transaction_timeout_ms` | 10000 | RF-008/BE-020 | Equipe técnica; timeout da unidade de trabalho, aguardando BE-051 |
| `reservation.transaction_max_wait_ms` | 5000 | RF-008/BE-020 | Equipe técnica; espera por conexão, aguardando BE-051 |
| `reservation.transaction_retry_attempts` | 3 | RF-008/BE-020, P-25 | Equipe técnica; deadlock/serialização, aguardando BE-051 |
| `waitlist.offer_ttl_minutes` | 30 | RF-012 | Clínica/gestor; oferta passa ao próximo |
| `waitlist.max_window_days` | 93 | RF-012, P-29 | Equipe técnica/clínica; limite técnico provisório, aguardando decisão |
| `waitlist.poll_seconds` | 5 | BE-024, RF-012 | Equipe técnica; frequência provisória de expiração/oferta, aguardando decisão |
| `waitlist.worker_batch_size` | 10 | BE-024, RF-012 | Equipe técnica; oportunidades por ciclo, aguardando medição |
| `reminder.schedule_hours_before` | `[24, 2]` | RF-013, RN-005 | Clínica/gestor; no máximo 2 envios; 2 h adição Q-16 |
| `appointment.late_tolerance_minutes` | 15 | RF-014 | Clínica/gestor |
| `appointment.noshow_after_minutes` | 30 | RF-015 | Clínica/gestor; confirmação manual V1 |
| `exam.pending_result_alert_days` | 7 | RF-020 | Clínica/responsável técnico |
| `emergency_access.duration_minutes` | 60 | RF-023 | Clínica/jurídico; justificativa/auditoria não configuráveis |
| `account.inactivity_review_days` | 90 | RF-029 | Admin/gestor; revisão, nunca exclusão automática |
| `report.sync_max_rows` | 5000 | RF-031 | Equipe técnica; excedente assíncrono |
| `report.sync_timeout_seconds` | 10 | RF-031 | Equipe técnica; timeout assíncrono |
| `report.aggregation_min_subjects` | — | RF-030, RNF-016 | Clínica/DPO; pendente P-14; sem valor, suprimir células pequenas e não exibir filtros que permitam reidentificação |
| `migration.cutoff_date` | — | Q-19 | Clínica/gestor; pendente P-07 |

## Arquivos, gravação e acesso clínico

| Chave | Default provisório | Origem | Dono / estado |
| --- | --- | --- | --- |
| `file.attachment_formats` | PDF, JPG, PNG | Q-17 | Equipe técnica; aguardando decisão |
| `file.result_formats` | PDF, JPG, PNG | Q-17 | Equipe técnica; aguardando decisão |
| `file.recording_formats` | WebM | Q-17 | Equipe técnica; aguardando decisão |
| `file.attachment_max_mb` | 10 | Q-17 | Equipe técnica; aguardando decisão |
| `file.result_max_mb` | 20 | Q-17 | Equipe técnica; aguardando decisão |
| `file.recording_max_mb` | 500 | Q-17 | Equipe técnica; aguardando decisão |
| `file.recording_max_minutes` | 60 | Q-17 | Equipe técnica; aguardando decisão |
| `file.max_per_record` | 10 | Q-17 | Equipe técnica; aguardando decisão |
| `file.signed_url_ttl_seconds` | 120 | Q-17 | Equipe técnica; aguardando decisão |
| `file.orphan_reconcile_minutes` | 60 | BE-011/033/041, evidência/histórico/resultado | Equipe técnica; padrão operacional provisório para limpar upload sem associação após interrupção |
| `recording.retention_days` | 30 | Q-11 | Jurídico/clínica; provisório |
| `recording.delete_after_revocation_days` | — | Q-11 | Jurídico/responsável técnico; pendente P-03 |
| `backup.revoked_content_rotation_days` | — | Q-11 | Jurídico/operações; pendente P-03 |
| `access.link_pre_hours` | 24 | Q-21 | Default provisório aprovado para implementação em24/11/2026; validação clínica pré-produção pendente P-06 |
| `access.link_post_days` | 30 | Q-21 | Default provisório aprovado para implementação em24/11/2026; validação clínica pré-produção pendente P-06 |
| `access.link_noshow_days` | 1 | Q-21 | Default provisório aprovado para implementação em24/11/2026; validação clínica pré-produção pendente P-06 |
| `access.shared_case_enabled` | true | Q-21 | Default provisório aprovado para implementação em24/11/2026; validação clínica pré-produção pendente P-06 |

Validar MIME/assinatura real do arquivo, não apenas extensão; nomes internos aleatórios e autorização/auditoria por download são regras invariantes, não parâmetros. DevMalwareScanner registra `skipped_dev` e é bloqueado em produção. Paciente não acessa gravação na V1 até decisão P-09.

## Desempenho e disponibilidade

Metas Q-22 são provisórias e medidas no cenário versionado de `performance-scenario.md`. Limites não substituídos de RNF-009–011 continuam vigentes.

| Chave | Default | Origem / estado |
| --- | --- | --- |
| `perf.chart_p95_ms` | 2000 | Q-22; provisório |
| `perf.heavy_chart_p95_ms` | 4000 | Q-22; provisório, exceção documentada RNF-009 |
| `perf.patient_search_p95_ms` | 1000 | Q-22; provisório |
| `perf.availability_p95_ms` | 1500 | Q-22; provisório, exceção documentada RNF-009 |
| `perf.booking_p95_ms` | 1500 | Q-22; provisório |
| `perf.error_rate_percent_max` | 1 | Q-22; provisório |
| `perf.base_concurrent_users` | 50 | Q-22; provisório |
| `perf.peak_concurrent_users` | 150 | Q-22; provisório |
| `perf.growth_multiplier` | 3 | Q-22, RNF-010; provisório |
| `perf.growth_degradation_percent_max` | 20 | RNF-010; fonte DRS |
| `perf.internal_concurrent_users_min` | 60 | RNF-010; fonte DRS |
| `perf.video_concurrent_sessions_min` | 40 | RNF-010; fonte DRS |
| `ops.availability_percent_min` | 99.7 | RNF-006; fonte DRS |
| `ops.slow_request_ms` | 2000 | BE-014/RNF-006; limiar técnico provisório para alerta, equipe de operação |
| `ops.readiness_timeout_ms` | 2000 | BE-014/RNF-024; limiar técnico provisório para sonda, equipe de operação |
| `ops.alerts_enabled` | true | BE-014/RNF-024; em produção deve permanecer ativo, equipe de operação |
| `ops.log_level` | info | BE-014/RNF-024; nível técnico configurável, equipe de operação |
| `ops.maintenance_max_hours_month` | 2 | RNF-006; máximo de manutenção por mês, fonte DRS |
| `ops.maintenance_notice_hours` | 48 | RNF-006; antecedência mínima de aviso, fonte DRS |
| `ops.rpo_minutes_max` | 15 | RNF-007; fonte DRS |
| `ops.rto_hours_max` | 4 | RNF-007; fonte DRS |
| `ops.wal_archive_timeout_seconds` | 300 | BE-015/RNF-007; padrão técnico provisório para ensaio, equipe de operação |
| `backup.file_cycle_minutes` | 10 | BE-015/RNF-007; padrão técnico provisório para agendador, equipe de operação |

`RNF-011` mantém vídeo 720p/30 fps a 1,5 Mbps, latência <300 ms e áudio prioritário; `RNF-025` mantém pré-teste com pelo menos 2 Mbps em cada sentido. A infraestrutura-alvo real e as metas definitivas precisam de confirmação P-07.

## Entrega de notificações (decisão técnica BE-006)

Defaults provisórios, aguardando decisão da equipe técnica; não bloqueiam a implementação local.

| Chave | Default | Origem | Dono / estado |
| --- | --- | --- | --- |
| `notification.retry_seconds` | 60 | BE-006, RF-013 | Equipe técnica; provisório |
| `notification.max_attempts` | 3 | BE-006, RF-013 | Equipe técnica; provisório |
| `notification.poll_seconds` | 5 | BE-006 | Equipe técnica; provisório |

A caixa local é idempotente por ID da notificação. Um adaptador externo futuro precisa aceitar a mesma chave; entrega exatamente uma vez não é presumida para provedores sem idempotência.

## Detalhes técnicos de identidade (BE-007)

| Chave | Default | Origem | Dono / estado |
| --- | --- | --- | --- |
| `auth.bcrypt_rounds` | 12 | Q-15, RNF-013 | Equipe técnica; provisório, configurável de 10 a 16 |

Senhas aceitas têm no máximo 72 bytes UTF-8, limite do bcrypt; excedentes são recusados, nunca truncados silenciosamente. Sem regra adicional de composição ou expiração periódica. Lista de senhas comuns vem do dicionário versionado `@zxcvbn-ts/language-common`, comparada sem distinguir maiúsculas. Esta escolha de biblioteca é técnica, sem alteração dos requisitos.

| Chave técnica BE-008 | Default | Origem | Dono / estado |
| --- | --- | --- | --- |
| `auth.mfa_challenge_minutes` | 5 | P-05, RF-002 | Equipe técnica; provisório |
| `auth.requests_per_minute` | 30 por origem | RNF-013, RF-002 | Equipe técnica; provisório |

TOTP: seis dígitos, SHA-1, período de 30 s e tolerância de um passo, parâmetros interoperáveis do adaptador; passo já usado não é aceito novamente. Recuperação de dispositivo MFA perdido não autoriza bypass; procedimento operacional futuro precisa de definição explícita.

## Planejamento de lembretes (BE-025)

| Chave | Default provisório | Origem | Dono / estado |
| --- | --- | --- | --- |
| `reminder.poll_seconds` | 5 | RF-013, BE-025 | Equipe técnica; aguardando decisão |
| `reminder.worker_batch_size` | 50 | RF-013, BE-025 | Equipe técnica; aguardando decisão |
| `clinic.onsite_address` | Endereço a confirmar com a recepção | RF-013, P-30 | Clínica/gestor; aguardando decisão antes da operação real |

`reminder.schedule_hours_before` usa `REMINDER_SCHEDULE_HOURS_BEFORE` (JSON de um ou dois números positivos distintos); demais chaves usam `REMINDER_POLL_SECONDS`, `REMINDER_WORKER_BATCH_SIZE` e `CLINIC_ONSITE_ADDRESS`. Instantes passados na criação da versão são registrados como `skipped`. Até dois eventos bem-sucedidos por consulta inteira, sem reiniciar a contagem ao remarcar; cada evento pode alcançar paciente e responsáveis elegíveis. Retry mantém a mesma chave e não cria novo evento. Mudança de configuração afeta novos planejamentos; não reescreve eventos históricos.

`appointment.late_tolerance_minutes` usa `APPOINTMENT_LATE_TOLERANCE_MINUTES` (inteiro não negativo, validado com Zod). O registro de chegada preserva a tolerância vigente; alterar configuração não muda `lateFlag` histórico. Default Q-16 continua aguardando decisão clínica. Check-in não marca no-show automaticamente.

`appointment.noshow_after_minutes` usa `APPOINTMENT_NOSHOW_AFTER_MINUTES`, default Q-16 provisório, inteiro não negativo. A contagem começa no início marcado (P-32). Limite de três ocorrências e janela de 12 meses são RN-006 do DRS, não parâmetros livres de punição; o instante exato de saída da janela respeita calendário/fuso registrado. Não há marcação automática nem suspensão fixa em dias.

## CSV demonstrativo (BE-028/P-33)

| Chave | Default provisório | Origem | Dono / estado |
| --- | --- | --- | --- |
| `import.max_file_mb` | 5 | Q-19, BE-028 | Equipe técnica/clínica; aguardando decisão |
| `import.max_rows` | 500 | Q-19, BE-028 | Equipe técnica/clínica; aguardando decisão |
| `import.preview_ttl_minutes` | 60 | Q-19, BE-028 | Equipe técnica; aguardando decisão |
| `import.transaction_timeout_ms` | 30000 | Q-19, BE-028 | Equipe técnica; aguardando medição |

Ambiente: `IMPORT_MAX_FILE_MB`, `IMPORT_MAX_ROWS`, `IMPORT_PREVIEW_TTL_MINUTES`, `IMPORT_TRANSACTION_TIMEOUT_MS`; Zod valida. `MIGRATION_CUTOFF_DATE` é opcional e mapeia `migration.cutoff_date`, ainda pendente para dados reais. TTL vencido impede confirmar uma prévia; não autoriza excluir evidência histórica nem define retenção jurídica. Ler relatório continua permitido ao dono. CSV de pacientes não possui data original do cadastro; estado de data desconhecida não é substituído pela data de nascimento.

### Verificação documental —BE-038/P-64

| Chave | Default provisório | Origem / quem decide | Status |
| --- | --- | --- | --- |
| `document.verify_requests_per_minute` | 30 | RNF-017/BE-038, equipe técnica | aguardando decisão; não bloqueia implementação |

Ambiente `DOCUMENT_VERIFY_REQUESTS_PER_MINUTE`, inteiro positivo. Rate limit por IP pseudonimizado, persistido no PostgreSQL. Código técnico público nunca dá acesso ao conteúdo clínico.

BE-040: `EXAM_PENDING_RESULT_ALERT_DAYS` mapeia `exam.pending_result_alert_days` (default já aprovado provisoriamente Q-16); inteiro positivo, dias decorridos UTC. A fila de pendência não faz envio clínico à recepção.

### Mapeamento operacional FE-040/P-79

`file.result_formats` → `FILE_RESULT_FORMATS`: CSV de MIME types; default `application/pdf,image/jpeg,image/png`, subconjunto não vazio validado por Zod. A API de contexto expõe os formatos efetivos e ManageFiles revalida após detectar o conteúdo. Não habilita tipos fora da V1. Decisor/status da tabela Arquivos permanecem inalterados; esta configuração técnica não resolve os limites definitivos P-09.
