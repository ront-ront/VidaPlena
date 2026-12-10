# Modelo de dados compartilhado

**Fonte:** DRS §§2–4, decisões em `04-open-questions.md` e contratos técnicos propostos aqui. O schema Prisma será criado do zero (Q-23). Nomes em inglês abaixo são **decisões técnicas propostas** para a implementação; regras e relações vêm dos IDs citados. Este documento é a fonte única para BE/FE; migrations concretas aparecem nas specs BE correspondentes.

## Convenções de integridade

- IDs opacos UUID, datas/hora em UTC no armazenamento e apresentação pt-BR/fuso da clínica no front. CPF normalizado e único por paciente; e-mail normalizado/único por conta ativa ou inativa, com política de reuso pendente de decisão. Não inserir dados clínicos em logs, tokens ou notificações.
- `createdAt`, `updatedAt` quando aplicável; registros clínicos finalizados, consentimentos, auditoria, documentos emitidos e agendamentos cancelados não são apagados fisicamente. Soft delete/status para contas, profissionais, salas e especialidades com histórico.
- Chaves estrangeiras e constraints no PostgreSQL; operações compostas (cadastro + consentimento; reservar profissional + sala; mutação + auditoria) em transação. Indexar identificadores e filtros de leitura usados nas metas RNF-009/010.
- Campos sensíveis e arquivos cifrados em repouso conforme RNF-014. A estratégia de chaves é detalhada em `backend/architecture.md`; segredo nunca no banco junto do dado cifrado.

## M0 — identidade, consentimento, auditoria e infraestrutura

| Entidade | Campos mínimos | Relações e invariantes | Origem |
| --- | --- | --- | --- |
| `User` | id, email, phone, passwordHash, status (`invited/active/locked/inactive`), emailVerifiedAt, failedLoginCount, lockUntil, credentialVersion, createdAt | E-mail único normalizado; inativação não exclui; senha só hash; paciente/responsável pode não ter `PatientProfile`. | RF-001–003/029, Q-05/Q-15 |
| `Role`, `Permission`, `UserRoleAssignment`, `UserPermissionGrant` | códigos únicos, userId, roleId/permissionId, grantedBy, grantedAt, revokedAt | Cinco papéis; `privacy.dpo` é concessão direta só a admin/gestor; última conta admin protegida; grants auditados. | RF-029, RNF-012, Q-20 |
| `PatientProfile` | id, userId opcional, fullName, birthDate, cpf, phone, email, status, createdAt | CPF único; cadastro assistido pode não ter login; paciente menor pode estar ligado só a responsável. Campos legais corrigidos por fluxo auditado. | RF-001/005, Q-05 |
| `GuardianLink` | id, guardianUserId, patientId, relationship, startedAt, endedAt, status, evidenceFileId opcional | Um responsável pode ter vários dependentes; acesso só para vínculo ativo. Parentesco e evidência vinculados ao consentimento quando presencial. | Q-05, RF-001/004 |
| `Invitation`, `OneTimeToken` | id, userId, purpose, tokenHash, issuedAt, expiresAt, consumedAt, attemptCount | Token em claro nunca persistido; uso único; convite/verificação/recuperação com validades de `parameters.md`. | RF-001–003/029, Q-15 |
| `Session`, `PasswordHistory` | id, userId, refreshTokenHash, issuedAt, lastActivityAt, expiresAt, revokedAt; hash anterior | Refresh rotativo; logout, recuperação, bloqueio e revogação encerram sessões relevantes; política de histórico depende de parâmetro pendente. | RF-002/003, RNF-013 |
| `ConsentDocumentVersion` | id, kind (`data/teleconsult/recording`), version, bodyReference, effectiveAt, publishedBy, publishedAt | Versão publicada não é sobrescrita; conteúdo exibido corresponde ao que foi aceito. M0 implementa tipo `data`; demais vêm M3. | RF-004/024/027 |
| `ConsentEvent` | id, patientId, documentVersionId, action (`accept/refuse/revoke`), actorUserId, source (`portal/onsite`), occurredAt, guardianLinkId opcional, consentingPersonName, consentingRelationship opcional, signedFileId opcional | Histórico append-only; snapshot do nome/parentesco de quem consentiu, ator que registrou, data, versão e origem; `signedFileId` é obrigatório no aceite presencial e referencia `FileObject` da categoria `anexo`. Revogação não apaga aceite. | RF-004, Q-05/Q-09 |
| `DataSubjectRequest` | id, subjectPatientId, requesterUserId, kind (`access/correction/export/erasure`), status, submittedAt, dueAt, handledBy, resolution, completedAt | Prazo RNF-016; fila visível por `privacy.dpo`/admin; exportação/eliminação condicionadas à retenção. | RF-005, RNF-016, Q-20 |
| `DataSubjectExport` | requestId, payloadEncrypted, sha256, createdAt | Pacote JSON M0 cifrado em repouso; acesso apenas ao solicitante autorizado e auditado, sem disponibilização de conteúdo ao DPO. Módulos futuros ampliam os campos exportados. | RF-005 |
| `MaintenanceWindow` | id, startsAt, endsAt, noticeReference, registeredAt, createdBy | Janela operacional registrada por admin, limite mensal e antecedência do aviso validados por parâmetros; `noticeReference` é evidência externa informada pelo operador, não comprovante automático de entrega. | RNF-006, BE-014 |
| `AuditEvent` | id, occurredAt, actorUserId/role, action, subjectPatientId opcional, resourceType/id, originIp/client, requestId, authorizationBasis, metadataSafe | Append-only, sem update/delete por API/admin; consulta também gera evento; retenção mínima RNF-015. `metadataSafe` não contém conteúdo clínico/segredo. | RF-032, RNF-015 |
| `Notification` e `NotificationPreference` | id, userId/patientId, category, channel, templateKey, deliveryStatus, preferenceSnapshot, scheduledAt/sentAt, failureReasonSafe | E-mail e portal na V1; mensagem essencial/marketing separadas; eventos não carregam conteúdo clínico. | RF-013, Q-18 |
| `FileObject` | id, category, ownerPatientId, linkedResourceType/id, storageKey, contentTypeDetected, size, sha256, encryptionKeyRef, scanStatus, createdAt, revokedAt | Nome interno aleatório, validação real de tipo/tamanho, cifrado em repouso; arquivo clínico não é exposto por caminho do disco. M0 cria infraestrutura, M2/M3 cria vínculos de negócio. | RF-020/026/027, RNF-014, Q-17 |

