# Implementação M2 —24/11/2026

Objetivo integral: implementar BE-030–043 eFE-021–029/040/041 (25 specs), uma por vez, com commits por entregável validado. Repositório inicialmente limpo em `db415e5` (M1 já commitada pelo usuário). Não iniciar M3. Não executar tsc; verificação estática por lint.

## Decisões recebidas

P-06: proposta provisória de acesso aprovada; P-11: entrada cega aprovada; P-13: testes simples em desenvolvimento solicitados, sem promessa de catálogo clínico real. Respostas registradas em `04-open-questions.md`; parâmetros/política/contrato atualizados antes do código.

## Sequência e commits

1. BE-030 vínculos, sincronização/reconciliação, guard.
2. BE-031 urgência; BE-032 leitura.
3. BE-033 entrada cega/histórico.
4. BE-034 catálogos locais versionados dev.
5. BE-035 rascunhos; BE-036 finalização/adendo.
6. BE-037 alertas; BE-038 assinatura/catálogo.
7. BE-039 prescrição; BE-040/041 exames/resultados.
8. BE-042 documentos; BE-043 publicação/projeção própria.
9. FE-021–029/040/041, seguindo dependências topológicas.

Cada spec deve ser testada e registrada na matriz antes da próxima. Commits por spec ou grupo coeso já validado; nenhuma cobertura antecipada. BE-030 fundação commitada em `2e9f6b3`; continuidade em BE-031 e demais specs pendentes.

## BE-030 — fundação verificada

Migration e sincronização/reconciliação CLI/startup implementadas, guard por paciente/fase e concessões individuais cifradas/auditadas, paginação SQL30+1, schemas HTTP/OpenAPI e configuração Zod. Casos de evolução própria ainda dependem de BE-035/036; nenhuma rota de prontuário criada antecipadamente.

Resultado:89/89 integrações de consumidores (sessão68409), revisão posterior10/10 em `/tmp/vidaplena-be030-audit-final-integration.log` (sessão72700),28/28 Node,2/2 Vitest e lint223. Primeiras falhas foram ambiente: porta do container mudou de32768 para32769 ao reiniciar; migração da fixture exige cwd apps/backend. Bateria inicial6/7 corrigiu expectativa MFA: sessão sem MFA é401 conforme contrato já existente. Nenhuma regra foi enfraquecida. Testes isolados criam/removem sua própria base `_test`; banco dev intocado.

Leituras: constituição48, overview47, ordem150, BE-03039, BE-03138, schema807 linhas originais e booking-store477 linhas originais percorridos no disco. Contratos M2/acesso/valores usados diretamente. Nenhum tsc. Próxima spec BE-031; objetivo completo M2 permanece ativo.

## BE-031 — urgência e revisão verificadas

Novo guard AuthorizeClinical resolve urgência vigente ou CareLink no mesmo escopo transacional, com conta/perfil/papel/MFA frescos. Concessão + auditoria + outbox admin/DPO atômicas; ausência de DPO alerta admin, fila paginada e revisão única imutável sem leitura clínica administrativa. Rejeição encerra o grant, aprovação preserva prazo. Schema/migration e schemas Zod/OpenAPI, prazo configurável `emergency_access.duration_minutes`, justificativa/notas cifradas e notificações sem paciente/conteúdo. Detalhes P-57 no contrato compartilhado antes do código.

22/22 integrações em `/tmp/vidaplena-be031-regression.log` (sessão17481, saída0),28/28 Node (`/tmp/vidaplena-be031-node.log`, sessão16542), lint231 e Prisma validate/generate aprovados. Inicial9/10 falhou só por teste referenciar metadata em vez de metadataSafe; corrigido e regressão passou. Uso real do guard por dados clínicos fica BE-032, sem aceitar cobertura antecipada. Próxima spec BE-032, objetivo integral25 specs mantido.

## BE-032 — leitura e encontros verificados

BE-031 commitada em `0bb8534`. BE-032 lê header/timeline com vínculo/urgência por paciente, escopo pré restrito, recordNumber sem PII e primeira visita. União SQL da agenda M1 completed e índice cifrado append-only, cursor estável/páginas30, origem importada identificada. Endpoint explícito abre encontro/estado in_service/histórico/vínculo em uma transação idempotente, sem alterar reserva. P-58 registrado antes do código. Alertas reais só BE-037; conteúdos fonte nas próximas specs. Autoria própria fora do vínculo ainda BE-035/036.

31/31 regressão BE-030/031/032/006 (`/tmp/vidaplena-be032-regression.log`, sessão37990, saída0), revisão final10/10 com índice cifrado (`/tmp/vidaplena-be032-final-integration.log`, sessão93959, saída0); conjuntos sobrepostos.28/28 Node (`/tmp/vidaplena-be032-node.log`, sessão63741), lint238, Prisma validate/generate e diff aprovados. Massa300 em10 páginas sem duplicação. Falhas iniciais: fixture precisava reservar profissional junto com consulta; fixture corrigida sem afrouxar banco. Origem `clinical` não pertencia ao CHECK M1; código corrigido para `clinic`. Teste de rollback passou a exigir a falha de auditoria específica. IDs inexistentes agora não causam falha de FK na negativa (resourceId preserva alvo).

Leituras completas: BE-03238 linhas, cenário36, constituição48, overview47; adapter clinical-record-store262 e use case206 após atualização revisados no disco. Objetivo integral25 specs permanece ativo;22 sem código, mais integrações explicitamente parciais. Próxima BE-033.

## BE-033 — em implementação

BE-032 commitada em `a03e647`, worktree limpa antes de iniciar BE-033. Spec38 linhas e contrato import-templates42 linhas lidos integralmente, da primeira à última. P-59 define multipart metadados+arquivo, recibo cego, conferência única e adendos; arquivos provisórios sem associação não serão legíveis. Próximo: models/portas, serviço/adapter, upload/download e integração com FileStorage/guard, testes antes do commit. Não declarar cobertura ainda.

Checkpoint BE-033: schema/migration, portas/use case, adapter Prisma, política clínica de arquivo, multipart/rotas/OpenAPI e DI escritos, ainda sem cobertura declarada. Prisma validate/generate e lint WIP242 passaram antes dos últimos arquivos HTTP; próximos passos são lint do escopo e integrações reais. FileAccessPolicy agora pode retornar authorizationBasis para auditar links/downloads; política de consentimento segue fallback. Reconciliador de evidências também remove órfãos ImportedHistory, nunca anexos já vinculados. Não commitado e não concluído.

## BE-033 — verificada localmente

Entrada cega com multipart, recibo sem arquivo/link, arquivo obrigatório cifrado/validado e binding imutável. Detalhe só sob vínculo/urgência fora de pre; conferência única idempotente e adendo exigem vínculo, preservando original. Origem na timeline via índice BE-032. Generic file links/download auditam CareLink/grant e revalidam a cada pedido; consentimento M0 continua fallback. Limpeza de falha e reconciliação de órfãos sem apagar arquivos vinculados.

9/9 específicos (`/tmp/vidaplena-be033-integration.log`, sessão54603),43/43 regressão BE-030/031/032/033 + arquivos/consentimento M0 (`/tmp/vidaplena-be033-regression.log`, sessão5773, saída0), revisão de expiração HTTP1/1 (`/tmp/vidaplena-be033-expiry.log`, sessão16461),28/28 Node (`/tmp/vidaplena-be033-node.log`, sessão36976), lint247 e Prisma validate/generate aprovados. Conjuntos se sobrepõem. Runner criou/removiu base adicional descartável para suítes M0, sem migrar banco dev nem a base de controle. Nenhum tsc. Próxima BE-034; objetivo integral25 specs continua ativo,21 ainda sem código e integrações de autoria BE-035/036 e alertas BE-037 pendentes.

## BE-034 — início

BE-033 commitada em `830ddd1`; worktree limpa antes de BE-034. Spec38 linhas lida integralmente, da primeira à última; DRS §3.3.2/3.3.5/4.6.3 e contratos usados diretamente. P-60 concretiza apenas CID10/TUSS demonstrativos, com códigos DEV-* e source/license/demo claros, loader versionado/idempotente e bloqueio de demo em staging/production. Próximo: models/migration, loader/portas/schemas/busca e validação snapshot, fixtures/CLI, testes e commit. Sem cobertura de código declarada ainda; objetivo M2 integral permanece ativo.

## BE-034 — catálogo demonstrativo verificado

Schema/migration, Zod para datasets/HTTP, CLI demo/load, fixtures CID/TUSS sintéticas (29 linhas cada), busca profissional com perfil ativo/MFA, cursor e snapshot por versão. Dados/versões imutáveis, seleção ativa transacional e idempotência por checksum, sem consulta externa. DEV-* não são códigos médicos oficiais; loader e uso demo bloqueados em staging/production. P-60 e dependências BE-004/030 registradas antes do adapter.

49/49 integrações BE-030–034 (`/tmp/vidaplena-be034-regression.log`, sessão35455, saída0),28/28 Node (`/tmp/vidaplena-be034-node.log`, sessão4245),2/2 Vitest (`/tmp/vidaplena-be034-vitest.log`, sessão92288), lint260 (src/tests/fixtures/manifest), Prisma validate/generate e diff aprovados. Primeiro9/10 falhou no subprocesso CLI por ambiente local misturado; isolado com DOTENV_CONFIG_PATH=/dev/null, env explícito e erro seguro com nomes de campos. Revisão1/1 CLI e regressão49/49 passaram. Nenhum tsc/banco dev. Persistência do snapshot no ato clínico continua BE-035/040, autoria própria BE-035/036 e alertas BE-037. Próxima BE-035; objetivo integralM2 ativo,20 specs ainda sem código.

## Checkpoint para BE-035 — próximo trabalho

HEAD `f96c032` (BE-034); commits M2 anteriores: `2e9f6b3` BE-030, `0bb8534` BE-031, `a03e647` BE-032, `830ddd1` BE-033. Todos locais na branch feat/m1. BE-03538 linhas relida integralmente; nenhum código BE-035 escrito ainda. Objetivo permanece implementar M2 inteira, inclusive11 FE, com commits; não parar no backend nem iniciar M3.

Plano técnico a concretizar em P-61/contratos antes do código:

- Uma evolução por encontro, autor do encontro, payload clínico cifrado com queixa/história/exame/hipóteses/conduta e snapshots CID. Campos textuais até20000 caracteres, diagnosisCodes até50; JSON global já aceita1MB em app.ts. Rascunho pode ser incompleto; obrigatoriedade de finalização pertence BE-036.
- POST /clinical/encounters/{id}/evolutions/draft; GET /clinical/encounters/{id}/evolutions/draft para recuperar sem ID local; GET /clinical/evolutions/{id} para próprio draft (finalizadas integram BE-036); PATCH /clinical/evolutions/{id}/draft com expectedDraftVersion e Idempotency-Key UUID. Versão concorrente409; chave repetida com mesmo payload retorna resultado original sem avançar; mesma chave com payload diferente409.
- Guard de escrita deve usar vínculo **da consulta do encontro**, além de autoria e encontro in_progress/consulta in_service, fase durante e prazo vigente. Estender ManageCareLinks.basis com filtro opcional appointmentId (source appointment) é solução proposta. Leitura de rascunho só do autor, com vínculo do paciente fora de pre; urgência não recupera drafts. Novo vínculo pode permitir leitura de draft antigo, mas não escrita em consulta expirada.
- EvolutionDraftCommand append-only guarda nonce/ator/evolução, fingerprint **HMAC** com chave derivada (não SHA simples sobre conteúdo clínico), versão/savedAt de resposta; revalida autorização e estado draft antes de replay. Use uma porta para fingerprint e adaptador crypto padrão, sem domínio importar DI/Prisma.
- ClinicalEvolution: id, encounterId único, authorProfessionalId, payloadEncrypted, status draft/finalized, draftVersion, savedAt, createdAt, finalizedAt?, contentHash?. Trigger sem DELETE, identidade imutável, finalized sem UPDATE; draft avança exatamente uma versão; finalize BE-036 preserva payload/versão. Não implementar endpoint finalize/adendo na BE-035.
- 409 inclui apenas draftConflict:{evolutionId,currentDraftVersion,savedAt,status}; contexto ApplicationError e errorResponse Zod precisam extensão. middleware/errors.ts já espalha error.context. Nunca pôr conteúdo clínico no erro/log.
- DiagnosisCodes na entrada usam {code,version}; resolução gera snapshot via ManageTerminologies.snapshot no **mesmo tx**. PrismaTerminologyStore.scope pode compor PrismaClinicalRecordStore.scope para novo store, sem DI nos use cases. Patch sem alterar diagnóstico preserva snapshots; política de revalidação de seleção explícita precisa constar em P-61.
- Testar criação/recuperação após sessão nova, concorrência/retry, CID inválido/inativo/versão, autoria/IDOR/MFA/vínculo/consulta, rollback de auditoria, cifragem, finalizada recusada (fixture, endpoint só BE-036), OpenAPI e lint. Concluir integração clínica de snapshot BE-034 quando evidência real existir; autoria de finalizada sem vínculo somente BE-036.

