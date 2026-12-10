# BE-052 - Ensaios de qualidade/capacidade da teleconsulta

- **Software:** back
- **Milestone:** M4 Gestão
- **Status:** scripts/roteiro implementados e verificados localmente; metas de capacidade/qualidade parciais e pendentes P-07/P-95
- **Depende de:** BE-045, BE-054
- **Requisitos cobertos:** RNF-010, RNF-011, RNF-014

## 1. Objetivo
Definir ensaios de sinalização, qualidade de mídia e capacidade de sessões P2P simultâneas com relatório de limites reais.

## 2. Escopo
- Inclui scripts/roteiro de navegador, sinalizador/TURN, perda de rede e métricas; NÃO inclui afirmar E2E pleno ou criar provedor gerenciado.

## 3. Contexto necessário
Ler DRS §4.3.2–3/§4.4.3, Q-12/Q-22, shared/performance-scenario.md, shared/parameters.md (perf.video_concurrent_sessions_min), shared/api-contracts.md#m3 e P-04/P-10.

## 4. Detalhamento
Roteiro reprodutível cria pares fictícios autorizados até perf.video_concurrent_sessions_min, mede sinalização, vídeo 720p/30 fps com banda RNF-011, latência fim a fim <300 ms, perda/jitter, adaptação com áudio prioritário, reconexão RNF-008 e recursos do sinalizador/TURN. Separar telemetria WebRTC de tempo servidor; nunca copiar SDP/ICE/áudio para relatório. Cobrir Chrome/Edge/Firefox/Safari duas versões recentes RNF-023 via FE-031/032. Relatar falhas de NAT e dependência P-10; registrar que DTLS-SRTP atende trânsito e RNF-014 parcial por P-04. Sem infraestrutura-alvo, marcar pendente de ambiente.

## 5. Critérios de aceite
- [ ] Dadas perf.video_concurrent_sessions_min sessões autorizadas, quando ensaiar, então conectividade, taxa de falha e recursos constam do relatório.
- [ ] Dada banda RNF-011, quando medir, então fps/resolução/latência são comparados às metas e falhas explícitas.
- [ ] Dada rede instável, quando reduzir vídeo, então áudio prioritário é verificado.
- [x] Dado relatório, quando inspecionar, então não contém mídia/SDP/ICE e RNF-014 consta parcial.

## 6. Testes esperados
Capacidade em ambiente real, navegador, qualidade, reconexão, isolamento/logs e classificação parcial; lint.

## 7. Definition of Done
- [x] Relatório versionado com ambiente e métricas; testes/lint passam, sem tsc; nenhuma conformidade E2E alegada.

## 8. Suposições e pontos em aberto
P-10 decide STUN/TURN; P-04 decide E2E futuro; infraestrutura final P-07.

Evidência: `../../apps/backend/ops/video/evidence/README.md`; harness funcional1/1 (um par),56/56 Node e lint. Três pares falharam e estão versionados; os três primeiros aceites permanecem parciais: referência de quarenta pares ainda não comprovada, resolução/fps locais abaixo da meta, adaptação provada somente por estimativa instrumentada. Rede real, TURN/NAT, latência óptica e matriz de produtos/versões pendentes. Scripts não constituem cumprimento dos RNF. Nenhuma regra/limite de produto foi alterada para mascarar o resultado.

**Reexecução10/12/2026 P-102/P-103:** baseline0/3, depois3/3 sustentados em5s após complemento BE-0450e20a87, sem negativas na janela; exit99 por mídia abaixo das metas. Nova câmera sintética tem fps explícito (antes20fps padrão), preservando alvos/stats. Funcional1/1,56/56 Node,lint486. Projeções versionadas e hashes em _work/24-video-measurement-verification.json. Não comprova40pares, rede real ou qualidade; adaptação precoce do cliente exige complemento separado FE-032. Três primeiros aceites continuam parciais.

**Após P-104/8d49c7e:**3/3 mantidos30s, zero negativas/pausas na janela; adaptação instrumentada e recuperação3037ms verificadas depois. Seis endpoints alcançaram720p em amostras, mas mínimos/resolução/fps da janela ainda abaixo do alvo; exit99 mantido. Relatório local-three-pairs-adaptation.json e _work/26-video-recheck-verification.json. Não substitui40pares, rede real ou latência óptica; três aceites permanecem parciais.

**P-105, tentativa de quarenta pares (10/12/2026):** A abortou por OOM antes do relatório; B/C/E geraram relatórios com0/40 sustentados sob cotas explícitas do laboratório, falhas de captura, pré-testes abaixo do mínimo e HTTP500. Diagnóstico separado somente HTTP criou40salas/80grants201, sem falhas transacionais, mas não é teste de vídeo. Nenhum aceite adicional fechado. Fontes de produto/metas inalteradas. Dados28-video40-lab-verification.json e análise29-video40-lab-diagnosis.md; referência distribuída P-07 continua necessária.

**Compatibilidade de produtos em 10/12/2026:** 99/99 testes existentes FE-030/031/032 em Google Chrome 159 e Microsoft Edge 157/158 Stable oficiais (33 por versão), sem retries/skips. Pacotes/binários identificados por hash; perfis isolados, API/WS simulados e tracks sintéticos, peers nativos nos casos existentes. Evidência _work/32-browser-compatibility.md e 33-vendor-browser-verification.json. Acrescenta compatibilidade funcional dessas três versões; segunda Chrome e duas Firefox/Safari de distribuição ainda pendentes. Não representa rede/API reais nem fecha capacidade/qualidade/adaptação em rede real; três primeiros aceites continuam parciais.