### Dependências de modelo M0

`User 1→0..1 PatientProfile`; `User 1→N GuardianLink ←N→1 PatientProfile`; `PatientProfile 1→N ConsentEvent ←1 ConsentDocumentVersion`; `User 1→N Session/Invitation/AuditEvent`; `PatientProfile 1→N DataSubjectRequest/FileObject`. Um paciente menor com vários responsáveis é possível somente após validação de política de guarda/parentesco; a relação permite isso sem conceder acesso automaticamente.

## M1

### Catálogo, agenda e importação

As entidades abaixo são propostas técnicas de persistência para RF-006–015/RF-028 e Q-06/Q-07/Q-19. BE-016–029 criam migrations próprias, sem reescrever a migration de identidade. Horários são intervalos UTC semiabertos `[startsAt, endsAt)`; horários adjacentes não se sobrepõem. O fuso da clínica é aplicado somente ao construir/exibir dia civil e recorrência.

| Entidade | Campos e relações mínimos | Integridade / origem |
| --- | --- | --- |
| `Specialty` | id, code, name, active, allowedModalities, `defaultMinutesFirst`, `defaultMinutesReturn`, createdAt/updatedAt | Código único; duração positiva por tipo, alterável por gestor; inativação preserva histórico. RF-028, RN-002. |
| `ProfessionalProfile` e `ProfessionalSpecialty` | id, userId, councilType, councilNumber, councilRegion, active; relação com `Specialty`, modalidades, data de vínculo | Registro profissional único por conselho/região/número; só perfil interno profissional; inativação exige decisão sobre agenda futura. RF-028. |
| `Room` | id, name, active, capacity=1, createdAt/updatedAt | Nome único entre salas ativas; nunca DELETE, sem equipamento/compatibilidade na V1. Q-07. |
| `AvailabilityRule`, `ScheduleBlock` | professionalId, weekday, start/end local, effectiveFrom/To, modality, publishedVersion; bloqueio com start/end UTC, kind (`break/vacation/holiday/emergency`), actor, reason | Faixas válidas sem sobreposição dentro da grade; mudança que atinge consulta confirmada exige resolução explícita; publicação versionada. RF-011. |
| `Appointment` | id, patientId, professionalId, specialtyId, modality, visitType, roomId opcional, startsAt, endsAt, status, createdBy, bookingSource, parentAppointmentId opcional, reason opcional, importedOrigin opcional, createdAt/updatedAt | Presencial exige sala ativa, remoto exige `roomId=null`; duração derivada de especialidade/tipo no momento da confirmação; status nunca apaga registro. RF-007–010. |
| `SlotReservation` | id, professionalId, roomId opcional, startsAt, endsAt, state (`held/confirmed/released`), appointmentId opcional, offerId opcional, expiresAt opcional | Fonte única de ocupação para consulta e oferta de espera. Constraint PostgreSQL GiST/exclusion parcial por profissional e por sala em estados `held/confirmed`; colisão inclui encaixe. Hold expirado é liberado atomicamente antes de nova tentativa. RF-008/RN-001. |
| `AppointmentHistory` | id, appointmentId, previous/new status/time/professional/room, actorId, reason, occurredAt | Append-only; reagendamento mantém ligação ao original e preserva estado anterior; cancelamento/no-show/justificativa auditados. RF-009/010/015. |
| `WaitlistEntry`, `WaitlistOffer` | Entrada: patientId, specialtyId, modality, visitType, dateFrom/dateTo, timePreferences, fingerprint normalizado, queuedAt, status, createdBy. Oferta: entryId, releaseEventId, slotReservationId único, offeredAt/expiresAt, status, acceptedAt?, manualContactRequired | Ordenação `queuedAt,id`; solicitação ativa única por fingerprint; uma oferta ativa por entrada/oportunidade; FK canônica da oferta para reserva e constraints diferidas verificam consistência. Histórico imutável sem DELETE. TTL por `waitlist.offer_ttl_minutes`, limitado por RN-003; aceite converte o mesmo hold. RF-012/Q-16/P-29. |
| `CheckIn`, `Absence` | appointmentId, arrivedAt/recordedBy, lateFlag; ausência com kind (`unjustified/justified/clinic_fault`), explanation, decidedBy, decidedAt | Um check-in efetivo por consulta; ausência não conta contra paciente se justificada/falha da clínica; alteração gera histórico. RF-014/015, RN-006. |
| `ImportBatch`, `ImportRow` | kind (`patients/appointments`), sourceSystem, fileHash, status, previewReport, confirmedAt, importedBy; linha com externalId, status, errorCodes, targetId | `sourceSystem+kind+externalId` único; preview sem gravação de entidade; confirmação revalida; origem/data/importador em toda linha; sem conta/notificação. Q-19. |