Ambiente: Node22.22.0 em /home/yan/.nvm/versions/node/v22.22.0/bin, container descartável vp-m1-postgres-test ativo e porta atual32769 (confirmar docker port se reiniciar). URL de controle postgresql://postgres@127.0.0.1:32769/vidaplena_m1_test. Fixtures criam/removem bases próprias; comandos integração exigem cwd apps/backend por causa de yarn prisma migrate deploy. Não ler .env/mailbox nem migrar dev. Nunca tsc. Lint de src/tests com ../../node_modules/.bin/biome check src tests, pois mailbox local ignorada contém artefatos que entram no lint global.

Checkpoint BE-035: P-61, api-contracts/data-model/perguntas atualizados antes do código. Schema ClinicalEvolution/EvolutionDraftCommand e migration202611250035 escritos; Prisma validate/generate passaram. A migration explicita finalizedAt não nulo e reforça endedAt não nulo de encontro completed (SQL CHECK com NULL não basta). Ainda faltam portas/use case/adapter/HMAC/HTTP/DI/testes; BE-035 NÃO concluída nem commitada, nenhuma cobertura declarada. HEAD continua f96c032, goal M2 ativo. Sem processo de teste vivo neste ponto.

## BE-035 — backend verificado

P-61/contratos concretizados e código completo de draft cifrado, CID snapshot, nonce/HMAC, recuperação/409 seguro. Escrita vinculada à consulta do encontro e guard BE-032 correspondente; nova consulta permite recuperar draft anterior mas não editá-lo se origem expirou. Dois recursos com mesmo nonce concorrem sob lock e não deixam versão parcial. Finalizada imutável, sem implementar finalize/adendo antecipadamente. Nullable timestamps SQL reforçados. Suporte M2 de testes em tests/support/m2-clinical.ts cria consulta/reserva/vínculo atomizados e usa API de início, com fixture explícita de encontro antigo ainda em andamento.

12/12 específicos,42/42 regressão (`/tmp/vidaplena-be035-regression.log`, sessão63540, saída0),28/28 Node (`/tmp/vidaplena-be035-node.log`, sessão9283), lint266 e Prisma validate/generate/diff aprovados. Primeira execução de Biome exigiu segunda passagem de formatação no encadeamento de método; lint final limpo. Sem processo vivo neste checkpoint, sem tsc/banco dev. CID do BE-034 integrado em payload clínico; TUSS BE-040, autoria finalizada BE-036, alertas BE-037 e autosave FE-022 permanecem.19 specs M2 sem implementação, objetivo integral ativo.

## BE-036 — retomada

HEAD d299def, worktree inicialmente limpa. BE-03638 linhas relida integralmente. Usuário aprovou queixa/conduta obrigatórias; decisão persistida em P-62/contratos/parâmetros antes do código. Próximo: models/adendos/retenção, finalização/leitura/autoria, integridade/anexos e testes. Não declarar cobertura até verificar. Objetivo continua M2 inteira (19 specs restantes), sem M3. Sem processos vivos ao retomar; não ler .env/mailbox nem usar tsc.

## BE-036 — verificada localmente

Finalização/adendos/retenção e autorização de autoria própria implementadas. P-62 aprovada pelo usuário: queixa/conduta obrigatórias via clinical.evolution_required_fields; restante opcional. Hash canônico versionado verifica payload/snapshot/anexos; adendo cifrado append-only do autor. Encerramento do encontro/consulta, liberação da reserva, CareLink pelo término real, timeline e retenção atômicos. Constraints/triggers bloqueiam alteração/exclusão/TRUNCATE e arquivos finalizados; download valida hash antes de devolver bytes. Signature legal não fornecida.

120/120 regressão (`/tmp/vidaplena-be036-regression.log`, sessão32657 saída0), revisão final12/12 (`/tmp/vidaplena-be036-canonical.log`, sessão95015 saída0), restore lógico1/1 (`/tmp/vidaplena-be036-final-restore.log`, sessão80215 saída0),28/28 Node,2/2 Vitest e lint277 aprovados. Suítes sobrepostas. Rerun cobre CID congelado após troca de catálogo, TRUNCATE e UUID maiúsculo no adendo. Primeiro lint após resumo usou cwd raiz e recusou configuração aninhada; reexecutado corretamente no workspace sem alterar configurações. Restore controlado usa PG17 do container descartável; não é homologação pgBackRest/P-07. Banco dev intocado; nenhum tsc. Porta atual de teste32768 (confirmar se reiniciar).

Constituição48, overview47, ordem160, matriz271, BE-03638 originais e AGENTS54/README105 originais relidos da primeira à última no disco, com continuação após saída inicialmente truncada. BE-030 fecha teste de autoria real; alertas BE-037, TUSS BE-040 e autosave FE-022 seguem pendentes.18 specs sem código (7BE+11FE); objetivo integral M2 continua ativo. Próxima BE-037, sem M3.

## BE-037 — início

BE-036 commitada em470cb64, worktree limpa antes da próxima. BE-03738 linhas, política de acesso45 linhas e contexto RF-018/Design System18.1 lidos diretamente. P-63 concretiza eventos append-only, confirmação explícita e versão/paginação antes do código. Escopo apenas alertas/header, associação prescrição BE-039 permanece futura; objetivo M2 integral ativo.

## BE-037 — verificada localmente

Eventos append-only cifrados, criação/confirmação/desativação com autoria/versão/locks, header ativo permanente e lista paginada por paciente/estado. Pré-consulta omite eventos/inativos, urgência só lê e mutações exigem vínculo durante atendimento. Trigger exige evento inicial na criação e impede UPDATE/DELETE/TRUNCATE. Uma transição concorrente vence; auditoria falha reverte tudo. Associação de substância/ciência em prescrição fica BE-039.

82/82 regressão BE-030–037 (`/tmp/vidaplena-be037-regression.log`, sessão42101 saída0), revisão10/10 (`/tmp/vidaplena-be037-final-integration.log`, sessão19109 saída0),28/28 Node,2/2 Vitest (sessão41107 saída0), lint285 e Prisma validate/generate/diff aprovados. Primeira rodada6/9 falhou em fixtures: nomes de contas inexistentes e tentativa de mudar reserva imutável. Corrigidas fixtures com contas reais e novas reservas/consultas, sem enfraquecer regras;9/9 depois10/10 passaram. Alerta persiste em novo atendimento e pós-consulta só lê. Todos testes em bancos descartáveis, dev intocado, nenhum tsc.

BE-03738 linhas e access-policy45 lidos da primeira à última; constitution48, overview47, ordem160 e matriz271 originais relidos completamente, inclusive continuação de saída truncada.17 specs sem código (6BE+11FE); M2 integral ativa, próxima BE-038. Sem processo de teste vivo neste checkpoint.

## BE-038 — início

BE-037 commitada em4569c51; worktree limpa antes da próxima. Spec38 linhas lida integralmente, da primeira à última; contratos M2/Q-10/P-02/RN-009 e DRS NF017 usados diretamente. P-64 concretiza catálogo/engine/bytes canônicos sem templates clínicos antecipados; dependência explícita BE-032 adicionada (encounters). Biblioteca canonicalize conforme documentação oficial https://github.com/erdtman/canonicalize e RFC8785; Context7 indisponível, docs oficiais consultadas. Instalação autorizada pelo usuário. Nenhuma cobertura declarada ainda; objetivo M2 inteiro ativo.

## BE-038 — fundação verificada localmente

Catálogo versionado/semeado e engine documental cifrado com canonicalize5.1.0, provider dev/disabled, anulação append-only e verificação pública segura. Políticas de payload concretas permanecem BE-039/040/042; runtime sem policy nega503, fake de payload só no teste. Assinatura simulada nunca é issued_valid, bloqueada em staging/production. JSON canônico é artefato técnico; PDF/templates integram consumidores.

53/53 regressão BE-032/033/036/037/038 (`/tmp/vidaplena-be038-regression.log`, sessão66201 saída0), revisão13/13 (`/tmp/vidaplena-be038-final-integration.log`, sessão45013 saída0),31/31 Node (sessão95881 saída0),2/2 Vitest (sessão99535 saída0), lint297 e Prisma validate/generate/diff aprovados. Instalação canonicalize terminou em217s, sem mudar versões das outras libs; lock reordenou entradas QR existentes. Testes provam migrate deploy repetido, versão/concorrência, leitura/urgência, anulação/substituição, arquivo imutável, rollback e hash após alteração de restore simulado. Código público expõe somente metadados, rate limit persistente ignora XFF não confiável. Sem banco dev/tsc.

BE-03838 linhas, service509 e adapter348 revistos integralmente da primeira à última, sequencialmente; último bloco relido após revisão de autorização da substituição. Sem processos de teste vivos.16 specs sem código (5BE+11FE). Próxima BE-039; objetivo M2 inteira permanece ativo, sem M3.

## BE-039 — início/plano técnico

HEAD1868fdc (BE-038), worktree limpa antes da próxima. BE-03938 linhas e FE-02438 linhas lidas integralmente, da primeira à última; RF-019 no DRS e contratos/modelo/P-02/P-13 diretamente do disco. P-65 concretizado antes de código; nenhuma implementação BE-039 escrita ainda.

Próximos passos, uma única spec: modelos MedicationCatalog/Entry/Selection separados de CID/TUSS (não quebrar dataset anterior), CLI demo/load sintético versionado; PrescriptionAllergyAcknowledgement append-only; ClinicalDocument.copiedFromDocumentId FK imutável. Engine recebe prepare opcional de policy na mesma transação e método reuse validando sourceSubject antes de conteúdo. Policy prescription registra validação/preparo/checagem e ack transacional; root registra somente prescription, mantém demais policies ausentes até BE-040/042. Busca oficial usa rota já planejada `/terminologies/medications`.

PDF via pdf-lib + @pdf-lib/fontkit, Noto Sans OFL bundled (fonte/license/checksum); docs oficiais consultadas https://pdf-lib.js.org/docs/api/classes/pdfdocument e licença https://github.com/notofonts/noto-fonts/blob/main/LICENSE. Baixar fonte por commit fixo e ler licença inteira. Render deve preservar texto e falhar com mensagem segura para glyph não suportado, sem substituir silenciosamente conteúdo clínico. Stage do PDF antes de canonical/signature, com código/signatário/data/selo conhecidos; JSON canônico novo v2 inclui arquivos/id/hash e origem da cópia, suporte v1 permanece. PDF não inclui hash canônico para evitar ciclo; código verifica metadados.

Adicionar port DocumentArtifactWriter.stage(tx,document,signer,issuedAt,code,provider) => {fileId,discard}, injetado no engine para prescription. Persistir FileObject via método do mesmo ClinicalDocumentTransaction (NÃO FileRepository.create, que abre outra transação e disputa lock do documento). Em erro externo à transação chamar discard do arquivo provisório; normal sucesso conserva. Associa arquivo enquanto draft, então congela e cria timeline/auditoria. DocumentFilePolicy revalida GET/hash/vínculo e delega outros tipos a EvolutionFilePolicy. FileStorage valida SHA antes de bytes. Preservar root38 testfake engine sem writer para policies fictícias; runtime39 usa writer real para prescription.

Testar campos/busca/CLI/versões, alergia estruturada/textual/manual/nova entre preview e issue, ciência+rollback, controlado recusado, cópia original intacto, dev/disabled/prod, PDF real com selo/glyph/acesso/auditoria/expiração, imutabilidade e lint antes do commit. Ainda16 specs sem código (BE-039–043+11FE); M2 integral ativa, sem M3. Nenhum processo vivo neste checkpoint. Node22.22; banco descartável vp-m1-postgres-test porta32768; confirmar se reiniciar; cwd de integrações apps/backend. Não ler .env/mailbox; nunca tsc.

### Checkpoint parcial BE-039

Modelos/migration202611250039 de medicamentos/cópia/ciência escritos; Prisma validate/generate aprovados (sessão39366). Portas Medication/DocumentArtifact, adapter MedicationStore, validação Zod/dataset sintético3 itens, ManageMedications e CLI escritos; DI medicações e composição no DocumentStore em construção. ClinicalDocumentTransaction agora compõe MedicationTransaction e declara attachDocumentFile/ack; adapter os implementa, mas engine ainda NÃO chama prepare/reuse/artefato/v2. Não executar CLI até validar lint/DI e testar banco descartável. Nenhuma cobertura BE-039 declarada.

pdf-lib1.17.1 e @pdf-lib/fontkit instalados (sessão77833 terminou saída0); fonte Noto Sans baixada do commit ffebf8c1ee449e544955a7e813c54f9b73848eac, com fonte/OFL/source.json em infrastructure/documents/assets. OFL94 linhas lida inteira da primeira à última, permite redistribuição/embedding com copyright/licença preservados. Manifesto inclui SHA256. Sessão59992 terminou saída0. Nenhum processo vivo neste checkpoint.

