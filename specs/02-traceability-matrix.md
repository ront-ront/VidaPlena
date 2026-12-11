# Matriz de rastreabilidade — requisitos → specs

**Atualização:** quatro telas M4 verificadas em10/12/2026; BE-051/BE-052 ainda parciais. **Escopo da matriz:** 32 RF, 25 RNF, 12 RN do DRS e 16 UI extraídos dos documentos de front. A tabela principal mede **documentação de spec**; implementação M0/M1/M2/M3/M4 autorizada posteriormente está registrada separadamente ao fim deste arquivo.

## Legenda

- **Total:** todas as specs planejadas para o requisito já foram redigidas neste lote. Isso não significa implementação concluída.
- **Parcial:** pelo menos uma spec foi redigida, mas outra depende de lote futuro.
- **Pendente:** nenhuma spec do requisito foi redigida ainda; o mapeamento do plano existe.
- **Limite de conformidade:** `RN-009`/`RNF-017` exigem assinatura ICP-Brasil real; `RNF-014` exige fim a fim; implementação dev/P2P é parcial mesmo após specs redigidas. RNF-006/007/024 dependem de evidência operacional. Ver `04-open-questions.md`.

## Cobertura

| Requisito | Origem | Spec(s) e milestone | Cobertura documental M4 |
| --- | --- | --- | --- |
| RF-001 | DRS §3.1.1, RF001 | BE-002 (M0 redigida), BE-010 (M0 redigida), FE-007 (M0 redigida), FE-039 (M0 redigida), BE-028 (M1 redigida), FE-019 (M1 redigida) | Total |
| RF-002 | DRS §3.1.2, RF002 | BE-008 (M0 redigida), FE-004 (M0 redigida), FE-005 (M0 redigida) | Total |
| RF-003 | DRS §3.1.3, RF003 | BE-009 (M0 redigida), FE-006 (M0 redigida) | Total |
| RF-004 | DRS §3.1.4, RF004 | BE-011 (M0 redigida), FE-007 (M0 redigida), FE-008 (M0 redigida), FE-039 (M0 redigida), FE-038 (M4 redigida), FE-042 (M0 redigida) | Total |
| RF-005 | DRS §3.1.5, RF005 | BE-009 (M0 redigida), BE-012 (M0 redigida), FE-008 (M0 redigida), FE-038 (M4 redigida) | Total |
| RF-006 | DRS §3.2.1, RF006 | BE-019 (M1 redigida), FE-012 (M1 redigida), FE-015 (M1 redigida) | Total |
| RF-007 | DRS §3.2.2, RF007 | BE-017 (M1 redigida), BE-021 (M1 redigida), BE-029 (M1 redigida), FE-010 (M1 redigida), FE-013 (M1 redigida), FE-016 (M1 redigida), FE-020 (M1 redigida) | Total |
| RF-008 | DRS §3.2.3, RF008 | BE-017 (M1 redigida), BE-020 (M1 redigida), BE-029 (M1 redigida), FE-013 (M1 redigida), FE-020 (M1 redigida), BE-051 (M4 redigida) | Total |
| RF-009 | DRS §3.2.4, RF009 | BE-022 (M1 redigida), FE-014 (M1 redigida), FE-016 (M1 redigida) | Total |
| RF-010 | DRS §3.2.5, RF010 | BE-023 (M1 redigida), FE-014 (M1 redigida), FE-016 (M1 redigida) | Total |
| RF-011 | DRS §3.2.6, RF011 | BE-018 (M1 redigida), FE-011 (M1 redigida) | Total |
| RF-012 | DRS §3.2.7, RF012 | BE-024 (M1 redigida), FE-017 (M1 redigida) | Total |
| RF-013 | DRS §3.2.8, RF013 | BE-006 (M0 redigida), BE-025 (M1 redigida) | Total |
| RF-014 | DRS §3.2.9, RF014 | BE-026 (M1 redigida), FE-015 (M1 redigida), FE-018 (M1 redigida) | Total |
| RF-015 | DRS §3.2.10, RF015 | BE-027 (M1 redigida), FE-015 (M1 redigida), FE-018 (M1 redigida) | Total |
| RF-016 | DRS §3.3.1, RF016 | BE-028 (M1 redigida), BE-030 (M2 redigida), BE-032 (M2 redigida), BE-033 (M2 redigida), FE-021 (M2 redigida), FE-029 (M2 redigida) | Total |
| RF-017 | DRS §3.3.2, RF017 | BE-034 (M2 redigida), BE-035 (M2 redigida), BE-036 (M2 redigida), FE-022 (M2 redigida) | Total |
| RF-018 | DRS §3.3.3, RF018 | BE-037 (M2 redigida), FE-023 (M2 redigida) | Total |
| RF-019 | DRS §3.3.4, RF019 | BE-039 (M2 redigida), FE-024 (M2 redigida) | Total |
| RF-020 | DRS §3.3.5, RF020 | BE-013 (M0 redigida), BE-034 (M2 redigida), BE-040 (M2 redigida), BE-041 (M2 redigida), FE-025 (M2 redigida), FE-040 (M2 redigida) | Total |
| RF-021 | DRS §3.3.6, RF021 | BE-042 (M2 redigida), FE-026 (M2 redigida) | Total |
| RF-022 | DRS §3.3.7, RF022 | BE-032 (M2 redigida), BE-033 (M2 redigida), BE-043 (M2 redigida), FE-021 (M2 redigida), FE-027 (M2 redigida), FE-029 (M2 redigida) | Total |
| RF-023 | DRS §3.3.8, RF023 | BE-031 (M2 redigida), FE-028 (M2 redigida) | Total |
| RF-024 | DRS §3.4.1, RF024 | BE-044 (M3 redigida), FE-030 (M3 redigida) | Total |
| RF-025 | DRS §3.4.2, RF025 | BE-045 (M3 redigida), FE-030 (M3 redigida), FE-031 (M3 redigida), FE-032 (M3 redigida) | Total |
| RF-026 | DRS §3.4.3, RF026 | BE-013 (M0 redigida), BE-046 (M3 redigida), FE-033 (M3 redigida) | Total |
| RF-027 | DRS §3.4.4, RF027 | BE-013 (M0 redigida), BE-047 (M3 redigida), BE-053 (M3 redigida), BE-054 (M3 redigida), FE-034 (M3 redigida) | Total |
| RF-028 | DRS §3.5.1, RF028 | BE-016 (M1 redigida), FE-010 (M1 redigida) | Total |
| RF-029 | DRS §3.5.2, RF029 | BE-002 (M0 redigida), BE-005 (M0 redigida), BE-007 (M0 redigida), FE-006 (M0 redigida), FE-009 (M0 redigida) | Total |
| RF-030 | DRS §3.5.3, RF030 | BE-048 (M4 redigida), FE-035 (M4 redigida) | Total |
| RF-031 | DRS §3.5.4, RF031 | BE-049 (M4 redigida), FE-036 (M4 redigida) | Total |
| RF-032 | DRS §3.5.5, RF032 | BE-004 (M0 redigida), BE-050 (M4 redigida), FE-037 (M4 redigida), FE-038 (M4 redigida) | Total |
| RNF-001 | DRS §4.1.1, NF001 | FE-012 (M1 redigida), FE-013 (M1 redigida) | Total |
| RNF-002 | DRS §4.1.2, NF002 | FE-015 (M1 redigida), FE-016 (M1 redigida), FE-018 (M1 redigida) | Total |
| RNF-003 | DRS §4.1.3, NF003 | FE-002 (M0 redigida), FE-007 (M0 redigida), FE-027 (M2 redigida) | Total |
| RNF-004 | DRS §4.1.4, NF004 | FE-013 (M1 redigida), FE-015 (M1 redigida), FE-021 (M2 redigida) | Total |
| RNF-005 | DRS §4.2.1, NF005 | BE-033 (M2 redigida), BE-036 (M2 redigida), FE-029 (M2 redigida) | Total |
| RNF-006 | DRS §4.2.2, NF006 | BE-014 (M0 redigida), BE-015 (M0 redigida) | Total |
| RNF-007 | DRS §4.2.3, NF007 | BE-015 (M0 redigida) | Total |
| RNF-008 | DRS §4.2.4, NF008 | BE-035 (M2 redigida), FE-022 (M2 redigida), FE-031 (M3 redigida) | Total |
| RNF-009 | DRS §4.3.1, NF009 | BE-019 (M1 redigida), BE-032 (M2 redigida), BE-051 (M4 redigida) | Total |
| RNF-010 | DRS §4.3.2, NF010 | BE-020 (M1 redigida), BE-051 (M4 redigida), BE-052 (M4 redigida) | Total |
| RNF-011 | DRS §4.3.3, NF011 | BE-045 (M3 redigida), FE-032 (M3 redigida), BE-052 (M4 redigida) | Total |
| RNF-012 | DRS §4.4.1, NF012 | BE-002 (M0 redigida), BE-005 (M0 redigida), FE-004 (M0 redigida), FE-009 (M0 redigida), BE-030 (M2 redigida) | Total |
| RNF-013 | DRS §4.4.2, NF013 | BE-007 (M0 redigida), BE-008 (M0 redigida), BE-009 (M0 redigida), FE-004 (M0 redigida), FE-005 (M0 redigida) | Total |
| RNF-014 | DRS §4.4.3, NF014 | BE-013 (M0 redigida), BE-045 (M3 redigida), BE-053 (M3 redigida), BE-054 (M3 redigida), FE-033 (M3 redigida), BE-052 (M4 redigida) | Total |
| RNF-015 | DRS §4.4.4, NF015 | BE-004 (M0 redigida), BE-031 (M2 redigida), FE-028 (M2 redigida), BE-049 (M4 redigida), BE-050 (M4 redigida), FE-037 (M4 redigida) | Total |
| RNF-016 | DRS §4.4.5, NF016 | BE-010 (M0 redigida), BE-011 (M0 redigida), BE-012 (M0 redigida), FE-008 (M0 redigida), BE-028 (M1 redigida), BE-043 (M2 redigida), BE-048 (M4 redigida), FE-035 (M4 redigida), FE-038 (M4 redigida), FE-042 (M0 redigida) | Total |
| RNF-017 | DRS §4.4.6, NF017 | BE-038 (M2 redigida), FE-041 (M2 redigida) | Total |
| RNF-018 | DRS §4.5.1, NF018 | FE-003 (M0 redigida), FE-031 (M3 redigida) | Total |
| RNF-019 | DRS §4.5.2, NF019 | FE-003 (M0 redigida), FE-007 (M0 redigida), FE-012 (M1 redigida), FE-027 (M2 redigida), FE-031 (M3 redigida) | Total |
| RNF-020 | DRS §4.6.1, NF020 | FE-001 (M0 redigida), FE-003 (M0 redigida) | Total |
| RNF-021 | DRS §4.6.2, NF021 | BE-003 (M0 redigida), FE-002 (M0 redigida), FE-013 (M1 redigida), FE-019 (M1 redigida), FE-020 (M1 redigida), FE-025 (M2 redigida), FE-040 (M2 redigida), FE-036 (M4 redigida) | Total |
| RNF-022 | DRS §4.6.3, NF022 | BE-034 (M2 redigida) | Total |
| RNF-023 | DRS §4.7.1, NF023 | FE-031 (M3 redigida), FE-032 (M3 redigida) | Total |
| RNF-024 | DRS §4.7.2, NF024 | BE-001 (M0 redigida), BE-014 (M0 redigida) | Total |
| RNF-025 | DRS §4.7.3, NF025 | FE-030 (M3 redigida) | Total |
| RN-001 | DRS §2.5, RN01 | BE-017 (M1 redigida), BE-020 (M1 redigida), BE-021 (M1 redigida), BE-024 (M1 redigida), BE-029 (M1 redigida), FE-017 (M1 redigida) | Total |
| RN-002 | DRS §2.5, RN02 | BE-016 (M1 redigida), BE-018 (M1 redigida), BE-021 (M1 redigida) | Total |
| RN-003 | DRS §2.5, RN03 | BE-019 (M1 redigida), BE-021 (M1 redigida), BE-024 (M1 redigida) | Total |
| RN-004 | DRS §2.5, RN04 | BE-022 (M1 redigida), BE-023 (M1 redigida), FE-014 (M1 redigida) | Total |
| RN-005 | DRS §2.5, RN05 | BE-006 (M0 redigida), BE-025 (M1 redigida), BE-027 (M1 redigida) | Total |
| RN-006 | DRS §2.5, RN06 | BE-021 (M1 redigida), BE-027 (M1 redigida) | Total |
| RN-007 | DRS §2.5, RN07 | BE-005 (M0 redigida), BE-030 (M2 redigida), BE-031 (M2 redigida), BE-032 (M2 redigida), BE-037 (M2 redigida), BE-043 (M2 redigida), FE-032 (M3 redigida) | Total |
| RN-008 | DRS §2.5, RN08 | BE-036 (M2 redigida), FE-022 (M2 redigida) | Total |
| RN-009 | DRS §2.5, RN09 | BE-038 (M2 redigida), BE-039 (M2 redigida), BE-040 (M2 redigida), BE-042 (M2 redigida), FE-024 (M2 redigida), FE-026 (M2 redigida), FE-041 (M2 redigida) | Total |
| RN-010 | DRS §2.5, RN10 | BE-044 (M3 redigida), BE-045 (M3 redigida) | Total |
| RN-011 | DRS §2.5, RN11 | BE-047 (M3 redigida), BE-053 (M3 redigida), BE-054 (M3 redigida), FE-034 (M3 redigida) | Total |
| RN-012 | DRS §2.5, RN12 | BE-015 (M0 redigida), BE-033 (M2 redigida), BE-036 (M2 redigida), BE-041 (M2 redigida), BE-042 (M2 redigida), BE-046 (M3 redigida) | Total |
| UI-001 | `apps/frontend/AGENTS.md`, “Regra de Layout e UI”, “Estilo visual”, “UX” | FE-001 (M0 redigida), FE-003 (M0 redigida) | Total |
| UI-002 | `apps/frontend/AGENTS.md`, “UX” | FE-002 (M0 redigida), FE-035 (M4 redigida) | Total |
| UI-003 | Design System §§1–7, 25–26, 29.1 | FE-001 (M0 redigida) | Total |
| UI-004 | Design System §8, 29.2 | FE-001 (M0 redigida) | Total |
| UI-005 | Design System §§9–10, 13, 29.3 | FE-001 (M0 redigida) | Total |
| UI-006 | Design System §11, 23, 29.6, 30 | FE-002 (M0 redigida) | Total |
| UI-007 | Design System §§12, 19, 21, 29.3–29.4 | FE-002 (M0 redigida) | Total |
| UI-008 | Design System §14, 20.1 | FE-003 (M0 redigida) | Total |
| UI-009 | Design System §§17, 31 | FE-015 (M1 redigida) | Total |
| UI-010 | Design System §§18, 32 | FE-021 (M2 redigida), FE-022 (M2 redigida), FE-023 (M2 redigida) | Total |
| UI-011 | Design System §20, 29.5 | FE-003 (M0 redigida), FE-015 (M1 redigida) | Total |
| UI-012 | Design System §§5–6, 21, 29.7, 30 | FE-002 (M0 redigida), FE-021 (M2 redigida), FE-023 (M2 redigida) | Total |
| UI-013 | Design System §§22–24, 35–36 | FE-002 (M0 redigida) | Total |
| UI-014 | Design System §27 | FE-001 (M0 redigida) | Total |
| UI-015 | Design System §§29–34, 37 | FE-002 (M0 redigida), FE-003 (M0 redigida) | Total |
| UI-016 | `apps/frontend/AGENTS.md`, “This is NOT the Next.js you know” | FE-001 (M0 redigida) | Total |

