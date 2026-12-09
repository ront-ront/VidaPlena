# Perguntas em aberto — Fase 1

**Estado:** respostas do usuário recebidas em 23/10/2026; decisões e pendências residuais registradas abaixo. As perguntas originais são mantidas para rastreabilidade. Referências usam os IDs normalizados de `specs/_work/01-inventory.md`.

## Decisões que bloqueiam o plano da Fase 2

| ID | Evidência / impacto | Pergunta objetiva |
| --- | --- | --- |
| Q-01 | DRS §5.2 coloca RF-028/RF-029/RF-032 no sprint 4, mas agenda do sprint 1 depende de profissionais, perfis e auditoria desde login. | Os quatro sprints e sua composição são fixos, ou posso antecipar as partes mínimas de profissionais, autorização e auditoria na fundação, preservando os quatro marcos de valor? |
| Q-02 | DRS §5.2 inclui RF-012 no sprint 1, RF-027 no 3 e RF-031 no 4, mas permite postergar os três “Desejáveis”. | Para o conjunto de specs desta versão, devo incluir RF-012, RF-027 e RF-031 como entregas planejadas, ou documentá-los como backlog de versão futura com specs próprias? |
| Q-03 | RN-007 restringe conteúdo clínico a profissionais vinculados/urgência; DRS §2.2.1 e RF-022 dão ao paciente leitura de histórico/documentos, excluindo anotações internas. | Que itens clínicos o paciente pode ler exatamente (evoluções, diagnósticos, prescrições, exames, documentos, orientações), e quais ficam exclusivos do profissional? |
| Q-04 | RN-008 permite correção pelo autor até 24 h; RNF-005 proíbe sobrescrever qualquer evolução finalizada. | Dentro das 24 h, a correção deve gerar versão imutável com original visível e auditoria, ou deve haver outro fluxo de retificação? |
| Q-05 | DRS §2.1 prevê administração de usuários internos e RF-001/004 exigem cadastro e aceite do paciente; não define quem cria conta de gestor/admin/recepção/profissional nem como o responsável legal de menor consente. | Quem provisiona cada perfil interno e quem registra consentimentos/agendamentos de paciente menor ou representado? |
| Q-06 | RF-008 proíbe sobreposição; seu fluxo alternativo e RF-012 admitem encaixe em intervalo ocupado mediante justificativa. | Um encaixe pode realmente sobrepor horário do profissional ou apenas ficar fora da grade em intervalo livre? Se pode sobrepor, quais perfis podem autorizar e qual limite vale para sala/recurso? |
| Q-07 | RF-011, RF-006 e RF-008 envolvem sala/recurso presencial, mas não especificam cadastro, seleção e capacidade de recursos. | A sala/recurso é escolhida automaticamente, pela recepção ou pelo profissional? Quais recursos precisam de cadastro e bloqueio na primeira versão? |
| Q-08 | DRS §2.1 coloca TISS, laboratórios e FHIR como integrações futuras; RNF-022 exige representação CID-10/TUSS e interfaces conformes a FHIR R4/TISS. | Nesta versão, basta preparar modelo/contratos para FHIR/TISS, ou devem existir endpoints/integradores operacionais? Quais terminologias são obrigatórias já no cadastro clínico? |
| Q-09 | DRS §3.1.4 condiciona cadastro digital ao consentimento e §4.4.5 menciona LGPD, enquanto RN-012 exige retenção legal após revogação. | Após revogação do consentimento de dados, quais funcionalidades digitais ficam bloqueadas e quais dados/tratamentos permanecem por outra base ou obrigação? Quem aprova essa tabela? |
| Q-10 | RF-020 submete pedido de exame à assinatura e associa RN-009, cuja redação nomeia só prescrições e atestados. RF-021 cita relatórios/encaminhamentos. | Pedido de exame, declaração, relatório e encaminhamento também exigem ICP-Brasil para emissão válida? Há tipos de documento com assinatura distinta? |
| Q-11 | RF-027 manda descartar trecho já gravado após revogação; RN-012 pede guarda de registros do prontuário por 20 anos, e o próprio RF-027 diz que o prazo de gravações será definido pela clínica. | A gravação integra o prontuário sujeito aos 20 anos, ou tem prazo próprio? Como tratar trecho já gravado, backups e auditoria quando o consentimento é revogado? |
| Q-12 | RNF-014 exige mídia com criptografia fim a fim e RF-027 gravação; a arquitetura apenas cita WebRTC. | Qual solução/provedor de vídeo e gravação está autorizado, e onde ocorre a gravação/decriptação sem contrariar o requisito de criptografia fim a fim? |
| Q-13 | `apps/frontend/AGENTS.md` manda seguir cores do `global.css`, mas seu bloco CSS está vazio; o Design System §§3–4/25 define os tokens. | Confirmam que os valores do Design System são a fonte de verdade para tokens, inclusive se o CSS atual divergir? |
| Q-14 | Só Agenda e Prontuário têm layout detalhado nos docs de front; o DRS exige as demais jornadas. | Posso especificar layouts das demais telas a partir dos fluxos do DRS e dos padrões do Design System, marcando como **proposta de layout**, ou há protótipos/documentos adicionais a incorporar? |

## Decisões de detalhamento necessárias antes das specs correspondentes

| ID | Evidência / impacto | Pergunta objetiva |
| --- | --- | --- |
| Q-15 | RF-002/003 e RNF-013 deixam sem valor política de senha, expiração, segundo fator, duração do bloqueio e validade do link. | Quais valores/canal de MFA e política de senha, expiração, bloqueio e recuperação devem compor o contrato de identidade? |
| Q-16 | RF-012/013/014/015/020/023/029/031 usam prazos/limites não definidos. | Quais valores devem valer para expiração de oferta da espera, repetição do lembrete, tolerância de atraso/no-show, prazo de resultado pendente, duração do acesso de urgência, revisão de conta inativa e limite de relatório síncrono? Posso registrá-los como parâmetros aguardando decisão nas specs? |
| Q-17 | RF-020/026/027 tratam arquivos, mas não fixam formatos, tamanhos, antivírus, política de armazenamento ou acesso a mídia. | Quais formatos, tamanhos máximos, varredura de malware e limites de acesso devem valer para anexos, resultados e gravações? |
| Q-18 | RF-013 cita “canais cadastrados” e DRS §2.1 prevê e-mail e mensagens; a preferência de não receber comunicações conflita com lembrete automático universal RN-005. | Quais canais da primeira versão são obrigatórios (e-mail, SMS, WhatsApp/outro), e o opt-out se aplica a lembretes de consulta ou apenas comunicações não essenciais? |
| Q-19 | DRS §2.6 prevê convivência com processo atual e digitalização progressiva; RF-016/022 mostram histórico importado, mas não há escopo de migração. | Esta entrega inclui importação digital de prontuários/agenda legados? Se sim, quais fontes, responsáveis, validação e data de corte? |
| Q-20 | RF-032 autoriza “Encarregado de dados (DPO)”, mas DRS §2.2 define cinco perfis, sem perfil DPO. | DPO terá conta/perfil próprio, uma permissão atribuível a perfil existente ou acesso formal mediado por administrador? |
| Q-21 | RN-007 fala em profissional “vinculado a um atendimento”, sem dizer quando o vínculo começa/termina; RF-022 inclui histórico entre especialidades. | O vínculo autoriza consulta antes, durante e depois do atendimento? Por quanto tempo e para quais profissionais da equipe assistencial? |
| Q-22 | RNF-009/010 dão metas de latência/carga, mas não definem conjunto de dados, percentil da abertura do prontuário, rede de teste ou interpretação de “crescimento de 200%”. | Qual cenário de teste é oficial para as metas de desempenho: tamanho de histórico/anexos, volume de usuários/dados, região/rede e percentis por operação? |
| Q-23 | O schema Prisma versionado está vazio, enquanto há modelos gerados de identidade/auditoria em `src/generated/prisma/models/`. | Esses modelos gerados refletem desenho já aprovado que devemos preservar como base, ou são artefatos experimentais que não definem contrato? |

## Registro das respostas de 23/10/2026

| ID | Decisão registrada | Estado |
| --- | --- | --- |
| Q-01 | Antecipar o mínimo de cadastros, RBAC e auditoria necessário à agenda; conservar quatro marcos de valor. | Decidida |
| Q-02 | Incluir RF-012, RF-027 e RF-031 no plano da V1. | Decidida |
| Q-03 | Usuário delegou a definição da visibilidade do histórico; política proposta abaixo. | Decisão técnica documentada |
| Q-04 | Evolução finalizada é intocável; toda correção vira adendo/retificação justificado, ligado ao original e exibido junto. | Decidida; substitui edição direta de RN-008 |
| Q-05 | Primeiro admin por seed; admin convida internos; gestor convida recepção/profissionais; contas desativadas; menor vinculado a responsável com conta própria, dependentes e consentimento presencial/portal. | Decidida |
| Q-06 | Encaixe somente fora da grade, em intervalo livre de profissional e sala, com justificativa e autor recepção/gestor; RF-008 nunca admite sobreposição. | Decidida; corrigir redação do fluxo alternativo nas specs |
| Q-07 | Na V1 só salas físicas, capacidade 1, sem exclusão; sugestão automática de sala livre, recepção pode trocar; reserva atômica; remoto sem sala. | Decidida |
| Q-08 | CID-10/TUSS locais estruturados; apenas compatibilidade estrutural com FHIR R4/TISS, sem integração operacional V1. | Suposição de escopo autorizada; validação futura |
| Q-09 | Revogação bloqueia portal/notificações/tratamentos só consentidos; guarda mínima obrigatória com retenção parametrizada e acesso restrito. | Provisória; validação jurídica pré-produção |
| Q-10 | SignatureProvider com DevSignatureProvider sem validade jurídica e bloqueado em produção; catálogo por tipo e nível de assinatura, padrão qualificada salvo declaração de comparecimento simples. | Decidida para V1 acadêmica; validação jurídica e integração real pré-produção |
| Q-11 | Gravação é material auxiliar, não prontuário; retenção própria parametrizada, padrão provisório 30 dias; revogação inicia expurgo de conteúdo/derivados. | Provisória; prazo físico e backup pendentes de validação pré-produção |
| Q-12 | WebRTC peer-to-peer com DTLS-SRTP, sinalização WebSocket própria e VideoSessionProvider; gravação cliente MediaRecorder em RecordingStorage local. | Decidida para V1; RNF-014 parcialmente atendido |
| Q-13 | Design System é fonte dos tokens; a futura spec de frontend manda adicioná-los ao CSS se ausentes. | Decidida; nenhuma edição de CSS nesta tarefa |
| Q-14 | Telas sem layout no documento podem ser propostas a partir do DRS, Design System e referências, com liberdade de melhoria identificada como proposta. | Decidida |
| Q-15 | Valores padrão de identidade parametrizáveis conforme seção abaixo. | Decidida em parte; canal MFA/duração do bloqueio ainda sem valor |
| Q-16 | Nove parâmetros operacionais com defaults provisórios, chaves nas specs e testes, status aguardando decisão. | Decidida como método; valores definitivos pendentes |
| Q-17 | Parâmetros de arquivo, FileStorage e MalwareScanner com adaptadores locais/dev; autorização e auditoria em download; dev scanner bloqueado em produção. | Decidida como método; três escolhas de baixo risco pendentes |
| Q-18 | V1: e-mail e portal; essenciais/marketing separados; SMS/WhatsApp só extensão; revogação bloqueia todos os envios salvo exigência legal. | Decidida como método; categorias essenciais aguardam jurídico |
| Q-19 | Sem migração em massa; CSV demonstrativo de pacientes/agenda e histórico manual, com preview, idempotência, origem e auditoria. | Decidida; dados reais e corte pendentes |
| Q-20 | DPO é permissão privacy.dpo atribuível a admin/gestor, sem acesso clínico; designação e mudanças auditadas. | Decidida; designação formal pendente |
| Q-21 | Vínculo assistencial é entidade própria com janelas configuráveis, autoria preservada, compartilhamento individual auditado e urgência excepcional. | Decidida como modelo; janelas e campos visíveis pendentes |
| Q-22 | Cenário oficial de desempenho, massa, carga e metas p95 conforme seção abaixo. | Decidida como cenário provisório; infraestrutura/metas definitivas pendentes |
| Q-23 | Ignorar artefatos Prisma anteriores; criar schema novo do zero. | Decidida; pasta gerada foi removida pelo usuário |

### Q-03 — política de visibilidade proposta pelo arquiteto

- No portal, o paciente autenticado e seu responsável legal vinculado veem **seus próprios** dados cadastrais, agenda, status dos atendimentos, documentos disponibilizados, prescrições, pedidos e resultados de exames, orientações explicitamente publicadas e resumo de atendimento com diagnóstico **confirmado e liberado** pelo profissional. A existência de um item em prontuário não o publica automaticamente.
- Anamnese, exame físico, hipóteses diagnósticas, rascunhos, evolução integral, notas de trabalho, justificativas de urgência, alertas internos, auditoria de terceiros e arquivos não publicados ficam fora da visualização comum do portal. Um documento emitido via DevSignatureProvider aparece marcado **sem validade jurídica** e não é apresentado como prescrição/atestado válido.
- O direito de solicitar acesso/exportação de dados pelo fluxo RF-005/RNF-016 é separado da visão comum do portal. A resposta passa por revisão do responsável designado e preserva os limites legais aplicáveis; esta política de portal não elimina o direito do titular.
- O responsável legal só acessa dependentes explicitamente vinculados. **Pendência jurídica:** confirmar exceções de sigilo e transição da autorização quando o menor alcançar maioridade. Esta é uma decisão de desenho delegada pelo usuário, sujeita à validação pré-produção.

### Q-05, Q-07, Q-20 e Q-21 — acesso e atores

- Seed único cria o primeiro admin. Admin cria gestor, recepção e profissional por convite de e-mail; gestor cria recepção e profissional. Convite leva à definição de senha. Contas são desativadas, nunca apagadas. Responsável legal tem conta própria, pode ter vários dependentes; recepção pode cadastrar o menor e anexar consentimento presencial assinado. Cada aceite registra nome, parentesco, data e versão do termo.
- Sala V1: nome, status ativa/inativa, capacidade 1; admin/gestor cadastram/editam/inativam. Sugestão automática de sala livre, troca apenas pela recepção, confirmação atômica com reserva do profissional. Sem sala livre, a consulta presencial é recusada. Equipamentos, capacidade >1 e compatibilidade sala/especialidade ficam fora da V1.
- privacy.dpo é permissão em conta interna de admin/gestor, sem sexto perfil. Dá acesso a auditoria, consentimentos/revogações e fila de solicitações; nunca ao conteúdo clínico. Admin atribui/revoga com auditoria; MFA obrigatório; alerta se não houver DPO e fila cai para admin.
- Vínculo clínico: profissional, paciente, origem, início, fim e status. Surge no agendamento confirmado. Pré-atendimento, pós-atendimento e no-show usam parâmetros `access.link_pre_hours`, `access.link_post_days` e `access.link_noshow_days`; cancelamento encerra vínculo pré-atendimento. Novo atendimento renova. Após expiração, profissional lê apenas evoluções próprias. Sem vínculo, só urgência justificada. Compartilhamento pelo responsável e substituição pelo gestor são individuais, temporários e auditados; `access.shared_case_enabled` controla compartilhamento. Recepção não ganha vínculo clínico. Todo acesso registra o vínculo autorizador.

### Q-08, Q-10, Q-12 e Q-13 — limites técnicos aprovados