Faltam engine prepare/reuse/v2/artifact stage+cleanup, schema/port de prescrição, policy+checagem/ciência, PDF renderer/writer, FilePolicy, rotas/OpenAPI/DI completas e testes/lint/commit. Regras de renderer: fonte Unicode licenciada, erro seguro para glyph não suportado (sem substituição silenciosa), quebras/páginas sem cortar texto, selo em todas páginas; renderizar antes de canonical/sign, mostrar código e URL de verificação (sem hash canônico para evitar ciclo); v2 inclui arquivo/hash. Não retornar emissão completa antes disso. HEAD1868fdc, M2 inteira ativa (16 specs sem conclusão).

## BE-039 — backend verificado localmente

Engine prepare/reuse/v2/artefato, policy de prescrição/ciência, catálogo/CLI, PDF e autorização de arquivos completos.14/14 específicos (`/tmp/vidaplena-be039-final-integration.log`, sessão39849 saída0),110/110 regressão BE-030–039 (`/tmp/vidaplena-be039-regression.log`, sessão36143),4/4 M0 arquivos/consentimento em base-base descartável extra (`/tmp/vidaplena-be039-m0-files-consent.log`, sessão38741 saída0),31/31 Node (sessão10676),2/2 Vitest (sessão90777), lint314 e Prisma validate/generate/diff aprovados. Conjuntos se sobrepõem.

Primeiro smoke0/2: projeção do MedicationEntry espalhava campos Prisma extras, causando conflito no snapshot; corrigida projeção explícita. Smoke1/2 seguinte revelou variável SQL kind ambígua na constraint de ciência; renomeada document_kind. Smoke2/2 passou. Rodada26 teve25/26 porque assert.rejects recebeu erro síncrono de validação; assert.throws corrigiu teste. Revisão14/14 inclui v1, nomes/manuais, CLI/busca/cursor, catálogo novo, cópia imutável sem ciência antiga, controlado/disabled, rollback+remoção do PDF, links/permissão/auditoria e glyph não suportado. PDF de22 páginas conferido por pdftotext (selo/identificação em todas,30 fins de item completos) e screenshot da primeira página. Testes não dependem de Poppler. Artefatos fictícios `/tmp/vidaplena-be039-review-a.*`.

Serviço documental664, adapter454 e policy208 lidos no disco em blocos sequenciais até o fim, da primeira à última; OFL94 integral e specBE-03938 integral. P-13/P-02 seguem antes de emissão real, publicação/paciente integra BE-043/FE-027; sem banco dev e sem tsc.15 specs sem código (BE-040–043+11FE). M2 integral ativa; próxima BE-040. Antes de iniciar, confirmar término da sessão36143 e commit desta entrega.

## BE-040 — início/plano

HEADafebacb (BE-039), worktree limpa antes da próxima. BE-04038 eFE-02538 linhas lidas integralmente, RF-020 e contratos TUSS/documentos/parameters consultados no disco. P-66 documenta privateVisit explícito no pedido (agenda não contém classificação financeira), snapshotTUSS, índice ExamOrder e fila autorizada antes de código. Objetivo M2 inteiro ativo (15 specs sem conclusão), sem M3.

Plano da spec: criar ExamOrder (id,documentId único,createdAt,resultReceivedAt?), identidade imutável e registro durante beforeIssue no mesmo tx; orderedAt/solicitante/paciente derivados de documento, payload JSON cifrado sem tabela de itens duplicada. Somente BE-041 habilitará recebimento com resultado real; não criar resultado/upload agora. Adicionar ClinicalDocument.examOrder? no Prisma/port/view/schemas e DocStore.scope com TerminologyTransaction, reutilizando PrismaTerminologyStore/ManageTerminologies.procedureSnapshot. Registro de ExamOrder deve exigir tipo exam_order e draft (emissão ocorre no mesmo tx), sem DELETE/TRUNCATE.

Policy exam_order: template1, privateVisit boolean obrigatório, exams1–30, indicação1–2000, manual descrição1–500; ausênciaTUSS só particular; seleção resolvesnapshot servidor e revalida versão antes de emitir. Estabilizar seleção TUSS com shared advisory lock (estender lockTerminology(kind,shared?) mantendo loader exclusivo), sem serializar todos emissores por exclusividade global. HTTP parser/contratos e root registram exam_order além de prescription, sem ativar demais tipos. Reuso herda engine, resolve código vigente para nova cópia.

Refatorar PDF para base compartilhada/template de exames (sem duplicar paginação/fontkit/selo); writer stage passa a aceitar prescription/exam_order, files vinculados antes de canonical-v2 e rollback/cleanup existentes. Não tocar regras Rx nem legalprovider.

Fila GET /clinical/exam-orders/pending: próprio solicitante, opcionalpatientId/cursor, cutoff por exam.pending_result_alert_days, não anulado/sem recebimento/issued; SQL filtra autorização e escopo antesLIMIT30; AuthorizeClinical.basis revalida cada item (nega pre), audita paciente/recurso/base. SQL autorização: CareLink ativo/com janela atual, appointment não cancelado com paciente/prof corretos e startsAt<=now, shared_case com parent appointment ativo/vigente/não-pre, substitution válido; ou EmergencyGrant vigente sem revisão rejeitada. Cursor escopado ao mesmo filtro/autor. Retornar só orderId/documentId/paciente/data/status, detalhe por GET clínico. ParâmetroEXAM_PENDING_RESULT_ALERT_DAYS Zod/parameters.env map; relógio injetado para testarlimiar. Índiceautor/status/issuedAt/id.

Testar TUSSopcional/inválido/versão/snapshot congelado, providerdisabled/dev/PDF, pendência limiar/autorização/cursor/filtros e estado após resultado como integração BE-041 futura; regressãoRx/M0arquivos conforme mudança, lint, docs/matriz e commit. Não tsc/devDB. Sem processos vivos após fim da sessão36143 (saída0). M0extra38741/Node10676/Vitest90777 também terminaram saída0.

Atenção futura BE-042: RF-021 do DRS admite atendimento concluído; writer genérico atual exige in_progress para todos (P-64). Ao selecionar BE-042, registrar e implementar exceção por policy para documentos permitidos com vínculo pós-atendimento, preservando RF-019/020 em andamento. Não alterar isso nesta BE-040.

## Retomada M2 — fechamento BE-040

Usuário reativou o objetivo integral M2 em25/11/2026; investigação do seletor profissional foi cancelada pelo usuário como resolvida. Worktree limpa em689f71c, que já contém o código BE-040 junto da correção M0 de convites. Não reescrever esse commit. BE-040 ainda sem fechamento documental; nenhum código BE-041 iniciado.

A antiga regressão completa `/tmp/vidaplena-be040-full-m2.log` terminou117/118: upload acima do limite do ImportedHistory travava330s e devolvia408 em vez de422. Não tratar como full aprovado. Causa: pipeline de armazenamento destruía stream do Busboy ao recusar tamanho; parser não terminava o multipart. Adaptadores HTTP agora envolvem o stream em Readable.from(stream.iterator({destroyOnReturn:false})), preservando o consumo/dreno do request após recusa, sem mudar limites ou scanner. Mesma correção aplicada ao termo presencial. Referência primária Node22: https://nodejs.org/docs/latest-v22.x/api/stream.html#readableiteratoroptions. Testes de excesso têm deadline explícito para detectar o travamento sem aguardar timeout de servidor.

Revisão17/17 (`/tmp/vidaplena-be040-resume.log`, sessão33876 saída0),8 BE-040+9 histórico; regressão M0 arquivos/consentimento4/4 (`/tmp/vidaplena-m2-upload-m0.log`, sessão89188 saída0), incluindo excesso presencial; Node31/31, Vitest2/2 e lint322 aprovados. Todos em bancos/arquivos descartáveis. Sem tsc. Estes testes corrigem a falha conhecida; não equivalem a novo full118/118. Próximo: commit da correção de stream e fechamento de cobertura BE-040; depois BE-041, mantendo11 FE no escopo integral.

BE-040 fechada documentalmente após revisão acima; código principal já estava no commit689f71c do usuário, correção de streaming em a07b131. Quatro critérios de aceite e dois itens de DoD verificados por8 testes específicos; PDF18 páginas conferido anteriormente, com todos30 marcadores de fim. Constituição48, overview47, ordem168 e BE-040/04138 originais lidos diretamente, da primeira à última; matriz M2 atual conferida.14 specs sem fechamento: BE-041–043+11 FE. Não iniciar M3; próximo BE-041. Objetivo integral M2 ativo, sem nova pausa solicitada após retomada.

## BE-041 — início/contratos

HEAD71a9307; worktree limpa antes de selecionar BE-041. Spec38 linhas e política de acesso45 lidas integralmente; DRS RF020 e contratos/modelo/parâmetros de arquivo consultados diretamente. P-68 registrado antes de código. Ainda14 specs sem fechamento; não confundir upload com publicação BE-043 ou integração clínica válida em produção.

Plano: ExamResult append-only + arquivo result imutável/FK, projeção primeira data recebida em ExamOrder, generalizar ClinicalRetentionEvent para encounterId XOR examResultId. Resultado/pedido precisam mesmo patient/record, documento emitido não anulado; preservar canônico do pedido (metadado de recebimento não faz parte dos bytes v2). Store transacional compõe ClinicalRecordStore e usa lock identidade775001 para consentimento/representação frescos, depois patient/order/file; upload em duas etapas prepare/commit com rechecagem e compensação de órfão. Só paciente próprio/dependente consentido e recepção/MFA; nenhum upload profissional/admin por papel. Read detalhado/lista profissional com AuthorizeClinical não-pre; FilePolicy delega demais recursos, nega recibo para recepção/paciente até BE-043. Notificação exam.result_received segura/deduplicada ao solicitante, revalida consentimento/conta/resultado na entrega.

Adicionar ExamResult aos mecanismos de orphan reconcile/FileRepository.discardUnlinked/ManageFiles.discardUnlinked; nenhum arquivo associado pode ser removido. Stream multipart usa a correção a07b131 (iterator destroyOnReturn false), limites por file.result_max_mb e parser resultFile único. Lista clínica com cursor por receivedAt/id e filtro orderId dentro do mesmo patient. Retenção usa parâmetro privacy.clinical_retention_years com piso legal já existente; evento permanece append-only. Novas rotas GET detalhado/lista e POST multipart no OpenAPI, schemas Zod únicos; registrar DI evitando ciclo Files↔Results (serviço de resultado depende só de store/authorization/audit, controlador coordena ManageFiles).

Próximos passos: models/migration e Prisma validate/generate; portas/store/serviço/política/multipart/rotas/DI/evento; testes de upload inválido/limite/IDOR/dependentes/consentimento revogado entre prepare/commit, recepção cega, resultados externos/timeline, notificação/rollback/expurgo de órfão, fila BE-040 após resultado real, retenção e imutabilidade; lint, matriz e commit. Nenhum código BE-041 escrito neste checkpoint, sem processo de teste vivo. Testes Node22.22, banco descartável vp-m1-postgres-test porta32768 (confirmar se reiniciar); cwd apps/backend. Não acessar .env/banco real, nunca tsc. M2 integral ativa, sem M3.

## BE-041 — fechamento local em26/11/2026

- Contratos P-68 escritos antes do código; uma spec por vez. Releitura integral nesta retomada: constituição48 linhas, overview47, ordem168, matriz283 e BE-04138, da primeira à última; contexto de acesso45 e seções M2/Arquivos lidos diretamente do disco. Leituras anteriores continuam registradas nos lotes precedentes.
- Migration `202611260041_exam_results`: resultado/arquivo imutáveis, binding paciente/pedido/ator, primeira data recebida, retenção com exatamente uma origem (`encounterId` ou `examResultId`) e projeções verificadas ao commit. Migrations existentes de finalização continuam passando. Prisma validate/generate aprovados; apenas bancos descartáveis receberam migrations.
- Portas/use case/store, upload multipart data/resultFile, metadados/lista paginados e OpenAPI pelos mesmos schemas Zod. Upload próprio/dependente ou assistido por recepção com consentimento vigente revalidado; nenhum papel administrativo ou remetente ganha leitura. Profissional com vínculo integral/urgência lê e baixa sob auditoria; pré-consulta negada. Origem externa não inventa solicitante.
- Resultado, primeiro recebimento do pedido, timeline cifrada, retenção, auditoria e outbox transacionais; aviso seguro ao solicitante, com revalidação de consentimento/conta/perfil. Compensação/reconciliador removem só provisórios órfãos. Resultados preservados após revogação; publicação do portal é BE-043.
-13/13 específicas aprovadas com saída0 (`/tmp/vidaplena-be041-tests.log`): inválido/excesso/falsa extensão, IDOR, vínculo do responsável encerrado, consentimento revogado entre upload e commit, supressão do aviso, entrada cega, expiração/token pessoal, DPO/pré/urgência, paginação/cursor, imutabilidade/hash do pedido e rollback por falha real de auditoria. As rodadas anteriores tiveram erros de expectativa/fixture (status/token/base de auditoria/reserva do agendamento); corrigidos sem relaxar permissões do produto. A primeira rodada revelou typo na checagem de perfil do destinatário, corrigido (`active` booleano); envio positivo passou.
-44/44 regressão (`exam-orders`, `imported-history`, `notifications`, `clinical-evolutions`, `clinical-documents`) com saída0, log `/tmp/vidaplena-be041-regression.log`;4/4 arquivos/consentimento M0 com base descartável migrada, saída0, `/tmp/vidaplena-be041-m0.log`. Conjuntos independentes, sem alegação de nova regressão integral M2.
-31/31 Node,2/2 Vitest com saída0; lint331 sem alterações, sem tsc. Logs `/tmp/vidaplena-be041-{node,vitest,lint}.log`. Nenhuma leitura de .env, caixa ou banco real; fixtures efêmeras isoladas.
- Critérios BE-041:4/4 aceite+2/2 DoD comprovados no escopo local. RF-020/RN-012 continuam parciais globais pelos consumidores/portões.13 specs restantes:BE-042/043 e11 FE; objetivo M2 integral preservado. Próxima BE-042.