## Verificações e limites do lote

- **Cobertura de plano:** 85/85 requisitos/diretrizes têm ao menos uma spec mapeada; sem ID órfão. **Documentação M0–M4:** 85 itens com todas as specs redigidas em 96 arquivos (54 BE, 42 FE). Estados: 85 total, 0 parcial, 0 pendente. Conformidade operacional/jurídica permanece distinta.
- **Telas explicitamente desenhadas nos docs de front:** Agenda → FE-015/016/018 (M1 redigida); Prontuário → FE-021/022/023 (M2 redigida). Layouts das demais telas são propostas Q-14.
- **Desvios registrados:** RN-008 adendo sempre; RNF-013 inatividade interna 30 min; RNF-009 metas Q-22; RNF-022 compatibilidade estrutural; RN-005 segundo lembrete; RN-009/RNF-017 assinatura simulada parcial; RNF-014 mídia parcial.
- **Operação pendente:** RNF-006/007/024 dependem de infraestrutura real e medições; RNF-004 requer teste com usuários após treinamento; RNF-003/019/020/021/023 exigem verificação transversal quando as telas forem implementadas.
- **Implementação:** escopo local implementável de M0 concluído em 01/11/2026; evidências por spec em `_work/03-implementation-progress.md` e na seção abaixo. Cobertura documental continua distinta de homologação jurídica/operacional e da implementação M1–M4.
- **Fechamento documental:** 32 RF, 25 RNF, 12 RN e 16 UI cobertos por 96 specs (54 BE, 42 FE); **sem requisito sem cobertura**. Agenda → FE-015/016/018; Prontuário → FE-021/022/023. Os 96 IDs são únicos, as dependências seguem a ordem topológica sem ciclo e todos os arquivos BE/FE têm as oito seções do template e critérios de aceite Dado/Quando/Então. Este resultado mede redação e não execução dos testes.

## Riscos arquiteturais aprovados A-01–A-10

| Risco | Documento/spec onde se aplica |
| --- | --- |
| A-01, A-02, A-03 | `backend/architecture.md`, BE-001/002/003 |
| A-04 | `shared/data-model.md`, `shared/api-contracts.md`, `shared/access-policy.md`, BE-003/005, FE-004 |
| A-05 | BE-020 (M1), `shared/business-rules.md` RN-001 |
| A-06 | `backend/architecture.md`, BE-006/013/014/015, BE-038/045/047 |
| A-07 | `backend/architecture.md`, `04-open-questions.md` P-04, BE-045/047 |
| A-08 | `shared/data-model.md`, BE-002 |
| A-09 | `03-implementation-order.md`, BE-004/005/016/020 |
| A-10 | `shared/performance-scenario.md`, BE-014/015/051/052 |

A cobertura documental está completa. Ao implementar, atualizar por requisito somente a cobertura efetivamente entregue e revisar os estados de limitação. “Total” documental nunca substitui a verificação de implantação/segurança.

## Cobertura implementada de M0

| Spec | Requisitos | Evidência | Limite |
| --- | --- | --- | --- |
| BE-001 | RNF-024 parcial | Configuração, composição e bootstrap; 3 testes Node aprovados e lint | Hospedagem nacional real ainda não comprovada |
| BE-002 | RF-001/RF-029/RNF-012 parcial | Migration e 3 testes PostgreSQL, lint | Casos de uso e autorização em specs posteriores |
| BE-003 | RNF-021 parcial | Testes HTTP de validação/404/409/500 sanitizado e lint | Mensagens dos módulos ainda serão integradas |
| BE-004 | RF-032/RNF-015 parcial | Testes de rollback, metadados e imutabilidade no PostgreSQL | Consulta/exportação BE-050; operação produtiva pendente |
| BE-005 | RF-029/RNF-012/RN-007 parcial | Guard HTTP, IDOR, DPO, revogação imediata e último admin sob concorrência; lint | Autenticador BE-008; vínculo clínico BE-030 permanece fechado |
| BE-006 | RF-013/RN-005 parcial | Outbox concorrente/idempotente, caixa local, política de preferência, retry e bloqueio de consentimento; worker ativo no runtime; convite e reset entregues em caixa dev e consumidos no browser; testes e lint | Lembretes BE-025 integrados; validação jurídica P-01 e provedor produtivo pendentes |
| BE-007 | RF-029/RNF-013 parcial | Seed em banco vazio, convite de uso único/expiração/reenvio/RBAC, revisão de inatividade, bcrypt; testes e lint | Login/MFA em BE-008; operação do job e provedor produtivo pendentes |
| BE-008 | RF-002/RNF-013 parcial | TOTP, login interno e de paciente consentido, JWT, refresh rotativo/reuse, idle, lock, cookies/Origin/CSRF; testes e lint | Domínio real de implantação não homologado; consentimento jurídico P-01 |
| BE-009 | RF-003/RF-005/RNF-013 parcial | Reset sem enumeração, limite, expiração/uso único, histórico, revogação, e-mail novo confirmado, telefone presencial; envio a paciente revalida consentimento | Provedor de e-mail produtivo e parecer P-01 pendentes |
| BE-010 | RF-001/RNF-016 parcial | CPF validado/único sob concorrência, perfis, vínculos e isolamento de dependentes; cadastro digital/presencial com aceite transacional publicado em BE-011; menor sem contato próprio com responsável/termo passou no browser e PostgreSQL (P-21) | Exceções legais e contato de menor P-01 pendentes |
| BE-013 | RF-020/RF-026/RF-027/RNF-014 parcial | Storage AES-256-GCM, MIME real, limite/quantidade, FileObject, link HMAC, auditoria de download; upload/recibo de termo com browser real | POST genérico planejado para primeiro recurso M2/M3 (P-20); scanner real e regras clínicas em milestones posteriores |
| BE-011 | RF-004/RNF-016 parcial | Termos versionados e imutáveis, aceite/recusa/revogação auditados, cadastro transacional, evidência presencial cifrada, bloqueio imediato de portal/notificações, IDOR negado; suíte final M0 24/24 integrações, 20/20 Node, 2/2 Vitest e lint | P-01 base legal e retenção final aguardam jurídico |
| BE-012 | RF-005/RNF-016 parcial | Pedidos próprios/dependentes, prazo configurável, fila DPO/admin de fallback, metadados de consentimento auditados, decisões com retenção explícita e exportação M0 cifrada e auditada; teste dedicado e lint | P-01 impede decisão final de eliminação e canal assistido pós-revogação; exportação de módulos futuros ainda não existe |
| BE-014 | RNF-006/RNF-024 parcial | Health/readiness, logs estruturados sanitizados, métricas e alertas por rota/job/fila, registro auditado de manutenção com limites parametrizados; 2 testes Node/1 integração e lint | Destino de alertas, aviso externo efetivo, hospedagem nacional, escala e SLA mensal exigem ambiente P-07 |
| BE-015 | RNF-007/RNF-006/RN-012 parcial | pgBackRest completo/incremental + WAL contínuo, snapshots de arquivos AES-GCM com chave segregada, restore isolado de banco/WAL/arquivo, alerta em falha; 3 testes Node e ensaio local documentado | RPO/RTO de produção, localidade brasileira secundária, agenda ativa, retenção clínica real e rotação de gravação revogada exigem P-07/P-01/P-03 e módulos M2/M3 |
| FE-001 | UI-001/UI-003/UI-004/UI-005/UI-014/UI-016; RNF-020 parcial | Tokens e fontes conferidos, `pt-BR`, tema persistido e alternador; Firefox headless confirmou recarga, foco e escolhas, contraste semântico ≥ 4,5:1, lint/build aprovados | Conferência visual do primeiro paint e homologação manual pendentes |
| FE-002 | UI-002/UI-006/UI-007/UI-012/UI-013/UI-015; RNF-003/RNF-021 parcial | Button 44–48 px, campo com label/ajuda/erro ARIA, status com texto/ícone, Card e estados; renderização SSR e mensagens reais de API, lint/build aprovados | Revisão manual com leitor de tela pendente |
| FE-003 | UI-001/UI-008/UI-011/UI-015; RNF-018/019/020 parcial | Shell, diálogo mobile, rota ativa e filtros por perfil; Firefox real 360/760/761/1050/1280 px sem overflow; lint/build | Revisão manual com leitor de tela e dispositivo real pendente |
| FE-004 | RF-002/RNF-012/RNF-013 parcial | Cliente HTTP, token em memória, refresh serializado, CSRF, guard visual e ambiente público Zod; 3 testes Node, login/refresh/cookies reais no browser, sem token em localStorage; lint/build | Homologação do domínio/cookies de implantação e leitor de tela pendentes |
| FE-005 | RF-002/RNF-013 parcial | Login de paciente e TOTP real de admin/recepção com backend, destino por papel e 360 px; lint/build original. Ajuste QR de cadastro em 13/11/2026: 4/4 Firefox com API simulada, decodificação da URI, chave manual, dois temas/360 px e lint | Revisão manual de teclado/leitor de tela pendente; build não repetido no ajuste QR |
| FE-006 | RF-003/RF-029 parcial | Convite do admin até ativação e recuperação do paciente até nova senha no browser/backend/caixa dev; inspeção e remoção de token da URL, links expirados em mock, 360 px; lint/build | Revisão manual com leitor de tela e provedor produtivo pendentes |
| FE-007 | RF-001/RF-004/RNF-003/RNF-019 parcial | Autocadastro/aceite/login adulto no browser/backend; dependente, recusa, duplicidade e estados no browser com API simulada; Zod, 360 px, lint/build | Revisão manual de teclado/leitor de tela e P-01 pendentes |
| FE-008 | RF-004/RF-005/RNF-016 parcial | Histórico/pedido e reaceite de termo novo no browser/backend; contato, revogação e confirmação em browser com API simulada; auth/consent PostgreSQL, 360 px, lint/build | Revisão manual com leitor de tela e P-01 pendentes |
| FE-009 | RF-029/RNF-012 parcial | Listagem e convite/ativação real no browser/backend; papéis, DPO, conflito e gestor em browser com API simulada; AccessStore PostgreSQL, 360 px, lint/build | Revisão manual com leitor de tela e P-08 pendentes |
| FE-039 | RF-001/RF-004 parcial | Menor/guardião/termo/upload/recibo no browser/backend, CPF e arquivo inválido em mock, PostgreSQL 2/2, 360 px, lint/build | Revisão manual com leitor de tela e P-01 pendentes |
| FE-042 | RF-004/RNF-016 parcial | Tela real de publicação/admin, revisão, schema Zod,201 e recarga;11 casos Firefox, lote26/26, cliente6/6, lint221/91 e backend5/5 | P-01 e leitor de tela manual pendentes; sem build repetido |

