# BE-053 - Recebimento e guarda de gravação auxiliar

- **Software:** back
- **Milestone:** M3 Teleconsulta
- **Status:** implementada e verificada localmente
- **Depende de:** BE-047, BE-013
- **Requisitos cobertos:** RF-027, RN-011, RNF-014

## 1. Objetivo
Receber gravação WebM capturada pelo cliente e guardá-la como material auxiliar cifrado com acesso restrito e retenção própria.

## 2. Escopo
- Inclui: RecordingStorage local via FileStorage, upload/validação, metadados e leitura do profissional que atendeu.
- NÃO inclui: captura MediaRecorder (FE-034), revogação/expurgo (BE-054), transcrição ou anexação automática ao prontuário.

## 3. Contexto necessário
Ler DRS §3.4.4, Q-11/Q-12/Q-17, `specs/shared/api-contracts.md#m3` (recordings), `specs/shared/data-model.md#m3`, `specs/shared/parameters.md` (recording.retention_days, file.recording_*) e `specs/backend/architecture.md`.

## 4. Detalhamento
POST recordings aceita somente profissional da consulta e RecordingConsentEvent grant vigente, revalidado no commit; rejeita upload iniciado antes do aceite ou após revogação. Validar WebM pelo conteúdo real, hash SHA-256, duração/tamanho por chaves file.recording_max_minutes/file.recording_max_mb; FileStorage categoria gravação cifra em repouso. Recording guarda autor, sessionId, startedAt/stoppedAt e retentionUntil por recording.retention_days. GET retorna metadados/link autenticado apenas ao profissional que atendeu com consentimento ainda ativo; paciente não tem acesso V1 até P-09. Não transcrever/processar mídia no servidor nem vincular à ClinicalEvolution. Auditoria registra acesso e metadados, nunca conteúdo.

## 5. Critérios de aceite
- [x] Dado aceite específico ausente, quando enviar WebM, então 403 e nenhum objeto persiste.
- [x] Dado arquivo acima de file.recording_max_mb ou duração acima de file.recording_max_minutes, quando enviar, então 422.
- [x] Dada extensão WebM falsificada, quando enviar, então 422 após validação por conteúdo.
- [x] Dado profissional diferente do que atendeu, quando consultar/download, então 403/404.
- [x] Dado arquivo válido, quando guardar, então retentionUntil segue recording.retention_days e download é auditado.

## 6. Testes esperados
Autorização, consentimento no commit, MIME real, hash, tamanho/duração, retenção, isolamento de acesso e auditoria; lint.

## 7. Definition of Done
- [x] Migração e portas/adaptadores corretos; testes/lint passam, sem `tsc`.
- [x] Gravação não integra prontuário e MediaRecorder não roda no servidor.

## 8. Suposições e pontos em aberto
Retenção definitiva P-03; acesso do paciente P-09; RNF-014 continua parcial P-04.

## Evidência local — 06/12/2026

7/7 HTTP próprias e58/58 lote final (M3, auth/acesso e prontuário),38/38 Node (inclui3 do inspector),lint398/diff--check. WebM sintético real VP8/Opus de1s; parser ts-ebml3.0.2 em stream verifica estrutura/timecodes/hash/duração e limites, sem decode/transcode/temporário em claro. Fixtures usam limites menores configurados com Zod para testar excesso sem alocar500MiB. Migração202612060049/Recording com âncora grant/autor/arquivo imutáveis aplicada somente em bases descartáveis.

Consentimento real, papel/IDOR, antes do aceite, futuro/duração/hash, MIME/extensão/tamanho/quantidade, cifragem, prazo e download auditado, corrida upload/revogação, fechamento normal e conclusão clínica com vídeo ativo exercitados. Deadlock detectado/corrigido: autenticação em transação de teleconsulta é snapshot somente de leitura; renovação de atividade WS ocorre fora do lock de consulta, validada novamente no commit. Compartilhamento clínico também usa principal sem escrita nessa transação; comportamento padrão M0/M1/M2 preservado.

BE-047 agora tem gate real verificado. Retenção bloqueia leitura por estado/prazo; o job físico, revogação específica por API e supressão de restauração são BE-054, ainda pendente. Front/MediaRecorder FE-034 pendente. Fonte P-84 e ledger `_work/18-m3-implementation-progress.md`.

Verificação adicional de compatibilidade MediaRecorder: Segment de tamanho desconhecido/sem Duration aceito por timecodes;39/39 Node finais (4 do inspector),lint398. O fixture de teste usa APIs públicas e buffers exatos; não altera a evidência58/58 de integração nem declara captura frontend.


**Verificação integrada09/12/2026:** o checkpoint anterior de BE-054/FE-034 pendentes é histórico. Ambas concluídas localmente. Inspector reconhece Timestamp/Scale atuais e aliases sem relaxar limites; fixture Firefox nativo multicluster passa upload HTTP real, cifragem e download exclusivo do autor após fim normal.71/71 integrações M3,45/45 Node e lint410 aprovados. Captura nativa Chromium/Firefox no cliente e fallback WebKit sem MediaRecorder documentados na auditoria `../_work/19-m3-completion-audit.md`. RNF-014/P-03 e homologação real preservados.