## BE-042 iniciada em26/11/2026

Spec38 linhas lida integralmente, da primeira à última, com DRS RF-021 e contexto compartilhado. P-69 resolve diferença entre DRS (andamento ou concluído) e base P-64 (só andamento), sem ampliar Rx/exames. Contratos escritos antes do código; modelo textual vazio de desenvolvimento, autoria/vínculo e retenção por emissão. Implementação e testes ainda pendentes neste registro.

## BE-042 — fechamento local em26/11/2026

- TextDocumentPolicy valida certificate/declaration/report/referral, versão1 e texto explícito do profissional. Draft pode vazio; emissão não. Período opcional validado sem inferir duração clínica. Contexto de modelo preenche identificação mínima/atendimento/emitente sem criar conteúdo médico.
- P-69 implementa pré-condição DRS RF-021 (andamento ou concluído) somente nos quatro tipos textuais; autoria e vínculo da consulta during/post, sessão/MFA/profissional atuais. Não reabre agenda/evolução nem amplia Rx/exames/urgência. Correção cria novo original e evento de anulação preservando hash/arquivo/retenção.
- Migration `202611260042_text_documents`: origem clinicalDocumentId na retenção, XOR de3 origens, âncora issuedAt e garantia deferred de retenção junto à emissão textual. Envelope v2 existente preservado. PDF usa renderer/storage/scanner/assinatura existentes, com corpo Unicode, contexto e selo dev por página; sem provider compatível mantém draft. Prisma validate/generate aprovados, migrations só em fixtures descartáveis.
-9/9 integrações HTTP/PostgreSQL específicas com saída0, `/tmp/vidaplena-be042-tests.log`: quatro tipos, níveis, contexto, pós-conclusão e Rx/exames recusados, payload/período/versão, provider disabled, mudança de catálogo, publicação ausente, público seguro, imutabilidade/anulação/retenção, IDOR/autoria/urgência, rollback real de auditoria/arquivo e modelo não implementado.
- Primeira regressão teve59/60 (`/tmp/vidaplena-be042-regression.log`), com única expectativa obsoleta BE-038: relatórios agora têm policy real. Teste passou a usar engine explicitamente sem policy, preservando503/draft e a verificação pretendida. Revisão BE-03813/13 com saída0 (`/tmp/vidaplena-be042-foundation-review.log`); demais consumidores dessa rodada foram47/47 (12 BE-036,14 BE-039,8 BE-040,13 BE-041). Não alegar novo full60/60 de uma execução.
-31/31 Node,2/2 Vitest e lint335 aprovados; logs `/tmp/vidaplena-be042-{node,vitest,lint}.log`. Sem tsc ou banco/dados reais. PDF `/tmp/vidaplena-be042-review.pdf`,6 páginas/180 linhas numeradas conferidas por extração; selo/identificação/atendimento em cada página, primeira página renderizada/revisada visualmente. Arquivo é apenas artefato fictício de teste.
- Aceite4/4 e DoD2/2 verificados no escopo local; catálogo real, texto aprovado/conselhos/assinatura qualificada permanecem P-02, publicação BE-043/FE-026 pendentes.12 specs M2 restantes (BE-043+11 FE); objetivo integral continua ativo.

## BE-043 iniciada em26/11/2026

Spec38 linhas lida integralmente (primeira à última), política de acesso45 e DRS RF-022/RNF-016; contexto M2 do modelo/contratos lido diretamente. P-70 concretiza publicação/revogação, projeção separada de texto interno e confirmação explícita de CID, consentimento/representação atuais e download sob publicação vigente. Contratos escritos antes de código; próximo passo schema/portas/store/use case/HTTP/FilePolicy/testes. BE-012 mantém exportação M0 explícita, sem exportação clínica automática. M2 integral ativa; restam BE-043+11 FE.

## BE-043 — fechamento local em26/11/2026

- PatientPublication preserva fonte/publicador/data/projeção cifrada; apenas acrescenta revogação completa e imutável, com justificativa cifrada. Migration `202611260043_patient_publications` verifica origem/paciente/data/estado e autoria de documento/evolução, índice único parcial de ativo e retenção sem DELETE/TRUNCATE. Prisma validate/generate aprovados e migrations só em fixtures descartáveis.
- Publicação/revogação/lista clínica e histórico/detalhe próprios usam os schemas Zod do OpenAPI. Link assistencial integral para escrita, autoria de documento/evolução, revisão explícita e consentimento atual. Não basta urgência; pré não publica. Paciente/responsável revalida conta/representação/consentimento em cada leitura e download. ClinicalFilePolicy permanece para profissional; nova camada de publicação permite somente arquivo explicitamente publicado, com binding/categoria/hash e autorização atual. Revogar publicação invalida link já emitido, sem apagar original.
- Orientação/resumo são texto específico aprovado para o paciente, separados do payload clínico interno. Somente CID selecionado do snapshot da evolução finalizada, com confirmação explícita e integridade verificada; hipótese/draft/nota interna recusados. PDF pode conter indicação/body clínico já emitido, por isso revisão explícita de todo arquivo é obrigatória. Documento dev/anulado expõe selo/estado, sem campos internos nem justificativa de anulação. Metadata inclui publicador para gestão de ações próprias na UI.
-10/10 integrações específicas com saída0 (`/tmp/vidaplena-be043-review.log`): publicação positiva/negativa, original oculto, resultado só após liberação, orientação/CID sem vazamento, responsável/revogação/IDOR, anulação/dev, fonte/autoria/urgência/papéis, concorrência/rollback e paginação/filtros/cursor; Rx e pedido preservam tipos. Rodadas iniciais4/4 e9/9 também aprovaram, sem somar conjuntos sobrepostos.
- Regressão completa do backend M2 e dependências pertinentes:155/155 com saída0,17 arquivos (`care-links,emergency-access,clinical-records,imported-history,terminologies,evolution-drafts,clinical-evolutions,clinical-alerts,clinical-documents,prescriptions,exam-orders,exam-results,text-documents,patient-publications,files,consent,subject-requests`), `/tmp/vidaplena-be043-full-backend.log`. Base M0 descartável migrada antes dos testes legados. Substitui o erro histórico59/60 de BE-042, sem mascarar execuções anteriores.
-31/31 Node,2/2 Vitest e lint344 aprovados, logs `/tmp/vidaplena-be043-{node,vitest,lint}.log`. Restore1/1 aprovado com pg_dump/pg_restore17 em bases descartáveis (`/tmp/vidaplena-be043-restore-review.log`): evolução/adendo/retenção íntegros, nova publicação preservada e publicação revogada não reaparece após restauração. Não comprova RPO/RTO/infraestrutura produtiva.
- Aceite4/4 e DoD2/2 verificados localmente. RF-005/BE-012 permanece fluxo separado e exportação M0 declarada; nenhuma exportação clínica automática foi adicionada. Jurídico/sigilo/maioridade P-01, validação clínica P-06 e produção permanecem pendentes. Nenhum tsc, dado real, .env, caixa real, deploy ou push.
-14/14 backend M2 encerradas no escopo local;11 FE restantes (FE-021–029/040/041), objetivo integral ativo. Próxima implementação FE-021, sem entrar M3.

### Preparação de leitura da FE-021 (sem código FE ainda)

Fontes lidas integralmente, em blocos sequenciais do disco: `apps/frontend/AGENTS.md`76 linhas; `VidaPlena_Design_System.md`1484 (blocos1–200,201–400,401–600,601–800,801–1000,1001–1200,1201–1400,1401–1484); `specs/frontend/design-system.md`70; `screens-map.md`61; FE-02139. Todas da primeira à última. Next instalado16.3.6; docs locais de use-client123 linhas, useParams84 e dynamic-routes382 lidos integralmente (params Promise e Suspense quando necessário). Continuar com API/tipos/rotas atuais e testes do frontend antes de escrever FE-021. P-06 provisória aprovada não é bloqueio de implementação; ensaio com pessoas RNF-004 é evidência futura, não pode ser marcado como realizado.

## FE-021 iniciada em26/11/2026 — decisões de UI antes do código

Preparação integral registrada acima. Agenda clínica usa `/agenda/day` e `/professionals/me/queue` com escopo próprio decidido no servidor, sem filtros de outro profissional. Header/timeline usam BE-032 e alertas BE-037, validados por Zod no cliente central. Rotas novas só entram no shell quando implementadas. Componentes de paciente são remontados por patientId, limpam conteúdo em erro/negação, ignoram respostas obsoletas e removem dados ao expirar a base; pré-consulta tem identificação/alertas e mensagem de histórico restrito. Filtros e paginação ficam no servidor; não carregar todo acervo. Idade/data civil respeitam fuso da clínica. Editor/edição de alerta/publicação documental permanecem para specs seguintes; caminho de urgência integra FE-028. Layout segue §§18/32 e estados de base FE-002. Ensaio RNF-004 com pessoas segue futuro com FE-022, não pode ser marcado como executado por testes de browser.


## Retomada M2 e fechamento local FE-021 —03/12/2026

Usuário reativou o objetivo integral M2, com commits por entrega. Worktree limpa em b5b4955, que contém código FE-021; preservar commit existente. Constituição48, overview47, ordem174, matriz288, AGENTS frontend76, DS operacional70 e mapa61 lidos diretamente da primeira à última; fonte DS1484 já lida integralmente na preparação acima, §§18/32 relidos. FE-02139, serviço189, agenda249, shell297, timeline317 e teste348 lidos integralmente em blocos sequenciais até o fim. Docs locais Next16.3.6 use-client123 consultadas; Context7 indisponível no catálogo, usando documentação oficial instalada.

Revisão reproduzida:21/21 Firefox com saída0 (10 FE-021,7 agenda,4 MFA), `/tmp/vidaplena-fe021-resume-regression.log`, lint102 sem alterações. Screenshots desktop claro,820/360px escuros gerados; desktop/360 revisados visualmente, teclado/overflow/foco testados. Sem tsc/build, banco/.env/caixa reais, push ou deploy. APIs de navegador simuladas; persistência/auditoria backend têm evidência155/155 separada, sem pretender teste integrado de browser/API real.

Fechamento registra código implementado, sem concluir ensaio RNF-004 com pessoas ou leitor de tela; terceiro aceite de urgência fica aberto até FE-028. Nenhum dado anterior após negação/expiração, pré-consulta limitada e IDs trocados recusados. Restam10 FE a implementar, objetivo integral M2 continua ativo. Próxima FE-022.


## FE-022 — início/contratos em03/12/2026

Spec38 linhas lida integralmente, primeira à última; §§18.4/19/32 do DS, DRS RF-017/NF008, contrato M2 evolução/terminologias, RN-008 e política de acesso lidos diretamente. P-71 registrada antes de código. Next16.3.6 docs locais page(searchParams Promise), Link.onNavigate/bloqueio e use-client consultadas. Plano: schemas/serviço Zod, workspace de draft versionado/serializado e buffer de memória, painel clínico/CID/finalização/adendo e leitura própria fora do guard de prontuário; testes de relógio/conflito/rede/sessão/autoria/imutabilidade e lint. Sem tsc, código M3 ou banco real.10 FE restantes, objetivo integral ativo.


### FE-022 — implementação e verificação em andamento

Serviço/schema Zod, workspace serializado/versionado com retry de nonce/payload, buffer em memória por usuário/encontro, comparação explícita, início de consulta validado na agenda própria, CID local, política de obrigatoriedade, finalização reconciliada e leitor de original/adendos/autor implementados. Guard avisa ao sair/recarga; login avisa sem expor conteúdo após expiração e nova conta purga buffers anteriores. Adendos não enviados também ficam em memória vinculados ao autor/original, sem envio automático.