## Cobertura implementada de M1

| Spec | Requisitos | Evidência | Limite |
| --- | --- | --- | --- |
| BE-016 | RF-028/RN-002 parcial | Catálogo versionado e seguro, duração antiga preservada e nova duração vigente comprovadas; impacto real de inativação/modalidade integrado; testes e lint | Resolução por cancelamento comprovada; FE-010 implementada localmente |
| BE-017 | RF-007/RF-008/RN-001 parcial | Sala unitária/versionada, unicidade/RBAC/auditoria; inativação com impacto recusada, sala inativa e ausência de sala livre recusadas em confirmação real | Resolução por cancelamento comprovada; FE-010 implementada localmente |
| BE-018 | RF-011/RN-002 parcial | Grade/fuso/versionamento/RBAC, bloqueio de edição incompatível, emergência preserva reservas e enfileira avisos idempotentes; testes e lint | FE-011 implementada localmente; resolução por BE-022/023 usa rotas próprias |
| BE-019 | RF-006/RN-003/RNF-009 parcial | Disponibilidade por duração/modalidade, grade/bloqueios/salas e reservas reais; antecedência e próxima data verificadas; testes e lint | FE-012/015/017 integradas localmente; ensaio formal BE-051 pendente |
| BE-020 | RF-008/RN-001/RNF-010 parcial | Exclusões GiST profissional/sala, idempotência, hold/expiração e troca/rollback; fixtures corrigidas 5/5 e corrida HTTP comprovada | Encaixe BE-024 comprovado; carga BE-051 pendente |
| BE-021 | RF-007/RN-001/RN-002/RN-003/RN-006 parcial | Confirmação transacional/idempotente, consentimento/representação, duração, salas, impacto administrativo/emergencial e outbox; 9/9 integrações e lint | Lembretes BE-025 e front FE-013/016 integrados; homologação jurídica/operacional separada |
| BE-022 | RF-009/RN-004 parcial | Reagendamento atômico/idempotente, listagem própria/dependentes, origem clínica, versões, prazo, representação e outbox; 9/9 testes HTTP/PostgreSQL; confirmação junto 18/18 e lint | Novos lembretes integrados por BE-025; FE-014/016 integradas localmente |
| BE-023 | RF-010/RN-004 parcial | Cancelamento/liberação/histórico/outbox e evento durável de oportunidade; 9/9 integrações, com reagendamento 18/18; prazo/representação/profissional próprio/revogação/corrida/rollback e inativação resolvida | Consumo de oferta BE-024 comprovado; lembretes BE-025 e front FE-014/016 integrados; tratamento pós-revogação segue P-01 |
| BE-024 | RF-012/RN-001/RN-003 parcial | Fila/FIFO/hold/expiração/aceite concorrente e encaixe, com representação, revogação, contato assistido e rollback; 17/17 integrações; regressão completa 78/78 e lint | FE-017 integrada localmente; medição BE-051 e parâmetros provisórios P-29/Q-16 pendentes |
| BE-025 | RF-013/RN-005 parcial | Jobs transacionais/reconciliação/worker, teto global, dispatcher atual, payload mínimo cifrado, resposta append-only/projeção própria e espera só após cancelamento; 14/14 integrações específicas, regressão completa 101/101 e lint | Endereço definitivo P-30, jurídico P-01, provedor produtivo e preparo remoto M3 pendentes; interface M1 em FE-014/015 |
| BE-026 | RF-014 parcial | Check-in imutável/transacional, fila própria e agenda administrativa, atraso por parâmetro, identidade por papel, paginação e remarcação assistida; 9/9 integrações específicas, regressão final 101/101 e lint | FE-015/018 integradas; jurídico P-01 pendente; nenhuma autorização clínica antes de BE-030 |
| BE-027 | RF-015/RN-005/RN-006 parcial | Conferência e decisão manual, histórico imutável/cifrado, penalidade derivada por calendário, correção/reversão, aviso à recepção e encerramento de reserva com histórico; 10/10 específicas, regressão 111/111, Node 26/26, Vitest 2/2 e lint | FE-015/018 integradas com histórico P-53; parâmetro Q-16 e interpretação P-32 aguardam clínica, P-01 jurídico; sem indicadores M4 antecipados |
| BE-028 | RF-001/RF-016/RNF-016 parcial | CSV validado/cifrado, prévia sem writes, confirmação parcial/idempotente, origem e histórico imutáveis; 12/12 específicas, consentimento M0 2/2, Node 26/26, Vitest 2/2 e lint | FE-019 integrada; adendo cadastral P-33 pendente; dados reais/retenção/corte P-01/P-07; nenhuma evolução clínica fabricada |
| BE-029 | RF-007/RF-008/RN-001 parcial | CSV/relatório privado, transação retomável por linha, colisões com marcação normal pela barreira BE-020, histórico/origem e ausência de avisos; regressão 136/136 e revisão específica 14/14, Node/Vitest/lint | FE-020 integrada; dados reais/corte P-07 pendentes; identidade demonstrativa e decisões P-34 |
| FE-010 | RF-028/RF-007 parcial | Catálogo administrativo conectado ao cliente HTTP; formulários, paginação/estado, RBAC visual e revisão de impacto; Firefox com API simulada 7/7, cliente HTTP 4/4, lint/build | Leitor de tela e homologação manual pendentes; RF-009/010 visual integrado em FE-015/016; backend/constraints verificados em BE-016/017 |
| FE-011 | RF-011 parcial | Editor completo/versionado, perfil próprio ou seleção administrativa, vigência/bloqueios/fuso/impacto; Firefox7/7, regressão browser14/14, fuso3/3, lint/build | Leitor de tela e homologação manual; resolução operacional visual integrada em FE-015/016 |
| FE-012 | RF-006/RNF-001/RNF-019 parcial | Busca/catálogos paginados, datas civis, modalidade e seleção sem reserva, próxima data e expiração; Firefox6/6, regressão20/20, 360px e lint/build | Confirmação FE-013 e espera FE-017 integradas; leitor de tela e ensaio RNF-001 com participantes pendentes |
| FE-013 | RF-007/RF-008/RNF-001/RNF-021/RNF-004 parcial | Revisão, sujeitos, idempotência de aba, duplicidade/alternativas e recibo201; Firefox8/8, regressão28/28, cliente6/6, nonce2/2 e lint/build | Caminho Minhas consultas integrado por FE-014; ensaios com usuários/leitor de tela e homologação pendentes |
| FE-014 | RF-009/RF-010/RN-004 parcial | Consultas próprias/dependentes, paginação/view, política do servidor e diálogos de alteração/cancelamento; Firefox9/9, regressão37/37, revisão17/17, nonce3/3 e lint/build | Leitor de tela/ensaio com usuários e homologação pendentes; operação de sala BE-023 verificada separadamente |
| FE-015 | RF-006/RF-014/RF-015/RNF-002/RNF-004/UI-009/UI-011 parcial | Dia/fuso, grade, filtros, totais/paginação, detalhes/flags; Firefox7/7, lint/build, backend147/147 | Agendar/alterar/cancelar FE-016 integrados; ações FE-018 integradas e dois cliques automatizados; treinamento e leitor de tela manual pendentes |
| FE-016 | RF-007/RF-009/RF-010/RNF-002 parcial | Painel CPF/horário/sala, duplicidade, origem/razão, idempotência, 201/200 e preservação de contexto/foco; 11 casos específicos, regressão54/54+1/1, lint/build e backend152/152 | Ensaio com pessoas e leitor de tela manual pendentes; ações de chegada integradas por FE-018 |
| FE-017 | RF-012/RN-001 parcial | Inscrição/saída própria/dependentes/assistida, fila/oferta/expiração, aceite idempotente e encaixe justificado com sala/fuso; Firefox15/15, regressão70/70, cliente6/6, nonce3/3, lint/build e backend156/156 | Leitor de tela/homologação manual, parâmetros Q-16 e carga BE-051 pendentes; pausa histórica retomada em24/11/2026 |

| FE-018 | RF-014/RF-015/RNF-002 parcial | Chegada, atraso, conferência manual, classificação/correção, histórico P-53, papéis e foco;11/11 browser e11/11 integrações; regressão integral124/124 e revisão52/52 aprovadas | Homologação manual/leitor de tela, parâmetros Q-16 e jurídico P-01 pendentes |
| FE-019 | RF-001/RNF-021 parcial | CSV real, prévia/relatório400 Zod, CPF/erros, hash/nonce/replay/consulta/invalidação/RBAC;9/9 específicas e regressão19/19 importações, cliente7/7 e lint | Dados reais/corte P-07 e leitor de tela manual pendentes |
| FE-020 | RF-007/RF-008/RNF-021 parcial | CsvImport compartilhado, projeção P-55/fuso, conflito parcial/replay/retomada, ligação ao dia e origem/importador;10 casos específicos,19/19 importações e14/14 backend | Dados reais/corte P-07 e leitor de tela manual pendentes; carga formal é BE-051 |

**Verificação integrada em 05/11/2026:** suíte selecionada de M1 com 13/18 aprovações e cinco falhas em fixtures de BE-020 incompatíveis com a nova FK de consultas. Lint do monorepo aprovado; M1 permanece parcial. Detalhes em `_work/07-m1-implementation-progress.md`.

**Continuação BE-021 em 05/11/2026:** os resultados 13/18 e cinco falhas acima são históricos. Fixtures corrigidas: reserva 5/5; confirmação e impactos de catálogo/salas/grade/emergência 9/9; testes Node 25/25, Vitest 2/2 e lint aprovados. Versão de notificação ampliada para BIGINT após dois overflows em regressão; autenticação/convites/confirmação 13/13 após correção. Regressão completa repetida em andamento. BE-021 implementada localmente; BE-016/017 aguardam exercício de resolução por BE-022/023; RNF-009/010 permanecem dependentes de BE-051.

**Regressão completa até BE-022 — 05/11/2026:** 52/52 integrações backend, 25/25 testes Node e 2/2 Vitest passaram; lint backend aprovado em 159 arquivos. Este resultado substitui as falhas históricas relatadas acima. BE-023–029 e FE-010–020 permanecem pendentes.

**Regressão completa até BE-023 — 05/11/2026:** 61/61 integrações backend, 25/25 testes Node e 2/2 Vitest passaram; lint backend aprovado em 162 arquivos. Resolução por cancelamento comprovou inativação de profissional/especialidade/sala com histórico preservado. Restam BE-024–029 e FE-010–020; M1 continua incompleto.

