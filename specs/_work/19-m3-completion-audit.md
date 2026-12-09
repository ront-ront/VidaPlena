# Auditoria de conclusão local da M3 — 09/12/2026

## Resultado e limites

11/11 specs implementadas/verificadas localmente: seis BE e cinco FE. Nenhuma spec M3 ficou sem código no escopo V1 aprovado. M4 não foi iniciada. A entrega cobre consentimento, preparo, vídeo P2P, prontuário na sala, arquivos e gravação auxiliar revogável; não equivale a homologação clínica/jurídica ou operação em produção.

A matriz principal mantém a distinção entre documentação e implementação. O estado efetivo está em [02-traceability-matrix.md](../02-traceability-matrix.md#cobertura-implementada-m3--fechamento-local09122026). Histórico de decisões, leituras, correções e rodadas anteriores em [18-m3-implementation-progress.md](18-m3-implementation-progress.md).

## Cobertura dos critérios de cada spec

A numeração abaixo segue os checkboxes de “Critérios de aceite” de cada arquivo; a última coluna inclui a Definition of Done. Foram conferidos68/68 itens locais (aceite+DoD), preservando as ressalvas explícitas de produção.

| Spec | Verificação dos critérios na ordem do arquivo | Evidência e DoD |
| --- | --- | --- |
| BE-044 | 1.presencial negado;2.representação inválida negada;3.recusa/termo antigo bloqueiam abertura;4.autor/versão/data;5.revogação encerra sala. | `teleconsult-consent.test.ts`, `video-sessions.test.ts`; migration/contrato/auditoria e lint. |
| BE-045 | 1.sem consentimento403;2.ticket de outro ator/sala/replay negado;3.ICE só ao par;4.fim/revogação recusam sinais;5.binário/mídia não passam no WS;6.probe pré-reserva sintético por ator autorizado, sem criar consulta/sala. | `video-sessions.test.ts`, `video-device-check.test.ts`; portas/composição/migrations, limites e logs sem SDP/ICE. RNF-014 parcial. |
| BE-046 | 1.extensão falsa422;2.tamanho/quantidade422;3.IDOR negado;4.incorporação com origem/vínculo/auditoria;5.link expirado negado. | `session-files.test.ts`; FileStorage cifrado, incorporação imutável/idempotente, timeline/guard clínico; schema/contrato/lint. |
| BE-047 | 1.aceite remoto não autoriza gravação;2.GuardianLink inválido403;3.termo antigo409;4.recusa mantém vídeo. | `recording-consent.test.ts`, `recordings.test.ts`; eventos append-only e migração, nenhuma mídia recebida pelo endpoint de consentimento. |
| BE-053 | 1.sem grant403/sem objeto;2.limites de tamanho/duração422;3.WebM falso422;4.apenas autor consulta/baixa;5.retenção por parâmetro/download auditado. | `recordings.test.ts`, `webm-recording-inspector.test.ts`; hash/timecodes/MIME, arquivo nativo multicluster, cifragem/compensação e portas. Sem decode/transcode/ClinicalEvolution. |
| BE-054 | 1.bloqueio/links imediatos;2.corrida de upload não deixa conteúdo acessível;3.job repetido seguro;4.backup restaurado não ressuscita conteúdo;5.evolução assinada preservada. | `recording-deletion.test.ts`, `recording-control.test.ts`; supressão externa primária/réplica, grants antigos, derivados, retry/lease/rotação. Expurgo dev/test apenas; auditoria só metadados. |
| FE-030 | 1.recusa oferece presencial;2.representação403;3.permissão negada com instrução;4.nova entrada repete teste;5.banda insuficiente bloqueia. | `teleconsultation-preparation.spec.ts`, integração real BE-044/045; pré-teste reutilizado antes da reserva, cleanup/TTL e estimativa explícita; lint. |
| FE-031 | 1.espera isolada;2.reconexão limitada/ticket novo;3.ticket encerrado negado;4.mobile/teclado;5.revogação para mídia. | `video-patient.spec.ts`, backend WS real; RTC nativo e controles, cleanup, `video-wire-transport.spec.ts`; qualidade BE-052 e produtos RNF-023 pendentes. |
| FE-032 | 1.outra consulta negada;2.vínculo expirado nega prontuário;3.negativa limpa dado anterior;4.baixa banda prioriza áudio;5.alternar painéis preserva chamada. | `video-professional.spec.ts`, BE-045/030/032; reutiliza editor FE-022, sem duplicação; lint. RNF-011/023 não recebem conformidade produtiva. |
| FE-033 | 1.metadados visíveis ao par;2.falso rejeitado/sem item;3.terceiro sem download;4.link novo/expiração/auditoria. | `video-files.spec.ts`, `session-files.test.ts`; policy da API, upload/lista/download/incorporação, autorização corrente, cleanup; lint. |
| FE-034 | 1.sem aceite não captura;2.recusa/revogação descarta captura/buffer;3.upload revogado rejeitado/inacessível;4.só autor consulta;5.evolução assinada permanece. | `video-recording.spec.ts`, fila unitária, `recording-control/recordings/recording-deletion.test.ts`; captura real WebM Chromium/Firefox, limites, permissões, lease, retry sem duplicar, offline/reload, mobile/teclado, erros; lint. WPE sem MediaRecorder usa fallback. |

Testes backend citados sem caminho completo ficam em `apps/backend/tests/integration/`, exceto inspector em `apps/backend/tests/`. E2E ficam em `apps/frontend/tests/e2e/`; fila em `apps/frontend/src/lib/recording/revocation-queue.test.ts`.

## Requisitos e telas

Quinze IDs aparecem nas specs M3 e têm entrega vinculada: RF-024/025/026/027; RN-007/010/011/012; RNF-008/011/014/018/019/023/025. A tabela de fechamento da matriz descreve cada cobertura e limitação; nenhum ID M3 órfão. RNF-011 aguarda qualidade quantitativa BE-052; RNF-014 continua parcial/P-04; RNF-023 aguarda matriz de produtos/dispositivos reais. Isso não é falta de spec ou autorização para antecipar M4.

| Tela/fluxo M3 | Specs e implementação |
| --- | --- |
| `/teleconsultas/[id]/preparo` e teste na confirmação online | FE-030; termo, pré-teste de dispositivos/rede, recusa/fallback e handoff efêmero. |
| `/teleconsultas/[id]/sala`, paciente/responsável | FE-031; espera, RTC nativo, controles, reconexão e encerramento. |
| Mesma sala, profissional | FE-032; papel por consulta, grant clínico e prontuário/editor existentes, alternância de painéis sem perder mídia. |
| Arquivos da sala/detalhe clínico incorporado | FE-033; compartilhamento/consulta e incorporação explícita com origem, sem publicar automaticamente. |
| Consentimento e controles de gravação nas duas salas | FE-034; termo separado, aviso persistente, parar/enviar/listar/baixar pelo autor, revogar/retry. |

As duas telas explicitamente desenhadas nos documentos de front continuam cobertas: Agenda FE-015/016/018; Prontuário FE-021/022/023, reutilizado na FE-032. Layouts da teleconsulta são propostas Q-14; não são atribuídos falsamente a um protótipo original.

## Resultados finais observados

| Verificação | Resultado e limite |
| --- | --- |
| Integração de todos os módulos M3 (oito arquivos) | 71/71, exit0. HTTP/PostgreSQL/WebSocket reais isolados; banco temporário `_test`, nenhum banco de usuário. |
| Node backend | 45/45, exit0; inclui inspector nativo/backup/órfãos/ambiente. |
| Cliente HTTP + fila de revogação | 23/23, exit0; fila incorporada ao comando padrão `test:api`. |
| Regressão frontend M3 | 174 casos descobertos:164 aprovados,1 falha no probe simulado64KiB sob carga,9 skips explícitos de captura WebKit sem MediaRecorder. |
| Repetição/casos finais | 9/9, exit0: o caso de identidade/escopo nos três engines com probe1MiB (default real) e dois cenários novos×3 (termo360px/teclado e recuperação após403/503). Nenhuma regra de banda da aplicação foi alterada. |
| Cobertura frontend distinta na fonte final | 180 casos listados;171 aprovados em rodadas separadas,9 de captura não executados no WPE. Não alegar rodada única180/180. Quinze cenários FE-034:36 aprovações+9 skips de engine. |
| Lint | Backend410 arquivos (somente src/tests/prisma); frontend255. Sem tsc/build. |
| Revisão visual | Imagem360px do termo/controles inspecionada; sem overflow, checkbox por Space e botão por Tab/Enter. Não substitui leitor de tela/homologação com pessoas. |
| Verificação documental | 100 specs únicas,85/85 IDs do inventário presentes na matriz, dependências existentes/sem ciclo, oito seções e metadados;68/68 checkboxes locais M3. |

API/sinalização dos E2E são simuladas; RTCPeerConnection/MediaRecorder e os bytes são nativos, com canvas/áudio sintéticos. O WebM gerado foi aceito pelo inspector real; um fixture nativo versionado passou também multipart real, cifragem e download autorizado no backend. Esses ensaios complementares não são uma chamada completa contra produção, nem uso de câmera/microfone de paciente real.

Logs desta execução em `/tmp/vidaplena-fe034-{m3-integration-final,back-node-final,back-lint-final,front-api-final,front-lint-closure,video-regression-final,final-cases}.log`; resumo persistido aqui porque `/tmp` é transitório. Imagem `/tmp/vidaplena-fe034-patient-mobile.png`. Erro e correção do probe documentados no ledger, sem ocultar o resultado inicial.

## Comandos para repetir

Node22.22.0. No diretório `apps/frontend`:

```bash
yarn test:api
yarn lint
yarn test:e2e:video --workers=2
yarn test:e2e:video --workers=2 --grep 'termo em360px|falha de consulta remove|identidade/escopo de sinal'
```

No diretório `apps/backend`, usando TEST_DATABASE_URL de PostgreSQL17 exclusivamente descartável com nome `_test` e ferramentas do projeto:

```bash
yarn test
yarn lint src tests prisma
node --import tsx --test --test-concurrency=1 \
  tests/integration/teleconsult-consent.test.ts \
  tests/integration/video-sessions.test.ts \
  tests/integration/video-device-check.test.ts \
  tests/integration/session-files.test.ts \
  tests/integration/recording-consent.test.ts \
  tests/integration/recordings.test.ts \
  tests/integration/recording-deletion.test.ts \
  tests/integration/recording-control.test.ts
```

Os fixtures M3 criam/removem bases aleatórias isoladas e aplicam migrations. A base de controle usada nesta rodada não tem migrations dos testes M0 legados; não executar essas suítes contra ela sem preparação explícita. O container próprio desta rodada é `vidaplena-m3-test-20261209`, sem relação com o PostgreSQL do usuário. Browsers Playwright e dependências de sistema precisam existir; o WPE local foi habilitado com libs extraídas em `/tmp`, sem instalar/alterar o sistema do usuário.

## Documentos lidos e integridade

Antes das atualizações finais, todas as11 specs M3 foram relidas da primeira à última linha: BE-04442;BE-04545;BE-04641;BE-04742;BE-05347;BE-05439;FE-03037;FE-03139;FE-03239;FE-03338;FE-03437. Constituição48, overview47, ordem238 e matriz405 também consultados integralmente na sessão; arquivos maiores em blocos, com retomadas dos trechos truncados. Fontes front:AGENTS76,design-system78,screens-map84, da primeira à última. Essas são contagens anteriores aos apêndices deste fechamento, não estimativas da versão final.

Revisão integral final de BrowserRecorder308 (1–200/201–308), RoomRecording748 (1–200/201–400/401–600/601–748), RecordingPanel470 (1–200/201–400/401–470), fila193, normalize22, recovery41, helper recording272 e testes581 originais (1–200/201–400/401–581); adições finais revisadas no diff. Runbook vídeo54 linhas lidas por inteiro. Outras fontes/dependências lidas antes das respectivas mudanças constam no ledger.

## Pendências externas preservadas

- P-03: termo/prazos de retenção/expurgo/backup e validação jurídica/técnica antes de produção;7/30dias autorizados somente em dev/testes.
- P-04/RNF-014: DTLS-SRTP não demonstra E2E pleno na interpretação aprovada; SFU/Insertable Streams e política de chaves são evolução futura.
- RNF-011/023 e BE-052/M4: qualidade/capacidade, produtos/versões reais, hardware, NAT/redes e infraestrutura-alvo. WPE sem MediaRecorder não foi tratado como suporte nativo.
- P-07/P-09/P-82: operação de backup/restore/localidade, scanner produtivo, limites definitivos, retenção de arquivo não incorporado e eventual acesso do paciente à gravação.
- Revisão humana de acessibilidade/usabilidade e governança clínica/jurídica dos módulos anteriores permanecem nos documentos próprios.

Não há requisito M3 abandonado sem justificativa; as limitações acima continuam rastreadas. Sem transcrição/resumo, integração de vídeo externa, publicação de gravação ao paciente, push ou deploy. Demonstração local e publicação dos termos: [runbook de vídeo](../../apps/backend/ops/video/README.md).

Limpeza final: container PostgreSQL próprio `vidaplena-m3-test-20261209` removido após os ensaios; servidores temporários3400/3434 encerrados. Bancos/containers do usuário preservados.