Primeira rodada Firefox22/23 aprovou; falha real: aviso global de navegação bloqueava também retorno ao editor por causa do buffer de outra página. Corrigido separando edição ativa de buffer recuperável. Revisão em processo93861 (`/tmp/vidaplena-fe022-review.log`), não declarar concluída antes de resultado terminal. Cliente HTTP7/7 (`/tmp/vidaplena-fe022-api.log`) e lint111 aprovados até esta revisão; sem tsc/build/banco real. Revisão visual da tela820px escura conferida; original/adendo e autoria têm testes simulados, persistência/imutabilidade reais já exercitadas em BE-035/036.

Pontos de revisão antes de fechar: falha inicial de leitura não deve revelar buffer antigo; erro definitivo400 deve permitir corrigir seleção/payload sem repetir indefinidamente o comando inválido; completar resultados da revisão, testar criação inicial, troca de conta e adendo recuperável. Não iniciar FE-023 ainda;10 FE M2 em escopo (FE-022 em andamento).


## FE-022 — fechamento local em03/12/2026

Código em memória de aba por conta/paciente/encontro, autorização renovada antes de revelar recuperação, escrita serializada com nonce/payload estável só em falha incerta, erro400/422 libera correção do próximo comando e409 exige comparação/autorização explícita da base. Intervalo30s não é debounce; edição durante salvamento preservada e Salvo somente após recibo. Sem PHI em localStorage/sessionStorage/URL/log. Saída de edição ativa e recarga avisadas; retorno/reautenticação da mesma conta oferece comparação, outra conta purga buffers. Adendos não enviados também preservados em memória, sem segundo POST automático.

Início do encontro resolve hint de URL na agenda própria vigente/paciente exibido antes de confirmação; GET não inicia. Política requiredFields vem do servidor, queixa/conduta padrão; busca CID local mostra demo e envia somente code/version. Finalização só após salvar/confirmar, resposta incerta reconciliada por GET, original imutável com autor/data/hash e sem assinatura legal. Leitura própria isolada mantém exceção Q-21 sem prontuário completo. P-71 acrescentou identificação cadastral mínima no backend (commit34b32ba), testando metadado atual sem mudar hash/original/permissões. Nenhuma migration necessária.

Resultado terminal final:30/30 Firefox (16 FE-022+10 FE-021+4 MFA), `/tmp/vidaplena-fe022-final-browser.log`, processo36164 saída0; primeira revisão30/30 também aprovada, conjuntos sobrepostos. Corrigida falha real de navegação22/23 da rodada inicial, sem enfraquecer teste.35/35 integrações HTTP/PostgreSQL (13 BE-036+12 BE-035+10 BE-043), `/tmp/vidaplena-fe022-backend.log`, processo11788 saída0;31/31 Node e2/2 Vitest, processos63950/20729 saída0; cliente HTTP7/7. Lint final111 frontend/344 backend sem erro. Telas820/360px escuras e foco/overflow/textarea160px conferidos, imagens `/tmp/vidaplena-fe022-{820,360}-dark.png` revisadas. Sem tsc/build/banco/.env/caixa reais, deploy ou push. PostgreSQL descartável vp-m1-postgres-test reiniciado para as integrações.

4/4 aceites+2/2 DoD FE-022 verificados no escopo local; treino RNF-004/90% com pessoas de FE-021 e leitor de tela/validação clínica/assinatura jurídica permanecem sem comprovação. Testes de browser simulam API,35 integrações provam backend separado; não afirmar browser/API real ou nova regressão global156/156. Próxima FE-023; restam9 FE a implementar e integrações/homologações explícitas. Objetivo integral M2 permanece ativo, sem M3.


## FE-023 — início em03/12/2026

HEAD1392ee6, worktree limpa. Spec38 linhas lida integralmente (primeira à última), contrato alerts/P-63 e DRS RF-018/DS §§18.1/21/32 relidos no disco. BE-037 use case170 linhas e schemas/rotas consultados integralmente. P-72 antes do código. Plano: serviço/schema Zod compartilhado pelo header, detalhes expansíveis com paginação/estado/autoria/histórico, criação/confirmar/desativação versionadas e renovação do header sem desmontar rascunho FE-022; testes de erro/conflito/RBAC/pré/urgência/acessibilidade e regressão.9 FE em escopo, sem M3.


## FE-023 — fechamento local em03/12/2026

Serviço/schema Zod único de alerta reutilizado pelo header; detalhe expansível com paginação/filtro no servidor, autoria/data, relatos sem confirmação implícita, histórico criado/confirmado/desativado e motivo. Criação, confirmação explícita e desativação enviam contrato/versionamento BE-037, sem DELETE/PATCH de original. Pós/urgência só leitura, pré somente ativos/sem histórico. Fluxo de prescrição será ligado em FE-024.

Renovação do resumo não desmonta editor FE-022: callback/contexto estáveis e atualização apenas de alertas, mantendo guard/timer de acesso. Negativa/contrato inválido remove dados clínicos; falha de rede sinaliza resumo não atualizado e preserva digitação/formulário. Resposta incerta não dispara segundo POST, pede conferir lista; erro409 conserva justificativa e exige versão reconsultada.

13/13 específicas e39/39 Firefox no lote com FE-021/022, processo22846 saída0 (`/tmp/vidaplena-fe023-browser.log`). Revisão visual1/1 com foco dentro do viewport, processo77669 saída0 (`/tmp/vidaplena-fe023-visual-review.log`), corrige apenas captura de artefato: filtro grayscale no HTML truncava full-page Firefox; screenshots de viewport mostram header/ações/estado, sem alterar UI do produto. Imagem `/tmp/vidaplena-fe023-360-grayscale.png` revisada; texto, badges e autoria legíveis em cinza. Lint114 sem alterações (`/tmp/vidaplena-fe023-lint.log`), sem tsc/build/DB real. BE-037 código não alterado, evidência de persistência/guard permanece nos testes de backend anteriores.

Spec38, BE-037 use case170, schema62 e router86 lidos integralmente da primeira à última; fonte DS/DRS e shared lidas por seção indicada. Aceites1–3 e DoD implementados; quarto aceite mantém ensaio manual com leitor de tela, embora texto/ARIA/teclado/cinza estejam automatizados. 8 FE ainda a implementar (FE-024–029/040/041), além de ligações/homologações explícitas. M2 integral continua ativa, sem M3.


## FE-024 — preparação e dependência P-73 em03/12/2026

HEAD37c1f99, worktree limpa antes de selecionar FE-024. Spec38 lida integralmente; contracts medicamentos/documentos/P-65, DRS RF-019 e fontes FE referenciadas consultadas no disco. Código backend documental lido da primeira à última em blocos sequenciais: ManageClinicalDocuments763 linhas, porta204 e Prisma store498. GET de draft já usa CareLink (hipótese de liberação por grant descartada pela leitura direta). P-73/contrato registrado antes de código: lista paginada de metadados permite retomada de rascunhos e selo jurídico consistente, sem coleção de payloads no cliente. Planejado validar página/tipo/estado/cursor/IDOR/autoria/pré/urgência/integridade e auditoria; depois UI FE-024 e download binário no cliente central.8 FE ainda sem implementação, M2 integral ativa e sem M3.


### Dependência BE-038/P-73 verificada —03/12/2026

GET lista com metadados allowlist, createdAt/id,30 por página, filtros/status projetado de anulação e cursor escopado. Query SQL exclui drafts alheios/sem CareLink antes do LIMIT; serviço revalida recursos/estado e integridade. CareLink integral prevalece sobre grant coexistente, para registrar a base adequada a drafts; grant sozinho só emitidos, pré404. AuthorProfessionalId explícito no detalhe. Nenhum payload/arquivo/código/razão clínica na lista nem alteração de assinatura, modelo ou schema.

18/18 específicas (13 originais+5 novas) com saída0, processo92114, `/tmp/vidaplena-fe024-document-list.log`.59/59 integrações no lote `clinical-documents,prescriptions,exam-orders,text-documents,patient-publications`, processo97353 saída0, `/tmp/vidaplena-fe024-documents-regression.log`.31/31 Node/2/2 Vitest, processos49261/11128 saída0, logs `/tmp/vidaplena-fe024-{node,vitest}.log`; lint344 (`/tmp/vidaplena-fe024-back-lint.log`). Não declarar regressão global161/161 sem executá-la. Teste588 linhas original lido até o fim em blocos200 antes de alterar; use case763, porta204 e store498 originais também integralmente.

Preparação de transporte frontend ainda não representa UI: cliente HTTP central suporta Blob com mesmo refresh/erros/autenticação; helper de arquivo valida rota pessoal local, MIME/tamanho/SHA-256 antes de entregar bytes. `test:api`12/12 com saída0 (`/tmp/vidaplena-fe024-api-files.log`):8 cliente+4 arquivo, bloqueia URL externa, bytes/MIME trocados e erros pessoais/expirados. Fonte api-client.test217 lida integralmente antes da alteração. Lint frontend116 sem erros. Estes arquivos de frontend ainda não foram encerrados como entrega de prescrição; próximo serviço/formulário/ciência/PDF/reuso/anulação e browser.8 FE M2 ainda sem fechamento.


Dependência documental commitada em e4673f2. Transporte binário frontend encerrado como suporte P-73 (não como UI FE-024): ApiClient mantém mesmo fluxo de refresh/401/erros/no-store para Blob; helper obtém link pessoal por operação e confere rota local/MIME/tamanho/SHA-256. `test:api` agora inclui testes de arquivos,12/12 saída0, lint116 saída0. Próximo: serviço documental/prescrição e UI da FE-024; oito specs FE ainda sem fechamento.


### FE-024 — UI em implementação, ainda não verificada

HEAD8f337df (transporte Blob) após e4673f2 (lista backend). Serviços Zod de documentos/prescrição, lista filtrada, busca/itens/unidades/validação, evidência/preview/download, controller de salvar/comparar/revisar alergias/emitir/reusar/anular/substituir e rota de prescrição foram escritos, ainda sem testes de browser. Buffer clínico genérico em memória adicionado ao registro existente (por usuário/paciente/documento/encontro), mantendo aviso e purga de conta; precisa regressão FE-022. Navegação do header/alertas FE-023 liga à rota, sem fechar integração prematuramente. Lint123 sem erro após formatação; NÃO considerar UI pronta por lint.

Próximo passo obrigatório: criar fixtures/testes Firefox com contratos reais (authorProfessionalId e snapshot de medicamento obrigatórios), testar criação/recarga, erros de campo/409/conservação, ciência e corrida de alergia,503/provider/draft, emissão perdida reconciliada, selo em lista/preview/download pessoal/expiração/hash, reuso sem PATCH original, anulação/substituição e pré/pós/urgência/RBAC/teclado/tablet. Revisar efeitos de navegação e composição do buffer, validação de status/assinatura e mensagens. Nenhum processo de teste vivo neste checkpoint; todos18/59/31/2 e12 do lote de dependência terminaram saída0. Não executar tsc nem usar banco real.8 FE M2 sem fechamento, objetivo integral ativo, sem M3.


## FE-024 — fechamento local em04/12/2026

Na retomada, HEAD c14713d já continha a UI/serviços/fixtures/testes da prescrição. Preservado esse commit. Processos/logs temporários antigos não estavam presentes; nenhuma suposição de teste vivo. Ajustados testes para aguardar montagem do histórico antes de revogar autorização e comprovar nova leitura no retorno, sem exigir três GET fixos em Next dev. Código já contém nova autorização do paciente antes de recuperar buffer, ocultação em negativa, busca sem sobreposição/overflow e download alternativo no diálogo de PDF.

55/55 Firefox com saída0 (16 FE-024+39 FE-021/022/023), processo78994, `/tmp/vidaplena-fe024-final-clinical.log`.12/12 HTTP/arquivos com saída0, processo13305, `/tmp/vidaplena-fe024-api-current.log`; lint132 saída0, `/tmp/vidaplena-fe024-lint-current.log`.820/360px revisados em imagens `/tmp/vidaplena-fe024-{820,360}.png`: texto/labels/foco/controles visíveis e busca não sobreposta. Rodadas anteriores com falhas não contam como regressões integrais aprovadas; esta rodada prova o conjunto clínico atual. Não declarar novo full backend:59/59 documentais e demais evidências anteriores são separadas.

FE-0244/4 aceites e2/2 DoD implementáveis verificados para dev; ligação FE-023 concluída. Sem dose inventada, catálogo oficial/controlados ou validade jurídica. Preview usa visualizador nativo com alternativa de download autenticado, PDF imutável/selo conferidos pelo backend. Memória de aba não é offline durável. Sem tsc/build, leitura de .env/mailbox/DB reais, deploy/push. Specs FE-024/025 têm38 linhas nas versões originais, lidas da primeira à última; RF-020/contratos P-66/P-68 consultados por seção para preparar próxima spec, sem código FE-025 ainda.

Restam7 FE M2:025–029/040/041. Próxima FE-025; verificar metadados do recebimento na lista de pedidos antes da UI, evitando inferir ausência de resultado por página incompleta. Objetivo integral ativo, sem M3; jurídico/clinico/manual/produção permanecem pendentes explícitos.