**Regressão completa até BE-024 — 05/11/2026:** 78/78 integrações backend, 25/25 testes Node e 2/2 Vitest aprovados; lint backend em 172 arquivos. Oferta da espera e encaixe integraram a barreira transacional. Restam BE-025–029 e FE-010–020; M1 segue ativo.


**Regressão completa até BE-025 — 12/11/2026:** 91/91 integrações backend, 25/25 testes Node, 2/2 Vitest e lint em 180 arquivos aprovados, sem `tsc`. Restam BE-026–029 e FE-010–020; M1 continua ativo. Mudanças desta continuação ainda sem commit por solicitação do usuário.

**Fechamento local BE-025/026 — 12/11/2026:** 101/101 integrações backend, 25/25 testes Node, 2/2 Vitest e lint em 188 arquivos aprovados; nenhum `tsc`. Lembretes incluem fallback quando não há adaptador externo ativo, e a confirmação de contato já enfileirada também respeita revogação. Check-in/fila/agenda e resolução assistida de atraso integrados sem acesso clínico. Restam BE-027–029 e FE-010–020; M1 permanece incompleto. Nenhum commit criado nesta continuação.

**Fechamento local BE-027 — 12/11/2026:** 111/111 integrações backend, 26/26 Node, 2/2 Vitest e lint em 198 arquivos aprovados; nenhum `tsc`. Ausências manuais, correções e RN-006 integradas a confirmação/espera e agenda administrativa. Restam BE-028/029 e FE-010–020; M1 continua ativo, sem novos commits.

**Fechamento backend M1 — 12/11/2026:** BE-016–029 implementadas localmente. Regressão completa 136/136, Node 26/26, Vitest 2/2 e lint aprovados; revisão final BE-029 14/14 após seleção de sala ativa homônima. Não equivale à conclusão de M1: FE-010–020 ainda pendentes. Sem novos commits.

**Dependência FE-011 em correção (13/11/2026):** P-36 registra extensão técnica BE-018 para snapshot completo de edição e perfil profissional da sessão. Correção implementada: 4/4 integrações específicas e 5/5 de catálogo/grade anterior, Node26/26, Vitest2/2 e lint aprovados; FE-011 deve usar snapshot completo, nunca a projeção por janela.

**Dependência FE-013 em correção (13/11/2026):** P-39 completa a projeção administrativa de nomes da própria consulta em BE-021; projeção implementada, 2/2 integrações específicas e regressão integral143/143 aprovadas; Node26/26, Vitest2/2 e lint aprovados. As nove falhas da primeira execução provinham do banco-base de teste ainda sem migrations, corrigido exclusivamente no PostgreSQL descartável.

**FE-013 iniciada (13/11/2026):** P-40 registra revisão, nonce persistido sem payload e recibo somente após201; implementação/testes em andamento, sem declarar cobertura concluída.


**Dependência FE-014 em correção (13/11/2026):** P-41 completa BE-022 com política/fuso/última origem da lista própria; testes pendentes antes da implementação FE-014. Sem ampliar acesso ao histórico.

**P-41 verificada:** projeção inicial22/22 e complemento de visão12/12 (3 específicas+9 remarcação) aprovados; acesso/prontuário inalterados. FE-014 inicia conforme P-42; resultado local/testes ainda pendentes.

**Dependência FE-015 em correção:** P-43 acrescenta contexto temporal autoritativo à agenda BE-026; testes em andamento antes da UI. Demais permissões preservadas.

**P-43 verificada (13/11/2026):** 10/10 integrações de chegada/agenda/fila e lint216 aprovados; FE-015 pode iniciar sem presumir fuso/relógio do navegador.

**Regressão backend após P-41/P-43 (13/11/2026):** 147/147 integrações aprovadas no PostgreSQL17 descartável; novas projeções/visões não alteraram o restante de M0/M1. Sem tsc/commit.

**Dependência FE-016 em correção:** P-45 define opções de sala BE-021 antes do formulário da recepção; código e testes desta correção ainda em andamento. FE-016 segue pendente.

**P-45 verificada (13/11/2026):** opções de sala passaram13/13 no lote (9 confirmação+4 novas),4/4 após auditoria de sujeito, Node26/26, Vitest2/2 e lint backend219/front76. Regressão147/147 é anterior a esta adição; não somar como151/151. FE-016 continua pendente, com dependência técnica agora implementada.

**Complemento de dependência FE-016:** P-46 corrige origem/prazo da agenda BE-026; testes pendentes antes da implementação da UI. Preservar lastChange=null para profissional e não expor motivos de alteração.

**P-46 verificada (13/11/2026):** origem/prazo operacional preservam restrição por perfil e dados mínimos. 14/14 integrações de chegada/agenda/política e revisão4/4 incluindo parse Zod aprovadas; lint backend219/front76. Última regressão integral147/147 antecede P-45/P-46; não declarar cobertura integral nova sem executá-la. FE-016–020 e ações da agenda continuam pendentes.

**FE-016 iniciada:** decisões de UI P-47 registradas antes do código, usando dependências P-45/P-46 verificadas. Testes e cobertura ainda em andamento.

**Fechamento FE-016 —13/11/2026:** frontend54/54 mais revisão1/1, cliente6/6, nonce3/3, lint/build e regressão backend152/152 aprovados. Substitui a limitação de full147/147 anterior a P-45/P-46. Restam FE-017–020 e integração de chegada FE-018; M1 continua incompleto.

**Dependência FE-017 em correção:** BE-019/P-48 acrescenta contexto temporal mínimo de agendamento para paciente/gestor. Verificação pendente; UI FE-017 ainda não iniciada.

**P-48 verificada:** contexto mínimo BE-019 passou1/1 integração (cinco perfis/MFA/OpenAPI) e lint220, sem ampliar acesso a dados. Próxima correção BE-024/P-49 antes do formulário de encaixe FE-017.

**Dependência FE-017/P-49 em correção:** BE-024 passa a fornecer opções de sala fora da grade com permissão de encaixe. Testes pendentes; nenhuma UI FE-017 implementada ainda.

**P-49 verificada —13/11/2026:** salas de encaixe BE-024 passaram15/15 no lote (6 opções+9 confirmação), incluindo gestor, grade regular recusada, sala/agenda ocupada e ausência de hold/duplicação; lint220. Endpoint regular preservado. FE-017 continua sem UI; full152/152 informado no fechamento FE-016 é anterior a P-48/P-49.

**Dependência FE-017/P-50 em correção:** identificar paciente por CPF para gestor de encaixe exige projeção mínima, preservando cadastro presencial restrito. Testes pendentes antes da UI.

**P-50 verificada:**7/7 integrações de opções/candidato de encaixe aprovadas; gestor recebe somente ID/nome e segue sem cadastro presencial. **FE-017 iniciada conforme P-51**, sem alegar cobertura concluída.

**Fechamento FE-017 e pausa solicitada — 13/11/2026:** 15/15 casos específicos e regressão completa frontend70/70 Firefox com APIs simuladas; integrações HTTP/PostgreSQL backend156/156, cliente6/6, nonce3/3, lint backend220/front86 e build Next aprovados. O resultado integral substitui a limitação do full152 anterior a P-48/P-49/P-50. Busca vazia FE-012 integrada à espera. FE-015 permanece parcial nas ações FE-018; restam FE-018/019/020 para M1. Execução pausada por solicitação expressa do usuário, sem iniciar essas specs e sem criar commits. Evidências em `_work/07-m1-implementation-progress.md`.

**Complemento de correção P-52 em implementação —13/11/2026:** FE-042 documentada para publicação administrativa do termo (RF-004/RNF-016), precedida de compatibilidade BE-011 e seguida de correções de estado FE-007/039. Sem cobertura de código/testes declarada ainda; M1 continua pausada.

**Correção M0/P-52 concluída —13/11/2026:** termo ausente era falta de publicação; FE-042 fornece tela real para admin/MFA, BE-011 admite vigência imediata pelo servidor e FE-007/039 distinguem ausência/erro, permitem retry e invalidam aceite/evidência na troca de versão.26/26 Firefox (11 FE-042+5 FE-007+6 FE-039+4 MFA),5/5 integrações HTTP/PostgreSQL,6/6 cliente e lint221/91 aprovados. Sem mock no produto, migração, publicação automática de texto, tsc ou commit. Evidências em `_work/09-consent-publication-fix.md`. M1 continua pausada.

**FE-018 implementada localmente —24/11/2026:**9/9 browser e11/11 integrações ausência/histórico P-53, lint do escopo aprovados. FE-015 fecha integração de ações de chegada/ausência; ensaio de usabilidade/treinamento e leitor de tela continuam pendentes. Restam FE-019/020; M1 ainda incompleta.

**FE-019 implementada localmente —24/11/2026:**9/9 Firefox,7/7 cliente HTTP e lint98 aprovados. Importação demonstrativa usa contrato real, sem criar acesso digital. Resta FE-020 e auditoria final M1.

**Fechamento local de implementação M1 —24/11/2026:**25/25 specs com código implementado (BE-016–029, FE-010–020); ações de FE-015 integradas.160/160 integrações HTTP/PostgreSQL com saída0,26/26 Node,2/2 Vitest;124/124 Firefox na regressão e52/52 na revisão posterior (conjuntos sobrepostos); cliente7/7, nonce3/3, fuso3/3, lint backend213/front100 e build Next aprovados.85/85 IDs do inventário aparecem na matriz, referências conferidas nos96 metadados, grafo sem ciclo e template preservado. Auditoria detalhada dos29 IDs que participam de M1 e157 itens de aceite/DoD em `_work/11-m1-completion-audit.md`. Não equivale a homologação de produção: RNF-001/004 com participantes/leitor de tela, RNF-009/010 em carga BE-051 e jurídico/parâmetros/dados reais seguem pendentes. RF-016 tem só importação administrativa M1; prontuário continua M2. Nenhuma spec de implementação M1 ficou sem código; as pendências de validação permanecem visíveis, sem marcar cobertura global como plena. Sem staging/commit/tsc nesta continuação.

## Cobertura implementada de M2 — fechamento local (04/12/2026)

25/25 specs implementadas (14 BE+11 FE);26 IDs de requisito/diretriz nas specs M2. Evidência final atual:335/335 integrações completas M0/M1/M2,31/31 Node,2/2 Vitest,restore1/1,HTTP12/12,fuso3/3,nonce3/3 e lint354/179 aprovados. Browser:303/304 na regressão global inicial, com1 seletor de teste ambíguo corrigido;21/21 FE-026 e2/2 casos finais aprovados posteriormente, sem nova execução única304/304. Fontes de produção não mudaram após a regressão global. Detalhes, commits, cobertura por requisito e3 portões externos/humanos de aceite/DoD em `_work/14-m2-completion-audit.md`. Evidências históricas por spec abaixo não são somadas.

