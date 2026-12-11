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
| `report.aggregation_min_subjects` | 5 somente dev/test | RF-030, RNF-016 | Usuário aprovou09/12/2026; configurável; Clínica/DPO validam produção P-14; aguardando decisão final |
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
| `recording.delete_after_revocation_days` | 7 em development/test | Q-11, decisão06/12/2026 | Usuário aprovou default técnico; jurídico/responsável técnico valida produção P-03 |
| `backup.revoked_content_rotation_days` | 30 em development/test | Q-11, decisão06/12/2026 | Usuário aprovou default técnico; jurídico/operações valida produção P-03 |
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


## Teleconsulta — BE-045/P-81

Defaults técnicos provisórios de desenvolvimento, configuráveis e aguardando medição/validação da clínica; P-10 permite a implementação. Limites derivados do DRS são preservados. As chaves são o contrato de política, exposto no pré-teste para o front.

| Chave | Default | Origem / dono / estado |
| --- | --- | --- |
| `video.enabled` | true em development/test; false em staging/production | RF-025/P-10; equipe técnica, ativação explícita com rede configurada em ambiente implantado |
| `video.ticket_ttl_seconds` | 60 | RN-010/P-81; equipe técnica, provisório |
| `video.session_ttl_minutes` | 120 | RF-025/P-81; clínica/técnica, provisório |
| `video.pretest_max_age_seconds` | 600 | RNF-025/P-81; equipe técnica, provisório |
| `video.min_upload_mbps` | 2, mínimo2 | RNF-025; fonte DRS |
| `video.min_download_mbps` | 2, mínimo2 | RNF-025; fonte DRS |
| `video.reconnect_seconds` | 60, mínimo60 | RNF-008; fonte DRS |
| `video.heartbeat_seconds` | 10 | RF-025/P-81; equipe técnica, provisório |
| `video.revalidate_interval_ms` | 1000 | RN-010/P-81; equipe técnica, provisório, sem SLA produtivo presumido |
| `video.signal_max_bytes` | 65536 | RNF-014/P-81; equipe técnica, provisório |
| `video.signal_messages_per_second` | 30 | RNF-014/P-81; equipe técnica, provisório |
| `video.signal_max_buffered_bytes` | 262144 | RNF-014/P-81; equipe técnica, provisório |
| `video.probe_bytes` | 1048576 | RNF-025/P-10; equipe técnica, provisório; conteúdo sintético, sem mídia |
| `video.probe_requests_per_minute` | 12 | RNF-025/P-81; equipe técnica, provisório |
| `video.turn_credential_ttl_seconds` | 7200 | P-10/P-81; equipe técnica, provisório; cobre o prazo máximo da sessão |
| `video.ice_urls` | [] em development/test | P-10; operação fornece STUN/TURN próprios; configuração obrigatória ao ativar vídeo em ambiente implantado |

Ambiente: `VIDEO_ENABLED`, `VIDEO_TICKET_TTL_SECONDS`, `VIDEO_SESSION_TTL_MINUTES`, `VIDEO_PRETEST_MAX_AGE_SECONDS`, `VIDEO_MIN_UPLOAD_MBPS`, `VIDEO_MIN_DOWNLOAD_MBPS`, `VIDEO_RECONNECT_SECONDS`, `VIDEO_HEARTBEAT_SECONDS`, `VIDEO_REVALIDATE_INTERVAL_MS`, `VIDEO_SIGNAL_MAX_BYTES`, `VIDEO_SIGNAL_MESSAGES_PER_SECOND`, `VIDEO_SIGNAL_MAX_BUFFERED_BYTES`, `VIDEO_PROBE_BYTES`, `VIDEO_PROBE_REQUESTS_PER_MINUTE`, `VIDEO_TURN_CREDENTIAL_TTL_SECONDS`, `VIDEO_ICE_URLS` (JSON de URLs stun/stuns/turn/turns). `VIDEO_TURN_SECRET` é segredo de pelo menos32bytes, compartilhado apenas entre API/coturn e nunca enviado ao front. Zod valida a política e as relações entre TTLs. TURN com credenciais temporárias evita credenciais estáticas no navegador; validação jurídica e metas reais continuam P-03/P-04/P-07.