- V1 sem endpoints FHIR, guias TISS ou laboratórios integrados. Modelo e API devem manter correspondência documentada com recursos FHIR R4/TISS. Diagnóstico tem código+descrição CID-10 com busca local; procedimentos/serviços têm código+descrição TUSS, opcional em consulta particular. Outras terminologias são futuras.
- SignatureProvider tem DevSignatureProvider que registra hash SHA-256, signatário, data/hora e versão, mantém documento imutável e mostra selo **sem validade jurídica**. Bloqueio por configuração em produção. Catálogo: prescrição, atestado, pedido de exame, declaração, relatório e encaminhamento; nível de assinatura configurável, qualificada por padrão em documentos clínicos e simples em declaração de comparecimento. RN-009 é interpretada para todos os tipos clínicos. A simulação não satisfaz a exigência ICP-Brasil de RN-009/RNF-017 em produção.
- VideoSessionProvider usa WebRTC P2P e sinalização WebSocket própria. DTLS-SRTP atende criptografia de trânsito; o requisito de criptografia fim a fim de RNF-014 permanece **parcial/adiado**. Gravação no cliente via MediaRecorder, após consentimento, enviada a RecordingStorage local; servidor não processa mídia. Evolução futura: provedor/SFU com Insertable Streams e política de chaves.
- Tokens visuais vêm do Design System. A implementação futura verifica e completa `apps/frontend/src/app/globals.css`; não há edição de código nas fases de documentação.

### Q-09, Q-11 e Q-18 — consentimento, gravação e notificações

- Revogação de consentimento de dados bloqueia portal, notificações e tratamentos que dependam só desse aceite. Permanecem, com acesso restrito e prazo parametrizável, prontuário, identificação mínima, auditoria, evidências de consentimento/revogação e dados fiscais legalmente obrigatórios. A tabela é **provisória** até aprovação do encarregado/jurídico da clínica.
- Gravação não integra o prontuário nem sua retenção de 20 anos. Default provisório recording.retention_days = 30. Na revogação, interromper imediatamente, bloquear acesso, excluir logicamente gravação/derivados (transcrição, resumo, temporários), programar exclusão física e impedir restauração do conteúdo revogado; backup sai no ciclo de rotação com limite documentado. Auditoria mantém só metadados de existência, autor, consentimento, revogação e exclusão. Evolução assinada permanece. **Prazo de exclusão física não foi definido**: o exemplo de 7 dias era ilustrativo, não decisão.
- V1 oferece EmailSender de desenvolvimento (log/caixa local) e portal; SMS/WhatsApp são stubs de NotificationChannel. Uma mensagem registra categoria, canal, status e preferência vigente. Mensagens essenciais: confirmação, lembrete, cancelamento/remarcação, oferta da espera, recuperação e convite; paciente escolhe canal, mas não desliga categoria. Sem canal externo, entrega no portal e sinalização à recepção. Marketing e pesquisas admitem opt-out total. Revogação bloqueia todos os envios, exceto exigência legal, e recepção deve contatar por outro meio. Validação jurídica da lista de essenciais pendente.

### Q-15 — identidade, defaults técnicos configuráveis

| Chave/tema | Padrão aprovado |
| --- | --- |
| Senha | Mínimo 10 caracteres; bloquear lista de senhas comuns; bcrypt; sem expiração periódica. |
| Tokens | Access token 15 min; refresh rotativo 7 dias. |
| Inatividade | Interno 30 min; paciente 60 min. **Desvio explícito:** DRS RNF-013 diz 15 min para estação interna; decisão do usuário prevalece no plano. |
| Recuperação | Link de uso único por 30 min; até 3 pedidos/hora; resposta genérica e auditoria. |
| Convite/confirmação | Links por 48 h. |
| E-mail | EmailSender com implementação dev em log/caixa local. |

Os valores são padrões técnicos configuráveis sem mudança de arquitetura. Permanecem sem definição: **fator/canal MFA** e **duração do bloqueio após cinco falhas**. O plano reserva essas decisões antes da spec de login. A exigência de MFA e o limite de cinco falhas do DRS continuam válidos.

### Q-16 — parâmetros operacionais provisórios

Registrar em `shared/parameters.md` na Fase 3, cada um com requisito, dono e status **aguardando decisão**. Specs e critérios citam a chave, nunca repetem o valor; testes usam o default.

| Chave | Default provisório | Origem | Responsável / regra |
| --- | --- | --- | --- |
| `waitlist.offer_ttl_minutes` | 30 min | RF-012 | Clínica/gestor; próxima pessoa após expirar. |
| `reminder.schedule_hours_before` | 24 h e 2 h | RF-013, RN-005 | Clínica/gestor; no máximo dois envios. O segundo é adição autorizada ao DRS. |
| `appointment.late_tolerance_minutes` | 15 min | RF-014 | Clínica/gestor; recepção decide remarcar/falta. |
| `appointment.noshow_after_minutes` | 30 min | RF-015 | Clínica/gestor; confirmação manual na V1. |
| `exam.pending_result_alert_days` | 7 dias | RF-020 | Clínica/responsável técnico. |
| `emergency_access.duration_minutes` | 60 min | RF-023 | Clínica/jurídico; justificativa, expiração, notificação e auditoria obrigatórias. |
| `account.inactivity_review_days` | 90 dias | RF-029 | Admin/gestor; revisar/alertar, nunca excluir. |
| `report.sync_max_rows` | 5.000 | RF-031 | Equipe técnica; acima disso assíncrono. |
| `report.sync_timeout_seconds` | 10 s | RF-031 | Equipe técnica; timeout vira assíncrono. |

### Q-17 — parâmetros de arquivos e interfaces

Registrar em `shared/parameters.md`, seção Arquivos: `file.attachment_max_mb` = 10, `file.result_max_mb` = 20, `file.recording_max_mb` = 500, `file.recording_max_minutes` = 60, `file.max_per_record` = 10 e `file.signed_url_ttl_seconds` = 120, todos provisórios; PDF/JPG/PNG para anexos/resultados e WebM para gravação. A associação 10 MB/anexo e 20 MB/resultado segue a ordem da resposta do usuário; confirmar se necessário. Verificar tipo real do conteúdo, gerar nome interno aleatório e autorizar cada endpoint/download com auditoria. Recepção não lê conteúdo clínico; gravação só pelo profissional responsável e, se aprovado futuramente, pelo paciente, com consentimento ativo. Arquivo de evolução assinada é imutável.

FileStorage único tem implementação local por categoria anexo/resultado/gravação. MalwareScanner tem DevMalwareScanner que valida tipo/tamanho e marca `skipped_dev`, bloqueado em produção por configuração; ClamAV/serviço gerenciado e storage externo são extensões futuras. Critérios das specs deverão cobrir tipo/tamanho falsos, acesso negado, link expirado e auditoria. DICOM, limites finais e acesso do paciente à gravação continuam pendentes, sem bloquear a V1 acadêmica.

### Q-19 — importação demonstrativa

Sem migração em massa, OCR ou integração legado. V1 documenta modelo com origem de histórico, lançamento manual por admin/gestor e CSV de pacientes/agenda com layout único em `shared/import-templates.md`, usado com dados fictícios. Admin/gestor pré-visualizam erros/duplicidades por CPF e confirmam; relatório final discrimina importadas/rejeitadas; reimportação idempotente. Profissional pode marcar histórico do próprio paciente como conferido. Parâmetro `migration.cutoff_date` fica aguardando decisão. Registro importado guarda origem/data/responsável, é imutável com correção por adendo, não equivale a evolução assinada, não cria conta nem dispara aviso; consentimento é necessário para acesso digital. Cada lote é auditado. Fontes reais, corte e validador clínico seguem pendentes.

### Q-22 — cenário provisório de desempenho

Registrar em `shared/performance-scenario.md` e parametrizar metas em `shared/parameters.md`. Massa fictícia reprodutível: 5.000 pacientes, 30 profissionais, 100.000 atendimentos, média de 20 evoluções por paciente, um paciente com 300, um anexo de cerca de 1 MB a cada cinco evoluções e 10.000 agendamentos futuros. Carga 50 usuários simultâneos base / 150 pico; aquecimento 2 min e estado estável 10 min, scripts versionados em k6 ou Locust. Ambiente de homologação com máquina de referência descrita, banco equivalente e cliente na mesma região com 50 Mbps/40 ms; 4G secundário. Medir servidor e LCP separadamente.

| Operação | Meta p95 provisória |
| --- | --- |
| Abrir prontuário médio | ≤2 s |
| Abrir prontuário pesado | ≤4 s |
| Buscar paciente | ≤1 s |
| Consultar disponibilidade | ≤1,5 s |
| Confirmar agendamento | ≤1,5 s e zero dupla reserva concorrente |
| Erros | ≤1% |

“Crescimento de 200%” = três vezes a base: cenários separados de carga 3x com massa base e massa 3x (15.000 pacientes/300.000 atendimentos) com carga base, mantendo metas e verificando também a degradação máxima de 20% do RNF-010. Relatório p50/p95/p99 e teste concorrente do mesmo horário. **Desvio explícito:** disponibilidade a 1,5 s e prontuário pesado a 4 s alteram os limites gerais RNF-009; a leitura da agenda e as demais operações não substituídas mantêm os limites do DRS. RNF-010 ainda exige verificar 200 atendimentos/dia, 60 internos e 40 teleconsultas simultâneas. Metas definitivas e infraestrutura-alvo aguardam responsável do requisito.

## Pendências residuais e portões de produção

| ID | Pendência objetiva | Momento |
| --- | --- | --- |
| P-01 | DPO/jurídico aprova bases, bloqueios e retenção na revogação, inclusive valores de `privacy.min_identity_retention_years`, `privacy.consent_evidence_retention_years` e `privacy.fiscal_retention_years`; exceções para responsável legal e lista de mensagens essenciais. | Antes de produção |
| P-02 | Jurídico/conselhos aprovam níveis de assinatura por tipo e integra-se provedor ICP-Brasil real. DevSignatureProvider jamais habilitado em produção. | Antes de produção de emissão clínica |
| P-03 | Jurídico/responsável técnico aprovam prazo de gravação, exclusão física após revogação, prazo máximo de rotação de backup e replicação durável do ledger de supressão usado na restauração BE-015. | Antes de produção da gravação |
| P-04 | RNF-014: definir arquitetura de criptografia fim a fim, chaves e gravação; WebRTC P2P/DTLS-SRTP cobre só transporte na V1. | Antes de declarar RNF-014 integralmente atendido |
| P-05 | Definir fator/canal de MFA, duração do bloqueio por falhas e quantidade de senhas anteriores vedadas (`auth.password_history_count`). | Antes de implementar BE-008/009 |
| P-06 | Confirmar defaults Q-16/Q-17/Q-21: janelas `access.link_pre_hours`, `access.link_post_days`, `access.link_noshow_days`, `access.shared_case_enabled` e campos clínicos entre especialidades. | Defaults/política provisória aprovados em24/11/2026 para implementação; validação clínica pré-produção pendente |
| P-07 | Confirmar dados legados, `migration.cutoff_date`, validador clínico, valores reais de infraestrutura/carga e metas; escolher repositórios de backup cifrados em localidade brasileira distinta, cofre de chaves, agendador/alertas, destino de métricas e evidência de aviso de manutenção; medir RPO/RTO e disponibilidade no alvo. | Antes de implantação/teste final |
| P-08 | Nome/designação formal do detentor de privacy.dpo e eventual ampliação das funções RF-032. | Antes de produção |
| P-09 | Decidir DICOM, limites definitivos e leitura de gravação pelo paciente; decidir SMS/WhatsApp/provedores futuros. | Evolução ou antes de habilitar função correspondente |
| P-10 | Definir STUN/TURN próprio ou equivalente, fallback de conectividade P2P e método de medição de banda no pré-teste, sem provedor externo de vídeo. | Antes das specs de vídeo/preparo |
| P-11 | Q-19 manda admin/gestor lançar histórico clínico manual, mas RN-007/DRS §2.2 não lhes permite ler conteúdo clínico. Definir se fazem apenas upload/metadados cegos para conferência por profissional, ou se há concessão excepcional auditada com limite de conteúdo/tempo. | Entrada cega aprovada em24/11/2026; implementação liberada sem acesso clínico administrativo |
| P-12 | Definir quem publica novas versões do termo de dados e como confirmar telefone novo na V1 sem SMS; definir domínio SameSite/Origin/CSRF da sessão para front/back separados. | Antes de concluir BE-001/009/011 e FE-004/008 |
| P-13 | Confirmar fonte, licença e versão dos catálogos locais CID-10/TUSS e do catálogo pesquisável de medicamentos; definir a regra clínica/regulatória para medicamentos controlados antes de emitir prescrições reais. | Antes de carregar catálogos/produção clínica |
| P-14 | Validar fórmulas de ocupação, absenteísmo e produtividade, formato exportável da V1 e limite `report.aggregation_min_subjects` para suprimir células pequenas sem reidentificação. A proposta técnica M4 usa CSV UTF-8 para relatório operacional e contagens agregadas; nenhuma célula pequena será exibida até o limite ser aprovado. | Antes de liberar painel/exportação em produção |

**Regra de trabalho:** decisões do usuário têm precedência sobre redações conflitantes do DRS, e cada desvio ficará identificado nas specs e na matriz. Pendência não vira fato. Uma spec pode documentar uma chave sem default, mas não deve ser marcada implementável enquanto depender de um valor obrigatório em aberto.

## Decisões aprovadas para implementação M0 — 23/10/2026

- **P-05 resolvida:** usuário aprovou MFA por aplicativo TOTP, bloqueio de 15 minutos após cinco falhas e histórico das últimas cinco senhas, configuráveis. Substitui as marcações pendentes anteriores deste documento.
- **P-12 resolvida:** admin publica termos com auditoria; telefone novo é confirmado presencialmente pela recepção, sem SMS; front e API no mesmo site, cookie HttpOnly/Secure/SameSite=Lax, allowlist de Origin e CSRF. Desenvolvimento local admite cookie sem Secure apenas em HTTP localhost. Domínios reais continuam configuração de implantação; não é preciso escolhê-los para implementar a política.
- **P-01, idade civil:** BE-010 usa `patient.legal_adult_age_years` com padrão 18 para impedir autocadastro de menor, conforme [Código Civil, art. 5º](https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm). O tratamento de emancipação, representação de adultos e transição de acesso ao completar 18 anos requer validação jurídica antes de produção; a regra técnica não presume essas exceções.
- **P-01, contato de dependente:** BE-010 permite telefone/e-mail próprios opcionais no perfil do dependente, pois o responsável com conta própria fornece o contato operacional. A clínica/jurídico deve validar essa interpretação de Q-05 versus os campos obrigatórios genéricos de RF-001 antes de produção.
- A autorização de implementar M0 substitui a restrição de escrita apenas documental da Fase 3. A implementação para ao final de M0.

### P-15 — Retry de notificações (BE-006)

Suposição técnica provisória: `notification.retry_seconds`, `notification.max_attempts` e `notification.poll_seconds` em `shared/parameters.md`. Equipe técnica deve validar os defaults após medição; baixo risco, não bloqueia implementação local. E-mail externo e suas garantias de idempotência permanecem pendentes para produção.

### P-16 — Inspeção de link de recuperação (FE-006/BE-009)

**Resolvida tecnicamente em 01/11/2026:** contrato e BE-009 receberam `POST /v1/auth/recovery/inspect`, que só informa validade, não revela conta, não consome token e não é cacheável. Integração em PostgreSQL isolado aprovou tokens válido, usado, expirado e desconhecido. O texto de ajuda da senha usa o default de `auth.password_min_length`; a configuração de frontend e backend deve ser sincronizada na implantação se esse valor mudar.

### P-17 — IDs do próprio titular no perfil (FE-008)

**Resolvida tecnicamente em 01/11/2026:** o contrato original de `GET /v1/me` não expunha o ID do perfil de paciente necessário para pedidos e consentimentos próprios; o histórico de consentimentos trazia só a string de versão, quando a revogação exige `versionId`. O contrato compartilhado e backend foram ajustados para retornar `patientId` próprio ou `null` (sem IDs de dependentes em `/me`), e `versionId`/`actorName` em cada evento autorizado. Dependentes continuam consultados por `GET /v1/me/dependents`, filtrado no servidor. Testes de integração auth/consent 5/5. A validação jurídica P-01 da revogação permanece separada.