`SlotReservation` é a barreira de integridade: uma consulta confirmada possui exatamente uma reserva `confirmed`; presencial tem `roomId`, remoto não. A troca de horário/profissional/sala cria a nova reserva e libera a antiga na mesma transação; se falhar, preserva a antiga. Oferta de espera usa `held` e não vira atendimento até aceite transacional. Disponibilidade subtrai reservas e bloqueios; a grade sozinha não garante exclusão. O código de aplicação trata violação da constraint como `SLOT_UNAVAILABLE`, sem resposta parcial. Não existe exceção para encaixe.

P-28/BE-023: `SlotReleaseEvent` guarda consulta/versão da mudança (únicas), profissional/especialidade/sala/modalidade e intervalo anterior, kind `cancelled/rescheduled`, instante de criação e estado de processamento (`processedAt`, tentativas e próxima tentativa). É outbox operacional sem dados clínicos; cancelamento/remarcação publicam na mesma transação da liberação, e BE-024 revalida o slot antes de oferecer. Não substitui `AppointmentHistory` nem reserva recurso.

## M2

### Vínculo, prontuário, evolução e documentos

Os campos abaixo são contrato proposto para RF-016–023, RN-007–009/012 e Q-03/Q-04/Q-08/Q-10/Q-19/Q-21. BE-030 reconcilia consultas confirmadas no M1 antes de habilitar acesso clínico; nenhum papel administrativo recebe leitura clínica por possuir permissão de agenda. Evolução/documento finalizado e histórico importado são append-only; integridade depende também de restrição de UPDATE/DELETE no armazenamento e auditoria.

| Entidade | Campos/relações mínimos | Invariantes / origem |
| --- | --- | --- |
| `CareLink` | id, patientId, professionalId, source (`appointment/shared_case/substitution`), sourceAppointmentId?, startsAt, endsAt, status, grantedBy?, reason?, createdAt | Um vínculo individual por origem; janela pré/pós/no-show por `access.link_*`, cancelamento prévio encerra, novo atendimento renova; gestor concede substituição justificada sem ver conteúdo. Q-21/RN-007. |
| `EmergencyAccessGrant` e `EmergencyAccessReview` | Grant: id, patientId, professionalId, justificationEncrypted, grantedAt, expiresAt; review: id, grantId único, reviewerUserId, outcome, notesEncrypted, reviewedAt | Append-only no banco; estado derivado do prazo/revisão. Só profissional; expiração por `emergency_access.duration_minutes`, evento reforçado/aviso/admin-DPO e revisão posterior. Rejeição revoga sem editar grant; aprovação não estende prazo. RF-023/P-57. |
| `ClinicalRecord` | id, patientId único, recordNumber único, createdAt; lastEncounterAt calculado na projeção | Prontuário persistente por paciente, retenção `privacy.clinical_retention_years`, mesmo se conta desativada/revogada. RF-016/RN-012. |
| `ClinicalEncounter` | id, appointmentId único, recordId, professionalId, startedAt, endedAt?, status | Representa atendimento clínico, inclusive teleconsulta; origem `Appointment` preservada; não confundir com reserva de agenda. RF-016/017, RNF-022. |
| `ClinicalEvolution` e `EvolutionDraftCommand` | Evolution: id, encounterId único, authorProfessionalId, status draft/finalized, payloadEncrypted (campos/snapshots), draftVersion, savedAt, createdAt, finalizedAt?, contentHash?; comando: requestKey UUID, actorId, evolutionId, inputFingerprint HMAC, resultVersion/resultSavedAt | Somente autor com vínculo da consulta em atendimento edita. Nonce idempotente e versão esperada impedem overwrite; finalizada sem UPDATE/DELETE, correção só por adendo BE-036. Payload/snapshots cifrados; hash de fingerprint não é assinatura clínica. RF-017/RNF-008/P-61. |
| `EvolutionAddendum` | id, originalEvolutionId, authorProfessionalId, reason, correctionText, createdAt, contentHash | Só autor do original, justificativa obrigatória, append-only, original e todos adendos exibidos juntos; nunca UPDATE do final. RN-008/RNF-005. |
| `ClinicalAlert` e `ClinicalAlertEvent` | patientId, kind (`allergy/condition/continuous_medication/other`), term, substanceCode?, verificationState (`reported/confirmed`), active; eventos com author/reason/time | Alertas ativos no cabeçalho de todo atendimento; desativação justificada preserva histórico; alergia confrontada com prescrição. RF-018. |
| `TerminologyCatalog`, `TerminologySelection`, `DiagnosisCode`, `ProcedureCode` | Catálogo: terminology/version únicos, source/license/demo/checksum; seleção ativa por terminologia; entradas: catalogId/code únicos, description/searchText/active | Código+descrição locais pesquisáveis; TUSS opcional quando particular. Compatibilidade estrutural, sem endpoint FHIR/TISS. Q-08/RNF-022. |
| `ImportedHistory`, `ImportedHistoryCheck`, `ImportedHistoryAddendum` | Histórico: recordId, fileId único obrigatório, metadataEncrypted (origin/originalAuthor), originalDate?, importedBy/importedAt; check único por histórico com professionalId/checkedAt; adendo com professionalId/contentEncrypted/createdAt | Entrada cega P-11/P-59, sem contentReference remoto. Todos append-only; arquivo referenciado também imutável e vinculado ao paciente/importador/ID do histórico. Origem visível, não equivale a evolução assinada; conferência/adendo por profissional vinculado fora da pré-consulta, urgência apenas para leitura. Q-19/RNF-005. |
| `DocumentType` | code, label, requiredSignatureLevel (`simple/qualified`), active, templateVersion | Catálogo: prescrição, atestado, pedido de exame, declaração, relatório, encaminhamento. Padrão qualificada para tipos clínicos; declaração de comparecimento simples. Alterável por configuração autorizada/auditada. Q-10/RN-009. |
| `ClinicalDocument` | id, recordId, encounterId, typeId, authorProfessionalId, status (`draft/issued_dev/issued_valid/voided`), payloadVersion, fileId?, sha256?, signatureLevel?, signatureProvider?, signedAt?, verificationCode?, voidsDocumentId?, publishedAt? | Rascunho sem validade; dev mostra “sem validade jurídica”; emissão válida exige provedor compatível com nível do tipo. Emitido é imutável; anulação/nova emissão preserva anterior. RF-019–021, RN-009. |
| `MedicationCatalog` | code, name, activeSubstance, source, catalogVersion, active | Busca local para prescrição; fonte/licença/versão e regra para controlados aguardam P-13, sem prescrição clínica válida presumida. RF-019. |
| `PrescriptionItem` | documentId, medicationCode?/name, activeSubstance?, dose, route, frequency, quantity, instructions, allergyAcknowledgement? | Busca de medicamento e confronto com alerta; fonte/versão do catálogo e regras de controlados pendem P-13. RF-019. |
| `ExamOrder`, `ExamResult` | order: documentId, patientId, procedureCode?/description, indication, orderedAt, requesterId, status; result: orderId?, fileId, submittedBy, receivedAt, origin (`ordered/external`) | Pedido assinado por RN-009; resultado por paciente/recepção com arquivo validado, alerta ao solicitante; externo identificado, recepção não lê conteúdo após upload. RF-020. |
| `PatientPublication` | patientId, resourceType/id, publishedByProfessionalId, publishedAt, revokedAt?, visibilityKind (`document/result/orientation/confirmed_summary`) | Projeção explícita Q-03; publicação não decorre automaticamente da presença no prontuário; rascunho/hipótese/nota interna nunca publicáveis. RF-022. |