## Gravação auxiliar — limites técnicos BE-053/P-84

Todos configuráveis, aguardando decisão da equipe técnica/clínica; defaults de desenvolvimento, sem mudar P-03/P-09. Critérios/testes usam as chaves. `recording.retention_days`/`file.recording_max_mb`/`file.recording_max_minutes` continuam nas seções anteriores.

| Chave | Default provisório | Origem / responsável |
| --- | --- | --- |
| `recording.container_max_buffer_mb` | 8 MiB | RF-027/RNF-014; equipe técnica; limitar elemento EBML incompleto em memória |
| `recording.container_max_elements` | 2000000 | RF-027/RNF-014; equipe técnica; limite de trabalho do parser |
| `recording.container_max_depth` | 32 | RF-027/RNF-014; equipe técnica; limite de aninhamento EBML |
| `recording.duration_tolerance_seconds` | 2 s | RF-027; equipe técnica; tolerância entre timestamps declarados e duração inferida do container, sem ampliar file.recording_max_minutes |
| `recording.upload_grace_minutes` | 10 min | RF-027/Q-12; clínica/técnica; envio após fechamento normal da sala, mantendo aceite e autorização atuais |

Ambiente Zod: `RECORDING_RETENTION_DAYS`, `RECORDING_CONTAINER_MAX_BUFFER_MB`, `RECORDING_CONTAINER_MAX_ELEMENTS`, `RECORDING_CONTAINER_MAX_DEPTH`, `RECORDING_DURATION_TOLERANCE_SECONDS`, `RECORDING_UPLOAD_GRACE_MINUTES`. A duração real é inspecionada nos metadados/timecodes do container; nenhuma decodificação/transcodificação de áudio/vídeo no servidor. Sem arquivo completo em memória ou temporário em claro.

## Expurgo auxiliar BE-054/P-85

| Chave | Default dev/test | Origem/decisor | Ambiente |
|---|---|---|---|
| recording.delete_after_revocation_days | 7 | Q-11/P-03, usuário; jurídico valida produção | RECORDING_DELETE_AFTER_REVOCATION_DAYS |
| backup.revoked_content_rotation_days | 30 | Q-11/P-03, usuário; operações/jurídico | BACKUP_REVOKED_CONTENT_ROTATION_DAYS |
| recording.purge_enabled | true dev/test; false staging/produção | P-03/P-85, portão técnico | RECORDING_PURGE_ENABLED |
| recording.purge_poll_seconds | 30 | BE-054, equipe técnica | RECORDING_PURGE_POLL_SECONDS |
| recording.purge_lease_seconds | 300 | BE-054, equipe técnica | RECORDING_PURGE_LEASE_SECONDS |
| recording.purge_retry_seconds | 60 | BE-054, equipe técnica | RECORDING_PURGE_RETRY_SECONDS |
| recording.suppression_path | diretório irmão `<FILE_STORAGE_PATH>.suppression` dev/test | P-85, operações | RECORDING_SUPPRESSION_PATH |

Prazos aprovados somente para desenvolvimento/testes; P-03 bloqueia habilitar expurgo em ambiente implantado. Chave BACKUP_FILE_KEY base64 de32bytes, distinta de FILE_ENCRYPTION_KEY; fallback HKDF somente dev/test. BACKUP_FILE_REPO_PATH recebe réplica e rotação; default dev/test `<FILE_STORAGE_PATH>.recording-backups`. Diretórios de supressão/backup não podem conter/estar dentro de FileStorage nem um dentro do outro. Dev/test não equivalem a réplica independente homologada P-07.

### Captura no navegador — P-90/FE-034

| Chave | Padrão provisório | Origem / responsável / status | Ambiente |
| --- | --- | --- | --- |
| recording.capture_lease_heartbeats | 2 | RF-027/RN-011; equipe técnica; aguardando decisão | RECORDING_CAPTURE_LEASE_HEARTBEATS |

Lease = chave acima × video.heartbeat_seconds, limitado pela expiração da sala. Sem renovação válida, parar/descartar; não retomar automaticamente. Demais limites do cliente reutilizam chaves existentes.