| Spec | Requisitos | Evidência | Limite |
| --- | --- | --- | --- |
| BE-030 | RN-007/RF-016/RNF-012 parcial | CareLink/guard, reconciliação CLI/startup, sincronização da agenda e concessões;89/89 consumidores e10/10 revisão,28/28 Node,2/2 Vitest e lint | Autoria própria sem vínculo integrada/testada em BE-036; prontuário BE-032 integrado; P-06 validação clínica pré-produção |
| BE-031 | RF-023/RN-007/RNF-015 parcial | Grants/revisões append-only, guard, outbox transacional admin/DPO e fila;22/22 integrações incluindo regressão BE-030/006,28/28 Node e lint | Leitura real BE-032 integrada e verificada; responsabilidade periódica P-08 ainda depende da clínica |
| BE-032 | RF-016/RF-022/RN-007/RNF-009 parcial | Header/timeline/cursor SQL, encontro explícito e histórico M1;31/31 regressão,10/10 revisão,28/28 Node e lint238 | Alertas reais BE-037 integrados; recursos clínicos M2 integrados no backend; carga p95 BE-051 não medida |
| BE-033 | RF-016/RF-022/RN-012/RNF-005 parcial | Entrada cega, conferência/adendos imutáveis, arquivo cifrado e download auditado;43/43 regressão,9/9 específicos, revisão1/1 expiração,28/28 Node e lint247 | Fontes reais/corte/validação clínica P-07 e retenção jurídica pré-produção; não é evolução assinada |
| BE-034 | RF-017/RF-020/RNF-022 parcial | Loader/fixtures dev versionados, busca/validação/snapshot, bloqueio demo em produção;49/49 integrações,28/28 Node,2/2 Vitest e lint260 | CID BE-035/036 e snapshot TUSS BE-040 integrados; dataset oficial P-13 pendente; sem FHIR/TISS operacional |
| BE-035 | RF-017/RNF-008 parcial | Draft cifrado, recuperação, versão/nonce/HMAC, snapshot CID e guard da consulta;42/42 regressão,12/12 específicos,28/28 Node e lint266 | Temporizador/UX FE-022 integrados/testados; finalização/adendo BE-036 integrados; dados oficiais P-13 |
| BE-036 | RF-017/RN-008/RN-012/RNF-005 parcial | Finalização/adendo/retenção e integridade de arquivos,12/12 específicas,120/120 regressão, restore lógico1/1,28/28 Node,2/2 Vitest e lint | P-62 validação clínica, P-02 assinatura legal e P-07 operação produtiva pendentes; não é assinatura ICP-Brasil |
| BE-037 | RF-018/RN-007 parcial | Alertas/eventos imutáveis cifrados, confirmação/desativação e header;82/82 regressão,10/10 revisão específica,28/28 Node,2/2 Vitest e lint285 | Associação/ciência BE-039 integrada; UI FE-023 implementada localmente; vocabulário/validação clínica P-13 |
| BE-038 | RN-009/RNF-017 parcial | Catálogo/versões, engine documental cifrado/imutável, provider dev/disabled e verificação pública limitada;13/13 específicas,53/53 regressão,31/31 Node,2/2 Vitest e lint297 | Prescrição/PDF BE-039 integrados; BE-040/042 integrados; publicação BE-043 integrada; assinatura ICP-Brasil/prod P-02 não atendida pela simulação |
| BE-039 | RF-019/RN-009 parcial | Medicamentos dev versionados, draft/reuso, conferência/ciência e PDF cifrado/imutável;14/14 específicas,110/110 regressão,4/4 M0,31/31 Node,2/2 Vitest e lint314 | Publicação BE-043 integrada; visualização FE-024 integrada; FE-027 integrada; catálogo real/controlados/provedor qualificado P-02/P-13 ainda bloqueiam produção |
| BE-040 | RF-020/RN-009 parcial | Pedido particular/TUSS versionado, ExamOrder/PDF cifrado e fila autorizada;8/8 específicas no lote17/17,4/4 M0,31/31 Node,2/2 Vitest e lint322 | Resultados BE-041 integrados; publicação BE-043 integrada; UI FE-025 implementada localmente; assinatura dev não encerra P-02/P-13 |
| BE-041 | RF-020/RN-012 parcial | Resultados próprios/dependentes/assistidos cifrados, pedido/primeiro recebimento atômicos, retenção imutável, aviso seguro e acesso clínico;13/13 específicas,44/44 regressão,4/4 M0,31/31 Node,2/2 Vitest e lint331 | Projeção BE-043 integrada; UI FE-025 implementada; FE-040 integrada; jurídico P-01/P-09 e scanner real antes de produção |
| BE-042 | RF-021/RN-009/RN-012 parcial | Quatro modelos textuais/contexto, emissão durante/após consulta, PDF e retenção imutáveis, anulação/substituto e código seguro;9/9 específicas,13/13 revisão e47/47 consumidores,31/31 Node,2/2 Vitest e lint335 | Publicação BE-043 integrada; UI FE-026 integrada; modelos reais/níveis/provedor P-02 pendentes |
| BE-043 | RF-022/RN-007/RNF-016 parcial | Publicação/revogação explícitas, allowlist própria/dependente, diagnóstico confirmado e arquivo sob publicação vigente;10/10 específicas,155/155 regressão backend M2+M0 pertinente,31/31 Node,2/2 Vitest, lint344 e restore1/1 |FE-021–029/040 integradas; FE-041 integrada; sigilo/maioridade e validação jurídica/clínica P-01/P-06 permanecem; exportação formal M0 explicitamente separada |
| FE-021 | RF-016/RF-022/UI-010/UI-012/RNF-004 parcial | Agenda/fila própria, header/alertas, timeline filtrada/paginada/importado e expiração;10/10 Firefox próprias,21/21 com agenda/MFA e lint102; visual360/820px escuro e desktop claro | Auditoria real BE-032/037 verificada no backend; urgência FE-028 integrada, ensaio RNF-004 e leitor de tela manual pendentes |
| FE-022 | RF-017/RN-008/RNF-008/UI-010 parcial | Editor/CID, autosave30s/versionamento, recuperação/409, confirmação/finalização e original/adendo/autoria;16/16 Firefox próprias,30/30 no lote,7/7 HTTP,35/35 backend da dependência P-71 e lint111/344 | Persistência/imutabilidade em BE-035/036; memória de aba não é offline durável; ensaio com pessoas/leitor de tela e assinatura jurídica pendentes |
| FE-023 | RF-018/UI-010/UI-012 parcial | Header com autoria, lista/estado/histórico, criação e transições versionadas, motivo e atualização sem perder evolução;13/13 próprias,39/39 lote e revisão1/1, lint114 | Backend BE-037 verificado separadamente; leitor de tela manual pendente; ligação de prescrição FE-024 integrada; P-13 vocabular |

| FE-024 | RF-019/RN-009 parcial | Rascunho/retomada, medicamento/posologia, conflito, ciência de alergia revalidada, provider ausente, selo dev/PDF autenticado, reuso/anulação;16/16 próprias,55/55 lote clínico,12/12 HTTP/arquivos e lint132 | API simulada no browser; persistência/auditoria BE-038/039 verificadas separadamente; catálogo oficial/controlados/provider real P-02/P-13 e homologação humana pendentes |

| FE-025 | RF-020/RNF-021 parcial | Pedido particular/TUSS/indicação, draft/409/emissão/PDF com selo, resultados associados/externos e pendência própria na agenda por parâmetro do servidor;18/18 próprias,73/73 lote clínico,72/72 integrações P-74,12/12 HTTP/arquivos e lint141/354 | Browser/API simulada e backend verificados separadamente; upload FE-040/projeção FE-027 integrados, catálogo/assinatura P-02/P-13 e homologação humana antes de produção |
| FE-026 | RF-021/RN-009 parcial | Quatro modelos textuais/atendimentos próprios, draft/conflito/preview/emissão dev/PDF, anulação/cópia/substituição;94/94 Firefox clínicos,21/21 específicas após correção,12/12 HTTP/arquivos,lint148 e75/75 integrações P-75 | Assinatura/modelos reais e validação jurídica P-02 pendentes; publicação FE-027 separada, homologação humana antes de produção |
| FE-027 | RF-022/RNF-003/RNF-019 parcial | Portal allowlist, sujeito/dependente, filtros no fuso clínico, blocos, selo/anulação e arquivo publicado autenticado;12/12 Firefox,9/9 consultas existentes,lint154;360px escuro revisado | Sem evolução interna; publicação explícita BE-043. P-01 e leitor de tela/homologação humana pendentes; upload FE-040 integrado em fluxo próprio |
| FE-028 | RF-023/RNF-015 parcial | Identificação mínima/prazo, justificativa/confirmação, aviso enfileirado, relógio do servidor, leitura excepcional/encerramento/limpeza;13/13 próprias,101/101 lote mais18/18 exames separados,63/63 integrações P-76,lint159/354 | Responsável pela revisão/P-08 e homologação humana/produção continuam pendentes; grant/revisão originais preservados |
| FE-029 | RF-016/RF-022/RNF-005 parcial | Entrada cega, limites efetivos/recibo, troca de contexto limpa arquivo, leitura/timeline/preview, conferência única e adendos imutáveis com recuperação autorizada;17/17 próprias,42/42 regressão anterior,28/28 integrações P-77,lint166/354 | P-11 resolvida/implementada; P-07 e validação clínica/humana/fonte real pendentes. Não publica histórico integral nem cria consentimento/conta |
| FE-040 | RF-020/RNF-021 parcial | Upload próprio/dependente/recepção, pedidos mínimos/publicados, política efetiva de arquivos, progresso/protocolo e limpeza de contexto/negação;19/19 próprias,65/65 regressão anterior,41/41 integrações P-78,18 casos P-79 e2/2 arquivos separados,lint174/354 | Não libera arquivo ao remetente/recepção nem publica automaticamente; scanner real/P-01/P-09 e ensaios humanos/produção continuam pendentes |

| FE-041 | RN-009/RNF-017 parcial | Catálogo/histórico com ator, origem, versão e nível efetivos, justificativa/confirmação, comparação CAS, reconciliação sem PUT automático e negação limpa;14/14 Firefox com API simulada,lint179 e visual820/360px | Assinatura/níveis/modelos reais P-02 e revisão humana de acessibilidade antes de produção; configuração não certifica documentos |

P-06/P-11 resolvidas para implementação conforme respostas de24/11/2026; P-13 limitado a testes simples de desenvolvimento. Não afirmar cobertura global M2 por entrega de fundação; objetivo integral continua25 specs.


BE-030 fecha critério de autoria com evolução real após expiração; prontuário integral continua negado. Evidências sobrepostas não são somadas. No checkpoint histórico de26/11/2026,11 specs FE M2 ainda estavam sem fechamento; todas agora têm implementação local, em auditoria final. Retomada autorizada em25/11/2026; lote antigo117/118 teve timeout de upload corrigido em a07b131 e revisão17/17+4/4 aprovada, sem nova alegação full118/118.

## Correção M0 — reenvio de convite de paciente (25/11/2026)

RF-001: BE-010/FE-039 complementadas com reenvio autorizado e auditado para conta convidada existente, invalidação transacional e elegibilidade por consentimento, sem duplicar paciente. FE-006 mantém captura do token em dev e distingue paciente/interno. Backend7/7 (6 específicos+convite interno1), regressão consentimento/cadastro/auth7/7, Node31/31 e clienteHTTP7/7 aprovados; Firefox7/7 específicos e2/2 links, além de22 casos de termo aprovados na rodada anterior. Lint backend322/front94 aprovados. Não somar conjuntos sobrepostos nem declarar full29/29: primeira rodada27/29 expôs duas falhas de primeiro acesso, corrigidas e revalidadas nos lotes posteriores. Evidências/limites em `_work/13-patient-invitation-resend.md`; sem tsc, commit, SMTP ou retomada de M2.

**Backend M2 fechado localmente em26/11/2026:**14/14 BE-030–043 implementadas no escopo atual, com155/155 integrações (17 arquivos M2+M0 pertinente),31/31 Node,2/2 Vitest, lint344 e restore clínico/publicações1/1. Substitui limitação da regressão histórica59/60 de BE-042. Isso não conclui M2:11 FE ainda pendentes; jurídico, provedores/catálogos reais, usabilidade e carga permanecem nos portões definidos.

**FE-021 fechada localmente em03/12/2026:** código no commit b5b4955, revisão21/21 Firefox e lint102 aprovados. Restam10 FE para implementar (FE-022–029/040/041); FE-021 preserva integração de urgência FE-028 e ensaio RNF-004 sem comprová-los prematuramente. M2 integral ativa, sem M3.

**FE-022 implementada em03/12/2026:**16/16 específicas e30/30 no lote com FE-021/MFA,35/35 integrações de evolução/drafts/publicações,31/31 Node,2/2 Vitest e lint. Restam9 FE para implementar (FE-023–029/040/041); urgência FE-028 e homologações continuam explícitas. M2 integral ativa.

**FE-023 fechada localmente em03/12/2026:**13/13 próprias e39/39 no lote FE-021/022/023, revisão visual1/1 e lint114.8 FE ainda a implementar; assinatura real/catálogos/homologação humana permanecem nos portões, sem conformidade global declarada.

**Dependência FE-024/P-73 verificada em03/12/2026:** BE-038 acrescenta lista paginada de metadados/documentos autorizados e drafts próprios, com integridade/selo/estado e auditoria.18/18 específicas e59/59 consumidores,31/31 Node,2/2 Vitest e lint344.8 FE ainda sem fechamento; UI FE-024 permanece em andamento, não confundir endpoint/contrato com tela implementada.