### Integridade e interoperabilidade estrutural

- `ClinicalRecord` e `ClinicalEncounter` têm IDs próprios; `Appointment` aponta ao horário, `ClinicalEncounter` ao atendimento ocorrido. Mapeamento futuro: `PatientProfile`→FHIR R4 Patient; `ProfessionalProfile`→Practitioner/PractitionerRole; `Appointment`→Appointment; `ClinicalEncounter`→Encounter; `ClinicalEvolution`→Composition/DocumentReference conforme estratégia futura; `DiagnosisCode`→Condition.code CID-10; `ExamOrder`→ServiceRequest com TUSS quando aplicável; `ExamResult`→DiagnosticReport/DocumentReference. São correspondências **estruturais**, não conformidade operacional nem endpoints FHIR na V1. TISS exige mapeamento de procedimento/identificadores, sem geração de guia.
- Retenção clínica vale a registros, documentos e resultados; gravação de vídeo pertence a M3 e tem política separada. `FileObject` de documento assinado não muda após emissão. A versão do catálogo CID/TUSS e o código/descrição usados ficam congelados no ato clínico, mesmo se tabela local evoluir.
- `ClinicalDocument` assinado por `DevSignatureProvider` usa `issued_dev` apenas em desenvolvimento. Esse status não se transforma em `issued_valid` por copiar o hash; produção bloqueia o adapter dev. P-02 define níveis finais e provedor real.

## M3 — teleconsulta, arquivos de sessão e gravação auxiliar

| Entidade | Campos mínimos / relação | Invariante |
| --- | --- | --- |
| `TeleconsultConsent` | `id,appointmentId,patientId,actorUserId,guardianLinkId?,termVersion,acceptedAt,revokedAt?` | Termo específico versionado, separado de `DataConsent`; responsável pode consentir pelo dependente. Recusa/revogação impede início ou encerra sessão (RF-024, RN-010). |
| `VideoSession` | `id,appointmentId,providerKind,status,createdAt,startedAt?,endedAt?,closedReason?` | Uma sessão ativa por consulta online confirmada; nunca criar para presencial. `providerKind=p2p_dev` V1, sem mídia persistida no sinalizador (RF-025, Q-12). |
| `VideoParticipant` | `id,sessionId,userId,role,joinedAt,leftAt?,connectionState` | Só paciente/responsável autorizado e profissional da consulta; heartbeat/reconexão são eventos, não autorização duradoura. |
| `SharedSessionFile` | `id,sessionId,fileId,uploadedBy,sharedAt,visibility,revokedAt?` | FileStorage categoria anexo, acesso pelo participante autorizado; arquivo clínico incorporado apenas por ato explícito do profissional, sujeito RN-012 (RF-026). |
| `SessionFileIncorporation` | `id,sharedFileId(unique),recordId,encounterId,incorporatedByProfessionalId,reasonEncrypted,incorporatedAt` | Ato clínico imutável, mesmo paciente/consulta/profissional; timeline session_file e ClinicalRetentionEvent atômicos. O arquivo original permanece imutável, sem alterar evolução finalizada; acesso clínico separado de participação no vídeo. BE-046/P-82. |
| `RecordingConsentEvent` | `id,sequence,sessionId,patientId,actorId,guardianLinkId?,documentVersionId,kind:grant|reject|revoke,at` | Consentimento de gravação separado; append-only, termo de kind recording, paciente da consulta e representante coerentes. Projeção do último evento + termo vigente, sem mídia (RF-027, RN-011, BE-047/P-83). |
| `Recording` | `id,sessionId,patientId,consentEventId,fileId?,createdBy,startedAt,stoppedAt,receivedAt,durationMs,status:stopped|revoked|deleted,retentionUntil,revokedAt?,deletedAt?,deletionJobId?` | Material auxiliar, nunca `ClinicalEvolution`; acesso só ao profissional atribuído e com consentimento ativo. Conteúdo/identidade imutáveis; status/ciclo de expurgo controlado BE-054. Retenção por `recording.retention_days` desde receivedAt UTC, independente de RN-012 (P-84). |
| `RecordingDeletionJob` | `id,sessionId,consentEventId?,reason,requestedAt,dueAt,backupDueAt,state,nextAttemptAt,leaseUntil?,leaseToken?,attempts,localDeletedAt?,completedAt?,failureCode?` | Um evento/job pode ter0–N Recording via deletionJobId. Revogação marca conteúdo/derivados inacessíveis imediatamente; exclusão física e rotação usam parâmetros P-03/P-85. Auditoria só de metadados. |

