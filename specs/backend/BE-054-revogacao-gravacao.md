# BE-054 - Revogação e expurgo de gravação

- **Software:** back
- **Milestone:** M3 Teleconsulta
- **Status:** implementada e verificada localmente
- **Depende de:** BE-053, BE-004
- **Requisitos cobertos:** RF-027, RN-011, RNF-014

## 1. Objetivo
Interromper o acesso à gravação imediatamente após revogação e executar exclusão de conteúdo/derivados com prova de metadados.

## 2. Escopo
- Inclui: evento revoke, bloqueio lógico, invalidação de links, RecordingDeletionJob, expurgo/retensão e exclusão em backup.
- NÃO inclui: apagar evolução assinada, conservar conteúdo em auditoria ou definir prazos jurídicos sem P-03.

## 3. Contexto necessário
Ler DRS §3.4.4, Q-11, `specs/shared/api-contracts.md#m3` (recordings/revoke), `specs/shared/data-model.md#m3`, `specs/shared/parameters.md` (recording.*, backup.revoked_content_rotation_days), `specs/backend/architecture.md` e P-03/P-04.

## 4. Detalhamento
P-85 concretiza o contrato/filas/ledgers e parâmetros aprovados para development/test. POST revoke valida titular adulto/GuardianLink ativo, inclusive após concluir consulta/sala, registra RecordingConsentEvent revoke e em uma transação marca Recording e derivados inacessíveis, invalida tokens e cria RecordingDeletionJob. Publicar evento para FE-034 parar MediaRecorder imediatamente; mesmo sem entrega do evento, servidor rejeita novos uploads pelo estado no commit. Exclusão física usa recording.delete_after_revocation_days depois de definido P-03; rotação de backup usa backup.revoked_content_rotation_days e lista de supressão ao restaurar. Retenção normal usa recording.retention_days. Job é idempotente/reexecutável e registra requestedAt/completedAt/deletedAt, mas auditoria conserva só existência, autoria, consentimento, revogação e data de exclusão. Evoluções escritas assinadas persistem. Sem prazos P-03, o bloqueio lógico é implementável, mas expurgo produtivo fica bloqueado.

## 5. Critérios de aceite
- [x] Dada revogação, quando confirmar transação, então mídia/derivados e links antigos ficam inacessíveis imediatamente.
- [x] Dado upload simultâneo à revogação, quando transações terminarem, então nenhum arquivo permanece acessível.
- [x] Dado job repetido, quando executar, então não recria conteúdo nem duplica exclusão.
- [x] Dada restauração de backup, quando aplicar lista de supressão, então conteúdo revogado não reaparece.
- [x] Dada evolução assinada, quando revogar gravação, então evolução permanece sem alteração.

## 6. Testes esperados
Corrida upload/revogação, 410/link invalidado, idempotência, derivados, restauração sem conteúdo, retenção e auditoria de metadados; lint.

## 7. Definition of Done
- [x] Expurgo físico habilitado apenas development/test com defaults aprovados pelo usuário; staging/produção bloqueados por P-03; testes/lint passam, sem `tsc`.
- [x] Nenhum áudio/transcrição entra em AuditEvent.

## 8. Suposições e pontos em aberto
P-03 tem defaults7/30 aprovados somente development/test (06/12/2026); validação jurídica/técnica de produção permanece. P-04 mantém RNF-014 parcial. P-85 detalha decisão técnica; `ops/backup/README.md` descreve ledgers/restore/rotação e limites P-07. Captura/parada de MediaRecorder é FE-034; BE entrega evento WS e bloqueio real de upload/download. Não há transcrição/resumo implementados; derivados auxiliares ligados explicitamente entram no expurgo.

**Evidência local (06/12/2026):**12/12 integrações próprias finais; lote ampliado69/70 (falha exclusiva de import no teste novo, corrigido e repetido nas12/12; sem alegação de rodada única70/70),2/2 regressões de arquivos,43/43 Node (backup/órfãos/ambiente incluídos),lint408 e diff--check. Fixture/DB/backup somente temporários descartáveis. Revogação tardia/representação, corrida de stream,410 de link antigo, idempotência, falha de réplica503 e reparo, lease/retry, derivados, snapshot antigo/rotação/preservação clínica e supressão diante de DB antigo exercitados. Logs/checkpoint em `../_work/18-m3-implementation-progress.md`.
