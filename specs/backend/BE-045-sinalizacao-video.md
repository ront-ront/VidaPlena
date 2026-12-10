# BE-045 - Sessão, autorização e sinalização WebSocket

- **Software:** back
- **Milestone:** M3 Teleconsulta
- **Status:** implementada e verificada localmente
- **Depende de:** BE-044, BE-030, BE-006
- **Requisitos cobertos:** RF-025, RN-010, RNF-011, RNF-014

## 1. Objetivo
Criar sessão 1:1 online com sinalização WebSocket protegida atrás de VideoSessionProvider, sem processar mídia.

## 2. Escopo
- Inclui autorização, ticket curto, participantes, sinalização, estados, expiração e probe sintético de dispositivos/rede na confirmação e entrada (P-86). NÃO inclui gravação, transcrição, SFU ou mídia no backend.

## 3. Contexto necessário
Ler DRS §3.4.2/§4.3.3/§4.4.3, Q-12, shared/api-contracts.md#m3 (sessions/WebSocket), shared/data-model.md#m3, backend/architecture.md e P-10.

## 4. Detalhamento
VideoSessionProvider isola adaptador P2P; POST sessions valida consulta online, consentimento, vínculo/GuardianLink, pré-teste e cria uma sessão ativa. Ticket de WebSocket de uso único tem escopo por sessão/participante. join/offer/answer/ICE/leave usam seq e validação de tamanho/taxa; sinalizador não armazena SDP/ICE nem passa mídia. Encerramento/revogação fecha conexões. Estado de desconexão e reconexão respeita RNF-008; áudio prioritário e 720p/30fps são metas do cliente/BE-052, nunca garantia por criar socket. Logs sem SDP/ICE; auditam participantes e eventos de ciclo.

## 5. Critérios de aceite
- [x] Dada consulta sem consentimento, quando criar sessão, então 403.
- [x] Dado ticket de outro usuário/sessão ou reutilizado, quando conectar, então conexão é recusada.
- [x] Dado candidato ICE válido, quando sinalizar, então somente o outro participante da mesma sessão recebe.
- [x] Dada revogação/encerramento, quando enviar evento, então é recusado.
- [x] Dado WebSocket ativo, quando observar tráfego servidor, então não há fluxo de mídia.

- [x] Dado pré-teste antes da reserva, quando paciente/profissional autenticado mede rede, então usa bytes sintéticos/limites iguais, sem criar agendamento/sala/arquivo; outros perfis são negados.

## 6. Testes esperados
Integração WebSocket com isolamento, replay/ticket, limites, desconexão/reconexão, auditoria sem payload e lint.

Complemento P-102: sinalização não terminal de consultas distintas deve progredir concorrentemente; mensagens da mesma consulta permanecem serializadas, e revogação/alterações de autorização continuam excluindo sinais até commit. Leave/encerramento, gravação e arquivos mantêm caminho exclusivo. Revalidar emissor e destinatário a cada mensagem; limites existentes não mudam. Comprovar com barreiras/locks reais no PostgreSQL e regressão WS antes de medir novamente BE-052.

## 7. Definition of Done
- [x] Migração e portas/adaptadores nas camadas corretas; testes/lint passam, sem tsc; RNF-014 permanece parcial.

## 8. Suposições e pontos em aberto
P-10 aprovada: coturn próprio, credenciais temporárias e pré-teste autenticado pela API. E2E pleno permanece P-04; qualidade720p/áudio e conectividade entre redes reais dependem cliente/BE-052.

## Evidência local — 06/12/2026

10/10 integrações próprias com HTTP e WebSocket reais na fonte final;24/24 no lote anterior com BE-044/publicação.35/35 Node, lint367 e diff--check aprovados. Banco descartável `_test`, duas salas concorrentes, ticket/Origin/cookie/replay/expiração, pré-teste/banda, limites/binário/identidade/seq, consentimento atual, perda de vínculo/login/dados, cancelamento pela API, reconexão e shutdown exercitados. Controle e SDP/ICE somente JSON; binário recusado, payloads ausentes na auditoria e no schema. Não há captura/processamento de mídia neste backend.

Compose dev validado sem .env real; STUN e relay TURN autenticado com HMAC temporário exercitados em container próprio,6/6 mensagens e exit0. Imagem oficial fixada por digest; runbook `apps/backend/ops/video/README.md`. Esse smoke não substitui ensaio com browsers/NAT/redes reais. Modelo/contrato P-81 e `video.*` definidos em shared. Sem staging/commit/banco real; ledger `_work/18-m3-implementation-progress.md`.

**Complemento P-86 verificado (06/12/2026):** GET device-check e GET/POST network-probe sem appointmentId permitem medição na confirmação FE-013/030. Sessão/papel/MFA, feature flag, tamanho real/bytes nulos, cache/compressão, método e rate limit por ator preservados. Nenhum acesso de consulta é concedido.14/14 próprias/probes/WS na fonte final,lint409/diff--check. Handler compartilhado é montado em duas rotas de string para manter identificação normalizada nos logs, sem parâmetros pessoais.

**P-102 verificado10/12/2026:** sinalização não terminal compartilha barreira de consentimento, mantendo lock exclusivo do agendamento e revalidação dos dois participantes. Ciclo/leave/gravação/arquivos permanecem exclusivos.75/75 integrações finais (quatro novas barreiras),56/56 Node,lint486. Ajustes do harness preservam campos bigint e encerram recursos uma vez; sem mudança HTTP/WS/schema/limites. Capacidade será reavaliada na BE-052; não considerada aprovada por estes testes. Ver _work/23-video-concurrency-verification.json.