### P-18 — Identificação do DPO e controles do gestor (FE-009)

**Decisão técnica de escopo em 01/11/2026:** a política de acesso e o backend existentes permitem ao gestor listar/convidar/reenviar convite apenas para recepção/profissional; edição de papel/status e designação `privacy.dpo` permanecem com o admin. A FE-009 mostrará somente esses controles ao gestor, sem sugerir autorização que a API não concede. Para cumprir Q-20 de identificar a pessoa designada em configuração, `GET /v1/admin/users` deve retornar também uma projeção mínima dos detentores ativos de `privacy.dpo`, independente da paginação da lista; o frontend não inferirá ausência a partir de uma página filtrada. P-08 de designação formal continua pendente para produção.

### P-19 — Localização do responsável no cadastro presencial (FE-039)

**Decisão técnica de contrato em 01/11/2026:** `POST /v1/patients` exige `guardianUserId` para menor, mas nenhuma rota M0 permitia à recepção obter esse ID a partir de um dado fornecido pelo responsável. Será incluída busca exata por CPF ou e-mail, apenas para recepção/admin autenticados, retornando `{userId,fullName}` de conta ativa com papel de paciente; para registrar termo de paciente já cadastrado, busca exata por CPF retorna `{patientId,fullName,birthDate}` para confirmar o registro e exigir responsável quando menor. Um recibo de metadados de consentimento presencial, sem conteúdo do arquivo, permitirá à recepção verificar o registro após recarregar a tela. Consultas e resultados serão auditados sem o identificador em metadados. Busca parcial e listagem de pacientes permanecem para M1. Identidade e representação legal continuam dependentes de conferência presencial e validação P-01.

### P-20 — Ativação do upload genérico de arquivos (BE-013)

**Decisão técnica de escopo em 01/11/2026:** a porta `FileStorage`, o scanner, os limites e os endpoints de link/download já funcionam no M0 para a evidência de consentimento presencial. O `POST /v1/files` genérico consta do contrato planejado, mas ainda não possui recurso de negócio e regra de autorização que determinem quem pode anexar o quê. Sua ativação fica para a spec do primeiro recurso que o consumir em M2/M3; o upload de termo continua no endpoint transacional de consentimento. Publicar agora uma rota genérica com `ownerPatientId` arbitrário permitiria anexos órfãos ou indevidos. A linha do contrato será marcada como planejada, sem alterar seu formato futuro. O scanner real continua condicionado a P-09/produção.

### P-21 — Contato próprio no cadastro presencial (BE-010/FE-039)

**Correção de integração em 01/11/2026:** o formulário presencial trata telefone/e-mail próprios como opcionais, especialmente para menor com responsável legal identificado. O backend ainda exigia telefone em qualquer cadastro presencial. Removida essa exigência nesse modo; autocadastro adulto continua exigindo telefone e e-mail. Adulto cadastrado sem e-mail fica em atendimento assistido, e adulto com e-mail recebe convite conforme o contrato. O contato operacional do menor é a conta do responsável. A interpretação de campos genéricos RF-001 permanece para validação da clínica/jurídico em P-01 antes da produção.

### P-22 — Detalhes do catálogo administrativo M1

**Decisão técnica em 04/11/2026 (BE-016):** modalidades usam `onsite/remote`, já definidas no CSV compartilhado. Acrescentar leitura paginada administrativa de especialidades/profissionais para editar registros sem expor conselho ou conta no catálogo do paciente. PATCH exige `expectedVersion`; conta vinculada ao perfil profissional é imutável. Conselho é normalizado para maiúsculas (tipo de 2–12 letras, número de 1–30 letras/dígitos, UF brasileira); essa validação sintática não comprova regularidade externa. Não há catálogo obrigatório de especialidades. Até BE-021 criar consultas, a guarda de impacto tem resultado vazio; BE-021/022/023 devem integrá-la antes de declarar o critério de inativação com agenda futura concluído.

### P-23 — Fuso, publicação e impacto da grade M1

**Decisão técnica em 04/11/2026 (BE-018):** `clinic.time_zone` tem padrão local provisório `America/Fortaleza`, sem afirmar localização real da clínica; confirmar antes de implantação. Regras usam dia da semana ISO 1–7, faixa local `HH:mm` (fim `24:00` permitido) e vigência civil inclusiva; faixa que cruza meia-noite é dividida em duas. Snapshots publicados são imutáveis. GET exige janela limitada por `schedule.max_window_days`. As mudanças ordinárias só publicam depois de reagendar/cancelar os impactos pelas rotas próprias; informar uma justificativa não libera reservas. A exceção documentada de bloqueio emergencial pode retirar disponibilidade imediatamente e manter consultas/reservas como impacto a resolver e notificar, integrada após BE-021/023/025. Feriados são informados pela clínica. Horário local inexistente/ambíguo por DST é recusado, sem deslocamento silencioso.

### P-24 — Janela e geração de disponibilidade

**Decisão técnica em 04/11/2026 (BE-019):** busca limitada por `availability.max_window_days`, com `availability.lookahead_days` adicionais apenas para verificar a próxima opção caso a janela esteja vazia. Os padrões provisórios são limites técnicos, não política clínica. Inícios se alinham à abertura da faixa, em passos da duração vigente de primeira consulta/retorno. Não há cache nesta versão; reservas/bloqueios são lidos novamente. RN-003 permanece antecedência mínima de duas horas no portal; recepção vê horários futuros a partir do instante atual. Até BE-020 introduzir `SlotReservation`, a porta de ocupação não tem registros persistidos; testes de regra usam ocupação explícita e a integração real é obrigatória em BE-020/021.

**Integração em 05/11/2026:** BE-020 ligou a leitura de reservas `confirmed` e `held` ainda não expiradas; teste HTTP verificou a retirada imediata de um hold persistido sem cache.

### P-25 — Unidade de reserva e contenção

**Decisão técnica em 05/11/2026 (BE-020):** `SlotReservation` tem chave interna de idempotência e fingerprint do comando; repetição retorna a mesma reserva e payload divergente gera conflito. A confirmação HTTP agrega sua própria unidade de trabalho em BE-021. Locks por recurso coordenam validações e escolha determinística de sala por UUID; constraints PostgreSQL GiST continuam a garantia final, inclusive sem locks da aplicação. Deadlock/serialização repetem a transação até `reservation.transaction_retry_attempts`; esgotamento devolve conflito sem gravação parcial. Troca de horário libera/cria dentro da mesma transação: rollback preserva a original. FK de `appointmentId` e regras de impacto entram quando `Appointment` existir em BE-021. Timeout, espera e tentativas são padrões técnicos provisórios, aguardando medição BE-051.

### P-26 — Confirmação e consistência da consulta

**Decisão técnica em 05/11/2026 (BE-021):** `Appointment` guarda duração e versão da especialidade no ato, versão otimista própria e histórico append-only. Constraints diferidas exigem exatamente uma reserva confirmada com mesmos recursos/intervalo para consulta ativa, e nenhuma para cancelada/faltosa/concluída. `Idempotency-Key` UUID é escopada por ator/operação, com fingerprint canônico; payload diferente gera 409. O paciente/responsável confirma apenas sujeito vinculado; recepção/admin operam administrativamente, mas escolha explícita de sala fica para recepção. Sem conta de paciente/responsável elegível para notificação, a consulta assistida continua válida e resposta sinaliza `unreachable`. Outbox é gravada na mesma transação e só fica visível ao worker depois do commit. Entrega revalida versão/status da consulta e consentimento; o lock compartilhado de leitura coordena com a revogação exclusiva para impedir envio depois do commit de revogação. Nenhum vínculo clínico M2 é antecipado.

**Integração de P-22–P-26 em 05/11/2026:** impacto já lê consultas reais e recusa inativação/retirada incompatível com `SCHEDULE_IMPACT_REVIEW`; emergência preserva reserva e enfileira aviso por versão publicada. IDs de sujeitos alheios usam 404 conforme a política compartilhada. `Notification.aggregateVersion` é BIGINT porque eventos M0 também usam timestamps em milissegundos; a porta converte de/para número inteiro seguro. Não é nova política de negócio.

### P-27 — Identidade, duração e origem no reagendamento

**Decisão técnica em 05/11/2026 (BE-022/RF-009):** reagendar mantém o ID da consulta, paciente, especialidade e tipo de visita, e cria histórico append-only com estado anterior/novo, origem, ator e motivo. A nova reserva usa duração/versão vigentes da especialidade, compatíveis com os slots atuais; o estado anterior fica preservado no histórico. Só paciente/responsável e recepção/admin executam essa rota, conforme os atores RF-009 e suporte administrativo da política; mudança solicitada pela clínica é registrada pelo operador como `origin:"clinic"`, com motivo obrigatório, sem conceder edição de agenda alheia ao profissional. Origem do paciente não pode ser forjada como clínica. Prazo RN-004 é verificado sobre o horário original, RN-003 sobre o novo. Após o limite, recepção/admin precisam de motivo. Avisos incluem paciente/responsável e profissionais anterior/novo; o anterior recebe somente aviso administrativo de transferência, sem acesso clínico. Versão nova invalida avisos/lembretes antigos; planejamento dos novos lembretes será ligado por BE-025. Não há reserva automática de alternativas.

### P-28 — Cancelamento e evento durável de liberação

**Decisão técnica em 05/11/2026 (BE-023/RF-010):** cancelar exige consulta futura em `confirmed/waiting`, versão e idempotência. Paciente/responsável usa RN-004; recepção/admin intermedeiam com motivo após o limite. Profissional só cancela atendimento próprio, com `origin:"clinic"` e motivo; paciente não pode forjar origem de clínica/recepção. Cancelamento pela clínica usa texto de aviso destacado e devolve alternativas sem reserva automática. Staff autorizado pode liberar administrativamente consulta de paciente com consentimento revogado, com justificativa obrigatória, preservando histórico e sem envio de mensagem; portal continua bloqueado. P-01 mantém a validação jurídica desse tratamento administrativo em produção.

`SlotReleaseEvent` é outbox administrativa persistida junto ao cancelamento/remarcação, única por consulta/versão da mudança, com o intervalo e os recursos anteriores, sem conteúdo clínico. `waitlistTriggered:true` significa evento durável criado; não afirma que uma oferta já existe. BE-024 consumirá a fila, revalidará disponibilidade/elegibilidade e criará holds. BE-025 revalidará versão/status para lembretes. Falha de canal não reverte cancelamento; falha de transação preserva consulta/reserva anteriores.

### P-29 — Contrato operacional da espera e do encaixe

**Decisão técnica em 05/11/2026 (BE-024/RF-012):** entrada informa `visitType` (`first/return`, RN-002) e `timePreferences:[{weekdays:[1..7],localStart,localEnd}]`; datas civis inclusivas, faixas sem atravessar meia-noite, fim `24:00` permitido. Ausência de disponibilidade é conferida nas preferências e no período pedido (pré-condição DRS §3.2.7); `WAITLIST_NOT_NEEDED` orienta marcação direta. Duplicado significa mesma solicitação ativa, normalizada por paciente/especialidade/modalidade/tipo/datas/preferências. Fila é ordenada por entrada/UUID; posição é informativa no grupo especialidade/modalidade/tipo, sem dados de terceiros.

Recepção/admin operam espera assistida; paciente/responsável só sujeito vinculado. Aceite assistido pela recepção/admin identifica ator, respeita consentimento e RN-003 e nunca se apresenta como ato do paciente. Aceite com outra consulta futura na especialidade exige `confirmDuplicateSpecialty`; não cancela a consulta anterior implicitamente. Encaixe permanece restrito a recepção/gestor, com motivo; escolha explícita de sala só recepção. Intervalo que já corresponde a slot regular usa a confirmação normal; encaixe cobre intervalo fora dos slots publicados, inclusive início desalinhado, sem ignorar bloqueios, sala ou sobreposição.

Oferta por oportunidade é sequencial: após expirar/retirar, a entrada pode continuar esperando outras oportunidades, mas não recebe novamente a mesma vaga. Sem elegíveis, oportunidade é encerrada e vaga fica pública. Perda de consentimento/vínculo impede envio/aceite. Trabalhador persistido em PostgreSQL compartilha a barreira transacional e possui relógio injetável, polling e lote configuráveis; sem dependência nova de Redis. A FK canônica da oferta é `WaitlistOffer.slotReservationId`; `SlotReservation.offerId` mantém correlação interna e a consistência da oferta é verificada no banco.

O prazo de oferta é limitado por `waitlist.offer_ttl_minutes` e pela antecedência obrigatória RN-003: `expiresAt` é o menor entre o TTL e o último instante de aceite digital permitido. A UI recebe esse prazo efetivo. Não ofertar intervalo já incompatível com RN-003. Essa composição técnica evita manter hold de oferta impossível de aceitar; não altera o parâmetro da clínica nem cria exceção à antecedência.

Ausência de conta digital ativa não retira a prioridade do paciente consentido: a oferta mantém o hold e sinaliza `manualContactRequired` para a recepção, que pode contatar e registrar aceite assistido. Não criar destinatário fictício nem enviar para conta inativa. A flag registra a necessidade no instante da oferta; não representa mensagem entregue. Dados de consentimento do paciente continuam obrigatórios.

RN-006 limita autoagendamento, não o interesse nem o atendimento assistido: paciente suspenso pode permanecer/entrar na fila, recebe oferta marcada `manualContactRequired`, mas o aceite no portal continua negado; recepção/admin podem registrar aceite assistido. Consentimento revogado continua impedindo oferta/envio/aceite, sem exceção presumida.

O consumidor revalida a oportunidade pós-commit conforme P-28: se outra reserva legítima ocupar o intervalo antes da criação do hold, não há oferta falsa nem reserva parcial; a entrada continua aguardando outra oportunidade. A exclusividade da oferta começa com o hold persistido, não com a fotografia de disponibilidade. Entrada na fila consulta disponibilidade na mesma transação para evitar transações aninhadas esgotando o pool.

### P-30 — Planejamento persistido e resposta de lembretes

**Decisão técnica BE-025/RF-013 em 12/11/2026:** `ReminderJob` identifica consulta, versão e antecedência; confirmação/remarcação planejam instantes futuros na mesma transação. Instantes anteriores à criação da versão ficam `skipped`; reinício reconcilia consultas confirmadas preexistentes sem jobs, sem disparar estágios anteriores ao cadastro/remarcação. Importação não planeja notificações (Q-19). O teto de dois lembretes bem-sucedidos vale para toda a consulta, inclusive remarcações: conta-se um evento por instante, com entrega aos destinatários legais elegíveis; várias pessoas responsáveis não reiniciam esse teto. Retry conserva ID e chave de entrega do dispatcher M0. Um lock transacional por consulta serializa envio, mudança de versão e planejamento, junto aos locks atuais de consentimento e destinatário.

`confirm/cannot_attend` registra resposta append-only associada à versão atual, sem alterar status de check-in, reserva ou fila de espera. Repetição da última resposta na mesma versão é idempotente; remarcação exige nova declaração. A resposta informa `requiresCancellation`, `cancellationPath` e `waitlistTriggered:false`; a vaga só é liberada por RF-010. Fora do prazo digital RN-004, orientar contato com recepção.

Payload cifrado de lembrete contém apenas início/fim, nome do profissional, modalidade, fuso, endereço e caminho do portal. Não é token de identidade. O portal preserva a mensagem administrativa entregue; continua sujeito às permissões/consentimento da sessão. No M1, o caminho remoto é `/minhas-consultas`; preparo/vídeo operacional ficam para M3. **Pendência de baixo risco local:** clínica deve informar `clinic.onsite_address` antes da operação real; o default é explicitamente “Endereço a confirmar com a recepção”, sem endereço fictício apresentado como verdadeiro. Metas de polling/lote são parâmetros técnicos provisórios; valores finais da clínica e validação jurídica de mensagens essenciais permanecem pendentes.

