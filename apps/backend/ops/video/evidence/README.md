# Evidência local BE-052

Projeções sanitizadas dos relatórios do harness, com SHA-256 da fonte integral e hash do cliente de produto. Valores vieram das execuções reais; a compactação remove apenas séries brutas de recursos e estatísticas repetidas. Nenhum dado clínico/conta real, token, endereço ICE, SDP ou mídia está versionado.

| Ensaio | Janela estável | Capacidade sustentada | Resultado |
| --- | --- | --- | --- |
| Um par / dois contextos | 5s, sem aquecimento | 1/1, falhas0% | Conexão/áudio/DTLS e reconexão3027ms verificados; adaptação com estimativa injetada preservou microfone e pausou vídeo. Mídia sintética320×180/20–21fps, metas RNF-011 não atingidas localmente. |
| Três pares / seis contextos | 5s, sem aquecimento; espera inicial10s | 0/3 durante a janela, falhas100% | Falha real de capacidade: message_limit e authorization_or_state na auditoria. Alguns conectaram transitoriamente antes da janela; tempo de conexão isolado não prova sustentação. Adaptação/reconexão não executadas nesta rodada. |

A integração funcional final de um par passou1/1; ensaios de três pares falharam e continuam explicitamente como falhas, sem alegar que todos os ensaios passaram. Não foram executadas quarenta sessões nem duas versões dos quatro navegadores. Chromium156 de automação com dispositivos sintéticos não representa Chrome/Edge/Firefox/Safari instalados. RNF-010/011 parciais/falha local P-95; banda UDP/NAT/TURN/latência óptica e infraestrutura P-07 pendentes. RNF-014 continua parcial/P-04.

CPU é média acumulada da vida do processo, não instantânea. Recursos representam orquestrador+sinalizador, excluindo Chromium/TURN; não equivalem a capacidade do servidor isolado. Roteiro e comandos em ../PERFORMANCE.md. Não reutilizar números deste smoke como resultados de referência.

## Reexecução10/12/2026 e complemento P-102/P-103

| Artefato | Revisão backend / dispositivo | Resultado |
| --- | --- | --- |
| local-three-pairs-before-p102.json | ea9df08; câmera padrão20fps |0/3 sustentados, exit1; negativas originais preservadas |
| local-three-pairs-after-p102.json |0e20a87; mesma câmera/perfil |3/3 sustentados em5s, áudio/DTLS nos seis endpoints; zero recusas na janela, exit99 por qualidade abaixo das metas |
| local-one-pair-explicit-fps.json |0e20a87+harness P-103; captura sintética30fps |1/1 funcional, áudio prioritário instrumentado e reconexão verificados; mídia ainda abaixo da meta, não homologação |

O primeiro par comparável antes/depois tem mesmo cliente e parâmetros do roteiro; registra também revisão backend. Isso evidencia melhora local após retirar serialização global dos sinais não terminais, sem provar causa exclusiva ou escala40. P-103 corrige a câmera fictícia20fps padrão: novas execuções declaram fps=perf.video_fps_min e registram syntheticVideoFps. Nenhum valor de getStats ou alvo foi adulterado. A adaptação do cliente continua comparando estimativa de congestionamento ao mínimo do pré-teste; efeito de pausa precoce registrado em P-103, para complemento separado FE-032. BE-052 conserva três aceites parciais.

Após8d49c7e/P-104: local-three-pairs-adaptation.json registra3/3 mantidos em30s, zero recusas e nenhuma pausa por áudio prioritário na janela original. Seis endpoints receberam áudio/DTLS; adaptação por estimativa injetada e recuperação offline3037ms verificadas depois da janela. Todos chegaram a1280×720 em amostras, com medianas29–30fps, mas os mínimos da janela ficaram abaixo das metas (inclusive ramp-up); exit99 preservado. Sem aquecimento, perfil smoke, sem rede UDP moldada/latência óptica/40pares. Não declarar RNF-011 cumprido por atingir720p momentaneamente. Fonte/hash/comando em _work/26-video-recheck-verification.json.

P-105: foram tentados40pares em perfis de recursos limitados; A abortou por OOM, B/C/E reportaram0/40. Não extrapolar o teste HTTP separado (80grants201/40salas) para vídeo. Nenhuma meta/permissão de produto mudou. [Diagnóstico e limitações](../../../../../specs/_work/29-video40-lab-diagnosis.md), com dados/hashes em28-video40-lab-verification.json.

Compatibilidade adicional em 10/12/2026: `local-vendor-browser-cases.ndjson` e relatórios/logs completos `.gz` preservam 99/99 casos FE-030/031/032, 33 por versão de Chrome 159 e Edge 157/158 Stable oficiais, sem retry/skip. APIs/WS simulados e dispositivos sintéticos; peers WebRTC nativos nos casos existentes. Identidade dos pacotes/binários, configuração completa e hashes em [33-vendor-browser-verification.json](../../../../../specs/_work/33-vendor-browser-verification.json), plano/limites em 32-browser-compatibility.md. Não representa capacidade, rede real nem matriz completa RNF-023; falta segunda versão Chrome e duas Firefox/Safari de distribuição. Nenhuma fonte de produto/metas mudou.