**FE-024 fechada localmente em04/12/2026:**55/55 Firefox no lote FE-021–024,12/12 HTTP/arquivos e lint132. Substitui rodadas iniciais com falhas de layout/fixtures e contagem rígida de GET, sem somar conjuntos sobrepostos.7 FE M2 sem fechamento; objetivo integral continua ativo.


**P-74/FE-025 —04/12/2026:** metadados de recebimento na lista BE-038/040 e solicitante/documento na leitura de resultados BE-041 verificados em72/72 integrações documentais,31/31 Node,2/2 Vitest e lint354 dos arquivos versionados. Sem ampliar portal/permissões/hash/recibo de upload. UI FE-025 ainda pendente; sete FE sem fechamento.


**FE-025 fechada localmente em04/12/2026:**73/73 Firefox FE-021–025 com saída0,12/12 HTTP/arquivos, lint141 e dependência P-74 aprovada em72/72 integrações.6 FE M2 ainda sem fechamento (026–029/040/041), além da integração de urgência/homologações explícitas. Não declarar cobertura global de produção.


**P-75/FE-026 —04/12/2026:** seleção de encontros próprios elegíveis BE-042 verificada em12/12 específicas e75/75 documentais,31/31 Node,2/2 Vitest e lint354 versionados. Sem nova permissão, conteúdo, rascunho implícito ou alteração de assinatura. FE-026 segue pendente de UI; seis FE sem fechamento.

**FE-026 fechada localmente (04/12/2026):**94/94 Firefox FE-021–026 e21/21 próprias após ajuste de substituição sem modelo atual. Cinco FE M2 sem fechamento (027/028/029/040/041); cobertura jurídica/produção continua parcial.

**FE-027 fechada localmente (04/12/2026):**12/12 próprias,9/9 regressão de consultas e lint154. Quatro FE M2 sem fechamento (028/029/040/041); jurídico/acessibilidade humana/produção permanecem parciais.

**FE-028 fechada localmente (04/12/2026):**101/101 Firefox no lote e18/18 exames em execução separada;13 casos próprios e integração FE-021 aprovados. P-76 com63/63 integrações. Três FE M2 sem fechamento (029/040/041); sem M3.

**FE-029 fechada localmente (04/12/2026):**17/17 específicas na fonte final;42/42 regressão antes do último caso de troca de contexto. P-77 com28/28 integrações e lint. Restam FE-040/041; M2 integral ativa, sem M3.

**FE-040 fechada localmente (04/12/2026):**19/19 próprias na fonte final e65/65 regressão anterior (18 próprias). P-78/P-79 e arquivos verificados separadamente; não presumir novo full global. Resta FE-041 para M2; sem M3.


**FE-041 fechada localmente (04/12/2026):**14/14 próprias e lint179 aprovados.25/25 specs M2 têm implementação local; auditoria final e regressões globais ainda em andamento. Nenhuma declaração de homologação jurídica/produção.


**Verificação final M2 —04/12/2026:**85/85 IDs do inventário na matriz,26 IDs M2 com implementação mapeada; nenhuma spec M2 sem código.96 specs mantêm template, IDs únicos e dependências existentes/sem ciclo/na ordem.143/146 itens de aceite/DoD M2 com conclusão local; BE-039 aprovação real, FE-021 treinamento RNF-004 e FE-023 leitor de tela humano continuam abertos. Demais portões produtivos continuam em `04-open-questions.md`; cobertura documental Total nunca equivale a conformidade jurídica/operacional. Auditoria `_work/14-m2-completion-audit.md`. Sem M3.


## Complemento UX autorizado em04/12/2026 — plano e histórico

FE-043: UI-001/008/011/015 e RNF-018/019/020; FE-044: RF-001/004/028/029 e UI-001/008; FE-045: RF-004/006/007/009/010/012/020/022 e RNF-003/019; FE-046: RF-016–021/023, RNF-004/008 e UI-010/012. Reorganização de funcionalidades existentes por solicitação do usuário, sem requisito clínico novo. Cobertura de execução permanece pendente até evidência por entrega; plano `_work/16-ux-role-consolidation.md`.

**FE-043 verificada localmente (04/12/2026):** áreas por perfil/login/shell,44/44 Firefox no lote e18/18 na fonte final,lint186. UI-001/008/011/015 e RNF-018/019/020 reorganizados sem ampliação de privilégios. FE-044/045/046 ainda pendentes; meta integral de consolidação permanece ativa.

**FE-044 verificada localmente (04/12/2026):** administração com quatro grupos/11 painéis funcionais reutilizados e permissões atuais.16 casos próprios na regressão148/148 Firefox;33/33 anterior com áreas/MFA;lint199. RF-001/004/028/029 e UI-001/008 reorganizados; regras de agenda e importação preservadas pela regressão, sem requisitos novos. FE-045/046 ainda pendentes.

**FE-045 verificada localmente (04/12/2026):** portal com consultas/agendamento/espera, documentos/publicações/envio e dados/privacidade consolidados.72/72 Firefox (10 próprios),lint206; parâmetros de paciente/pedido preservados e revalidados, consentimento pendente e negações mantidos. RF-004/006/007/009/010/012/020/022 e RNF-003/019 reorganizados, sem publicação automática nem novo privilégio. FE-046 permanece pendente.


## Fechamento local do complemento UX — 04/12/2026

| Spec | Requisitos reorganizados | Entrega efetiva e evidência |
| --- | --- | --- |
| FE-043 | UI-001, UI-008, UI-011, UI-015, RNF-018, RNF-019, RNF-020 | Entrada por perfil, next seguro, áreas multipapel, menu responsivo/tema/saída;14 casos próprios e4 MFA aprovados na revisão final. |
| FE-044 | RF-001, RF-004, RF-028, RF-029, UI-001, UI-008 | Administração com4 grupos e11 painéis compartilhados, convites→catálogo→horários e termo→cadastro;16 casos próprios aprovados, com permissões e guards. |
| FE-045 | RF-004, RF-006, RF-007, RF-009, RF-010, RF-012, RF-020, RF-022, RNF-003, RNF-019 | Portal com consultas/agendar/espera, documentos/envio e dados/privacidade;10 próprios aprovados, preservando dependente, consentimento e projeção publicada. |
| FE-046 | RF-016, RF-017, RF-018, RF-019, RF-020, RF-021, RF-023, RNF-004, RNF-008, UI-010, UI-012 | Agenda/horários próprios e atendimento integrado;15 próprios aprovados, autosave/rascunhos, emissão, Back, autorização e cancelamento de leitura tardia. |

Quatro specs UX implementadas/verificadas localmente.173 casos distintos aprovados na fonte final em execuções separadas; conjunto conferido contra a listagem do Playwright. Duas rodadas interrompidas por SIGTERM não são declaradas como execuções completas. Lint210 e diff--check aprovados; sem backend/migrations/contratos/commits.100 specs (54BE/46FE),85 IDs de requisitos com cobertura documental, metadados/oito seções/checklist e DAG/ordem conferidos. M3/M4 continuam com20 specs de implementação pendentes. Ensaios humanos de usabilidade/acessibilidade e portões jurídicos/operacionais permanecem nos documentos originais; RNF-004 não recebe conformidade plena por testes automatizados. Auditoria detalhada: `_work/17-ux-completion-audit.md`.


## Implementação M3 — início autorizado em06/12/2026

| Spec | Requisitos | Cobertura implementada / evidência | Limite |
| --- | --- | --- | --- |
| BE-044 | RF-024/RN-010 parcial | Publicação de termo remoto por admin/MFA, manifestações append-only por consulta/versão, representação ativa, consentimento de dados revalidado, estados/negações, auditoria e pedido durável de encerramento;23/23 integrações do lote,32/32 unitários,lint354 | GET/POST reais implementados; bloquear abertura/reconexão e consumir encerramento de sessão serão integrados/testados em BE-045. Termo/UI FE-030 e jurídico P-01 pendentes. |

P-10 aprovada nesta sessão: coturn próprio e pré-teste pela API, sem provedor externo de vídeo. P-04/RNF-014 permanecem parciais. Demais10 specs M3 ainda sem implementação; M4 não iniciada. Sem commits/banco real/tsc/build. Ledger `_work/18-m3-implementation-progress.md`.

### M3 — checkpoint BE-044/045 verificado (06/12/2026)

| Spec | Requisitos | Cobertura efetivamente verificada | Limites |
| --- | --- | --- | --- |
| BE-044 | RF-024, RN-010 | Além da fundação acima: abrir sem aceite/recusa403, termo substituído409, revogação fecha WebSocket real e invalida ticket; histórico original permanece append-only | Texto legal/UI FE-030 e validações de produção pendentes |
| BE-045 | RF-025, RN-010; RNF-011/014 parciais | Sala1:1, vínculo/representação, ticket curto/hash/uso único ligado à sessão/cookie/Origin, isolamento de sinais JSON, limites/heartbeat/reconexão/expiração, revalidação periódica e por sinal, auditoria sem SDP/ICE, shutdown; pré-teste sintético e TURN próprio com HMAC | Qualidade real de vídeo/720p/áudio é cliente/BE-052; RNF-014/P-04 continua parcial, sem garantia E2E plena; um processo de sinalização |

Evidência:24/24 lote consentimento/publicação/vídeo;10/10 WS/HTTP na fonte final;35/35 Node;lint367;diff--check. Smoke TURN real6/6 mensagens e Compose validado sem .env real. Asserção concorrente corrigida para não assumir ordem de chegada; rodada final10/10 confirmada.2/11 specs M3 implementadas/verificadas localmente; BE-046 próxima, demais9 pendentes. Sem commit/deploy/M4.

**BE-046 verificada localmente (06/12/2026):** RF-026/RN-012 cobertos por upload/listagem/download autenticados entre participantes de sala ativa, incorporação clínica explícita/imutável e rastreável com retenção/timeline, cifragem/limites/tipo real, compensação/reconciliação.7/7 próprias;18/18 lote final com BE-04511 (inclui reserva do lado durante reconexão);31 regressões de evolução/exames,2/2 de arquivos,35/35 Node,lint377. Primeiro lote de arquivos precisou migrations na base descartável, repetição2/2 aprovada. Paciente não recebe publicação automática; P-82 mantém destinação dos não incorporados pendente antes de produção.3/11 M3 implementadas/verificadas; próxima BE-047,8 restantes.

**BE-047 — fundação verificada (06/12/2026):** RF-027/RN-011 parciais: termo recording publicado por admin/MFA, manifestações grant/reject append-only e representação, estado recordingAllowed e versão, recusa sem fechar vídeo, auditoria e concorrência.7/7 próprias/21/21 lote,35/35 Node,lint386. Gate de negação no upload real ainda depende BE-053, captura FE-034; não declarar gravação implementada pela fundação. BE-053 próxima;3/11 integralmente verificadas + fundação BE-047. P-03/P-04 continuam pré-produção.

**BE-047/BE-053 verificadas localmente (06/12/2026):** gate de aceite real retorna403 e não persiste mídia; guarda auxiliar cifrada com grant/autor/paciente/sala, MIME/extensão/hash/duração/timecodes e limites parametrizados, retenção própria e download exclusivo/auditado do profissional. RF-027/RN-011 cobertos no escopo BE dessas duas specs; RNF-014 permanece parcial/P-04.7/7 HTTP da BE-053 e58/58 lote final com M3/auth/acesso/prontuário;38/38 Node,lint398,diff--check. Corrida upload/revogação compensa provisório; fechamento/conclusão clínica não transforma gravação em evolução nem perde leitura autorizada. Deadlock de sessão/consulta removido por snapshot de autorização e atividade fora da transação.5/11 M3 verificadas localmente; próxima BE-054 e depois cinco FE. Sem expurgo físico/MediaRecorder ainda; sem banco real/commit/deploy.

Complemento de verificação desse checkpoint:39/39 Node finais, incluindo WebM com Segment desconhecido/sem Duration, e2/2 regressões M0 de arquivos na base descartável atualizada.58/58 do lote de integração mantidos;lint398/diff--check. Nenhum novo requisito/estado de implementação de BE-054/FE foi inferido desses testes.