## Indicadores BE-048/P-91

| Chave | Default provisório | Origem / decisão | Ambiente |
| --- | --- | --- | --- |
| `report.aggregation_min_subjects` | 5 | RF-030/RNF-016; usuário aprovou dev/test09/12/2026; clínica/DPO validam definitivo P-14 | REPORT_AGGREGATION_MIN_SUBJECTS, inteiro2–100000 |
| `report.max_window_days` | 366 | RF-030; equipe técnica, limite técnico provisório; aguardando medição/decisão | REPORT_MAX_WINDOW_DAYS, inteiro1–366 |
| `management.indicators_enabled` | true em dev/test; false em staging/production | RF-030/RNF-016/P-14; portão produtivo até validação, não é aprovação por variável | MANAGEMENT_INDICATORS_ENABLED; true em ambiente implantado é configuração recusada |


## Relatórios BE-049/P-92

Padrões técnicos dev/test provisórios, aguardando decisão final P-14/equipe técnica; manter chaves nas specs/aceites.

| Chave | Default | Origem / decisão | Ambiente |
| --- | --- | --- | --- |
| `report.sync_max_rows` | 5000 | RF-031/Q-16 | REPORT_SYNC_MAX_ROWS, inteiro1–100000 |
| `report.sync_timeout_seconds` | 10 | RF-031/Q-16 | REPORT_SYNC_TIMEOUT_SECONDS, inteiro1–120 |
| `report.preview_max_rows` | 20 | RF-031/P-92; equipe técnica | REPORT_PREVIEW_MAX_ROWS, inteiro1–100 |
| `report.file_max_mb` | 50 | RF-031/P-92; equipe técnica | REPORT_FILE_MAX_MB, inteiro1–1024 |
| `report.file_retention_hours` | 24 | RF-031/P-14; Clínica/DPO validam retenção temporária | REPORT_FILE_RETENTION_HOURS, inteiro1–720 |
| `report.worker_poll_seconds` | 5 | RF-031/P-92; equipe técnica | REPORT_WORKER_POLL_SECONDS, inteiro1–3600 |
| `report.worker_lease_seconds` | 180 | RF-031/P-92; equipe técnica | REPORT_WORKER_LEASE_SECONDS, inteiro10–3600 |
| `report.generation_timeout_seconds` | 120 | RF-031/P-92; equipe técnica | REPORT_GENERATION_TIMEOUT_SECONDS, inteiro1–1800; menor que lease |
| `report.retry_seconds` | 30 | RF-031/P-92; equipe técnica | REPORT_RETRY_SECONDS, inteiro1–3600 |
| `report.max_attempts` | 3 | RF-031/P-92; equipe técnica | REPORT_MAX_ATTEMPTS, inteiro1–10 |
| `report.fetch_batch_rows` | 200 | RF-031/P-92; equipe técnica | REPORT_FETCH_BATCH_ROWS, inteiro1–1000 |
| `management.reports_enabled` | true dev/test; false staging/production | RF-031/P-14 | MANAGEMENT_REPORTS_ENABLED; habilitação implantada recusada |

| `report.connection_limit` | 2 | RF-031/P-92; limite técnico do pool de cursores | REPORT_CONNECTION_LIMIT, inteiro1–10 |
| `report.file_storage_path` | `${file.storage_path}.reports` | RF-031/P-92; temporários segregados dos anexos/backup clínico | REPORT_FILE_STORAGE_PATH opcional; diretórios não se sobrepõem |

## Auditoria BE-050/P-93

| Chave | Default técnico provisório | Origem/decisor | Ambiente |
| --- | --- | --- | --- |
| audit.page_size | 50 | RF-032; equipe técnica, ajustável | AUDIT_PAGE_SIZE inteiro1–100 |
| audit.cursor_ttl_minutes | 30 | RF-032; equipe técnica, ajustável | AUDIT_CURSOR_TTL_MINUTES inteiro1–1440 |

Exportação reutiliza report.worker_*, report.file_*, report.fetch_batch_rows e file.signed_url_ttl_seconds. Janela de pesquisa reutiliza report.max_window_days. Produção: role runtime não pode ser owner/superuser nem receber UPDATE/DELETE/TRUNCATE em AuditEvent; migration/backup têm papéis separados e não são a credencial da aplicação.