### P-31 — Check-in presencial, projeção operacional e chegada tardia

**Decisão técnica BE-026/RF-014 em 12/11/2026:** check-in é ato exclusivo da recepção, presencial e no dia civil da consulta no fuso da clínica. `arrivedAt` ausente usa relógio do servidor; se informado, deve ser instante já ocorrido no mesmo dia. Preservar chegada informada, registro pelo servidor, ator, fuso e tolerância vigente; tempo informado manualmente é identificado na auditoria. Registro é imutável: repetição retorna o existente, mas horário diferente não sobrescreve histórico. Consentimento pendente sinaliza renovação no balcão; consentimento revogado impede novo check-in até regularização (P-01 permanece jurídico). Chegada não é consentimento nem autorização clínica.

`CheckIn` é único por consulta/versão efetiva pós-chegada. Para tornar a alternativa de RF-014 executável, recepção/admin podem reagendar uma consulta em `waiting` com chegada efetiva **do dia atual**, justificativa obrigatória e nova reserva; mantém ID/histórico e volta a `confirmed`, preservando check-in anterior e exigindo nova chegada na nova versão. Essa extensão de BE-022 é restrita à resolução operacional de BE-026; paciente não remarca consulta já em espera e não há reabertura de dias anteriores. Encaixe/demanda espontânea continuam usando exclusivamente BE-024, sem reservar a partir do check-in.

Agenda diária: `GET /agenda/day` filtra dia civil, profissional/especialidade/status/busca por nome ou CPF e pagina 30 em `startsAt,id`; contadores consideram mesmo escopo/filtros de busca, antes do filtro de status/paginação. Recepção/gestor/admin veem operação; profissional só agenda própria. Fila `/professionals/me/queue` mostra apenas `waiting` do próprio profissional no dia solicitado, também paginada; `professionalId` opcional só pode coincidir com o próprio perfil (outro: 403). Projeções não contêm conteúdo clínico, motivo livre, documentos ou contatos completos. Nome/ID e referências de profissional/especialidade/sala são administrativos; nascimento e CPF mascarado só para recepção/admin na confirmação de identidade, `null` para gestor/profissional. Pendências são códigos de contato ausente/e-mail não confirmado/consentimento pendente ou revogado. A presença em fila não concede acesso ao prontuário (BE-030).

### P-32 — Ausência manual, janela de penalidade e correções

**Decisões técnicas provisórias BE-027/RF-015 em 12/11/2026:** elegibilidade começa em `startsAt + appointment.noshow_after_minutes`, conforme Q-16, exclusivamente após conferência manual da recepção. O “encerramento” do fluxo RF-015 é interpretado como prazo de comparecimento vencido, não como exigência adicional de `endsAt`; essa interpretação temporal deve ser validada pela clínica com o parâmetro definitivo. Registro exige `confirmed`, sem check-in da versão vigente e sem cancelamento; não marca ausência automaticamente. A classificação pode ser `unjustified/justified/clinic_fault`. Justificativa é obrigatória nas classificações não punitivas e em toda correção; texto administrativo, sem laudos/conteúdo clínico, é cifrado e não entra em logs, agenda ou notificações.

A ocorrência para RN-006 é o horário originalmente marcado, não a data em que alguém confirmou a ausência. Cada ocorrência deixa de contar exatamente no aniversário de 12 meses no fuso registrado, usando calendário (fim de mês/29 de fevereiro ajustados ao último dia válido), intervalo final exclusivo. A suspensão existe enquanto ao menos três ocorrências não justificadas ainda estiverem válidas; a expiração é a ocorrência que fará a contagem cair abaixo de três. Não há prazo de punição fixo. `autoBookingSuspendedUntil` é projeção/cache; confirmação online e aceite da espera sempre reconsultam fatos de `Absence`, e o consumidor da espera faz a mesma leitura. Não é uma suspensão administrativa manual. Correções recalculam imediatamente, e expiração se aplica mesmo sem job executado.

`POST /appointments/{id}/absence` é naturalmente idempotente por consulta e conteúdo: repetição igual não duplica; divergência exige PATCH. PATCH exige `expectedVersion` da ausência e preserva todas as revisões append-only; não reabre check-in retroativo nem altera horário/recurso. Recepção registra; recepção/gestor corrigem. Consentimento pendente sinaliza balcão; revogado impede nova decisão até regularização (validação jurídica P-01 permanece). Marcação de ausência libera o estado ativo da reserva preservando seu histórico; nunca chama cancelamento nem dispara oferta retroativa da espera.

Recepção recebe aviso essencial administrativo quando há transição para suspensão, sem nome/justificativa no texto. Fila, outbox, auditoria e alteração de política pertencem à mesma transação. No envio são revalidados papel de recepção, consentimento do sujeito, versão e suspensão atual; revogação/correção/expiração tornam aviso antigo inelegível. Falha de canal não desfaz ausência. `GET /agenda/day?absenceEligibleOnly=true` é a lista de conferência exclusiva da recepção, no mesmo escopo/paginação; a agenda administrativa informa classificação/versão e elegibilidade, sem justificativa. Portal/profissional não ganham leitura do texto por esta spec.

P-32: o aviso dirigido à recepção segue o mesmo escopo administrativo da decisão: consentimento pendente permite o aviso mínimo; revogado impede. Não há envio ao paciente nem conteúdo clínico nessa notificação; a política final de operação continua sob P-01.

### P-33 — CSV de pacientes, identidade externa e preservação da origem

**Decisões técnicas BE-028 em 12/11/2026:** `csv-parse` interpreta CSV UTF-8 com BOM opcional, cabeçalho exato e `;`; validação de campos usa Zod e CPF/data civis existentes. Linhas são identificadas pela linha física final do registro (inclusive aspas/quebras internas). Arquivo estruturalmente inválido gera 400 com relatório seguro em `error.importReport`; nenhuma linha de negócio é gravada. Erros de campo/CPF/referência externa são por linha e permitem confirmação parcial das demais. Todas as ocorrências de CPF ou chave externa duplicados no mesmo arquivo são rejeitadas, sem escolher silenciosamente uma vencedora.

Confirmação reanalisa o arquivo cifrado, confere SHA-256, revalida papel e duplicidades dentro da mesma barreira 775001 já usada pelo cadastro M0. Fonte/chave externa globalmente únicas ficam em `ImportIdentity`, distintas das linhas de tentativa `ImportRow`; mesma chave e mesmo conteúdo canônico reutilizam alvo, conteúdo divergente é conflito. CPF já existente com outra chave é rejeitado, nunca sobrescrito ou associado automaticamente. Batch e relatórios pertencem ao importador; admin/gestor não leem lote alheio por simples ID. Idempotência de confirmação é escopada ao ator/operação; retry confirmado informa zero novos registros sem reescrever o relatório histórico.

Arquivo e payload canônico ficam cifrados; relatório/erros não armazenam texto bruto, nomes ou CPF em logs/auditoria. A projeção autenticada pode mostrar nome, chave externa e CPF mascarado para revisão. Metadados originais e evidência do lote são imutáveis. Dados cadastrais importados não aceitam alteração direta; revisão/correção requer adendo, como Q-19. Esta spec não cria endpoint de adendo nem vínculo de acesso digital; cadastro administrativo permanece sem conta/consentimento e o fluxo explícito de regularização continua necessário. Política jurídica de retenção/eliminação e operacionalização de adendo cadastral importado permanecem pendentes antes de dados reais (P-01/P-07).

O CSV de pacientes não informa a data original do cadastro. `historicalStatus:"undated"` identifica essa lacuna, mesmo com corte configurado; nascimento não é data de origem. Guardar `migration.cutoff_date` como snapshot opcional, sem classificar esse cadastro como anterior/posterior por inferência. `origin:{sourceSystem,externalId,batchId,importedAt,importedBy,historicalStatus}` aparece na consulta administrativa e no relatório. O uso é demonstrativo, com dados fictícios, sem notificações, User ou consentimento implícitos.

Limites e TTL são defaults técnicos configuráveis em `shared/parameters.md`, aguardando equipe/clínica, sem bloquear implementação local. A barreira de confirmação dura apenas a transação limitada do lote; não inclui parsing de multipart ou envio externo.

### P-34 — CSV de agenda e retomada por linha

**Decisões técnicas BE-029 em 12/11/2026, provisórias para demonstração Q-19:** `professional_external_id` referencia o UUID de `ProfessionalProfile.id` já cadastrado, pois o catálogo V1 não possui chave de legado. Não criar vínculo por nome/conselho nem interpretar `PRO-001` do exemplo como cadastro existente; mapeamento de identificadores legados reais continua P-07. `specialty_code` e `room_name` exigem correspondência exata após trim. CPF referencia paciente existente; não importa/cria paciente implicitamente. Cadastro administrativo sem consentimento pode receber agenda importada, sem liberar portal ou acesso clínico; paciente inativo ou com revogação explícita tem linha rejeitada.

Prévia avalia formatos/referências, duração vigente RN-002 e disponibilidade, sem criar consulta/reserva. Para linhas ativas sobrepostas dentro do arquivo, a primeira linha apta é candidata e as seguintes recebem `SLOT_UNAVAILABLE`; isso não garante sua confirmação caso a base mude. Chaves externas repetidas são todas rejeitadas. Horários têm fuso explícito e são normalizados para UTC; `confirmed` exige início futuro e grade/bloqueios vigentes, `completed` exige término não futuro, `cancelled` preserva histórico sem ocupação. Concluída importada não cria evolução, assinatura, check-in ou ausência. Estados históricos ainda validam catálogo ativo/modalidade/duração, mas não presumem grade histórica reconstruída. Nenhuma linha contorna a barreira BE-020.

Confirmação valida hash/idempotência e inicia `processing` antes de transações independentes por linha. Cada linha revalida ator/MFA, referências e ocupação; consulta, reserva quando ativa, origem, histórico, resultado e auditoria são atômicos. Colisão reverte a linha e registra rejeição em nova transação; erro inesperado mantém o lote `processing` com linhas anteriores preservadas. Retry retoma somente linhas sem resultado e nunca duplica as concluídas. Validade da prévia é exigida para iniciar; lote já iniciado pode ser retomado pelo dono com hash válido, inclusive após TTL. Revogação de papel/MFA impede continuar. GET do lote mostra progresso; POST retorna total original, `imported` representa apenas novas consultas criadas nessa chamada, `replayed` indica lote previamente confirmado. Não há worker de importação nem exclusão de resultados. Lotes de pacientes continuam confirmação única transacional.

Origem é imutável em `ImportIdentity` e no arquivo cifrado/histórico inicial. Agenda operacional expõe origem/data/importador e classificação `before_cutoff|on_or_after_cutoff|undated`, conforme início local e snapshot opcional de corte, somente aos operadores administrativos; profissional não recebe chave externa arbitrária. Ajustes operacionais posteriores seguem rotas de agenda e histórico auditado, conservando a evidência original; reimportação divergente jamais corrige o original. Adendo da evidência e uso de dados reais continuam P-01/P-07. Importação não chama notificações nem cria jobs de lembrete; reconciliador também ignora `bookingSource=imported`.

### P-35 — catálogo administrativo no frontend

**Proposta de interface FE-010/Q-14 em 12/11/2026:** `/gestao/catalogo` usa seções Especialidades/Profissionais/Salas, filtro de situação no servidor e busca identificada como local à página, respeitando paginação existente. Painel de formulário reutiliza FE-002; profissionais são ligados às contas internas com papel profissional já existentes, sem criar convite nessa tela. Seletores carregam páginas adicionais explicitamente; código de especialidade permanece fonte do backend. Inativação exige confirmação, e 409 com consultas afetadas mantém dados do formulário e lista os horários/IDs autorizados. Sem aplicar mudança ou declarar sucesso antes da resolução via RF-009/010; links operacionais só serão habilitados quando FE-015/016 existirem. Nenhum controle de exclusão física ou de capacidade maior que 1. Cliente HTTP projeta apenas o contexto tipado `affectedAppointments`, sem renderizar payload desconhecido como HTML/mensagem. Layout é proposta, não tela original do design system.

**Esclarecimento de P-35/FE-010 em 13/11/2026:** cadastro inativo pode ser editado ou reativado por gestor/admin, conforme BE-017; a redação original de um critério de FE-010 sugeria recusa de qualquer sala inativa. O erro esperado é conflito de reativação/nome ou duplicidade, não o estado inativo por si. Critério ajustado explicitamente, sem mudar a regra BE-017.

### P-36 — leitura completa da grade para edição

**Correção técnica de dependência BE-018/RF-011 em 13/11/2026, identificada antes de FE-011:** o GET por janela não é base segura para PUT que substitui snapshot inteiro. Acrescentar `GET /v1/professionals/{id}/schedule/editor`, com snapshot completo da versão vigente, inclusive faixas/bloqueios fora da janela de exibição, e mesma autorização/auditoria da grade. Manter GET por janela para consultas limitadas. O editor mantém todos os itens ao publicar `expectedVersion`; filtrar a visualização não autoriza descartar dados do snapshot. Limites de publicação existentes (regras/bloqueios) continuam; nenhuma mutation ou migração de banco é necessária na leitura.

Acrescentar `GET /v1/professionals/me/profile`: resolve o perfil ativo por userId da sessão e devolve somente id, displayName e modalities. Exige papel profissional ativo/MFA; sessão interna sem comprovação de MFA é invalidada pelo guard M0 (401), recepção/gestor/admin sem papel profissional recebem 403, conta profissional sem perfil ativo 404, sem seleção por nome ou exposição de conselho/contato. Profissional com papéis administrativos também obedece às permissões atuais; endpoint não recebe userId arbitrário. Todas as leituras e negativas pertinentes são auditadas. Esta é uma correção do contrato técnico, não novo requisito de negócio. FE-011 só inicia após verificar esta dependência.

### P-37 — editor de grade semanal e horários locais

**Proposta técnica de interface FE-011/Q-14 em 13/11/2026:** editor carrega a versão completa P-36, agrupa faixas por dia e preserva todos os itens na publicação. Regras têm vigência e modalidade; intervalo recorrente é representado por faixas separadas. Bloqueios de intervalo/férias/feriado/emergência recebem início/fim locais e motivo obrigatório. Fuso vem da API; `@js-temporal/polyfill` converte para UTC e recusa horário local ambíguo/inexistente, sem assumir fuso do navegador. Instantes originais não editados são preservados integralmente, inclusive precisão/offset efetivo em transição DST. Validação Zod de formulário ocorre fora do componente; servidor segue autoridade de disponibilidade, sobreposição e impacto.

Profissional sem papel administrativo abre seu próprio perfil P-36; recepção/gestor/admin selecionam catálogo operacional paginado. Link com professionalId alheio continua sujeito ao servidor e não carrega editor em 403. Troca de profissional é desabilitada enquanto houver alterações não publicadas; recarregar descarta alterações somente por ação explícita. Conflito de versão preserva rascunho e pede recarga/revisão; impacto ordinário não publica nem anuncia sucesso. Emergência publicada mostra consultas preservadas e pendentes de resolução, sem afirmar entrega de notificações. Prévia local é resumo das faixas/bloqueios, não promessa de reserva ou verificação de impacto em tempo real. Remarcação/cancelamento visual aguardam FE-015/016, sem links inexistentes.

### P-38 — busca de horários e passagem à confirmação

**Proposta técnica FE-012/Q-14 em 13/11/2026:** `/agendar` é fluxo único; FE-012 entrega filtros/busca/seleção administrativa de horário, FE-013 acrescenta revisão do paciente e confirmação nessa mesma rota. Selecionar não cria hold ou reserva. Especialidade e data são escolhas explícitas; fim vazio equivale ao próprio dia escolhido, sem presumir fuso do navegador nem impor janela maior que a configuração do backend. Busca atualiza automaticamente após filtros válidos; ação Atualizar horários permite renovar fotografia e invalida seleção que saiu da resposta. Modalidade padrão é presencial quando permitida, senão a primeira modalidade disponível; primeira consulta é tipo inicial editável. RN-003 e disponibilidade seguem autoridade do servidor, sem recalcular slots na UI.