Sinalização WebSocket troca oferta/resposta/ICE e estados transitórios; payload SDP/ICE não compõe prontuário nem `AuditEvent` com conteúdo. `VideoSessionProvider` e `RecordingStorage` são portas; adaptador P2P de desenvolvimento usa WebRTC/DTLS-SRTP e gravação do cliente MediaRecorder, sem processar mídia no servidor. TURN/STUN e desenho de rede aguardam P-10. A capacidade RNF-011 depende de medição BE-052.

### Concretização BE-044 — P-80

`TeleconsultConsent` é um evento append-only: id, sequence monotônica, appointmentId, appointmentVersion, patientId, actorUserId, guardianLinkId?, documentVersionId, action(accept/refuse/revoke), occurredAt. Não atualizar revokedAt em aceite antigo: revogação é novo evento. Relações FK com consulta/paciente/ator/responsável/termo; constraint de coerência verifica paciente da consulta, kind=teleconsultation e identidade do responsável. A projeção compara última sequência, termo vigente e versão atual da consulta. `TeleconsultTerminationRequest` guarda id, consentEventId único, appointmentId, requestedAt; append-only e sem mídia. É o sinal durável para BE-045 encerrar sessão anterior à recusa/revogação; aceite posterior não remove a evidência.

### Concretização BE-045 — P-81

VideoSession inclui appointmentVersion, consentEventId de abertura, expiresAt e status waiting/active/reconnecting/ended; índice parcial garante uma não encerrada por consulta. Identidade/âncora são fixas e sessão encerrada não é reescrita. VideoParticipant guarda userId, role(patient/professional), authSessionId da conexão atual, connectionId, createdAt/joinedAt/lastSeenAt/leftAt/reconnectUntil e connectionState; um lado ativo por sessão, com histórico de ciclo auditado. VideoSessionTicket é hash opaco com participantId, authSessionId, createdAt/expiresAt/consumedAt; consumo transacional e vinculação ao cookie da mesma sessão. Estado em banco não contém SDP/ICE, bytes de mídia ou credenciais TURN persistidas. Solicitações BE-044 posteriores ao aceite que ancorou a sala impedem reuso da sala anterior, mesmo após novo aceite; nova autorização pode abrir outra sessão.

## M4 — gestão e evidências

| Entidade | Campos mínimos / relação | Invariante |
| --- | --- | --- |
| `IndicatorSnapshot` (opcional) | `id,period,filtersHash,counts,generatedAt` | Apenas agregados; nenhum identificador de paciente ou conteúdo clínico, supressão de célula pequena. Pode ser consulta materializada sem tabela se medição justificar. |
| `ReportJob` | `id,requesterId,type,filters,status,requestedAt,finishedAt?,fileId?,rowCount?,errorCode?` | Exportação sensível por permissão; arquivo expira conforme política de FileStorage e download é auditado. |
| `AuditExportJob` | `id,requesterId,filters,reason,status,requestedAt,finishedAt?,fileId?` | Exportação de metadados AuditEvent; permissão revalidada ao consultar/baixar, emissão/download auditados. |
| `AuditEvent` (índices M4) | Índices por `occurredAt,actorId,patientId,eventType` | Append-only de M0; pesquisa/exportação nunca concede UPDATE/DELETE. |

## Correspondência estrutural futura

RNF-022/Q-08 exigem que identificadores e relações possam ser mapeados para FHIR R4/TISS **sem endpoints operacionais na V1**. Correspondências candidatas a documentar e validar no M2: paciente ↔ FHIR Patient, profissional ↔ Practitioner, agendamento ↔ Appointment, atendimento clínico ↔ Encounter. Evolução e documentos exigem mapeamento específico após o modelo clínico; não declarar conformidade FHIR por existir campo semelhante. CID-10 e TUSS terão código e descrição estruturados locais, com versão/fonte de catálogo registrada.

## Migração e retenção

- `ImportBatch` referencia layout de `import-templates.md`, origem, data, responsável, linhas aceitas/rejeitadas e chave idempotente. Nenhuma importação cria `User` de acesso ou dispara `Notification` (Q-19).
- `ImportedHistory` exibe origem, importador e “conferido por” quando houver; não equivale a evolução assinada, é imutável com correção por adendo.
- `ClinicalRecord`/documentos clínicos preservam-se por `privacy.clinical_retention_years` nunca abaixo de RN-012; `AuditEvent` por `privacy.audit_retention_years`. Identificação mínima, prova de consentimento e dados fiscais usam respectivamente `privacy.min_identity_retention_years`, `privacy.consent_evidence_retention_years` e `privacy.fiscal_retention_years`, sem default até P-01; nenhuma rotina de exclusão dessas categorias deve rodar antes da decisão jurídica. Gravação usa `recording.retention_days`, separada do prontuário (Q-11).