**BE-054 verificada localmente (06/12/2026):** RF-027/RN-011 cobertos no escopo de revogação/expurgo BE, RNF-014 permanece parcial/P-04. Retirada append-only por titular adulto/responsável após sala/consulta, bloqueio/fila atômicos com upload, evento WS, supressão durável primária/réplica antes de confirmar200,503 reparável e repetição idempotente, lease/retry/expiração, remoção local/derivados e rotação exclusiva de blobs suprimidos sem destruir snapshots/prontuário. Ledger externo e marcador de grant negam leitura/upload diante de DB antigo; arquivo clínico/evolução/metadados preservados. Defaults7/30 somente dev/test; produção bloqueada P-03, réplica/restore operacional dependem P-07.12/12 próprias finais,2/2 arquivos,43/43 Node,lint408. Lote ampliado69/70 teve apenas import ausente no teste novo, corrigido/repetido no arquivo12/12; não afirmar rodada única70/70.6/11 M3 implementadas/verificadas, cinco FE pendentes; captura e interrupção do cliente dependem FE-034. Ledger `_work/18-m3-implementation-progress.md`.

**Complemento de dependência BE-045/P-86:** pré-teste sintético autenticado também disponível antes de existir reserva, necessário FE-030/FE-013 (RF-025/RNF-025).14/14 probes/WS finais e lint409; sem dado clínico/sala/arquivo/agendamento no teste. Contagem M3 permanece6/11, pois é extensão da fundação existente, não nova spec/tela implementada.

**FE-030 verificada localmente (06/12/2026):** RF-024/RF-025/RNF-025 cobertos no escopo de preparo: termo versionado/aceite/recusa e representação via API, teste de câmera/microfone/rede antes da reserva e ao abrir preparo, mínimo/TTL da política, contexto seguro/permissão, retorno tardio/cancelamento/expiração/cleanup, alternativa presencial sem mudar consulta automaticamente. Navegação do recibo e de Minhas consultas, guard por perfil e retorno de login local autorizados.13/13 browser próprias finais com APIs/dispositivos sintéticos,13/13 HTTP/probe,lint217;27 regressões de agendamento/consultas/portal aprovadas no lote39/40, e único teste de cleanup corrigido/repetido nas13/13. Inspeção visual360px e um main semântico.7/11 M3 verificadas; sala/vídeo FE-031/032 e gravação FE-034 pendentes, conectividade real/qualidade e validação humana seguem BE-052/portões originais.

**FE-031 verificada localmente (06/12/2026):** RF-025/RNF-008/RNF-018/RNF-019 cobertos no escopo de sala paciente, sem instalação, com RTC nativo/DTLS, controles acessíveis, isolamento de envelopes, reconexão na política, interrupção por autorização e cleanup. RNF-023 tem ensaio de engines Chromium/Firefox/WebKit, mas produtos/versões reais continuam pendentes.72 casos de engine aprovados em rodadas separadas (23+23+24+2),14/14 backend probes/WS e13/13 HTTP/probe;lint229/408. Replay/negativas incluem backend real isolado; API/sinalização UI são simuladas, peer RTC e Blob HTTP reais/sintéticos.8/11 M3 concluídas localmente; próxima FE-032, depois033/034. Nenhuma gravação/compartilhamento UI é declarada entregue nesta etapa.

**FE-032 verificada localmente (06/12/2026):** RF-025/RN-007 cobertos no escopo de sala profissional/contexto individual/painel clínico revalidado, sem confiar em patientId da URL. RNF-011 tem adaptação local por política/getStats, mas qualidade quantitativa continua BE-052; RNF-023 tem três engines, com produtos/versões reais pendentes. Reutiliza FE-021/022, preserva editor/mídia na alternância e remove conteúdo em negativa.97/99 globais e casos afetados repetidos em9/9 entradas +9/9 cleanup,3/3 negativas clínicas durante RTC conectado;14/14 backend,13/13 HTTP/probe,lint235/408.9/11 M3 locais; próxima FE-033, depois034.

**FE-033 verificada localmente (07/12/2026):** RF-026 coberto no escopo de compartilhar/listar/baixar e incorporar arquivo explicitamente, com autorização corrente e auditoria no backend. RNF-014 continua parcial para vídeo; arquivos usam armazenamento cifrado e download autenticado. Policy da API alimenta a UI, que limpa dados/seleção em negativa e sessão encerrada. session_file integrado à timeline, detalhe vinculado ao recordId correto e sem publicação automática.132/132 em três engines +3/3 ajuste final;47/47 backend M3,43/43 Node,13/13 HTTP/probe,lint243/409.10/11 specs M3 verificadas localmente; FE-034 ainda pendente.

**FE-034 em implementação —07/12/2026:** RF-027/RN-011 ainda parciais; P-90 concretiza controle efêmero com lease/grant/conexão, política projetada e supressão externa de todos os aceites anteriores. Cliente HTTP e protocolo preparados; não há MediaRecorder/interface completa ainda.55/55 regressão backend e31/31 posteriores após reforço do histórico de grants,44/44 Node,18/18 HTTP/protocolo e2/2 OpenAPI. 135/135 regressão em três engines,lint246/410 aprovados após coleta. M3 permanece10/11, sem iniciar M4.

**BE-053/P-90 — compatibilidade nativa verificada09/12/2026:** RF-027/RNF-014 parcial: inspector lê Timestamp/Scale de ts-ebml3 e aliases, preservando monotonicidade/limites/hash. Fixture multicluster nativo e HTTP real/upload cifrado/download exclusivo do autor aprovados;71/71 M3,45/45 Node e lint410. FE-034 tem captura/controles em regressão e não está marcada concluída; M3 permanece10/11. RNF-014/P-04/P-03 preservados.


## Cobertura implementada M3 — fechamento local09/12/2026

11/11 specs implementadas/verificadas. A tabela é o estado atual; checkpoints datados acima preservam o histórico. Auditoria detalhada, critérios e comandos: `_work/19-m3-completion-audit.md`.

| Requisito | Specs com entrega efetiva | Cobertura local e limite |
| --- | --- | --- |
| RF-024, RN-010 | BE-044, BE-045, FE-030 | Termo específico/versionado, titular/responsável, recusa e revogação bloqueiam/encerram sala; texto jurídico real pendente. |
| RF-025 | BE-045, FE-030, FE-031, FE-032 | Preparo, espera, RTC P2P, sinalização própria, controles, reconexão e prontuário autorizado integrados; redes/hardware/qualidade real exigem homologação. |
| RF-026, RN-012 | BE-046, FE-033 | Compartilhar/listar/baixar com autorização corrente; incorporação clínica explícita e imutável, sem publicação automática. Retenção dos não incorporados P-82 pendente. |
| RF-027, RN-011 | BE-047, BE-053, BE-054, FE-034 | Aceite separado, MediaRecorder WebM, aviso nos dois lados, limites, upload cifrado, download exclusivo do autor, revogação/bloqueio/expurgo/restore seguro; evolução assinada preservada. Sem transcrição/publicação ao paciente. P-03/P-09 e suporte nativo permanecem limites. |
| RN-007 | BE-045, FE-032 | Vínculo e profissional da consulta revalidados; painel negado remove conteúdo anterior, sem conceder acesso por URL. |
| RNF-008 | FE-031 (BE-045) | Reconexão limitada pela política com nova autorização/ticket e cleanup, sem mídia/rascunho durável no browser. |
| RNF-011 | BE-045, FE-032 | Adaptação local/áudio prioritário; meta quantitativa continua parcial e depende BE-052/M4. |
| RNF-014 | BE-045, BE-053, BE-054, FE-033 | DTLS-SRTP, arquivos cifrados e supressão de revogados; E2E pleno continua parcialmente atendido/P-04, sem declaração de conformidade global. |
| RNF-018, RNF-019 | FE-031 | Web sem extensão e viewport360px/teclado verificados; homologação humana/dispositivos continua necessária. |
| RNF-023 | FE-031, FE-032 | Três engines exercitados; produtos/versões/dispositivos reais pendentes. WebKit WPE sem MediaRecorder recebeu fallback; nove casos nativos não foram executados nesse engine. |
| RNF-025 | FE-030, BE-045 | Teste sintético autenticado de upload/download e dispositivos antes da reserva/entrada; estimativa com API não garante conectividade entre peers. |

Evidências finais:71/71 integração HTTP/PostgreSQL/WS de todos os módulos M3;45/45 Node backend;23/23 clienteHTTP/fila;lint410/255. Browser:164 aprovadas/1 falha de probe mock/9 skips na rodada global, depois9/9 finais;171 casos de engine distintos aprovados em execuções separadas, sem alegar rodada única180/180.68/68 itens locais de aceite/DoD conferidos; nenhum requisito M3 sem spec/código no escopo aprovado, preservados os limites acima.100 IDs de spec únicos,85/85 IDs do inventário mapeados, dependências existentes/sem ciclos e template conferidos. M4 continua com9 specs sem implementação. Runbook de demonstração: `../apps/backend/ops/video/README.md`.


## M4 — início autorizado09/12/2026

BE-048 em implementação, sem cobertura de código concluída ainda. P-91 registra mínimo5 aprovado pelo usuário somente dev/test, ocupação provisória por minutos (evita ambiguidade por durações distintas), supressão conservadora inclusive complementos e portão de produção P-14.0/9 M4 concluídas; objetivo integral continua ativo. Ledger `_work/20-m4-implementation-progress.md`.


### M4 — BE-048 implementada/verificada localmente09/12/2026

| Spec | Requisitos | Entrega efetiva / prova | Limite |
| --- | --- | --- | --- |
| BE-048 | RF-030, RNF-016 parciais | Indicadores agregados por período/especialidade/profissional, minutos reservados/grade publicada versionada, denominadores, vazio/sem histórico, supressão de células e complementos antes de filtros; consentimento/perfil atual e auditoria, sem cache/Patient/Evolution/CPF no payload.13/13 integrações +1/1 duração variável,47/47 Node e lint421. | Painel FE-035/exportação BE-049 ainda pendentes. P-91/mínimo5 só dev/test, produção bloqueada P-14; risco residual de inferência temporal/externa continua para DPO. |

1/9 M4 implementada; nenhuma cobertura global de produção presumida. Próxima BE-049. Ledger `_work/20-m4-implementation-progress.md` mantém resultados e leituras completos. Demais oito specs ainda sem implementação.


### M4 — BE-049 implementada/verificada localmente09/12/2026

| Spec | Requisitos | Evidência de implementação | Limites |
| --- | --- | --- | --- |
| BE-049 | RF-031, RNF-015 parciais | Catálogo/filtros/ciência, CSV com quoting/escape e metadados, prévia cifrada, cursor PostgreSQL, jobs persistidos com nonce/lease/fencing, fallback por linhas/tempo, outbox e aviso único ao solicitante. Arquivos temporários cifrados segregados; links/preview revalidam dono/MFA/perfil/consentimento/TTL, download auditado e expurgo próprio.7/7 integrações,48/48 Node,3/3 regressões BE-048,lint433 e Prisma validate/generate. | Tipos/fórmulas P-14 ainda provisórios; produção bloqueada. FE-036 e exportação de auditoria BE-050 pendentes. CSV temporário ausente após restore requer reemissão; nenhuma promessa de retenção clínica desse arquivo. |

2/9 M4 concluídas localmente. Próxima BE-050; demais7 pendentes. Nenhuma conformidade produtiva/jurídica presumida. Ledger `_work/20-m4-implementation-progress.md`.


### M4 — BE-050 implementada/verificada localmente09/12/2026

| Spec | Requisitos | Evidência de implementação | Limites |
| --- | --- | --- | --- |
| BE-050 | RF-032, RNF-015 parciais | Consulta cronológica com filtros/cursor assinado/teto de sequência, flags urgência/permissões, metadados seguros, leitura auditada sem auto-inclusão. AuditExportJob reutiliza BE-049, motivo cifrado e snapshot antes da solicitação; CSV inerte, arquivo exclusivo do autor, permissão audit atual, outbox e expurgo. Índices, revogação PUBLIC e startup recusando credencial owner/superuser/com mutação da trilha em ambiente implantado.4/4 integrações +7/7 regressões de relatórios,49/49 Node,lint443. | Designação DPO P-08 e FE-037 pendentes. Exportação CSV segue portão P-14; consulta independente. Páginas sem transação aberta podem incorporar confirmação tardia dentro do teto, conforme P-93. Provisionar role separada com runbook; não presumir homologação do ambiente. |

