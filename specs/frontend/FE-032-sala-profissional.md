# FE-032 - Sala de vídeo e prontuário do profissional

- **Software:** front
- **Milestone:** M3 Teleconsulta
- **Status:** implementada/verificada localmente; qualidade e produtos/versões RNF-023 aguardam homologação
- **Depende de:** FE-021, FE-022, FE-030, FE-031, BE-045
- **Requisitos cobertos:** RF-025, RN-007, RNF-011, RNF-023

## 1. Objetivo
Permitir ao profissional conduzir vídeo e acessar prontuário do paciente vinculado na mesma jornada.

## 2. Escopo
- Inclui sala, painel clínico autorizado e controles de chamada. NÃO inclui arquivo/gravação (FE-033/034) nem nova evolução fora FE-022.

## 3. Contexto necessário
Ler DRS §3.4.2, RN-007, Design System §§18/32, shared/access-policy.md, shared/api-contracts.md#m3 e frontend/design-system.md.

## 4. Detalhamento
Layout proposto Q-14: vídeo com self-view/controle lateral e painel FE-021 com identificação, alertas e timeline; em tablet painéis alternam sem perder chamada. Entrada exige profissional da consulta e vínculo clínico ativo; a API revalida leitura do prontuário, grava auditoria com linkId. Sinalização segue VideoSessionProvider; nunca registrar SDP/ICE em UI de auditoria. Estados de paciente aguardando, conexão instável, áudio prioritário, painel negado, expiração e encerramento. Qualidade RNF-011 é alvo mensurado BE-052.

## 5. Critérios de aceite
- [x] Dado profissional de outra consulta, quando entrar, então 403 e nenhuma mídia clínica.
- [x] Dado vínculo expirado mas sessão ativa, quando abrir prontuário, então API nega leitura.
- [x] Dado painel clínico negado, quando chamada continuar, então dado anterior não permanece.
- [x] Dada perda de banda, quando adaptar, então áudio é priorizado e estado aparece.
- [x] Dado dispositivo móvel/tablet, quando alternar painéis, então chamada permanece.

Complemento P-104: pré-teste RNF-025 não determina adaptação durante a chamada. Usar video.audio_pause_kbps/video.audio_resume_kbps com histerese e video.audio_retry_seconds para tentar recuperar vídeo, respeitando câmera manual e preservando microfone. Sem estatística válida, manter estado. Configuração Zod e cenários de estimativa RNF-011, queda/retorno/tentativa e câmera manual; qualidade real permanece BE-052.

## 6. Testes esperados
Isolamento de sessão/vínculo, estados, adaptação, responsividade e navegadores RNF-023; lint.

## 7. Definition of Done
- [x] Sem duplicar editor FE-022; testes/lint passam, sem tsc.

## 8. Suposições e pontos em aberto
Campos entre especialidades P-06; conectividade P-10.

Verificação local em06/12/2026:8/8 Firefox iniciais, depois regressão M3 com97/99 casos (33 por engine), seguida por9/9 entradas/aceite com rotas preparadas,9/9 repetições de cleanup com tracks nativas e3/3 negativas clínicas durante RTC conectado. Os dois casos da rodada global foram exercitados novamente; não alegar rodada única99/99. Inclui papel por consulta em conta multiperfil, negação antes da mídia, painel removido em404, editor FE-022/rascunho preservado ao alternar820px e áudio mantido sob baixa banda sem religar câmera manual.14/14 probes/WS backend com contexto autorizado,13/13 HTTP/probe e lint235 frontend/408 fontes backend aprovados. Screenshot820px inspecionado.

API/sinalização UI são simuladas; peer RTC e tracks são nativos/sintéticos. Auditoria/vínculo/terceiros são exercitados separadamente na API real isolada e dependências M2. RNF-011 ainda exige medição BE-052; RNF-023 exige produtos/versões reais. A estimativa getStats é opcional, sem afirmar SLA/compatibilidade de produção. P-88 e ledger registram decisão e limites.

**P-104 verificado10/12/2026:** limiares distintos do pré-teste, histerese e tentativa periódica; câmera manual/mic preservados.10 Firefox+10 Chromium+10 WebKit aprovados em rodadas,24/24 cliente e lint275. Falhas iniciais de launch WebKit e restauração de dependências temporárias constam em _work/25-video-adaptation-verification.json. Estimativa instrumentada não comprova banda física; BE-052 retomará medição do cliente corrigido.