### Lembretes e presença declarada — BE-025/P-30

`ReminderJob`: consulta, versão, antecedência, scheduledAt, status (`pending/enqueued/completed/cancelled/suppressed/failed/skipped`), firstSuccessfulAt e createdAt; único por consulta/versão/antecedência, sem exclusão de histórico. `Notification.reminderJobId` referencia o evento para deduplicar destinatários e contar sucesso uma vez. Payload administrativo cifrado de lembrete entregue permanece disponível para a projeção do portal; tokens de identidade continuam descartados ao terminar.

`AttendanceResponse`: consulta/versão, ator, resposta e data; append-only, com sequência monotônica para ordenar respostas mesmo com timestamps iguais. A projeção vigente usa a última resposta da versão atual, sem modificar Appointment.status ou reservas. Correções e declaração após remarcação criam novos registros; nunca sobrescrevem evidência anterior.

### Check-in por versão de consulta — BE-026/P-31

`CheckIn`: id, appointmentId, appointmentVersion efetiva após chegada, arrivedAt, recordedAt, recordedBy, lateFlag, toleranceMinutes e clinicTimeZone. Único por consulta/versão; append-only. Registro e mudança a `waiting`, histórico, auditoria e invalidação de avisos são transacionais; reserva confirmada permanece. Reagendamento assistido de espera preserva o check-in anterior e cria nova versão `confirmed`, para novo ciclo de chegada; nunca atualiza/exclui o registro original. A projeção de fila usa a chegada da versão vigente. Não cria `CareLink` ou ausência.

### Ausência e revisão — BE-027/P-32

`Absence`: consulta única, patientId, occurredAt (início marcado), penaltyExpiresAt (12 meses no calendário/fuso registrado), clinicTimeZone, kind atual, explanationEncrypted, recordedBy/recordedAt, decidedBy/decidedAt e version. Origem/ocorrência/gravação não são alteradas. `AbsenceRevision`: absenceId, version, classificação anterior/nova, justificativa cifrada, ator e instante; append-only, única por ausência/versão, incluindo decisão inicial. FK ao paciente/consulta e restrições preservam histórico; nenhuma exclusão física.

`PatientProfile.autoBookingPolicyVersion` identifica transições da política para deduplicar avisos; `autoBookingSuspendedUntil` é cache derivado dos fatos atuais, sem autoridade para penalidade manual. Consultas de elegibilidade usam as ocorrências injustificadas ainda válidas; correção grava novo histórico e recalcula, mantendo dados antigos. A ausência encerra a ocupação ativa (`SlotReservation.released`), preservando consulta, reserva e histórico. Não cria `SlotReleaseEvent` de cancelamento.

### Importação de pacientes — BE-028/P-33

`ImportBatch`: kind, sourceSystem, fileHash, fileEncrypted, status, fileErrors, createdBy/createdAt, expiresAt, cutoffDate snapshot opcional, confirmedAt. Origem/arquivo/hash/autor/data são imutáveis; somente passagem de preview para confirmed e metadados finais são alteráveis. `ImportRow` identifica tentativa por batch/linha, guarda previewStatus/previewErrors e resultado final/erros/target, preservando a prévia; evidência pessoal deriva do arquivo cifrado, não de JSON em claro.

`ImportIdentity`: sourceSystem, kind, externalId únicos; hash do conteúdo canônico, patientId único e batch/autor/data originais. É a chave de reimportação, distinta das linhas de tentativa; imutável, com FK para paciente/lote. `ImportCommand` registra chave de confirmação escopada ao ator e hash da requisição, sem sobrescrita. Cadastro importado preserva os campos de origem (nome, nascimento, CPF, e-mail, telefone); estado operacional, vínculo de conta/representação e suspensão são separados. Correção direta de original é recusada, conforme Q-19; adendo cadastral não é criado implicitamente.

### Importação de agenda — BE-029/P-34

`ImportIdentity` aceita alvo exclusivo por tipo: `patientId` para patients, `appointmentId` para appointments, ambos com FK e unicidade; a chave `sourceSystem+kind+externalId` continua única e imutável. `ImportRow.appointmentId` referencia consulta, separado do alvo paciente; API projeta ambos em `targetId` conforme tipo. `ImportBatch` de agenda admite `preview → processing → confirmed`; a passagem a processing e comando idempotente são atômicos, cada resultado de linha é finalizado uma única vez. Arquivo/autor/origem/datas/prévia e resultados concluídos permanecem imutáveis. Falha em linha não reverte outras já concluídas; retry não regrava resultados. Confirmação final requer todas as linhas finalizadas.

Consulta importada tem `bookingSource=imported`, duração e versão de especialidade vigentes, histórico inicial `imported` e identidade externa ligada ao lote original. Consulta confirmed possui uma reserva ativa consistente; completed/cancelled nenhuma reserva ativa. Dados anteriores ao corte são classificados pelo início no fuso da clínica; corte ausente produz undated, sem usar data de nascimento/cadastro como aproximação. Original cifrado/identidade/histórico inicial são preservados ao operar consulta; reimportação nunca sobrescreve. Importação não cria User, ConsentEvent, Notification, ReminderJob, CheckIn ou evolução clínica.

### Concretização da leitura BE-032 (P-58)