## Execução dos ensaios BE-051/P-94

| Chave | Default | Origem/decisor | Ambiente |
| --- | --- | --- | --- |
| perf.read_p95_ms | 1000 | RNF-009, leituras sem exceção Q-22 | PERF_READ_P95_MS |
| perf.write_p95_ms | 2000 | RNF-009, escritas sem exceção Q-22 | PERF_WRITE_P95_MS |
| perf.warmup_seconds | 120 | Q-22, cenário oficial | PERF_WARMUP_SECONDS |
| perf.steady_seconds | 600 | Q-22, cenário oficial | PERF_STEADY_SECONDS |

Metas perf.* anteriores são implementadas por ambiente PERF_<CHAVE_EM_MAIÚSCULAS>, validadas por Zod no harness; configuração e valores usados constam do relatório. Modificar os padrões ou usar smoke não constitui aprovação clínica/operacional do ensaio. Abertura de prontuário no ensaio deve declarar exatamente quais páginas/requests compõem a operação, sem confundir tempo de rota com abertura completa. Conteúdo clínico fictício e autorização/auditoria reais são preservados.

| Chave | Default técnico provisório | Origem/decisor | Ambiente |
| --- | --- | --- | --- |
| perf.browser_settle_ms | 1500 | BE-051/P-94; equipe técnica, janela após conteúdo pronto, não meta clínica | PERF_BROWSER_SETTLE_MS, inteiro500–10000 |
| perf.network_mbps | 50 | Q-22; perfil emulado no navegador, confirmação P-07 | PERF_NETWORK_MBPS |
| perf.network_latency_ms | 40 | Q-22; perfil emulado no navegador, confirmação P-07 | PERF_NETWORK_LATENCY_MS |
| perf.smoke_seconds | 5 | BE-051/P-94; equipe técnica, diagnóstico sem conformidade | PERF_SMOKE_SECONDS, inteiro3–60 |

Medição LCP usa PlaywrightCLI0.1.25 com sessão isolada e web-vitals6.2.3, nunca conta da sessão pessoal do navegador. Estado de autenticação de fixture é entrada privada para medir tela real; sem ele, só escopo instrumentation, explicitamente sem evidência de tela do produto. CDP modela50Mbps/40ms por padrão; isso não prova equivalência de região/infraestrutura. Critérios de desempenho e gravações de mídia continuam distintos.


## Ensaios de vídeo BE-052/P-95

| Chave | Default | Origem/decisor | Ambiente |
| --- | --- | --- | --- |
| perf.video_width_min | 1280 | RNF-011, fonte DRS | PERF_VIDEO_WIDTH_MIN |
| perf.video_height_min | 720 | RNF-011, fonte DRS | PERF_VIDEO_HEIGHT_MIN |
| perf.video_fps_min | 30 | RNF-011, fonte DRS | PERF_VIDEO_FPS_MIN |
| perf.video_bandwidth_mbps | 1.5 | RNF-011, perfil de rede externa; não CDP/HTTP | PERF_VIDEO_BANDWIDTH_MBPS |
| perf.video_e2e_latency_ms_max | 300, exclusivo | RNF-011, fonte DRS | PERF_VIDEO_E2E_LATENCY_MS_MAX |
| perf.video_sample_interval_ms | 1000 | equipe técnica, provisório aguardando decisão | PERF_VIDEO_SAMPLE_INTERVAL_MS |
| perf.video_connect_timeout_seconds | 30 | equipe técnica, provisório aguardando decisão | PERF_VIDEO_CONNECT_TIMEOUT_SECONDS |

Capacidade usa perf.video_concurrent_sessions_min, aquecimento perf.warmup_seconds e observação perf.steady_seconds; smoke usa perf.smoke_seconds. Perfil de rede externa/banda deve constar como não verificado se não aplicado à mídia. RTT de ICE não é latência de câmera até tela.


## Relatórios — complemento P-97 e interface FE-036