Catálogo público é percorrido por cursor até completar opções/nomes, respeitando páginas e detectando cursor repetido; nenhum profissional é inventado ou escolhido por nome. Resultados mostram horários/dias no fuso informado pela API e só dados administrativos. Profissional opcional permite todos da especialidade. Sala nunca é selecionada pelo paciente. Estado vazio mostra próxima data e permite buscá-la; entrada em espera só será habilitada pela FE-017, sem link inexistente. Seleção e confirmação ficam no estado do fluxo, sem expor paciente/credencial em URL. RNF-001 será exercitado com FE-013; contagem automatizada de etapas não substitui ensaio com pessoas. Frontend não presume catálogo real inicial ou datas de corte.

### P-39 — nomes administrativos no resumo do agendamento

**Correção técnica BE-021/RF-007 em 13/11/2026, antes de FE-013:** o resumo retornava IDs de sala/profissional/especialidade, mas FE-013 precisa apresentar os nomes e o paciente não pode consultar `/rooms`. Acrescentar `roomName`, `professionalName` e `specialtyName` como projeções administrativas nullable em `AppointmentSummary`, obtidas das relações já autorizadas da própria consulta. Leituras de confirmação/replay e lista própria usam essas relações, sem endpoint de cadastro de salas para paciente. Sala remota retorna null; não armazenar nomes como colunas de reserva nem reescrever eventos antigos. Nomes de catálogo são os atuais da relação; identidade/duração/versão históricas mantêm seus campos originais. Projeção não inclui conselho, contato, conteúdo clínico ou dados de outro paciente. Sem migração, mudança de RBAC ou novo requisito de negócio.

### P-40 — revisão e repetição segura da confirmação

**Decisão técnica FE-013/Q-14 em 13/11/2026:** revisão permanece em `/agendar`, preservando filtros da busca. Sujeitos são a própria pessoa e dependentes ativos obtidos da conta; servidor revalida vínculo/consentimento em cada confirmação. Duplicidade exige checkbox explícito, sem envio automático. Alternativas da API só são selecionáveis após resolver seu profissional no catálogo público; sala nunca é selecionada pelo paciente. Só resposta 201 com projeção válida gera recibo; um replay mostra o estado atual, inclusive cancelamento, sem anunciar confirmação inexistente.

Persistir em sessionStorage somente UUID do comando sob chave SHA-256 do ator e payload canônico. Não persistir payload, nome, identificador em claro, token ou conteúdo clínico. Mesmos parâmetros na mesma aba reutilizam a chave, inclusive após resposta perdida/refresh; a chave de sucesso também é preservada para impedir nova consulta acidental. Não há POST automático ao recarregar. Armazenamento indisponível usa memória e informa a limitação de recuperação após recarga. Troca de sujeito/horário ou ciência de duplicidade compõe outro comando. FE-014 fornece verificação autoritativa em Minhas consultas; até lá o recibo não cria link para rota ausente. Testes de nonce não substituem teste de refresh no navegador nem ensaio RNF-001 com pessoas. Limite de quatro ações principais é especialidade, data, horário e confirmar para paciente próprio com opções padrão; ajustes opcionais e ciência excepcional são explícitos.

### P-41 — política e origem na projeção de consultas próprias

**Correção técnica BE-022/RF-009/010 em13/11/2026, antes de FE-014:** a lista própria não informava fuso, prazo de ação nem origem da alteração. Resposta passa a incluir `clinicTimeZone`, `serverNow`; cada item acrescenta `selfService:{deadline,rescheduleAllowed,cancelAllowed}` e `lastChange:null|{action,origin,occurredAt}`. A política usa a mesma função de domínio RN-004 das mutações (limite inclusivo); estado confirmado permite remarcar, confirmado/aguardando permite cancelar se ainda no prazo. São indicações da fotografia; servidor revalida no POST e a UI desabilita ao atingir o prazo calculado a partir do relógio do servidor. Front não contém cópia das quatro horas. Última alteração é somente remarcação/cancelamento, com origem paciente/recepção/clínica; nunca motivo, autor ou snapshots. Restrições de propriedade/consentimento e auditoria permanecem; nenhum endpoint de prontuário/histórico genérico é criado. Sem migração ou novo requisito de negócio.

Complemento P-41: filtro opcional `view=upcoming|history`, aplicado antes do cursor. Futuras são consultas ativas com início a partir do instante da leitura; Histórico inclui encerradas/canceladas mesmo futuras e qualquer consulta anterior a esse instante. Assim, o portal não precisa baixar todo o histórico para achar a próxima consulta. A mesma paginação e o mesmo isolamento por sujeito permanecem.

### P-42 — consultas próprias e alteração pelo portal

**Proposta técnica FE-014/Q-14 em13/11/2026:** abas Futuras/Histórico usam view e paginação do servidor P-41; filtro de sujeito contém somente conta própria/dependentes ativos. Nenhum ID de consulta é aceito da URL. Detalhes incluem última origem administrativa e prazo, nunca motivo de alteração da clínica. Dialog acessível confirma cancelamento ou novo horário; remarcação fixa especialidade e primeira/retorno do atendimento original, permite profissional/modalidade e outra data pela busca FE-012. Original fica visível até resposta200 válida; conflito preserva original e seleção, oferece alternativas da API/reconsulta. Ciência de duplicidade segue exclusiva da marcação inicial (backend de remarcação não usa esse campo). POST inclui expectedVersion e nonce persistido por ator/operação/ID/versão/payload, reutilizado em retry. Não há sucesso otimista. Atualizar recarrega estado autoritativo; após cancelamento abre Histórico, preservando registro. Prazo recebido do servidor expira também com a página aberta, sem repetir quatro horas no front. Contato orienta procurar a recepção; nenhum telefone é inventado. Link Minhas consultas passa a existir no recibo FE-013; preparo de vídeo permanece M3. Indicação de notificação não afirma entrega externa. Front não calcula/libera reservas por conta própria; prova real da liberação permanece nos testes BE-023.

### P-43 — data e fuso da agenda operacional

**Correção técnica BE-026/RF-006/014 em13/11/2026, antes de FE-015:** `GET /agenda/day` passa a devolver localDate, clinicTimeZone e serverNow. localDate da query é opcional somente nessa rota; omiti-la consulta o dia corrente calculado no fuso da clínica, sem assumir fuso do browser. Dias explícitos preservam o comportamento. A fila própria continua exigindo data e com resposta anterior. Mesma autorização/auditoria/paginação e dados mínimos; sem novo endpoint ou migração.

### P-44 — grade diária e detalhes administrativos

**Proposta FE-015/Q-14 em13/11/2026:** `/agenda` é leitura operacional para recepção/admin/gestor; profissional terá fluxo clínico próprio FE-021, sem antecipá-lo. Dia inicial vem da API P-43; filtros de data/paciente/especialidade/profissional/status são aplicados explicitamente, sem nome de paciente em URL/log. Totais vêm da API, respeitando os filtros conforme P-31 e não o cursor/status. Catálogos públicos completos por cursor alimentam filtros; grade mostra somente atendimentos retornados, com colunas reais por especialidade/profissional, hora fixa e intervalos/status textuais. Célula vazia não promete disponibilidade. Páginas adicionais são carregadas explicitamente e o resumo indica que o dia pode estar incompleto até completar a paginação.

Detalhe abre diálogo acessível com campos administrativos autorizados, contato/consentimento, check-in, modalidade/sala, resposta de presença, encaixe e origem importada; não há prontuário ou interpretação clínica. Skeleton/vazio/erro e atualização mantêm filtros; scroll pertence à grade (mínimo620px), controles adaptam a760px. Pontos de ação operacionais serão conectados nas FE-016/018; até lá, nenhuma mutation simulada ou botão que promete ação inexistente. Critérios de dois cliques e treinamento permanecem parciais até essas integrações/ensaio.

Integração técnica P-44/FE-003: navegação resolve a rota mais específica antes da genérica (`/agenda/grade` antes de `/agenda`), inclusive para permissão e item ativo. Assim, a nova agenda não bloqueia o profissional na grade nem marca dois itens ativos.

### P-45 — opções de sala para a recepção

**Correção técnica BE-021/RF-007/Q-07 em13/11/2026, antes de FE-016:** catálogo de salas ativas não informa ocupação. Criar `GET /v1/appointments/room-options`, leitura autenticada/auditada para recepção/admin com MFA, com profissional/especialidade/tipo/início e appointmentId+expectedVersion opcionais apenas para remarcação. Servidor deriva fim/duração e valida grade/bloqueios conforme BE-021. Devolve salas ativas livres e sugestão determinística; nenhuma identidade de ocupante. Considera reservas confirmadas/holds ainda válidos; não cria hold, não altera estados expirados e não garante reserva. Ocupação do profissional ou ausência de sala resulta em lista vazia. Em remarcação, exclui somente a reserva do atendimento identificado após validar versão/estado/especialidade/tipo; não aceita reservaId arbitrário. Confirmação/reagendamento mantêm revalidação atômica BE-020 e escolha explícita de sala somente pela recepção. Paciente/profissional/gestor não recebem esta projeção de salas. Sem migração ou regra nova de colisão no frontend.

### P-46 — origem e prazo na projeção operacional

**Correção técnica BE-026/RF-009/010/RN-004 em13/11/2026, antes de FE-016:** agenda operacional ainda não mostrava a origem da última alteração nem o prazo para orientar a justificativa assistida. Acrescentar `patientChangeDeadline:ISO-UTC`, derivado da função de domínio RN-004, e `lastChange` no mesmo formato administrativo P-41. Recepção/admin/gestor leem última remarcação/cancelamento, sem motivo/autor/snapshots; profissional continua só própria agenda e lastChange=null nesta projeção. Campo de prazo não é autorização de mutação; POST revalida estado, versão, papel e motivo exigido. Sem nova rota/migração ou ampliação de acesso clínico.

### P-47 — operações da recepção na agenda

**Proposta FE-016/Q-14 em13/11/2026:** recepção abre Novo atendimento em um clique; detalhes do slot → Reagendar/Cancelar em dois. Gestor/admin permanecem leitores nessa UI (ações de balcão exigem papel recepção, inclusive escolha explícita de sala). Painel é Sheet acessível com foco/modalidade/Escape controlados, sem sair da agenda. Cadastro existente é localizado por CPF exato, inclusive menor, e identificado pelo nome retornado; não cria dependente/consentimento nesta spec. Alterar CPF invalida seleção anterior. Busca FE-012 é reutilizada; remarcação fixa paciente/especialidade/tipo e mantém original visível ao lado da revisão. Sala livre/sugestão vêm de P-45 e mudam com horário/modalidade; remoto não consulta nem envia sala. Fotografia não reserva e é revalidada no POST.

Origem de alteração é recepção ou clínica; motivo é exigido para clínica ou após patientChangeDeadline de P-46 (relógio serverNow com tempo decorrido), e servidor continua autoridade. Duplicidade inicial exige ciência explícita e novo comando; 409 mostra alternativas tipadas/retorno à busca, sem sucesso otimista. Chave persistida por fingerprint do ator/operação/payload inclui sala/origem/motivo/versão. Resposta perdida orienta fechar e atualizar agenda antes de repetir. Sucesso 201/200 recarrega a mesma data/filtros e restaura foco no slot, ou em Atualizar agenda se ele saiu do filtro/página; nenhum reload integral. Origem administrativa é exibida em grade/detalhes sem motivo/autor. Check-in/no-show e encaixe ficam em FE-018/017.

### P-48 — contexto temporal mínimo de agendamento

**Correção técnica BE-019 para dependência FE-017 em13/11/2026:** paciente/gestor precisam conhecer fuso/dia/relógio da clínica fora da busca de slots. Acrescentar GET `/v1/scheduling/context`, autenticado com a mesma regra de sessão de disponibilidade, retornando apenas clinicTimeZone/serverNow/localDate. Não consultar agenda operacional ou dados pessoais para descobrir timezone. Sem parâmetros de política, dados de pacientes, reserva, interface externa ou migração. Informação de configuração não pessoal dispensa evento de leitura clínica; guard continua auditando negação conforme M0. Nenhuma mudança em critérios de disponibilidade.

### P-49 — opções de sala para encaixe fora da grade

**Correção técnica BE-024/Q-06/Q-07 para dependência FE-017 em13/11/2026:** P-45 valida somente grade regular, portanto não serve ao encaixe. Acrescentar GET `/v1/appointments/fit-ins/room-options`, com campos de profissional/especialidade/tipo/início de P-45, sem appointmentId/versão. Exige mesma permissão create_fit_in (recepção/gestor com MFA), valida horário fora da grade e não bloqueado por eligibleBookingSlot(outsideGrade=true), e reutiliza a leitura de salas livres. Mesmo formato P-45, fotografia sem hold e auditoria própria. Gestor vê sugestão, mas POST de encaixe continua escolhendo sala automaticamente para ele; roomId explícito continua exclusivo da recepção. Endpoint regular/permissões de grade não mudam. Encaixe ocupado é sempre recusado por BE-020. Sem migração.

### P-50 — identificação mínima de paciente para encaixe

**Correção técnica BE-024/Q-06 em13/11/2026, antes de FE-017:** gestor pode criar encaixe mas não tem permissão onsite_registration. GET `/patients/fit-in-candidate?cpf` permite busca por CPF completo somente a quem tem create_fit_in (recepção/gestor com MFA). Retorna apenas patientId/fullName, sem nascimento, CPF, contatos, consentimentos ou clínica; ausência404 e CPF inválido400. Busca auditada por sujeito quando encontrado, sem registrar CPF informado. Reutiliza porta findPatient existente, sem ampliar rota/capacidade de cadastro presencial. Confirmação do encaixe continua validando situação/consentimento no servidor. Sem migração.

### P-51 — espera e encaixe por perfil

**Proposta FE-017/Q-14 em13/11/2026:** `/agenda/espera` oferece ao paciente/responsável inscrição/posição/ofertas/saída próprios/dependentes; recepção/admin leem fila operacional com filtro por especialidade/status, inscrição por CPF e aceite assistido. Gestor acessa somente encaixe, sem consultar fila ou consentimentos. Profissional não acessa essa tela. Formulário de espera exige dias da semana e faixas explícitas (até14 do contrato), datas civis, modalidade e primeira/retorno; não inventa disponibilidade padrão. Link da busca vazia leva à tela, sem IDs pessoais na URL.

Oferta usa expiresAt e contexto P-48 (relógio/fuso), nunca literal do parâmetro waitlist.offer_ttl_minutes. Expiração desabilita aceite e409 não cria sucesso; duplicidade exige ciência explícita antes de repetir POST com novo nonce. Saída é confirmada e204 atualiza estado histórico. Posição vem do servidor e não garante oferta. Contato manual aparece à equipe; nenhum envio externo é prometido. UI não escolhe manualmente quem recebe oferta: worker FIFO é a autoridade.

Encaixe usa CPF pela projeção P-50, catálogos públicos e data/hora local com Temporal(reject em DST), duração da especialidade e motivo obrigatório. P-49 sugere sala livre: recepção pode trocar; gestor confirma sugestão com alocação automática no POST. Online não consulta/envia sala. POST com nonce só mostra recibo201 válido e link para agenda, identificando Encaixe. Horário dentro da grade/ocupado continua recusado no servidor. Não criar hora livre com base no catálogo. Loading/erro/vazio/expirada/sucesso, paginação,360px e teclado são cobertos; leitor de tela manual permanece pendente.

### P-52 — publicação do termo e ausência no cadastro