ClinicalRecord usa recordNumber UUID prefixado VP (sem dados pessoais), criado uma vez sob demanda após autorização. ClinicalEncounter possui uma consulta única, profissional/paciente derivados dela, estado in_progress/completed e horários reais. ClinicalTimelineEntry contém recordId, tipo, resourceId, occurredAt, professionalId?/specialtyId?/modality?, summaryEncrypted e importedOriginEncrypted?, índice (recordId,occurredAt,id) e unicidade(type,resourceId). É índice append-only de itens finalizados/importados, mantido na transação de cada recurso M2; não é fonte de rascunho ou publicação ao paciente. Consultas M1 completed são unidas na leitura paginada e identificadas como importadas se bookingSource=imported. Não se fabrica evolução/assinatura a partir de consulta histórica.

### Versões terminológicas demonstrativas (BE-034/P-60)

Catálogo e entradas são append-only; a seleção ativa muda atomicamente. Repetição da mesma versão/conteúdo é idempotente, alteração exige versão nova. Atos clínicos guardam snapshot independente com code/description/version/source/demo, sem FK mutável. Loader V1 aceita somente fixture demonstrativa de até1000 entradas por arquivo, em development/test; dataset oficial/carga real requer validação P-13 e extensão deliberada. A busca/validação em staging/production ignora demo, mesmo se base de desenvolvimento tiver sido copiada. Demonstração não comprova conteúdo médico CID/TUSS real.

### Finalização e retenção BE-036 (P-62)

ClinicalEvolution ganha integrityVersion (v1) para a projeção determinística de hash. EvolutionAddendum mantém originalEvolutionId, authorProfessionalId, contentEncrypted (reason/correctionText), createdAt/contentHash e é append-only. ClinicalRetentionEvent é append-only por encounterId único: recordId, anchorAt (encerramento UTC), retentionYears (mínimo RN-012), retainUntil, createdAt. Não substitui parecer jurídico nem ativa purga. Finalização encerra encontro/agenda na mesma transação e a janela CareLink usa clinicalEndedAt real, preservando o intervalo agendado/reserva no histórico. Arquivos vinculados são congelados junto à evolução; hashes dos anexos ativos compõem a integridade. Nenhum item é publicado automaticamente.

### BE-037 — alertas append-only (P-63)

ClinicalAlert guarda patientId, kind, payloadEncrypted (term/substanceCode), verificationState original, authorProfessionalId e createdAt. ClinicalAlertEvent guarda alertId, kind created/confirmed/deactivated, version sequencial única por alerta, authorProfessionalId, reasonEncrypted? e createdAt. Trigger serializa transições pelo alerta, exige primeiro created, impede confirmação repetida/depois de desativação e preserva todos os originais; UPDATE/DELETE/TRUNCATE negados nas duas tabelas. Estado/versão atuais derivados dos eventos; no máximo três eventos por alerta. Leitura ativa/header usa ausência de evento de desativação. RF-018/P-63.

### BE-038 — documentos/tipos versionados (P-64)

DocumentType é identidade imutável com code/label; DocumentTypeVersion append-only contém version, requiredSignatureLevel, templateVersion, active, reasonEncrypted?, changedByUserId?, createdAt. Seed gera primeira versão; demais exigem admin/auditoria e motivo. ClinicalDocument liga record/encounter/author/typeVersion, payloadVersion, payloadEncrypted, version, createdAt/savedAt e emissão opcional (canonicalEncrypted, signatureEncrypted, sha256, verificationCodeHash, issuedAt, status draft/issued_dev/issued_valid). Documento emitido sem UPDATE/DELETE/TRUNCATE; identidade/autoria/tipo preservados no draft. ClinicalDocumentVoid registra motivo cifrado, autor e replacementDocumentId? imutavelmente, sem alterar o documento original. JSON canônico cifrado é o artefato técnico; FileObject de apresentação futuro referencia ClinicalDocument e, emitido, é imutável também. Não confundir assinatura simulada com validade jurídica.

### BE-039 — prescrição demonstrativa (P-65)

MedicationCatalog/MedicationEntry/MedicationSelection versionam dados sintéticos, substâncias, ativo/controlado e checksum, sem alterar CID/TUSS. PrescriptionItem é value object no payload JSON cifrado de ClinicalDocument, com snapshot de medicamento/substâncias/versão, sem tabela independente: V1 não exige consulta de item separada do documento. PrescriptionAllergyAcknowledgement append-only liga documento, alerta/versão, profissional e instante; constraints verificam paciente/autor/alergia ativa. ClinicalDocument.copiedFromDocumentId é FK de origem imutável, sempre novo documento sem reaproveitar assinatura/ciência. Arquivos de apresentação permanecem FileObject ligados ao documento; JSON canônico v2 congela seus hashes e origem da cópia, leitura de v1 preservada.

### BE-040 — índice de pedidos de exame (P-66)

ExamOrder: id UUID, documentId único/FK ClinicalDocument, createdAt e resultReceivedAt? (projeção de recebimento BE-041). Solicitação/paciente/autor/data emitida e payload de exames/indicação/TUSS têm fonte única no documento/registro; sem duplicar conteúdo clínico em colunas abertas. Identidade/pedido emitido imutáveis e sem exclusão. Nesta spec recebimento é null; BE-041 habilita atualização apenas junto ao registro de resultado real. Índice de documentos por autor/status/issuedAt/id apoia fila paginada.

### BE-041 — resultado recebido (P-68)