3/9 M4 concluídas localmente. Próximas BE-051/052, depois FE-035–038. Objetivo integral permanece ativo; seis specs restantes.


### M4 — BE-051 implementada/verificada localmente

| Spec | Requisitos | Evidência efetiva | Limites |
| --- | --- | --- | --- |
| BE-051 | RF-008; RNF-009/010 parciais | Gerador com contagens exatas/seed/schema, anexos reais cifrados, k6 com aquecimento/janela estável e p50/p95/p99 por operação, tempos Pino/CPU/RSS/banco separados, comparação3x e CLI LCP. Seed2/2, carga real1/1, três disputas HTTP concorrentes1/1, instrumentação Chromium1/1,54/54 Node e lint471. | Smoke1VU/16 pacientes não certifica50/150 usuários nem massa5000/15000. Sem espaço para anexos20/60GB; cenários oficiais e LCP do produto permanecem null/pendentes P-07. RNF-006/007 requerem evidência operacional própria. |

4/9 M4 verificadas no escopo local. Próxima BE-052, depois quatro FE. Relatórios sanitizados em `../apps/backend/ops/performance/evidence/`; nenhuma credencial ou dado clínico real versionado.


### M4 — BE-052: scripts e diagnóstico local

| Spec | Requisitos | Entrega efetiva | Limites / falhas |
| --- | --- | --- | --- |
| BE-052 | RNF-010/011/014 parciais | CLI/fixture isolada, cliente WebRTC de produto, autorização/consentimento reais, contadores nativos sanitizados, falha inicial/sustentada, recursos, adaptação instrumentada e reconexão. Funcional1/1 com um par,56/56 Node, lint; roteiro TURN/NAT/rede/compatibilidade e relatórios versionados. | Três pares falharam (message_limit/authorization_or_state);40não ensaiados. Vídeo sintético320×180/20–21fps abaixo de RNF-011. Rede1,5Mbps real/latência óptica/TURN/versões pendentes P-07/P-95. E2E permanece parcial P-04. Primeiros três aceites da spec não são declarados integralmente cumpridos. |

5/9 M4 têm implementação local; quatro FE pendentes. A conclusão dos scripts BE-052 não significa cumprimento das metas de vídeo. Nenhuma correção de produto fora da spec ou remoção de controles foi feita para ocultar falhas.


### M4 — FE-035 implementada/verificada localmente

| Spec | Requisitos | Evidência efetiva | Limites |
| --- | --- | --- | --- |
| FE-035 | RF-030; RNF-016/UI-002 parciais | Painel agregado por mês/fuso da clínica, filtros paginados por período/especialidade/profissional, unidades/denominadores, barras com tabelas semânticas, vazio/supressão/loading/retry, negação e limpeza de fotografia anterior. Resposta fora do escopo/contrato recusada.31/31 Firefox (15 próprios+16 regressões administrativas),lint253, visual360/1440px e viewport820px. | P-14 produtiva/fórmulas/risco de inferência e validação humana assistiva continuam pendentes; APIs simuladas conforme contrato. Sem exportação, que pertence FE-036. |

6/9 M4 com código local; próxima FE-036, depois FE-037/038. A falha de capacidade de vídeo P-95 e os ensaios oficiais permanecem explícitos, sem conformidade global presumida.


**P-97 / complemento BE-049 concluído, antes de FE-036:** RF-031 possui histórico próprio paginado, auditado, sem prévia/token e sem exportações audit; GET operacional retorna filtros imutáveis. Verificado por 2 testes novos + 11 regressões de relatórios/auditoria (13/13), 56/56 Node e lint483. FE-036 permanece pendente de implementação completa.


### M4 — FE-036 implementada/verificada localmente

| Spec | Requisitos | Evidência efetiva | Limites |
| --- | --- | --- | --- |
| FE-036 | RF-031; RNF-021 parcial | Catálogo, período/filtros, ciência pessoal, protocolo sync/async definido pela API, polling sequencial, aviso inline de pronto, histórico próprio paginado e prévia com escopo original/reautorização. Download CSV autenticado com link novo/retry limitado; expiração/403 removem resultado, nonce preserva pedido incerto, saída impede navegação tardia.33/33 Firefox (17 próprios+16 administração),15 indicadores em rodada anterior,23 cliente/fila,lint261; visual360/1440 e viewport820. | CSV/formatos finais e liberação produtiva P-14; UI usa mocks validados pelo contrato, avisos portal/e-mail BE-049 já testados no servidor. Sem central global de mensagens nem exportação de auditoria nesta tela. |

7/9 M4 com implementação local; restam FE-037/038. P-95 continua falha de capacidade de vídeo, P-07 mantém os ensaios oficiais pendentes.


### M4 — FE-037 implementada/verificada localmente

| Spec | Requisitos | Evidência efetiva | Limites |
| --- | --- | --- | --- |
| FE-037 | RF-032; RNF-015 parcial | Pesquisa cronológica por período/ator/paciente/evento, cursor e reinício por filtros/expiração, metadados de origem e flags textuais. Sem edição/exclusão/links clínicos. Exportação com motivo, nonce, job e download autenticado/renovado; permissão atual remove conteúdo. Navegação/guard admin ou gestor+privacy.dpo.30/30 Firefox finais (14 próprios+16 administração),17 relatórios em rodada anterior,lint267, visual360/1440 e viewport820. | Auditoria de leitura/exportação depende do servidor BE-050 já testado (regressão P-97), UI usa mocks validados pelo contrato. Retenção e operação produtivas RNF-015/P-07/P-14 e designação formal P-08 continuam pendentes. |

8/9 M4 com implementação local. Última spec de código: FE-038; depois auditoria final. Falha de capacidade de vídeo P-95 e demais ensaios externos permanecem explícitos.


**P-100 / BE-012 concluído antes da UI FE-038:** filtro kind, resumo integral do recorte/estado de fallback e resolução concorrente implementados.3/3 integrações (2 novas+regressão M0 isolada),56/56 Node e lint484. Corrida6 decisões:1×200/5×409, um pacote e um evento. FE-038 continua pendente; não incrementar8/9 até implementação/verificação da tela.


### M4 — FE-038 implementada/verificada localmente

| Spec | Requisitos | Evidência efetiva | Limites |
| --- | --- | --- | --- |
| FE-038 | RF-004,RF-005,RF-032; RNF-016 parcial | Fila por tipo/status/prazo, resumo de todas as páginas, metadados de consentimento, decisão/explicação e conflito; fallback admin sem acesso a consentimentos.15 próprios,77/77 Firefox conjuntos M4/admin,3/3 integrações de privacidade/concorrência,56/56 Node e lint274/484. Visual de lista/decisão360/1440 e viewport820. | P-01/P-08: pacote de direitos ainda sócadastro/consentimentos, sem exportação clínica integral/exclusão; designação/revisão jurídicas não encerradas. Sem alegar validade produtiva ou ensaio humano de acessibilidade. |

9/9 M4 possuem implementação/roteiro;8 specs com aceites locais fechados,BE-052 permanece com3 aceites parciais/falha de capacidade P-95. Quatro telas M4 implementadas; marco integral ainda não comprovado quanto a capacidade/qualidade/infraestrutura. Auditoria em `_work/21-m4-completion-audit.md` e evidência atual em `_work/22-m4-verification.json`.

## Complemento BE-045 P-102 — verificado localmente

Registrado antes do código: concorrência entre consultas distintas na sinalização não terminal, mantendo serialização por consulta, autorização integral e barreira de revogação (RF-025/RN-010/RNF-011). 75/75 integrações finais,56/56 Node e lint486; quatro testes de barreiras PostgreSQL e regressão de consentimento/tickets/arquivos/gravação. Evidência _work/23-video-concurrency-verification.json. BE-052 retomará a medição; nenhuma meta de capacidade adicional considerada atendida.

BE-052 P-103: nova comparação antes/depois0/3→3/3 sustentados somente5s após0e20a87; sem limite/autorização afrouxados. Câmera do ensaio passa de padrão20fps para fps explícito por chave, sem alterar stats/alvos. Funcional1/1,56/56 Node,lint486. RNF-010/011 permanecem parciais (40pares/rede/qualidade pendentes), RNF-014 parcial. Artefatos em apps/backend/ops/video/evidence e _work/24-video-measurement-verification.json.

FE-032 P-104 verificado: pausa/retorno com limiares próprios, histerese e tentativa periódica, sem alterar pré-teste/metas.10 Firefox+10 Chromium+10 WebKit em rodadas,24/24 cliente,lint275; histórico de launch falho preservado em _work/25-video-adaptation-verification.json. BE-052 retoma medição; RNF-011 permanece sem comprovação em rede real.

Revisão de aceites M4: nove specs têm código/roteiro, sete fecham todos os aceites locais. BE-051 terceiro aceite está parcial (base/pico/3x não executados); BE-052 conserva três parciais. Registrar ausência de infraestrutura não substitui executar a medição. Correção explícita do fechamento anterior, sem alterar massa/metas.

BE-052 após8d49c7e/P-104:3/3 sustentados30s, zero recusas/pausas na janela, adaptação instrumentada e reconexão3037ms. Amostras até720p, mas mínimos abaixo das metas (exit99); nenhum aceite de referência adicional fechado. Ver _work/26-video-recheck-verification.json.

BE-052/P-105: tentativas reais de40pares sob cotas locais (OOM emA;0/40 emB/C/E), sem fonte de produto alterada. Controle separado80POSTs201/40salas sem mídia não é capacidade de vídeo. Nenhum aceite/RNF adicional aprovado; infraestrutura de referência P-07 ainda necessária. Dados _work/28-video40-lab-verification.json, análise29-video40-lab-diagnosis.md.

BE-052/RNF-023, complemento de compatibilidade: 99/99 testes FE-030/031/032 em Chrome 159 e Edge 157/158 Stable oficiais, 33 por versão, sem retry/skip. Pacotes/binários verificados; perfis isolados, API/WS simulados e mídia sintética, peers nativos nos casos existentes. Não confundir com as engines anteriores. Segunda versão Chrome e duas Firefox/Safari distribuídos ainda pendentes; matriz RNF-023 parcial e aceites BE-052 inalterados. Evidências _work/32-browser-compatibility.md e 33-vendor-browser-verification.json.


BE-051/P-106 em preparação: usuário autorizou massa local até5GB com limpeza final. Perfis locais proporcionais e execução isolada estão sendo implementados; nenhuma medição nova aprovada. Perfis e metas oficiais permanecem separados. Plano _work/34-local-5gb-goal.md.


BE-051/P-106 — perfil/runner implementados:57/57 Node,1/1 integração com duas falhas controladas e proteção de diretório preexistente, lint do escopo aprovado. Teto total de5GB, PostgreSQL limitado, limpeza por UUID/label e referência=false. A medição local completa está em execução; resultados ainda não aprovados, aceite oficial parcial inalterado. Nenhum código de produto/contrato alterado.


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

## Massa para apresentação — complemento operacional de 11/12/2026

Pedido explícito do usuário atendido por `db:seed:demo`, separado do admin: dados fictícios para os fluxos já implementados de identidade, agenda, prontuário, publicação e gestão. Sem requisitos de negócio novos, alteração de contrato/schema ou aumento de cobertura/conformidade dos RF/RNF. Seed executado em DEV e reexecutado sem duplicação, com registros anteriores preservados; 5/5 testes isolados e lint. Escopo e limites em `_work/122-presentation-seed.md`; evidência sanitizada em `_work/123-presentation-seed-verification.json`. Não substitui BE-051/052 nem validações clínicas/jurídicas pendentes.


**Correção BE-022/FE-014 — 11/12/2026:** lista própria usa início do dia no fuso da clínica; consultas ativas de hoje atrasadas permanecem em “Hoje e próximas”, sem duplicar no histórico. Encerradas/dias anteriores seguem no histórico; RN-003/RN-004 e autorização preservadas. PostgreSQL7/7, Firefox20 cenários aprovados (19+1 após correção do locator do teste novo), lint src/tests backend472/front275. Checagem ampliada aponta quatro JSONs antigos de evidência de vídeo com formatação pendente. Detalhes em `_work/125-patient-appointments-today.md`. Sem ampliar a cobertura de produção.