**Plano aprovado pelo usuário em13/11/2026:** corrigir a falta de termo por tela administrativa real `/admin/termos` (FE-042), não por mock/seed. Somente admin com MFA publica versão/texto com vigência imediata; `effectiveAt` omitido é calculado no servidor, data explícita segue compatível. Nenhum texto automático ou desativação de validação. Cadastros distinguem404 de erro técnico, permitem retry e exigem novo aceite/arquivo após mudança de versão; demais dados são preservados. P-01 jurídico permanece. Implementar BE-011, FE-042 e correções FE-007/039 sequencialmente. M1 permanece pausada após FE-017. Evidências em `_work/09-consent-publication-fix.md`.

### P-53 — histórico administrativo de ausência na FE-018

Decisão técnica derivada da FE-018/RF-015 em24/11/2026: acrescentar leitura de revisões existentes para recepção/gestor com MFA, incluindo somente classificação, versão, data e justificativa administrativa. Endpoint auditado/sem cache, sem autor/ciphertext/conteúdo clínico e sem mudança de schema. Testar autorização/imutabilidade e cifragem antes da UI. Dependência verificada11/11 e FE-018 integrada; limites de homologação preservados.

### P-54 — interface demonstrativa de importação

Decisão técnica FE-019/Q-19: origem é informada explicitamente, CSV conforme layout compartilhado, prévia sem escrita, confirmação com batchId/hash e nonce por ator/operação/lote/hash. Relatório estrutural retornado em400 deve ser validado por Zod antes de renderizar. Estados inválidos não oferecem confirmação; o servidor decide expiração e409 bloqueia nova tentativa daquela prévia no front; erro de rede orienta consultar o lote antes de repetir com a mesma chave. UI permite consultar UUID do lote anterior, com posse/permissão revalidada no servidor; não persistir CSV ou dados pessoais no navegador. Campos alterados invalidam a prévia. Sem novas bibliotecas ou números de limites fixos no front.

### P-55 — projeção e navegação da importação de agenda

Decisão técnica FE-020/RF-007/008: BE-029 acrescenta à linha validada `professionalExternalId` (UUID do cadastro existente), `specialtyCode`, `roomName` e `localDate` calculada no fuso da clínica, sem dados clínicos nem nova persistência. A UI mostra CPF mascarado como identificação mínima do paciente, referências administrativas do CSV e horários. `/agenda?date=YYYY-MM-DD` abre o dia civil validado, sem IDs/dados pessoais na URL; parâmetro inválido usa o dia do servidor. Detalhe da consulta mostra também importador já presente no contrato. Reutilizar painel FE-019 com `kind` validado antes de renderizar/confirmar; resultado500 pode representar progresso parcial, portanto consultar lote e retomar com a mesma chave, sem prometer rollback de todo o arquivo. Implementar/verificar dependência BE-029 antes de encerrar FE-020.

### Decisões M2 —24/11/2026 (respostas do usuário)

- **P-06 liberada para implementação local:** defaults configuráveis: `access.link_pre_hours=24`, `access.link_post_days=30`, `access.link_noshow_days=1`, `access.shared_case_enabled=true`. Pré-consulta: identificação e alertas críticos; durante/pós: histórico finalizado entre especialidades (evoluções, diagnósticos, condutas, exames e documentos). Rascunhos só do autor. Concessão individual justificada e temporária, sem herança automática entre profissionais. Validação clínica antes de produção continua pendente.
- **P-11 resolvida para implementação:** entrada cega por admin/gestor, metadados+arquivo; sem leitura/download do conteúdo clínico armazenado por esses papéis. Profissional com vínculo lê, confere e registra adendos sem alterar original. Sem concessão clínica administrativa.
- **P-13: escopo solicitado para desenvolvimento:** usuário pediu “Faça algo que funcione para testes simples em desenvolvimento”. Implementar loaders versionados e dados demonstrativos identificados para testes, sem alegar dataset clínico completo/aprovado. Origem/licença/versão dos dados reais e validação clínica continuam pendentes antes da carga real/produção. Assinatura simulada permanece sem validade jurídica e bloqueada em produção.

### P-56 — estratégia técnica BE-030

CareLink individual por consulta/profissional, com janela derivada de parâmetros explícitos. Histórico da agenda sincroniza vínculo na mesma transação em confirmação, remarcação, cancelamento, check-in, ausência e CSV; reconciliação CLI idempotente cobre M1 preexistente. Guard também revalida estado atual da consulta/profissional, sem confiar apenas em snapshot de vínculo. Compartilhamento exige vínculo próprio de origem consulta, motivo/prazo e limite ao vínculo concedente; cancelamento/expiração da base revoga acesso derivado. Substituição permite gestão da concessão sem conteúdo clínico. Justificativas cifradas em repouso e fora dos logs/metadados seguros; auditoria usa IDs e motivo codificado. Leitura por autoria será integrada ao recurso concreto BE-035/036, nunca autorizada por autoria enviada pelo cliente. Nenhuma rota de prontuário habilitada antes de BE-032.

Complemento P-56: reconciliação também ocorre no startup antes de expor rotas; falha impede inicialização clínica. CLI permite repetição explícita após atualização de política. Listagem própria paginada no banco,30 itens; busca de base é sempre limitada a um paciente. Eventos automáticos de vínculo são correlacionados ao AppointmentHistory, com suboperação interna auditada dentro da transação.

P-56: mudança da janela da consulta revoga concessões derivadas antigas, além de cancelamento/troca de profissional; nova concessão exige revisão explícita de motivo/prazo.

## P-57 — Concretização técnica da revisão de urgência (BE-031)

Fila administrativa paginada e detalhe sem conteúdo clínico; revisão única append-only, resultado `approved|requires_follow_up|rejected`, notas obrigatórias cifradas. Rejeição encerra acesso imediatamente; aprovação nunca prorroga. Revisor é admin ou detentor atual de privacy.dpo (admin/gestor); gestor comum não recebe leitura. Outbox transacional BE-006, fallback ao admin se nenhum DPO, sem dados clínicos nas mensagens. Decisão técnica implementável dentro de RF-023; responsável periódico/texto definitivo aguardam a clínica/P-08, sem omitir a fila. Contrato único em shared/api-contracts.md.

## P-58 — Concretização técnica da leitura e início de atendimento (BE-032)

Projeção pré-consulta restrita e campos nulos, cursor por item no mesmo escopo e índice append-only de resumos finalizados; contrato em shared/api-contracts.md. Início explícito por profissional da consulta dentro do horário previsto, com fase durante enquanto in_service e vínculo vigente; início fora da janela programada precisa de remarcação/encaixe pela operação M1. Regra técnica conservadora para não permitir escrita em fase somente de leitura; validação do fluxo de atrasos longos com responsável clínico permanece pendente, sem impedir testes. Urgência da BE-031 concede leitura, não inicia consulta arbitrária. Alertas, autores próprios e itens clínicos concretos são integrados pelas specs M2 respectivas.

## P-59 — Entrada cega de histórico (BE-033,25/11/2026)

P-11 aprovada pelo usuário, concretizada em multipart metadados+arquivo obrigatório para evitar leitura administrativa e referências remotas. Recibo sem conteúdo/ID do arquivo; download só profissional com vínculo/urgência fora da pré-consulta e base auditada. Conferência única append-only (repetir devolve a existente); adendos por profissional com vínculo, preservando original. Urgência permite leitura, não conferência/adendo. Arquivo órfão não pode ser baixado e usa reconciliação BE-013. Decisões técnicas dentro do fluxo aprovado, sem integração/OCR/migração massiva. Fontes reais/data de corte/validação clínica seguem P-07; sem presumir consentimento nem assinatura.

## P-60 — Catálogos demonstrativos BE-034

P-13 foi limitada pelo usuário a testes simples de desenvolvimento. Fixtures CID10/TUSS são explicitamente sintéticas (códigos DEV-* sem uso clínico), versionadas e licenciadas como o repositório, com carga local idempotente e bloqueio em staging/production. Versões anteriores imutáveis, snapshots nos consumidores BE-035/040 e sem integração FHIR/TISS. Dataset oficial e aprovação/licença antes de produção continuam pendentes. A forma de determinar atendimento particular para TUSS deve ser concretizada pelo consumidor BE-040, sem inferir convênio/faturamento novo na BE-034.

BE-034 explicita dependências técnicas BE-004/BE-030 para reusar auditoria e escopo transacional de identidade/perfil ativo, sem exigir vínculo com paciente para busca de catálogo. São anteriores na ordem; nenhum ciclo novo.

## P-61 — Rascunho/versionamento da evolução (BE-035)

Concretização técnica provisória em shared/api-contracts.md: uma evolução por encontro, payload cifrado, seleção CID por code/version e snapshot, comando de autosave com nonce e HMAC, conflito sem conteúdo clínico. Guard de escrita é da consulta do encontro; vínculo novo não permite alterar encontro expirado. Draft exige autoria/vínculo e não é aberto por urgência. Limites de entrada20k por campo/50 códigos são guardas técnicas (corpo JSON global1MB), sem completar obrigatoriedade clínica ainda não definida na BE-036. Leitura de finalizada/autoria sem vínculo fica BE-036; nenhuma exclusão automática de rascunho abandonado até política clínica aprovada. Fonte: RF-017/RNF-008/P-06/Q-04/Q-21, sem nova permissão clínica administrativa.

## P-62 — Finalização e mínimo clínico (BE-036)

Usuário respondeu “Adotar queixa e conduta obrigatórias” em25/11/2026. Esses dois campos são o default configurável de clinical.evolution_required_fields; demais textos/CID opcionais, com validação clínica antes de produção. Contratos concretizam encerramento real/agenda/vínculo e retenção append-only por privacy.clinical_retention_years (mínimo RN-012), sem exclusão física automática. Hash versionado é integridade técnica, sem assinatura legal (BE-038/P-02). Autor ativo/MFA mantém leitura e adendo do próprio original após expiração do vínculo (Q-04/Q-21); outros precisam vínculo pleno/urgência e não podem aditar. Proteção de arquivos cobre vínculos existentes/futuros; não implementa upload genérico ou PDF de evolução inexistente no contrato.

## P-63 — concretização técnica dos alertas RF-018 (25/11/2026)

Eventos imutáveis de criação/confirmação/desativação, versão esperada, limites de campos e cursor conforme api-contracts.md. Confirmação/desativação por profissional com vínculo durante atendimento, preservando autoria original. Pré-consulta vê ativos sem histórico. substanceCode é opcional/opaco até integração demonstrativa BE-039; não permite declarar segurança por ausência de mapeamento. Proposta técnica dentro RF-018, sem nova decisão clínica presumida. P-13/validação clínica permanecem antes de produção.

## P-64 — fundação documental técnica (25/11/2026)

Catálogo versionado com seed Q-10, políticas por tipo, bytes JSON canônicos RFC8785 com biblioteca canonicalize, provider dev/disabled e anulação append-only conforme contrato compartilhado. Templates/PDF e validação clínica vêm das specs consumidoras; hash da simulação não é assinatura ICP-Brasil/PAdES. Sem policy/provedor, emissão falha fechada. Criar/editar/emitir/anular exige atendimento corrente; fora dele preserva leitura conforme vínculo. Limite de verificação pública é parâmetro provisório de baixo risco; P-02 jurídico/provedor real segue portão antes de produção.

## P-65 — prescrição demonstrativa e conferência de alergias (25/11/2026)

Concretização RF-019/P-13 no contrato compartilhado: dataset de medicamentos sintéticos, snapshot versionado, reuso para novo draft e ciência por alerta/versão na emissão. Manual/sem mapeamento exige ciência conservadora, catálogo demonstrativo não certifica ausência de risco. Controlados recusados até aprovação de regra; produção continua bloqueada por P-02/P-13. PDF é apresentação da simulação com selo, via bibliotecas existentes de mercado e fonte licenciada, sem assinatura ICP-Brasil. Limites de campos técnicos são proposta de validação, não conteúdo clínico inventado.

## P-66 — pedido de exames e pendência (25/11/2026)

Q-08 operacionalizada por privateVisit explícito do profissional no payload do pedido, pois a agenda não tem classificação financeira. É proposta técnica, sem inferir convênio/faturamento nem alterar M1. Indicação e descrição/TUSS seguem contrato; pendência usa dias decorridos UTC e autorização clínica na consulta. ExamOrder.resultReceivedAt é projeção reservada à integração transacional BE-041; nenhum resultado é fabricado nesta spec. Catálogo TUSS/assinatura reais dependem P-13/P-02; publicação/visibilidade da indicação BE-043.

## P-67 — reenvio de convite de paciente (25/11/2026)

Plano aprovado e correção M0 implementada: admin/recepção com MFA reenviam convite pela busca de CPF, apenas conta própria patient/invited e consentimento vigente. Não amplia permissão de convites internos; utiliza prazo auth.invite_link_hours, transação/outbox e invalidação anteriores. Sem SMTP, novo cadastro ou alteração de e-mail. Dependente/assistido sem conta própria não recebe nova conta; conta ativa usa recuperação. Texto de ativação distingue paciente/interno e captura do token é idempotente em dev. Evidências em `_work/13-patient-invitation-resend.md`. M2 permanece pausada a pedido do usuário; BE-040 em andamento preservada.

## P-68 — recebimento de resultados (BE-041)

Concretização técnica RF-020 no contrato compartilhado, sem mudar a projeção Q-03. Um original imutável por resultado, múltiplos por pedido, primeira data de recebimento e âncora de retenção por arquivo. Recepção só envia cegamente; paciente só próprio/dependente, leitura posterior pelo portal depende BE-043. Suposição conservadora Q-09/P-01: consentimento de dados vigente para novo upload assistido ou digital e revalidação antes de aviso ao solicitante; conteúdo já recebido permanece sob retenção/acesso clínico. Não presumir aprovação de outra base legal para upload após revogação. Parâmetros/formatos P-09 e parecer jurídico continuam antes de produção.

## P-69 — modelos demonstrativos e atendimento concluído (BE-042)

RF-021 permite encontro concluído: corrigir a restrição genérica P-64 para certificate/declaration/report/referral somente, com autoria e vínculo da consulta vigente. Payload/contexto/período/limites técnicos no contrato; body clínico sempre escrito pelo profissional, sem modelos médicos inventados. Template1 demonstra fluxo acadêmico e não equivale a modelo aprovado. Retenção própria por emissão e original preservado após anulação. Responsável técnico/jurídico deve validar modelos, níveis e conselhos antes de produção (P-02).

## P-70 — allowlist do portal e publicação (BE-043)

Concretização delegada Q-03 no contrato único: documentos/resultados só após revisão explícita; orientação/resumo têm texto próprio separado de notas internas. CID só de evolução finalizada, selecionado e confirmado explicitamente pelo profissional; não há inferência de confirmação clínica a partir de hipótese. Publicação por autor clínico vinculado (resultado por profissional vinculado); revogação pelo publicador, sem apagar fonte. Exceções legais de responsável/maioridade, após revogação e validação dos campos clínicos permanecem P-01/P-06. Exportação RF-005 é fluxo separado e não é automaticamente ampliada para todo o prontuário.


## P-71 — recuperação e editor de evolução (FE-022,03/12/2026)

Concretização técnica de RF-017/RNF-008/Q-04, sem novo contrato clínico: editor só após abertura explícita do encontro da consulta selecionada; GET não inicia atendimento. Autosave a cada no máximo30s de alterações, com PATCH versionado/nonce estável em retry, salva somente após recibo e não reinicia prazo a cada tecla. Falhas e409 mantêm texto local; comparar com versão obtida por GET autorizado e escolher explicitamente a base antes de novo PATCH, sem merge/sobrescrita silenciosos. Finalização exige salvar alterações, validar política do servidor e confirmação; resposta incerta é reconciliada por GET, sem afirmar falha definitiva nem repetir adendo automaticamente.