## FE-025 — dependência P-74 em implementação (04/12/2026)

HEAD63d0e19 e árvore limpa antes da seleção. FE-02538 linhas lida da primeira à última; DRS RF-020 integral, shared P-66/P-68, parâmetros e mapa/DS consultados por seção. ManageClinicalDocuments841 linhas, porta216 e contrato177 lidos integralmente; ManageExamResults251, porta85 e PrismaExamResultStore227, testes exam-orders479 e exam-results765 também lidos da primeira à última, em blocos sequenciais de200 quando grandes. Next instalado16.3.6: use-client123 linhas e searchParams Promise consultados antes de escrever Next; Context7 não disponível nesta sessão, skill já anunciada e docs locais oficiais utilizadas.

P-74/contrato definidos antes de código: projeção de recebimento em lista documental e identificação mínima do solicitante/referência do pedido em resultados. Sem migração, alteração de fonte/assinatura, portal ou upload. Banco anterior não existe neste ambiente; criado container isolado vp-m2-fe025-test, banco base vidaplena_fe025_test, somente para testes com fixtures e nomes _test. Não tocar vp-postgres ou bancos do usuário. Verificação de dependência antes da UI;7 FE ainda sem fechamento, objetivo integral M2 ativo.


### Dependência P-74 verificada —04/12/2026

Lista documental inclui examOrder e primeiro resultReceivedAt sem abrir payload/arquivos; resultado clínico identifica solicitante cadastral atual e documento associado, ou ambos nulos no externo, sem confundir recepção/uploader com autoria. Join/projeção mínima no store existente, sem migração/alterar conteúdo assinado/publicação. Mesmo Zod no HTTP/OpenAPI.

72/72 integrações HTTP/PostgreSQL nos seis arquivos clinical-documents/exam-orders/exam-results/patient-publications/prescriptions/text-documents, processo74427 saída0, `/tmp/vidaplena-fe025-metadata-integration.log`. Mantém8 testes BE-040/13 BE-041, agora também verificando metadados de draft/emitido/primeiro recebimento, solicitante/envio distintos e origem externa; regressões de acesso/imutabilidade/paginação/publicação aprovadas.31/31 Node (processo62132),2/2 Vitest (34806), lint354 arquivos versionados saída0, logs `/tmp/vidaplena-fe025-back-{node,vitest,tracked-lint}.log`. Não é novo full global M2.

Incidente de verificação: lint global incluiu JSON gerado de var/mailbox e falhou por formatação, expondo dados locais na saída da ferramenta. A saída temporária foi substituída por registro sanitizado; nenhum conteúdo/token foi copiado para specs e a caixa não foi alterada. Reexecução restrita a arquivos versionados passou; próximos lints backend devem usar git ls-files (ou paths de código) para evitar artefatos de execução. Não declarar lint global aprovado. Banco de teste é exclusivamente o container vp-m2-fe025-test, URL base com banco _test; nenhum banco do usuário foi consultado.

Próximo: UI FE-025 com formulário TUSS/particular/indicação, draft/conflito/emitir, PDF genérico com selo, lista de pedidos/recebimento, resultados associados/externos e fila de pendência no prontuário/agenda clínica. Reutilizar transporte pessoal e buffers FE-024. Não implementar upload FE-040 nem publicação FE-027 nesta spec.7 FE ainda sem fechamento; M2 integral permanece ativa.


### FE-025 — UI escrita; regressão final em andamento

HEAD01f84ef contém a dependência P-74, ainda sem fechamento da UI. Serviços Zod TUSS/pedido/resultados/pendência, formulário explícito particular (desmarcado inicialmente)/indicação por exame, draft/409/comparação/emissão/PDF/anulação e rota de exames implementados. Lista documental/PDF FE-024 generalizados para pedido; status de recebimento vem do servidor. Resultados exibem origem/data/solicitante cadastral, filtro/paginação e preview/download pessoal com MIME/tamanho/hash; imagem via Next Image unoptimized de Blob local, sem enviar clínica ao otimizador. Pendências próprias também na agenda clínica, com thresholdDays/asOf da API; nenhum cálculo de atraso ou resultado inventado no cliente. Upload FE-040 e publicação FE-027 não implementados nesta spec.

Rodada inicial16/16 Firefox, processo5218 saída0 (`/tmp/vidaplena-fe025-browser.log`), comprovou TUSS opcional/validação, campo preservado,503/draft, emissão perdida/GET,409/revisão, pendência que sai após resultado, arquivo externo/imagem autenticada, link negado/novo acesso, filtro/paginação, pré/pós/urgência/escopo e navegação/recuperação/teclado.820/360px escuros revisados (`/tmp/vidaplena-fe025-{820,360}-dark.png`), sem overflow; labels/foco/descrição/indicação visíveis. Refinados labels de loading, wrap de ações longas e fixture de asOf coerente com o prazo. Acrescentados testes de PDF/anulação e buffer após revogação; total18 casos FE-025.

Regressão final73 casos (55 FE-021–024+18 FE-025) está viva no processo78568, log `/tmp/vidaplena-fe025-clinical-regression.log`; NÃO reiniciar por timeout de observação: consultar o mesmo handle/log/estado. Última observação já passa dos20 casos, sem falha. Lint141 e cliente HTTP/arquivos12/12 terminaram saída0, logs `/tmp/vidaplena-fe025-final-front-lint.log` e `/tmp/vidaplena-fe025-front-api.log`. Sem tsc/build. Controller exam-orders-page660 linhas revisado sequencialmente da primeira à última (1–200/201–400/401–600/601–fim); fontes originais/contextos já registrados acima. Próximo: aguardar resultado terminal da regressão, corrigir eventual falha, conferir artefatos e fechar FE-025/matriz/ordem em commit; depois FE-026.7 FE ainda sem fechamento, M2 integral ativa, sem M3.


## FE-025 — fechamento local em04/12/2026

Regressão final73/73 Firefox com saída0, processo78568 (`/tmp/vidaplena-fe025-clinical-regression.log`):18 casos FE-025+55 FE-021–024. Inclui as duas novas verificações de selo/PDF/anulação e buffer negado após revogação, além de regressão da lista/documento genéricos da prescrição e nova fila de pendência na agenda.12/12 HTTP/arquivos e lint141 com saída0.72/72 integrações P-74,31/31 Node,2/2 Vitest e lint354 versionados já concluídos; não declarar full backend global novo. Não resta processo de teste vivo deste lote.

4/4 aceites e2/2 DoD implementáveis de FE-025 verificados no escopo dev. Metadados de primeiro recebimento/requester/documento são fonte da UI, sem inferência por página incompleta; pendência vem do servidor e usa sua política/configuração. Template/assinatura/catálogo preservados e sem validade jurídica em dev; bibliotecas e estados seguem fundação existente.660 linhas do controller lidas/revisadas da primeira à última, como registrado; telas820/360px escuros conferidas. Sem tsc/build, alteração de fonte clínica/produção ou upload profissional; dados de testes fictícios e banco isolado.

Próxima FE-026. Restam6 FE M2 sem fechamento:026/027/028/029/040/041. FE-021 ainda liga urgência em FE-028 e mantém ensaio RNF-004/leitor de tela; FE-025 aguarda upload FE-040 e publicação FE-027 conforme suas dependências funcionais. M2 integral ativa, sem M3. Jurídico/validação clínica/catálogos reais/carga/hospedagem e restauração de produção não são declarados satisfeitos por este lote local.


## FE-026 — preparação P-75 em04/12/2026

HEAD089dce2 e worktree limpa antes da seleção. FE-026 lida integralmente; DRS RF-021, P-69, modelo compartilhado textual e RN-009/012 por seção. Fontes relidas integralmente antes da dependência: PrismaClinicalDocumentStore553 linhas (blocos1–200/201–400/401–fim), ManageCareLinks282 (1–200/201–fim), CareLink domínio60, router documental238, OpenAPI187 e testes text-documents508 (1–200/201–400/401–fim). ManageClinicalDocuments/porta lidos integralmente no lote anterior, com única adição P-74 conhecida; contexto de escrita/canonical não muda. P-75 definido antes de código para permitir seleção de encontro próprio concluído sem consultar evoluções/guardar UUIDs no browser.

Próximo: adicionar/testar consulta paginada de encontros elegíveis; filtrar no banco antes do LIMIT e reutilizar predicado de escrita sem acumular locks de várias consultas na leitura. Em seguida editor FE-026 de quatro tipos, corpo vazio/sem conteúdo clínico sugerido, período opcional, draft/preview/emissão/selo/PDF/anulação/cópia. Seis FE ainda sem fechamento; M2 integral ativa e sem M3. Container isolado vp-m2-fe025-test continua disponível; usar apenas TEST_DATABASE_URL *_test. Lint backend exclusivamente arquivos versionados, como incidente anterior; nunca caixa/env/DB do usuário ou tsc.


### P-75 verificada —04/12/2026

Consulta de encontros textuais elegíveis filtra paciente/autor/estados/vínculo original/tempo antes do LIMIT30. Cursor escopado, ordenação startedAt/id, retorno sem conteúdo/modelo/draft; serviço revalida o mesmo predicado de escrita por item e audita cada vínculo. Predicado extraído sem mudar as permissões de Rx/pedido/textuais; leitura não acumula locks de várias consultas. Contexto existente continua carregado somente após seleção explícita, e comandos guardam seus locks/transações originais.

12/12 específicas (9 BE-042+3 P-75), processo87272 saída0, `/tmp/vidaplena-fe026-encounters-specific.log`;75/75 regressão dos seis arquivos documentais, processo87878 saída0, `/tmp/vidaplena-fe026-documents-regression.log`.31/31 Node,2/2 Vitest, lint354 versionados, processos3125/81636 saída0, logs `/tmp/vidaplena-fe026-back-{node,vitest,tracked-lint}.log`. Testes cobrem andamento/conclusão, ausência de criação de documento, metadados allowlist, auditoria/MFA/admin/paciente/outro autor, compartilhamento/urgência/expiração, paginação/limite/cursor de outro ator/paciente. Sem migração, alteração de conteúdo/assinatura ou DB real. FE-02634 linhas originais lidas integralmente da primeira à última.

Próximo: frontend FE-026, seis FE ainda sem fechamento; M2 integral ativa. Nenhum processo de teste vivo deste lote. Não declarar novo full global backend; este lote75/75 é documental. Banco isolado vp-m2-fe025-test continua disponível, sem tocar bancos do usuário; lint backend por arquivos versionados.


### FE-026 — UI escrita; browser ainda não executado

HEAD8e4bb50 contém P-75 verificada; worktree agora tem somente UI FE-026 e generalização da lista/PDF para os quatro tipos textuais, ainda sem commit de frontend. Serviço text-documents.ts201 linhas usa Zod espelhando P-69/P-75, Temporal para período no fuso da clínica, corpo literal e modelo1, sem texto clínico sugerido. Parent text-documents-page683 linhas carrega autorização/catálogo/leitura/encounters, exige seleção explícita antes de context, mantém leitura sem permissão de escrita, oferece rascunho/cópia/anulação com substituta e navegação do header. Workspace435 linhas cuida de buffer autorizado de memória, draft/409/comparação, prévia de conteúdo, validação de período, confirmação/emissão e reconciliação de resposta perdida. Fields/summary compartilham labels e contexto, sem fabricar diagnóstico ou afastamento. Nenhum GET cria documento.

Lint146 passou antes do último ajuste de aria-describedby do erro do corpo (arquivo reformatado sem erro); nenhuma evidência de browser ainda. Próximo obrigatório: fixtures/testes text-documents com contratos reais, quatro tipos/contexto/modelo vazio, seleção explícita de encontro próprio corrente/concluído, corpo vazio só draft, período/fuso/fim inválido, guardar/retomar/conflito, preview/dev/simples/qualificada e503, PDF/anulação/cópia/substituta preservando original, pré/urgência/expiração/autoria, atualização de catálogo, buffer/navegação/revogação e tablet/mobile. Rodar regressão com FE-021–025 por tocar lista/PDF/header compartilhados;12 HTTP/arquivos e lint. Revisar o código gerado após testes; não declarar FE-026 concluída por lint.

Nenhum processo de teste vivo neste checkpoint:12 específicas,75 integrações documentais,31 Node e2 Vitest encerrados saída0 no lote P-75. Container vp-m2-fe025-test continua na porta localhost32768, banco base vidaplena_fe025_test; somente testes descartáveis _test. Não executar lint backend global (var/mailbox), tsc, build ou ler env/caixa/DB reais. Seis FE ainda sem fechamento (026/027/028/029/040/041), M2 integral ativa; próximas specs só após encerrar FE-026. Sem M3/push/deploy.


## FE-026 — fechamento local em04/12/2026

