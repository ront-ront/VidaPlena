# Evidência local BE-052

Projeções sanitizadas dos relatórios do harness, com SHA-256 da fonte integral e hash do cliente de produto. Valores vieram das execuções reais; a compactação remove apenas séries brutas de recursos e estatísticas repetidas. Nenhum dado clínico/conta real, token, endereço ICE, SDP ou mídia está versionado.

| Ensaio | Janela estável | Capacidade sustentada | Resultado |
| --- | --- | --- | --- |
| Um par / dois contextos | 5s, sem aquecimento | 1/1, falhas0% | Conexão/áudio/DTLS e reconexão3027ms verificados; adaptação com estimativa injetada preservou microfone e pausou vídeo. Mídia sintética320×180/20–21fps, metas RNF-011 não atingidas localmente. |
| Três pares / seis contextos | 5s, sem aquecimento; espera inicial10s | 0/3 durante a janela, falhas100% | Falha real de capacidade: message_limit e authorization_or_state na auditoria. Alguns conectaram transitoriamente antes da janela; tempo de conexão isolado não prova sustentação. Adaptação/reconexão não executadas nesta rodada. |

A integração funcional final de um par passou1/1; ensaios de três pares falharam e continuam explicitamente como falhas, sem alegar que todos os ensaios passaram. Não foram executadas quarenta sessões nem duas versões dos quatro navegadores. Chromium156 de automação com dispositivos sintéticos não representa Chrome/Edge/Firefox/Safari instalados. RNF-010/011 parciais/falha local P-95; banda UDP/NAT/TURN/latência óptica e infraestrutura P-07 pendentes. RNF-014 continua parcial/P-04.

CPU é média acumulada da vida do processo, não instantânea. Recursos representam orquestrador+sinalizador, excluindo Chromium/TURN; não equivalem a capacidade do servidor isolado. Roteiro e comandos em ../PERFORMANCE.md. Não reutilizar números deste smoke como resultados de referência.