Buffer de recuperação apenas em memória da aba, por usuário/paciente/encontro, sem localStorage/sessionStorage/IndexedDB/URL/log de conteúdo clínico. Após perda de sessão, aviso genérico no login; ao retornar com o mesmo usuário, revalidar leitura no servidor antes de oferecer recuperação/comparação. Outro usuário autenticado elimina buffers anteriores. Navegação por link e recarga alertam enquanto há alterações; recarga/fechamento pode perder texto não sincronizado e a UI informa esse limite. Última versão persistida fica no servidor; não prometer preservação offline após fechar o navegador. Política de rascunhos abandonados/validação clínica permanece pendente.

Leitura do original e adendos em `/clinico/evolucoes/[evolutionId]`, fora do shell que exige prontuário integral, permite a exceção já autorizada de autoria própria após vínculo expirar; servidor decide autorização em toda leitura. Entrada pela timeline ou lista própria filtrada por paciente na agenda clínica. Autoria vem do perfil profissional da sessão, nunca de papel genérico. Rascunho não é publicado no portal nem assinado juridicamente; original finalizado exibe autor/data/hash e ausência de assinatura legal.

Complemento P-71 antes do código: GET de evolução finalizada inclui `patient:{id,name,birthDate}` pela identificação cadastral já disponível na porta clínica, somente após a mesma autorização de leitura/autoria. Permite reconhecer o paciente no leitor isolado e ao registrar adendo após expiração do vínculo, sem consultar prontuário integral/alertas. É projeção cadastral atual, fora do hash do original; não altera payload, assinatura, regra de acesso ou exposição no portal. Validar UI/contrato e integração de autoria expirada antes de fechar FE-022.


## P-72 — manutenção de alertas no prontuário (FE-023,03/12/2026)

Detalhes de alertas abrem seção expansível no prontuário; resumo crítico permanece sempre no header, agora também com autor/data do registro. Pré-consulta consulta apenas ativos, sem histórico/ações; pós/urgência são leitura; escrita apenas CareLink during, revalidada no servidor. Criar/confirmar/desativar usa os contratos BE-037 existentes, sem DELETE/edição do termo. Cada transição envia expectedVersion;409 exige recarregar/revisar, sem overwrite automático. Falha conserva campos e motivo. Em resposta incerta não há segundo POST automático; operador confere estado atual antes de repetir.

Após mutation confirmada, renovar resumo pelo GET autorizado sem desmontar o editor da FE-022 nem descartar rascunho em digitação. Falha de autorização/contrato na renovação remove conteúdo por meio do guard do prontuário; falha de rede mantém formulário/editor e marca o resumo como não atualizado, exigindo conferência/retry. Criação relatada é default conservador; confirmação exige escolha/ato explícito. Associação de substância é opaca/demonstrativa P-13 e nunca promete checagem clínica completa no cliente. Integração do botão de prescrever será fechada na FE-024, após sua rota existir.


## P-73 — leitura documental para a prescrição (FE-024,03/12/2026)

A timeline contém somente emitidos, sem estado jurídico detalhado e sem rascunhos; FE-024 precisa lista/retomada sem depender de guardar um UUID no navegador nem fazer uma requisição HTTP por documento. Complementar BE-038 com GET `/v1/clinical/records/{patientId}/documents?typeCode?&status?&encounterId?&cursor?`, descrito no contrato compartilhado antes do código. Metadados paginados30, seleção/escopo/filtros antes do LIMIT, sem payload/arquivo/justificativa/código público; integridade dos emitidos conferida. Leitura profissional com vínculo integral/urgência; pré negada; drafts somente autor com CareLink fora da pré, nunca apenas urgência. Autor profissional explícito também no detalhe existente, para controles de escrita coerentes sem dedução por papel. Não altera autorização, publicação do portal, schema de conteúdo ou assinatura.

Tela de prescrição utilizará lista/draft e APIs existentes de medicamentos, revisão de alergia, emissão, reuso e anulação. Nenhuma dose/conduta clínica gerada pelo sistema. Ciência exigida só pelo servidor e revalidada ao emitir, sem reaproveitar aceite de cópia. Preview/download autenticados mostrarão selo/status recebido, com conteúdo binário passando pelo cliente HTTP central; sem token em URL de Blob ou armazenamento persistente de clínica. P-02/P-13 continuam antes de uso clínico válido. Implementar/testar dependência de lista antes da UI.


## P-74 — metadados de exames para FE-025 (04/12/2026)

Concretização técnica de RF-020, sem integração externa ou ampliação de acesso: lista documental BE-038 inclui `examOrder:null|{id,resultReceivedAt}` (já existente no detalhe), para mostrar recebimento sem inferir ausência a partir de uma página de resultados. GET de resultado/lista BE-041 acrescenta `orderDocumentId:UUID|null` e `requester:{id,name}|null`: identificação cadastral atual do solicitante local e referência do pedido, apenas sob a mesma autorização clínica. Resultado externo tem ambos nulos; `submittedBy` permanece o usuário de envio e não é confundido com solicitante. Não altera payload, hash, arquivo, retenção, recebimento, publicação no portal nem permite upload pelo profissional.

FE-025 usará TUSS/pedido/draft/emissão existentes, campos/indicação informados pelo profissional, status de assinatura recebido e pendência calculada no servidor por `exam.pending_result_alert_days` (thresholdDays/asOf da resposta). Exibirá a fila própria também na agenda clínica (DRS §3.3.5), sem cronômetro ou resultado inventado no cliente. Resultados associados/externos usam download pessoal autenticado/auditado; anexar é FE-040, sem novo botão profissional de upload. Pré-consulta não consulta coleções clínicas; pós/urgência só leem. P-02/P-13 e validações humanas permanecem explícitos.


## P-75 — seleção de atendimento para documentos textuais (FE-026,04/12/2026)

RF-021 permite emissão durante ou após conclusão. O header só fornece encontro corrente; usar IDs guardados no browser ou extrair dados de evoluções não é a fonte adequada para selecionar encontro concluído. Complementar BE-042 com GET `/v1/clinical/records/{patientId}/document-encounters?cursor=`: metadados mínimos dos encontros do próprio profissional que continuam elegíveis à escrita textual, incluindo concluídos, sem conteúdo clínico/modelo/draft. A lista não altera a regra P-69: vínculo de consulta original vigente, profissional autor, encontro/consulta em estados coerentes; substituição/compartilhamento/urgência sozinhos não permitem escrever. SQL filtra autorização antes do limite; serviço revalida por item e audita. Contexto/modelo são lidos somente após seleção explícita pelo endpoint existente.

FE-026 oferecerá quatro tipos reais do catálogo, identificação/atendimento/autoria do contexto, corpo escrito pelo profissional (modelo vazio, sem diagnóstico/afastamento sugeridos), período opcional no fuso da clínica, draft/conflito/confirmar emissão, selo dev, arquivo pessoal e anulação/correção em novo documento. Nível e modelo vêm do servidor; ausência/mudança de configuração mantém draft e exige revisão. Publicação ao paciente continua FE-027 e edição do catálogo FE-041. P-02 e ensaios humanos continuam pendentes antes de produção.

## P-76 — contexto e encerramento próprio de urgência (FE-028,04/12/2026)

Divergência: FE-028 prevê identificação mínima, prazo configurado e encerramento; BE-031 só oferecia concessão/detalhe/revisão. Concretização técnica dentro de RF-023: GET `/v1/clinical/emergency-access/context?patientId=<UUID>` retorna apenas paciente `{id,name}`, `durationMinutes` da chave `emergency_access.duration_minutes` e `serverNow`, a profissional ativo com MFA, auditando identificação exata sem abrir prontuário. O ID pode vir da negativa/agenda; não autoriza busca global ou identificação por nome.

POST `/v1/clinical/emergency-access/{id}/close` encerra somente grant próprio ativo, preservando grant/revisão e acrescentando `EmergencyAccessClosure` imutável. Estado derivado `closed`, expiração original preservada; repetição/inativo409, outro autor404, perfil não profissional403. Revisão posterior continua obrigatória e independente. Todos os caminhos de autorização/arquivos/pendências deixam de aceitar esse grant. UI usa tempo do servidor, limpa conteúdo ao expirar/encerrar, não afirma entrega externa da notificação:201 prova enfileiramento atômico; falha no enfileiramento não concede, transporte usa retry existente. Sem autorização permanente nem implementação M4 da fila de revisão.

## P-77 — apoio à entrada/conferência de histórico importado (FE-029,04/12/2026)

P-11 já foi resolvida pelo usuário: entrada cega admin/gestor, leitura/conferência/adendo pelo profissional com vínculo. O primeiro aceite antigo de FE-029 passa a verificar essa separação e bloqueio quando a política não puder ser carregada. Concretização: identificação mínima exata por CPF em GET `/v1/patients/import-candidate`, só admin/gestor, auditada e sem conteúdo clínico; política de upload em GET `/v1/clinical/imported-history/policy`, com limites do servidor e indicação de entrada cega. Arquivo continua único por envio, sem prévia administrativa. Detalhe clínico inclui SHA-256 já armazenado para conferir o arquivo pelo transporte autenticado; recibo administrativo continua sem fileId/hash/link. Sem migração nem publicação automática.

## P-78 — seleção segura e política do envio de resultados (FE-040,04/12/2026)

BE-041 já recebe arquivos, mas faltavam política de upload e seleção de pedido para o front. Concretização de RF-020/Q-17/P-68: contexto por paciente com formatos/limite vigente do servidor; candidato de paciente por CPF somente recepção/MFA, com nome/ID e auditoria; lista paginada de pedidos emitidos não anulados com apenas ID do pedido/documento, data, solicitante e status dev/válido, sem indicação/procedimentos/payload/arquivo. Paciente/responsável só recebe candidatos com publicação ativa BE-043; recepção vê apenas esses metadados administrativos para associação. Consentimento, representação e papel reavaliados no servidor. Filtros de escopo e publicação antes do LIMIT; cursor restrito ao mesmo paciente/visibilidade.

Nome exibido no envio é o nome do arquivo/paciente e identificação do pedido; data de recebimento vem do servidor, sem inventar campos clínicos que o multipart P-68 não aceita. Um arquivo por resultado/envio, sem DICOM/prévia administrativa. Aviso ao profissional apenas quando há pedido/solicitante associado; resultado externo não inventa destinatário. Envio não publica nem concede leitura posterior ao remetente. POST mantém permissões P-68 e revalidação transacional, sem publicação automática.

## P-79 — formatos de resultado configuráveis (FE-040,04/12/2026)

Revisão de Q-17/file.result_formats identificou allowlist fixa no scanner de desenvolvimento. Concretização conservadora: FILE_RESULT_FORMATS, CSV de MIME types validado por Zod, permite subconjunto não vazio de PDF/JPEG/PNG (defaults preservados). ManageFiles aplica a política depois da detecção real, independente do scanner, e o contexto FE-040 expõe a mesma lista. DICOM/WebM não podem ser habilitados como resultado por configuração. Não altera formatos de documentos gerados/anexos ou gravações; respectivas políticas permanecem nas specs próprias. Sem mudança de arquitetura ou migração; limites/valores definitivos ainda P-09.


## P-10 — decisão de implementação M3 (06/12/2026)

Usuário aprovou coturn próprio via Docker para STUN/TURN, configuração por ambiente e medição de conexão/banda no pré-teste por endpoints autenticados da própria API. Desenvolvimento usa WebRTC P2P; em falha, nova tentativa e orientação para alternativa presencial. Sem provedor externo de vídeo. BE-045/FE-030 concretizarão limites/credenciais e método de medição; infraestrutura real e RNF-014 integral continuam sujeitos aos portões originais. Esta decisão libera a implementação de vídeo/preparo; não declara rede/qualidade já homologadas.

## P-80 — concretização técnica de consentimento remoto (BE-044)

Proposta derivada de RF-024/RN-010/Q-05/Q-12 e publicação admin aprovada em P-12: reutilizar publicação de termos com kind=teleconsultation, guardar manifestações append-only por consulta e emitir pedido persistido de encerramento em revogação/recusa. API/modelo compartilhados detalham respostas e concorrência. Não presume texto clínico/jurídico aprovado nem habilita gravação. Conteúdo final dos termos continua P-01; desenvolvimento permite publicação manual de texto demonstrativo claramente identificado pelo operador.


## P-03 — defaults de desenvolvimento aprovados (06/12/2026)

Usuário aprovou, somente para desenvolvimento/testes, `recording.delete_after_revocation_days=7` e `backup.revoked_content_rotation_days=30`, ambos configuráveis. A decisão permite implementar BE-054 e seus testes; não é aprovação jurídica para produção. P-03 permanece como portão pré-produção e não autoriza restaurar conteúdo revogado.


## P-81 — contrato técnico de sessão/sinalização (BE-045)

Concretização da decisão P-10 aprovada, RF-025/RN-010 e RNF-008/011/014/025. Usar ws apenas no adaptador de servidor, WebSocket nativo no navegador; coturn próprio com credenciais temporárias HMAC, sem provedor de vídeo externo. Parâmetros técnicos provisórios ficam em shared/parameters.md. Ticket de uso único é vinculado à sessão/participante e ao cookie vp_csrf (hash vigente da sessão), com Origin exato no upgrade; o refresh HttpOnly continua restrito a /v1/auth. O cookie não autentica sozinho: ticket e autorização corrente continuam necessários. Nenhum bearer access token ou SDP/ICE é persistido em URL/log.

V1 utiliza um processo de sinalização por implantação; não presumir broadcast entre instâncias. Sockets e SDP/ICE ficam em memória; sessão/participantes/tickets/auditoria são persistidos. Reinício exige ticket novo e renegociação dentro da janela de reconexão. Encerrar vídeo não finaliza evolução nem assina documentos; o registro clínico mantém seu fluxo explícito M2. Servidor P2P encerra autorização/sinalização e clientes oficiais param tracks; não controla mídia de clientes deliberadamente modificados após uma conexão P2P já estabelecida. Essa limitação acompanha P-04, sem promessa de conformidade E2E plena.

## P-82 — arquivos de sessão e incorporação explícita (BE-046)

Concretização técnica de RF-026/Q-17 e spec BE-046 já aprovada no plano: compartilhamento apenas entre participantes conectados em sala ativa, visibility=participants; incorporação é ato explícito do profissional em encontro clínico da mesma consulta, com vínculo pleno e auditoria, sem editar evolução finalizada. DRS§3.4.3 fala em arquivamento automático; esta diferença permanece expressa, seguindo a spec que separa compartilhamento de registro clínico. O vínculo incorporado é imutável, com retenção RN-012 e timeline própria. Acesso posterior pelo prontuário não publica o arquivo ao paciente.

Pendência pré-produção: clínica/responsável técnico/encarregado devem definir destinação e prazo de retenção para arquivo compartilhado que não foi incorporado. Não há valor documentado: em desenvolvimento não implementar expurgo automático desses arquivos nem presumir RN-012 para todos. Limites/tipos definitivos continuam P-09. Preparação/commit separados usam compensação/reconciliação de órfãos, nunca download de arquivo provisório.

## P-83 — manifestação de gravação (BE-047)

Concretização técnica RF-027/RN-011/Q-11/Q-12: termo kind=recording independente, publicação admin/MFA reutilizada, eventos grant/reject append-only e representação ativa sob lock da consulta/consentimento. GET de estado na sala e projeção mínima em terms; recusa inicial preserva vídeo. Retirar grant deve usar revogação BE-054, não accepted=false, para preservar o fluxo de bloqueio/expurgo. BE-047 não recebe mídia nem declara captura/upload implementados; integração desses portões depende BE-053/FE-034. Texto legal/P-03/P-04 permanecem pré-produção.

## P-84 — recebimento e metadados de WebM (BE-053)