94/94 Firefox clínicos, processo34853 saída0, `/tmp/vidaplena-fe026-final-clinical.log`. Revisão identificou que a conferência de substituição ainda dependia do modelo atual: extraído helper de paginação elegível com escopo/ciclo/AbortSignal, usado na anulação e revisão do original. Criação da cópia continua exigindo contexto/modelo do destino. Após esse ajuste,21/21 próprias, processo95450 saída0, `/tmp/vidaplena-fe026-correction-final.log`; teste comprova substituição sem modelo e original imutável. Lint148 saída0 (`/tmp/vidaplena-fe026-closure-lint.log`);12/12 HTTP/arquivos já aprovados. Nova asserção backend de anulação com template indisponível:12/12 BE-042, processo82042 saída0, `/tmp/vidaplena-fe026-model-void-backend.log`. Produção backend permanece a do commit8e4bb50, somente teste acrescentado. Não declarar novo full global backend.

Workspace435 linhas lido da primeira à última em1–200/201–400/401–fim; controller757 e serviço220 foram revisados integralmente antes e nas alterações finais. Telas820/360px conferidas; buffer só após autorização nova, contexto do destino antes do editor.4/4 aceites e DoD local verificados; provider/modelos reais, validade jurídica e ensaios humanos não homologados. Sem tsc/build, dados reais, push/deploy. Restam5 FE M2:027/028/029/040/041, objetivo integral ativo, sem M3.


## FE-027 — fechamento local em04/12/2026

HEADca9801b antes da seleção. Spec original34 linhas, contratos publicação130/porta109/router88, DS70/mapa62 e docs oficiais use-client123 lidos integralmente; DRS RF022 e access-policy/projeção por seção. Implementado portal allowlist, paciente/dependente ativo, filtros tipo/especialidade/período em dias do fuso da clínica, blocos sem carregar tudo, estado dev/anulado/importado e rota por publicationId. Arquivos renovam detalhe/link e validam bytes/MIME/hash; negativa limpa dados/preview e retry funciona. Sem fonte clínica interna, publicação automática ou cache clínico persistente. Publicação explícita permanece API BE-043, UI desta spec é do paciente.

12/12 Firefox finais, processo84315 saída0 (`/tmp/vidaplena-fe027-closure-browser.log`). Rodada anterior de21 teve20 passes (inclui9/9 FE-014) e1 falha no link com role de botão; substituído por Link semântico e rodada final12 passou. Primeira rodada6/12 falhou por seletor de título duplicado no shell; não conta como aprovação. Regressão não é novo full clínico/global. Lint154 saída0 (`/tmp/vidaplena-fe027-closure-lint.log`). Screenshot360px escuro `/tmp/vidaplena-fe027-360.png` revisada: sem overflow, foco/labels/ações legíveis. Controllers418/232, serviço190 e testes413 linhas revisados integralmente em blocos sequenciais até o fim; última mudança foi Link e reset de retry, ambos revistos.

5/5 aceites e DoD local verificados. Testes de API dependência BE-043 continuam evidência separada (sem nova implementação backend neste lote). P-01, leitor de tela humano e homologação real permanecem antes de produção. Sem tsc/build, env/mailbox/DB reais, push/deploy. Restam4 FE M2:028/029/040/041. Próxima FE-028 precisa concretizar duração/encerramento próprios que o contrato BE-031 ainda não oferece; registrar divergência antes de código. Objetivo integral ativo, sem M3.

## FE-028 — dependência P-76 verificada (04/12/2026)

HEAD187acf7 antes da seleção. FE-02834 linhas integral, RF023/access-policy/parametrização por seção; ManageEmergencyAccess202, porta64 e store238 lidos da primeira à última; testes BE-031610 em blocos sequenciais1–200/201–400/401–600/601–fim. Divergência documentada em P-76/contrato/modelo antes de código: identificação exata mínima/prazo do servidor e encerramento próprio não existiam.

Acrescentada migração EmergencyAccessClosure append-only e relações, portas/adaptador/comandos/HTTP/OpenAPI. Contexto audita nome/ID sem prontuário; close só autor ativo/MFA, lock/único/tx/auditoria, grant/review originais preservados. Autorização clínica e SQL de pendência excluem closure; revisão posterior não reativa. Prisma generate executado com URL exclusivamente de teste, sem migração em banco do usuário.

14/14 específicas processo6640 saída0 (`/tmp/vidaplena-fe028-back-specific.log`),63/63 regressão de cinco arquivos emergency-access/clinical-records/clinical-documents/exam-orders/exam-results processo56901 saída0 (`/tmp/vidaplena-fe028-back-regression.log`). Inclui concorrência, perfis/MFA, prazo/rejeição, auditoria/rollback e imutabilidade. Lint354 versionados saída0 (`/tmp/vidaplena-fe028-back-lint.log`), sem var/mailbox. Não é full global backend. UI FE-028 escrita mas ainda não verificada;4 FE sem fechamento. Objetivo M2 integral ativo, sem M3/tsc/build/push/deploy.


### FE-028 — UI e regressão em andamento

Base P-76 no commit5cdfc3a. UI/serviço Zod/confirmador de encerramento e rota estática criados; identificação mínima/prazo do servidor, justificativa/revisão explícita, recibo/detalhe, aviso enfileirado, expiração e encerramento. Sem repetição automática quando resultado é desconhecido;201 seguido de falha de detalhe pode ser consultado sem outro POST. Encerramento reconcilia resposta perdida e limpa conteúdo em negativa, diferenciando closed/expired/revoked.

12/12 iniciais Firefox processo31048 saída0 (/tmp/vidaplena-fe028-browser.log), antes do13º caso de negativa durante encerramento. Header calcula prazo a partir de serverNow; fixtures clínicas ajustam expiração ao relógio2030 de seus contextos. Caso prova expiração com Date.now do cliente atrasado. Lint159 saída0 (/tmp/vidaplena-fe028-front-lint.log). Página412/serviço78/confirmador revistos integralmente, incluindo callbacks posteriores; screenshot360px /tmp/vidaplena-fe028-360.png revisada sem overflow.

Regressão viva processo82081, log /tmp/vidaplena-fe028-final-clinical.log,101 casos. Filtro exam-orders.spec.ts não corresponde ao arquivo real exams.spec.ts: rodada NÃO contém18 FE-025. Ao terminar, rodar esses18 separadamente com fonte final; não declarar119/119 numa rodada. Última observação26 casos sem falha. Não reiniciar por timeout: seguir handle/log. Depois atualizar spec/matriz/ordem e commit FE-028; só então FE-029. Quatro FE sem fechamento, objetivo M2 integral ativo, sem M3. Fontes BE-033 apenas lidas para preparar próxima: use case254/porta/contrato52/router104. Nenhum código FE-029 escrito.


## FE-028 — fechamento local em04/12/2026

101/101 Firefox processo82081 saída0 (/tmp/vidaplena-fe028-final-clinical.log), incluindo13 FE-028 e88 FE-021/022/023/024/026/027.18/18 FE-025 separadamente processo79155 saída0 (/tmp/vidaplena-fe028-exams-regression.log), mesma fonte final. Não é119/119 numa rodada nem full frontend global. Lint159 saída0 (/tmp/vidaplena-fe028-closure-lint.log). Base P-76 já aprovada63/63 integrações e14/14 específicas,lint354 versionados. Todos processos deste lote terminaram. Teste13 prova retirada de conteúdo na negativa ao reconciliar encerramento; demais cobrem justificativa, confirmação/foco, prazo17 da fixture parametrizada, enfileiramento, resposta perdida, status/close/retry, papel, IDOR/contexto e mobile. Configuração real usa chave emergency_access.duration_minutes, não17 fixo no código.

Página419, serviço78, confirmador96 e testes416 lidos da primeira à última (blocos sequenciais em arquivos grandes), incluindo alterações finais. Header usa serverNow; fixtures mantêm relógios coerentes sem alterar política. Screenshot360px revisada, sem overflow.4/4 aceites e DoD local verificados, integração de urgência FE-021 concluída. Revisão operacional P-08/ensaio RNF-004/leitor de tela humano/produção seguem explícitos. Sem tsc/build/env/caixa/DB reais/push/deploy. Restam3 FE M2:029/040/041; objetivo integral ativo. Próxima FE-029, fontes BE-033254/70/185/52/104 e testes465 lidos integralmente, DRS2.6/RF016/NF005 consultados por seção. Não há código FE-029 ainda.

## FE-029 — dependência P-77 verificada (04/12/2026)

HEAD995bdcf antes da seleção. FE-02934 linhas original lida integralmente; P-11 aprovada confirma entrada cega, então aceite antigo de bloqueio sem decisão foi atualizado para separação/política indisponível. DRS2.6/RF016/NF005 por seção; use case254/porta70/store185/contrato52/router104/OpenAPI80/testes465 BE-033 lidos da primeira à última, blocos sequenciais nos grandes. PatientRouter178 lido integralmente; reutiliza porta de identificação já existente, sem leitura clínica administrativa.

P-77 definido antes de código: identificação mínima exata por CPF só importador com auditoria, política de upload com maxBytes da chave file.attachment_max_mb e um arquivo por envio, e SHA-256 no detalhe clínico para transporte íntegro. Recibo permanece cego e sem fileId/hash/link. Nenhuma migração.10/10 específicas processo42485 saída0 (/tmp/vidaplena-fe029-back-specific.log);28/28 regressão imported-history/patient-registration/patient-invitations/clinical-records processo22772 saída0 (/tmp/vidaplena-fe029-back-regression.log). Caso BE-033 de urgência agora prova que close P-76 também impede reutilizar link/detalhe importado. Lint354 versionados saída0 (/tmp/vidaplena-fe029-back-lint.log). Invocação inicial via yarn exec não iniciou testes e não foi contabilizada; evidências TAP são da execução direta node --import tsx. Sem novo full backend global.

UI FE-029 escrita (entrada cega, leitura clínica/preview, conferência/adendo/buffer de aba e link da timeline), ainda sem fechamento.14 Firefox próprios em andamento processo76441, /tmp/vidaplena-fe029-browser.log; não reiniciar por observação/timeout. Lint166 saída0 após formatar teste no cwd frontend (/tmp/vidaplena-fe029-front-lint.log). Restam3 FE sem fechamento; próxima é FE-040 só após validar/commitar FE-029. M2 integral ativa, sem M3/tsc/build/dados reais/push/deploy.


## FE-029 — fechamento local em04/12/2026

Base P-77 no commitc7f78b7.42/42 Firefox FE-021/022/029 (16 próprios), processo52198 saída0 (/tmp/vidaplena-fe029-final-browser.log). Após revisão, troca de CPF/reidentificação agora limpa File e metadados para impedir envio do arquivo de outro contexto; acrescido17º caso.17/17 finais processo4481 saída0 (/tmp/vidaplena-fe029-closure-browser.log). Últimos ajustes apenas wrap dos metadados, área de toque do retorno e remoção de flag de fixture não usada; sem mudança de contrato. Lint166 saída0 (/tmp/vidaplena-fe029-closure-lint.log). Backend28/28 e10/10/lint354 já terminais, sem novo full global. Primeira rodada13/14 falhou pela expectativa de texto404 para resposta suspeita502; frontend já ocultava tudo, seletor corrigido e aprovação final comprova os dois caminhos.

Entrada325/detalhe435/visualizador145/serviço136 e testes662 linhas lidos integralmente em blocos sequenciais até o fim, com alterações finais revistas. Screenshot360px /tmp/vidaplena-fe029-360.png conferida: metadados, original, conferência, adendos, labels/foco sem overflow.4/4 aceites e DoD local: entrada cega/política bloqueada, natureza não assinada/origem/autoria, original/adendo preservados e negação de conteúdo fora de vínculo; consentimento do portal mantém evidência FE-027/BE-043 separada. Nenhuma conta/consentimento/assinatura retroativa/publicação automática. P-07/validação clínica/manual/produção continuam pendentes. Sem tsc/build/env/caixa/DB reais/push/deploy. Restam FE-040/041; objetivo integral M2 ativo, sem M3.

## FE-040 — dependência P-78 verificada (04/12/2026)

HEAD0c99356 antes da seleção; FE-04034 linhas original lida integralmente. RF020/P-68/Q-17/parâmetros/acesso por seção. ManageExamResults251/porta85/store249/contrato51/router84/OpenAPI58 e testes799 lidos integralmente (blocos sequenciais de200 nos grandes); access.ts e PatientRouter conhecidos da revisão anterior. P-78 definido antes de código para permitir seleção real sem IDs técnicos/copiar conteúdo clínico administrativo.

Contexto de upload por sujeito usa autorização P-68 e limite efetivo; candidato exato de paciente só recepção/MFA; lista de pedidos mínimos com paciente/status/não anulado/publicação ativa do portal antes do LIMIT. Filtro documentId permite vir de um pedido publicado sem varrer páginas; cursor no mesmo paciente/visibilidade/filtro. Recepção não recebe indicação/procedimentos/arquivo. Nenhuma migração nem alteração de POST/publicação; maxFiles1 descreve o multipart existente. Nome do arquivo e data de recebimento, sem inventar campos não aceitos pelo contrato.