ExamResult: id, recordId, orderId?, fileId único, submittedBy, receivedAt e origin ordered|external. Um original imutável por resultado, vários resultados possíveis por pedido; FileObject de categoria result fica imutável ao associar. Trigger valida paciente/record/pedido emitido não anulado, origem, ator e binding/tipo de arquivo. ExamOrder mantém primeira data recebida, que só pode ser gravada junto a resultado real; sem atualizar identidade/payload do documento. ClinicalRetentionEvent passa a aceitar encounterId ou examResultId, exatamente uma origem, preservando âncoras anteriores e invariantes append-only. Resultado cria timeline/auditoria/outbox/retenção no mesmo tx; upload provisório sem associação só pode ser removido pela compensação/reconciliação.

### BE-042 — documentos textuais (P-69)

Quatro tipos textuais compartilham ClinicalDocument e payload cifrado versionado, sem nova tabela de conteúdo. Período opcional é explicitado pelo autor; identificação/contexto são dados mínimos do registro/atendimento. PDF imutável integra os hashes do envelope v2 existente. ClinicalRetentionEvent recebe clinicalDocumentId único/FK e passa a exigir exatamente uma entre três origens; âncora de documento corresponde à emissão. Não altera envelopes já emitidos ou retenções de encontros/resultados.

### BE-043 — publicação explícita do portal (P-70)

PatientPublication referencia patientId, resourceType/resourceId e visibilityKind; guarda publishedByProfessionalId, publishedAt, occurredAt, timelineType, specialtyId?, modality?, projectionEncrypted?, importedOriginEncrypted? e revogação (revokedAt?, revokedByProfessionalId?, revocationReasonEncrypted?). Fonte e projeção são imutáveis; só acrescenta revogação completa, sem DELETE/TRUNCATE. Índice único parcial de publicação ativa por recurso/visibilidade; nova publicação após revogação usa novo ID. Check de combinação/tipo/fonte/sujeito; ClinicalRecord/arquivos/originais clínicos permanecem retidos. Conteúdo clínico original não é serializado para o portal. ConfirmedSummary é projeção de snapshots CID selecionados e confirmação explícita, nunca do campo de hipóteses.

### Complemento P-76 — encerramento de urgência

`EmergencyAccessClosure`: id UUID, grantId único FK restrita, closedByUserId FK restrita, closedAt timestamptz. Evidência append-only protegida contra UPDATE/DELETE, criada sob lock da concessão pelo próprio profissional ativo/MFA. Não reescreve grant/review; revisão posterior segue possível e não reativa autorização. Nenhum grant com closure é elegível em leituras, arquivos ou pendências.

### BE-054/P-85 — fila de expurgo

`RecordingDeletionJob(id,sessionId,consentEventId?,reason,requestedAt,dueAt,backupDueAt,state,nextAttemptAt,leaseUntil?,leaseToken?,attempts,localDeletedAt?,completedAt?,failureCode?)`: um evento de retirada tem no máximo um job; zero a vários Recording têm deletionJobId. Motivos recording_revoked, teleconsult_revoked, data_revoked ou expired. State queued/waiting_backup/completed; lease permite retomada e falhas não desfazem bloqueio. `RecordingDerivative(id,recordingId,fileId)` vincula somente arquivo auxiliar categoria recording; não gera conteúdo nem referencia ClinicalEvolution. Metadados imutáveis e bloqueio herdado do Recording. FileObject original e derivados permanecem como evidência após remoção física. Ledger cifrado corrente fora do banco registra category/storageKey e é replicado ao repositório de backup; nunca contém áudio/transcrição.

### Controle efêmero de captura — P-90/FE-034

VideoSession acrescenta `recordingRequestedAt?:Timestamptz` e `recordingCapture?:JSON` com UUIDs captureId/consentEventId/participantId/connectionId e datas startedAt/expiresAt. Adapter valida forma estrita; update usa mesmo lock de consulta/consentimento. Sem mídia/token. Identidade do participante/conexão é interna. Lease só é válido com grant/termo/supressão e conexão atuais; substituir consentimento apaga controle, encerramento invalida e limpa captura. Recording permanece criado apenas depois do upload validado, sem alterar imutabilidade.


### ReportJob — BE-049/P-92

ReportJob persistido por requesterId/requestedSessionId, requestKey única/hash, tipo/versão/filtros/ciência, estado queued/running/ready/failed, timestamps, tentativas/nextAttemptAt, leaseUntil/runToken, notificationRequested, fileId único, rowCount, preview cifrada, authorizationStamp e errorCode seguro. Nenhum conteúdo clínico em filtros/job; prévia pessoal somente cifrada. FileObject é attachment/trusted_generated_csv ligado a ReportJob e criado atomicamente com ready/outbox/auditoria; nenhum upload externo pode usar essa categoria de recurso. O runToken corrente é conferido antes de qualquer commit; produtores antigos removem seus objetos cifrados não publicados. Stamp global invalida leitura antiga após mudança de consentimento/termo, conservadoramente. Job e ator têm FKs; expurgo remove bytes/previa e revoga metadado, preservando registro de emissão/auditoria. Retenção clínica não se aplica ao CSV auxiliar.

BE-050/P-93: AuditExportJob é a projeção ReportJob.type=audit, com reasonEncrypted (AAD report-reason:{id}) e snapshotSequence. Reutiliza fila/lease/fencing/arquivo/expurgo, sem tabela paralela. ReportJob.filters aceita filtros exatos de auditoria apenas nesse tipo; origem/motivo/corte são imutáveis. AuditEvent.sequence BigInt interno com default autoincrement/unique não substitui ordem occurredAt/id e não aparece como número no JSON público; teto em cursor/exportação é string interna. Índices compostos de tempo/id, ator/tempo/id, paciente/tempo/id e action/tempo/id. Triggers append-only M0 continuam ativos.