Concretização técnica RF-027/Q-11/Q-12/Q-17: ts-ebml3.0.2/MIT em adaptador de inspeção de container, sem decode/transcode, streaming com limites de buffer/trabalho e verificação de hash/duração. A escolha evita parser de EBML artesanal e não adiciona processamento de mídia ao servidor; câmera/MediaRecorder permanecem FE-034. Valores técnicos novos configuráveis/status aguardando decisão em shared/parameters.md; prazo produtivo continua P-03.

Upload em duas etapas revalida autorização/consentimentos no commit e compensa órfão. Fechamento normal permite breve conclusão de envio; encerramento por revogação/mudança de autorização não. Encerramento clínico fica após upload no cliente. Conteúdo auxiliar não é prontuário nem publicado a pacientes; acesso só ao profissional atribuído, com consentimento ativo. BE-054 ainda deve implementar bloqueio lógico/expurgo/supressão. Fixtures sintéticas WebM podem ser geradas por ffmpeg exclusivamente nos testes/preparação; aplicação não executa ffmpeg nem grava temporário decifrado.

## P-85 — revogação/expurgo de material auxiliar (BE-054, 06/12/2026)

Decisão técnica no escopo Q-11/P-03: retirada pelo titular adulto/responsável ativo funciona após encerrar sala/consulta, sem exigir consentimento de teleconsulta ainda ativo. Sem grant anterior retorna409. POST sem corpo (ou `{reason?}` legado, motivo não persistido) é idempotente enquanto o último evento for revoke; usa a versão do grant retirado, mesmo se o termo foi substituído. Um job por manifestação/sessão pode ter zero ou vários Recording; reaceite não restaura conteúdo anterior. Retirada de dados ou teleconsulta também bloqueia conteúdo e enfileira descarte com motivo técnico, sem fabricar manifestação do paciente. Expiração normal usa retentionUntil. Derivados auxiliares vinculados explicitamente entram no mesmo ciclo; nenhum dado clínico é apagado.

Bloqueio lógico e fila são atômicos sob o mesmo lock de consulta/consentimento do upload. Evento WS exclusivo do servidor `recording-consent` avisa `{recordingAllowed:false,status:"revoked"}` após commit; reconciliação repete enquanto retirada vigente. Cliente deve interromper e descartar buffers (FE-034). Links consultam estado e ledger de supressão corrente fora do backup do banco. Job persiste supressão cifrada primária e réplica antes de remover bytes, usa lease/retry e só conclui após rotação direcionada no prazo parametrizado. Falhas ficam pendentes e geram alerta técnico sem conteúdo.

Default aprovado somente development/test: até7dias para bytes locais e até30dias para bytes de backup. A remoção local pode ocorrer imediatamente. Em staging/produção o expurgo físico fica bloqueado por configuração enquanto P-03 não for validada; isso não é autorização de uso clínico com retenção vencida. Ledger primário deve sobreviver à restauração do banco, com réplica atual e chave segregada. Em dev pode-se derivar chave distinta via HKDF e usar diretórios irmãos ao storage; em produção isso é vedado. Homologação da réplica em outro domínio de falha e restauração operacional permanece P-07. Rotação nunca remove snapshot misto: apaga somente blobs suprimidos sem referência não revogada. Sem transcrição/resumo na V1; modelo de derivados é apenas vínculo de expurgo.

Complemento P-85: confirmação200 de revoke exige ledger primário/réplica duráveis com marcador recording-grant e chaves dos arquivos, depois do commit lógico. Falha de persistência externa retorna503, preservando bloqueio/job e idempotência. Esse marcador também nega novo upload se um DB antigo ainda apresentar o aceite retirado. Ledgers são mesclados por união em dev/test no startup, nunca substituídos por estado antigo; ambiente implantado exige ledgers atuais provisionados e portões P-03/P-07.

## P-86 — pré-teste antes da reserva (dependência FE-030/BE-045)

Concretização técnica do pré-teste P-10 já autorizado: GET `/v1/teleconsultations/device-check` retorna `{policy}`; GET/POST `/v1/teleconsultations/network-probe` usam o mesmo protocolo de bytes nulos/limite de tamanho/taxa do probe com appointmentId. Sessão ativa de paciente/profissional obrigatória, MFA interno preservado; admin/gestor/recepção sem outro papel elegível403. Não informa paciente/consulta, não cria sala/consentimento/reserva, não armazena bytes nem fornece credencial TURN. Serve somente para validar dispositivos/rede antes da confirmação FE-013, quando ainda não existe appointmentId. Preparação de consulta existente continua usando endpoints autorizados por consulta; entrar em sala exige nova medição e consentimento remoto específico. DRS RF024 mantém atendimento remoto já agendado como pré-condição do termo. Sem mudança na transação de agendamento M1.

## P-87 — ciclo do cliente WebRTC (FE-031, 06/12/2026)

Concretização técnica de RF-025/Q-12/P-81: handoff do preparo só em memória no layout da consulta, ligado ao usuário/consulta/versão de termo e TTL da política; recarga ou nova entrada sem handoff exige pré-teste. Nunca guardar ticket/capacidades/mídia em URL ou storage do browser. API recebe somente campos estritos de clientCapabilities. Consulta/consentimento são relidos antes de capturar e pedir ticket; servidor permanece autoridade.

Adaptador cliente reutilizável VideoSessionProvider usa RTC nativo e sinalização JSON. Profissional inicia oferta quando os dois lados estão presentes; paciente é polite no tratamento de colisões, ICE aguarda remoteDescription e todo envelope é validado/isolado/limitado. Sem logs de SDP/ICE. Queda de sinalização interrompe mídia imediatamente no cliente; nova tentativa relê sessão existente, atualiza medição e pede ticket novo, dentro de video.reconnect_seconds. Uma sala ended não é retomada automaticamente. Tentativas/watchdog usam video.heartbeat_seconds; online/offline disparam reação imediata e o deadline independe de HTTP travado. Saída/desmontagem interrompem mídia/socket/peer; término REST é idempotente e erro de confirmação não afirma sucesso remoto. Compatibilidade de engines pode ser ensaiada localmente; Safari/Edge reais e versões RNF-023 continuam a exigir evidência específica, sem equiparar emuladores a produto instalado.

## P-88 — contexto e painel profissional (FE-032,06/12/2026)

Concretização técnica: preflight vinculado retorna role autorizado (sem inferir pelo papel global em contas com múltiplos perfis). Grant retorna clinicalContext:{patientId} apenas para profissional atribuído/vinculado, null para paciente/responsável; mesma autorização/auditoria de ticket, sem nome ou conteúdo clínico. Contexto vem da consulta no servidor, nunca de query do browser; leitura FE-021 continua independente/revalidada/auditada.

Sala reutiliza frame/provider FE-031 e componentes clínicos FE-021/022; alternar painel preserva chamada e editor. Encerramento/negação removem conteúdo anterior. Adaptação lê getStats no intervalo video.heartbeat_seconds; quando availableOutgoingBitrate do par selecionado existir e ficar abaixo de video.min_upload_mbps, pausa vídeo local e preserva preferência/microfone. Ao recuperar, só restaura vídeo se preferência permitir. Métrica ausente não é inventada nem bloqueia chamada; usuário pode desligar câmera. Estimativa não demonstra metas RNF-011/BE-052. Fonte técnica: [MDN getStats](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/getStats) e [availableOutgoingBitrate](https://developer.mozilla.org/en-US/docs/Web/API/RTCIceCandidatePairStats/availableOutgoingBitrate) (disponibilidade limitada).

## P-89 — arquivos na sala e projeção clínica (FE-033,06/12/2026)

GET files da sala ativa passa a incluir policy:{maxBytes,maxFiles,formats:[{contentType,extensions}]}, derivada de file.attachment_max_mb/file.max_per_record e dos mesmos formatos usados pelo scanner. Nenhum limite duplicado na UI. Formato/tamanho são feedback do cliente; bytes/extensão continuam validados no servidor. Progresso indeterminado durante fetch, sem percentual fictício. Lista revalida no intervalo video.heartbeat_seconds e limpa conteúdo em negação/encerramento; download sempre obtém link novo e autenticado.

Incorporação exige ato explícito, justificativa e encounter da própria consulta em andamento, revalidado na API; não publica ao paciente. Front reconhece session_file na timeline existente e resolve arquivo incorporado comparando incorporation.recordId com o prontuário aberto antes de exibir. Metadados não incluem nome original; identificação do autor na sala usa próprio usuário/outro participante. Política definitiva dos não incorporados permanece P-82.

## P-90 — controle de captura para FE-034 (07/12/2026)

Concretização técnica de RF-027/RN-011: aceite e arquivo recebido já existem, mas não equivalem a MediaRecorder ativo. Acrescentar controle efêmero à VideoSession (recordingRequestedAt e recordingCapture JSON validado), sem mídia, separado do Recording imutável. Somente profissional atribuído/conectado solicita e informa início/renovação/parada; paciente/responsável apenas manifesta consentimento e recebe estado. Uma captura por sala, ligada ao grant, participante e conexão atuais. Lease limitado por recording.capture_lease_heartbeats × video.heartbeat_seconds e pela expiração da sala; renovar exige lease ainda válido, nunca reinicia automaticamente. Leitura/alteração consulta também supressão externa de grants para não ressuscitar permissão de DB restaurado. Estado inválido/expirado não aparece como gravação ativa.

GET recording-consent acrescenta serverNow, policy de captura e control. POST recording-control aceita request/start/renew/stop estritos; início não é novo consentimento, não cria Recording e não libera upload sem aceite. Eventos de controle são metadados emitidos somente pelo servidor; polling autenticado recupera perda de evento. Auditoria registra solicitação/início/parada e negações, sem bytes/termo/SDP; renovação só atualiza lease. Publicação operacional de kind=recording continua via API administrativa existente, sem ampliar FE-042. P-03/P-04/P-09 mantidos.

Revisão do gate encontrou que BE-054 marcava externamente apenas o grant imediatamente anterior. Uma sala pode ter mais de um aceite; a revogação cobre todos os anteriores. Portanto a confirmação200 deve persistir/replicar marcadores de todos os grants anteriores à sequência da revogação, inclusive nos retries. Um novo grant posterior não é suprimido. Correção necessária ao mesmo invariante de restauração P-85, sem alterar prazos ou conteúdo clínico.

### P-90 — captura e repetição offline no cliente

Detalhamento técnico FE-034: o profissional mistura áudio de ambos via AudioContext e compõe as duas imagens em canvas, usando MediaRecorder WebM quando suportado. Nenhum novo getUserMedia ou envio de mídia por WS; a captura possui tracks de saída próprias e não interrompe os tracks da chamada ao parar/revogar. Buffers ficam somente em RAM. Limites são os projetados pela API; a tolerância de duração existente é margem para parar antes do teto, com descarte se um callback tardio ultrapassar o limite real. Falta de suporte/permissão/recursos impede gravação, preservando a chamada. Não há gravação automática após reconexão, novo aceite ou refresh.

Para repetir a revogação após queda/reload/novo login, persistir exclusivamente a intenção de retirada por usuário (UUIDs de consulta/sala, instante e retrySeconds de política), sem mídia, termos, aceite ou tokens. É controle operacional de privacidade, exceção delimitada ao handoff somente em RAM; não é cache de autorização. Executor só opera autenticado como o mesmo usuário, repete no retorno da rede e pelo prazo de retry configurado, e só remove após resposta200. Aceitar/gravar novamente fica bloqueado localmente enquanto houver retirada pendente. Falha de storage mantém intenção em RAM e aviso para permanecer na página até confirmar. Encerramento de aba antes da confirmação não pode ser apresentado como revogação confirmada. Validação jurídica de produção permanece P-03.

### P-90 — metadados WebM do navegador

Prova nativa Firefox revelou Duration=0 no cabeçalho, apesar de blocos VP8/Opus e timecodes positivos (ffprobe lê ambos; inspeção estrita BE-053 recusa). Corrigir no cliente antes de hash/upload, com @fix-webm-duration/fix (MIT), usando tempo monotônico medido da captura e logger=false. A biblioteca apenas ajusta metadados, sem transcodificar áudio/vídeo; após normalização, revalidar tamanho. Backend permanece estrito: não aceitar Duration=0 por conveniência. Cancelamento/revogação durante a normalização invalida o resultado e impede upload. Fontes: [biblioteca](https://github.com/yusitnikov/fix-webm-duration), [registro Mozilla](https://bugzilla.mozilla.org/show_bug.cgi?id=1231842) e [elementos Matroska](https://www.matroska.org/technical/elements.html). Sem processamento de mídia no servidor.

Continuação da prova nativa: ts-ebml3 retorna os nomes Matroska atuais `Timestamp`/`TimestampScale`; o adapter BE-053 só verificava aliases antigos Timecode/TimecodeScale. Isso ignorava o deslocamento de clusters posteriores e rejeitava timecodes regressivos falsos. Corrigir a leitura para ambos os nomes, com o mesmo controle de escala/monotonicidade/limites, e testar fixture sintético nativo com vários clusters e escala modificada. Não relaxar Duration>0 no backend; o ajuste client-side permanece necessário para o placeholder0 do Firefox.


**P-90 — implementação local verificada09/12/2026:** controle/lease, captura nativa WebM Chromium/Firefox, indicadores/aceite/revogação/retry e supressão histórica entregues em FE-034 e dependências. WebKit WPE sem MediaRecorder recebeu fallback, sem simular suporte.71/71 integrações M3,45/45 Node,23/23 cliente/fila,171 casos distintos de engine aprovados em lotes e9 skips explícitos,lint410/255. Auditoria `_work/19-m3-completion-audit.md`. Isso não encerra validação jurídica P-03, RNF-014/P-04, acesso do paciente P-09 nem homologação real RNF-023/BE-052. M3 fecha11/11 localmente, sem iniciar M4.


## P-91 — indicadores BE-048 e P-14 (09/12/2026)

Usuário aprovou report.aggregation_min_subjects=5 provisoriamente para desenvolvimento/testes, configurável; não aprovou liberação produtiva. M4 terá portão por ambiente: indicadores desabilitados em staging/production até validação P-14. Sem configuração válida não liberar células; zero de denominador é insufficientData, nunca zero inventado.

A fórmula documental por quantidade de reservas/slots era ambígua: grade não define um único tamanho de slot e primeira consulta/retorno diferem. Adotar como proposta técnica dev ocupação por minutos reservados sobre minutos elegíveis da grade publicada, na mesma unidade, excluindo bloqueios e encaixe fora da grade do numerador. Não reescrever o DRS; antes de produção clínica deve validar fórmula/denominador, alocação da grade compartilhada entre especialidades e histórico anterior à primeira publicação. Sem grade histórica suficiente, ocupação informa insufficientData. Cancelamentos/holds não contam como reserva ocupada; completed/no_show preservam o fato administrativo de horário reservado. Demais indicadores derivam do estado de Appointment, inclusive histórico importado identificado na fonte, sem ler conteúdo clínico.

Proteção conservadora: consultar snapshot consistente sem cache e contar sujeitos distintos no banco, nunca retornando esses IDs. Célula não vazia abaixo do mínimo em qualquer combinação de profissional/especialidade/modalidade/estado suprime toda a família de métricas e totais complementares, inclusive quando um filtro tentaria isolar o complemento. Escopo de supressão é o período completo antes dos filtros; registros sem consentimento de dados ativo não participam. Valores ocultos não expõem contagem/denominador/grupos observados. Essa política protege a resposta e os complementos do mesmo período; não é prova de anonimização contra consultas temporais arbitrárias/composição de informação externa. P-14/DPO deve validar o risco residual antes de produção. Nenhuma aprovação jurídica é presumida.

BE-048/P-91 concretizada/verificada localmente:14 cenários de integração em lotes,47 Node e lint421. “Nomes” na vedação do contrato M4 refere-se a pacientes; labels de profissional/especialidade são identificadores administrativos já permitidos ao gestor, sem projeção de Patient. P-14 continua obrigatória antes de produção; nenhuma certificação de anonimização é declarada.