41/41 regressão exam-results/exam-orders/patient-publications/patient-invitations processo97657 saída0 (/tmp/vidaplena-fe040-back-regression.log), incluindo17 BE-041/P-78. Primeira rodada16/17 teve somente expectativa403 em sessão sem MFA, que o middleware invalida com401; asserção ajustada à autorização vigente, sem afrouxar regra.31/31 Node e2/2 Vitest processos56301/94258 saída0, logs /tmp/vidaplena-fe040-back-{node,vitest}.log. Lint354 versionados saída0 após formato (/tmp/vidaplena-fe040-back-lint.log); não é full backend global.

UI FE-040 escrita mas ainda sem browser: portal/recepção, sujeito, contexto, pedido publicado/mínimo, arquivo/progresso/recibo, limpeza ao trocar contexto, sem preview/download. Helper de validação visual de extensão/tamanho extraído de FE-029; conteúdo real segue servidor. Restam FE-040/041 sem fechamento; M2 integral ativa, sem M3/tsc/build/env/caixa/DB reais/push/deploy.

### FE-040 — P-79 formatos efetivos verificados (04/12/2026)

Revisão de Q-17 identificou allowlist fixa; P-79 documentada antes do ajuste. FILE_RESULT_FORMATS agora é CSV MIME validado/normalizado/deduplicado por Zod, subconjunto não vazio PDF/JPEG/PNG; default mantido e exemplo de ambiente atualizado. ManageFiles revalida MIME detectado contra essa configuração antes de persistir e limpa provisório na recusa; contexto de upload consulta a mesma lista. Categoria attachment/recording não muda. Front mostra/aceita apenas a lista efetiva, com helper comum sem ler conteúdo no cliente.

18 casos BE-041/P-78/P-79 passaram no processo85872 (/tmp/vidaplena-fe040-formats-regression.log), mas execução combinada terminou com2 falhas de setup em files.test.ts: legado usa base de teste já migrada, enquanto fixtures M2 criam bancos filhos. Verificado container próprio vp-m2-fe025-test/008f0e5/porta32768; migrada SOMENTE base vidaplena_fe025_test, sem banco real.2/2 files.test.ts depois passaram processo12493 saída0 (/tmp/vidaplena-fe040-files-regression.log). Não declarar20/20 numa rodada.31/31 Node após P-79 processo18656 saída0 (/tmp/vidaplena-fe040-formats-node.log),lint354 versionados processo33205 saída0 (/tmp/vidaplena-fe040-formats-lint.log). Vitest2/2 anterior é evidência separada; novo full global só no fechamento M2. Environment original313/ManageFiles192 lidos integralmente; factory de DI inspecionada, sem alteração de wiring alheio.

UI inicial17/17 Firefox processo11820 saída0 (/tmp/vidaplena-fe040-browser.log). Nova regressão65 casos FE-040/025/027/029 está viva processo16617 (/tmp/vidaplena-fe040-final-browser.log):18 próprios incluindo subconjunto de formatos,18 exames,12 portal,17 importados. Última observação55 sem falha; continuar mesmo handle/log. Lint174 saída0 antes dos últimos refinamentos visuais. Objetivo integral M2 ativo; FE-040/041 ainda sem fechamento, sem M3/tsc/build/env/caixa/DB reais/push/deploy.


## FE-040 — fechamento local em04/12/2026

Bases ab2744e (seleção/contexto P-78) e4469dcc (formatos P-79).65/65 Firefox processo16617 saída0 (/tmp/vidaplena-fe040-final-browser.log):18 FE-040/18 FE-025/12 FE-027/17 FE-029, cobrindo helper de validação compartilhado, portal e resultados.1/1 mobile ampliado processo60442 saída0 (/tmp/vidaplena-fe040-mobile-final.log), com documento publicado e rota de envio em360px sem overflow; screenshots /tmp/vidaplena-fe040-{portal-360,360}.png revisadas. Acrescido caso de progresso com resposta deliberadamente pendente, sem timers arbitrários;19/19 próprias finais processo30507 saída0 (/tmp/vidaplena-fe040-closure-browser.log). Lint174 saída0 (/tmp/vidaplena-fe040-closure-lint.log). Nenhuma fonte de produção mudou após a regressão65, somente teste mobile/progresso foi fortalecido.

Componentes422/236/77 e serviço116 linhas lidos integralmente em blocos sequenciais até o fim; helper e integrações do portal revisados.4/4 aceites e DoD local verificados: formatos/limite efetivos e detecção real no servidor, pedido/aviso de solicitante (externo sem destinatário inventado), recibo cego, revogação/IDOR/contexto limpo. Troca de pessoa/origem/pedido/página elimina File anterior. Conteúdo não é lido no cliente para validação cega; nome selecionado/data do servidor seguem contrato P-68. Sem preview/download administrativo, publicação automática, tsc/build/env/caixa/DB reais/push/deploy. P-01/P-09/scanner real/validação humana continuam pendentes.

Histórico de verificações backend:41/41 P-78,31/31 Node/2 Vitest antes P-79; após P-79,18 casos BE-041 aprovados em rodada combinada com2 falhas de setup legado, corrigidas migrando SOMENTE base própria *_test;2/2 arquivos e31/31 Node/lint354 depois. Não chamar essa rodada de20/20 integral. Resta FE-041; objetivo M2 integral ativo. Após FE-041, auditar25 specs e rodar verificações finais pertinentes, sem iniciar M3.


## FE-041 — fechamento local em04/12/2026

HEADcb0f58e antes da seleção. Spec34 linhas original lida integralmente; BE-038151/contrato178 lidos integralmente, RN-009/NF017/P-02/P-64 por seção, fonte compartilhada frontend302 integral antes do export de schema. Página271/editor310/serviço81 e testes488 lidos da primeira à última, em blocos sequenciais de200 nos grandes. Nenhum contrato/backend novo: API existente oferece histórico com changedBy{id,name}, CAS e provider. UI admin, seis tipos efetivos (inclusive inativos), nível/versão/modelo/origem/ator/data e histórico, motivo obrigatório e confirmação. Preserva active/templateVersion ao mudar só o nível;409 exige adotar nova base para revisão explícita. Resposta perdida consulta histórico e não repete PUT automaticamente; desconhecido bloqueia até conferir;401/403/404 removem dados. Sem emissão/ICP/modelos novos.

14/14 Firefox finais, /tmp/vidaplena-fe041-browser.log, processo encerrado com Done/14passed; nenhum processo Playwright vivo na inspeção. Lint179 aprovado /tmp/vidaplena-fe041-closure-lint.log, após corrigir apenas formatação do teste (lint anterior tinha1 erro de formato). Screenshots820/360px /tmp/vidaplena-fe041-{820,360}.png revisadas, cartões/modal sem overflow e foco/Escape testados.4/4 aceites e DoD local verificados; validade jurídica e leitor de tela humano não homologados.

25/25 specs M2 agora têm implementação local (14BE+11FE). Próximo: auditoria de todos os aceites/DoD/dependências/cobertura e regressões globais atuais; não declarar marco completo antes disso. Container próprio vp-m2-fe025-test/008f0e5/localhost32768 confirmado em execução; só bases fictícias *_test. Novo banco-base próprio será criado/migrado para regressão completa (legado files usa base diretamente). Não rodar lint backend global/caixa, tsc/build, nem ler env/caixa/DB reais. Sem M3/push/deploy.


## Auditoria final M2 — em execução (04/12/2026)

FE-041 no commit1455879; código final estável desde esse commit.25 specs relidas integralmente (linhas por arquivo em14-m2-completion-audit.md),146 aceites/DoD revisados;96 IDs únicos/DAG acíclico/ordem topológica correta,85 IDs do inventário na matriz e26 IDs nas specs M2. Auditoria persistida em14-m2-completion-audit.md, ainda sem aprovação antecipada das suítes completas. Três checkboxes antigos de integração serão alinhados após testes; portões BE-039 catálogo real, FE-021 treinamento e FE-023 leitor de tela continuam abertos.

Container próprio008f0e5/vp-m2-fe025-test/32768 conferido antes de criar e migrar nova base vidaplena_m2_final_test (somente fictícia). Migrations processo80187 saída0; Node31/31 processo18107 saída0; Vitest2/2 processo99699 saída0; frontend API12/12/fuso3/3/nonce3/3 saída0; lint backend354 versionados saída0. Restore clínico/publicações1/1 processo10552 saída0 (/tmp/vidaplena-m2-final-restore.log). Sem tsc/build/env/caixa/DB reais.

Suítes ainda vivas: frontend completo304 casos processo18641 (/tmp/vidaplena-m2-final-browser.log); backend integração completa44 arquivos processo64641 (/tmp/vidaplena-m2-final-integration.log). Última observação89 Firefox e mais106 integrações sem falha. Continuar mesmos handles/logs, não reiniciar por timeout. Ao terminar, examinar resultados/qualquer falha, alinhar status/matriz/aceites e commitar auditoria. Objetivo M2 integral ativo, sem M3/push/deploy.


**Regressão backend final encerrada:** processo64641 saída0,335/335 integrações completas M0/M1/M2,0 falhas/ignoradas/canceladas (/tmp/vidaplena-m2-final-integration.log). Restore1/1 e demais verificações acima também terminais. Frontend completo permanece no mesmo processo18641,251/304 aprovados na última observação, sem falha; não reiniciar. Fontes de produção finais são as do commit1455879; worktree contém somente documentação de auditoria/status/checkboxes. Falta terminal do browser e commit do fechamento.


**Regressão Firefox global encerrada:** processo18641 saída1,303/304 aprovados e1 falha de strict mode no seletor getByText de sucesso da correção FE-026. Houve dois elementos durante fechamento do diálogo (aviso da página e aviso do modal); o snapshot e o estado da fixture mostram comando concluído. Minha atualização de progresso baseada apenas no tail deixou essa falha passar; corrigido publicamente e agora contagem inspeciona falhas globais. Não é304/304 aprovado.

Teste FE-026 agora aguarda ausência do diálogo e alerta do main, mantendo vínculo da substituta e payload original. Nenhuma fonte de produção alterada. Suite FE-02621 casos em processo6986, /tmp/vidaplena-m2-final-text-documents.log; último13 sem falha. Teste atual696 linhas relido integralmente nos blocos1–200/201–400/401–600/601–fim. Lint179 após correção aprovado /tmp/vidaplena-m2-final-front-lint.log. Backend335/335 e restore1/1 seguem finais. Container próprio vp-m2-fe025-test parado após testes; nenhum banco de usuário tocado. Ainda falta encerrar teste dirigido e consolidar/commitar auditoria; objetivo M2 ativo, sem M3.


## M2 — conclusão local em04/12/2026

25/25 specs implementadas (14BE+11FE),26 IDs rastreados e146 itens de aceite/DoD revisados.143 encerrados localmente;3 externos/humanos permanecem abertos: aprovação de catálogo/assinatura real BE-039, treinamento90%/1h FE-021 e leitor de tela FE-023.96 arquivos mantêm template1–8/IDs únicos/dependências existentes/acíclicas/topologicamente ordenadas;85 IDs do inventário na matriz, sem perda de cobertura. Status atuais alinhados; cronologia anterior preservada. Auditoria detalhada e commits por entrega em14-m2-completion-audit.md.

Resultados finais:335/335 integrações completas M0/M1/M2 (64641 saída0),31/31 Node,2/2 Vitest,restore1/1 (10552 saída0),HTTP12/12,fuso3/3,nonce3/3 e lint backend354 versionados/frontend179 aprovados. Logs /tmp/vidaplena-m2-final-*.log. Browser global303/304 (18641 saída1) expôs somente seletor ambíguo de sucesso FE-026 durante saída do diálogo; primeira correção aprovada21/21 (6986 saída0). Mesmo seletor no segundo caso alinhado, ambos os casos finais2/2 (80457 saída0), lint179 após alteração. Nenhum código de produção mudou desde1455879; não somar lotes sobrepostos nem declarar novo full304/304. Teste final697 linhas: original696 lido em blocos sequenciais até o fim; última alteração de seletor revisada.

Todos os processos de verificação encerrados. Container próprio vp-m2-fe025-test parado após backend/restore; nenhum banco do usuário modificado. Worktree só contém correção de teste e documentação de fechamento, para commit final. Sem tsc/build, consulta manual a env/caixa/dados reais, push/deploy ou M3. Portões P-01/P-02/P-06/P-07/P-08/P-09/P-13/P-14, clínicos e humanos preservados; conclusão é do escopo implementável de desenvolvimento, não homologação produtiva.


**Commits finais:**1455879 entrega FE-041;6de5333 corrige exclusivamente teste/nota FE-026. Auditoria final registra335 integrações,303/304 browser inicial e revisões21/21+2/2 sem somar. Fontes de produção inalteradas depois de1455879. Documentação/matriz/ordem preparadas para commit de fechamento; nenhuma pendência de implementação M2, apenas os portões externos/humanos já listados.