| Chave | Default provisório | Origem/decisor | Ambiente |
| --- | --- | --- | --- |
| report.history_page_size | 20 | RF-031/FE-036, equipe técnica; aguardando decisão | REPORT_HISTORY_PAGE_SIZE inteiro1–100 |
| report.client_poll_seconds | 5 | RF-031/FE-036, equipe técnica; aguardando decisão | NEXT_PUBLIC_REPORT_POLL_SECONDS inteiro1–60 |
| report.preview_page_rows | 10 | RF-031/FE-036, equipe técnica; aguardando decisão | NEXT_PUBLIC_REPORT_PREVIEW_PAGE_ROWS inteiro1–100 |

Paginação local da prévia não aumenta report.preview_max_rows do servidor. Polling é sequencial e para em estado terminal, negação/desmontagem; não decide sync/async nem renova sessão automaticamente fora do cliente HTTP existente.

## Adaptação de vídeo — FE-032/P-104

Defaults técnicos de desenvolvimento/testes, aguardando decisão após ensaio de rede real. Nenhum altera o mínimo da sonda RNF-025 nem as metas RNF-011. Estimativa de congestionamento não equivale à capacidade física. Configuração pública do frontend validada com Zod; NEXT_PUBLIC_ é incorporada ao bundle e exige nova compilação/distribuição para mudar em ambiente implantado.

| Chave | Default provisório | Ambiente | Origem | Quem decide | Status |
| --- | --- | --- | --- | --- | --- |
| `video.audio_pause_kbps` | 256 kbps (decimal) | NEXT_PUBLIC_VIDEO_AUDIO_PAUSE_KBPS | RNF-011/P-104 | Equipe técnica/clínica | aguardando decisão |
| `video.audio_resume_kbps` | 512 kbps (decimal), maior que pause | NEXT_PUBLIC_VIDEO_AUDIO_RESUME_KBPS | RNF-011/P-104 | Equipe técnica/clínica | aguardando decisão |
| `video.audio_retry_seconds` | 15 s; verificado no heartbeat seguinte | NEXT_PUBLIC_VIDEO_AUDIO_RETRY_SECONDS | RNF-011/P-104 | Equipe técnica/clínica | aguardando decisão |

Entrar em áudio abaixo de pause; enquanto em áudio, retomar ao alcançar resume ou tentar vídeo após retry, sem religar câmera desligada manualmente. A tentativa não promete qualidade/restauração: nova estimativa baixa volta a priorizar áudio. Sem getStats válido, preservar estado/áudio; não fabricar métrica. Testes/aceites referenciam estas chaves.


## Validação local reduzida BE-051/P-106

| Chave | Padrão | Origem/decisor | Aplicação |
| --- | --- | --- | --- |
| perf.local_storage_budget_bytes | 5000000000 | Usuário10/12/2026; teto autorizado | Total do ensaio: arquivos, banco e temporários; não pode aumentar neste runner |
| perf.local_postgres_storage_bytes | 1073741824 | Equipe técnica/P-106 | Limite tmpfs do PostgreSQL descartável; laboratório explicitamente identificado |
| perf.local_artifact_margin_bytes | 268435456 | Equipe técnica/P-106 | Margem de interrupção antes do teto; inclui logs/intermediários |
| perf.local_base_patients | 250 | Equipe técnica/P-106 | local-5gb-base; local-5gb-data-3x multiplica por perf.growth_multiplier |

Essas chaves descrevem perfil local autorizado, não metas clínicas ou nova infraestrutura de produção. Aquecimento/carga/usuários e latências usam as chaves perf.* existentes; relatórios registram desvios explícitos quando o operador configurar um diagnóstico mais curto. Validação de ambiente continua Zod; perfis oficiais não são alterados.


Complemento P-106 de medição: `perf.local_postgres_shm_bytes` =67108864 bytes para `/dev/shm` do PostgreSQL, explícito no Docker, além de PGDATA/tmp/socket já limitados. O cálculo conservador usa1157693440 bytes para os quatro filesystems graváveis do banco. Falha de observação não é excesso de orçamento; ausência de telemetria é registrada, sem zero fictício. O orçamento reserva a capacidade kernel dos mounts; falha persistente ao medir os arquivos do host continua interrompendo o ensaio.
