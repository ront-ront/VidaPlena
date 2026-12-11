# BE-051 — repetição HTTP após otimização BE-019

Quatro cenários anteriores preservados. Repetição somente do cenário base, após b4222d7, para avaliar a correção sem modificar workload, metas, massa ou janelas. Estado: medição completa, temporários próprios removidos; desempenho global M4 permanece parcial.

## Comparação final

Mesmo fingerprint, política,50 identidades,120s de aquecimento e600s estáveis. Zero erro de operação na repetição; k6 exit99 porque seis das sete latências ficaram acima das metas.

| Operação | Chave da meta | Meta p95 (ms) | Antes (ms) | Depois (ms) | Redução observada | Atingiu? |
| --- | --- | --- | --- | --- | --- | --- |
| chart | perf.chart_p95_ms | 2000 | 6938.05 | 3866.85 | 44.27% | não |
| heavy_chart | perf.heavy_chart_p95_ms | 4000 | 30150.30 | 21487.50 | 28.73% | não |
| patient_search | perf.patient_search_p95_ms | 1000 | 3422.00 | 2096.35 | 38.74% | não |
| availability | perf.availability_p95_ms | 1500 | 2655.75 | 1383.45 | 47.91% | sim |
| booking | perf.booking_p95_ms | 1500 | 2521.25 | 1731.90 | 31.31% | não |
| agenda | perf.read_p95_ms | 1000 | 3496.00 | 2048.00 | 41.42% | não |
| report_request | perf.write_p95_ms | 2000 | 8844.75 | 6302.20 | 28.75% | não |

Disponibilidade atingiu a meta local neste cenário. Esse resultado não fecha o aceite oficial BE-019/BE-051: pico,3x,massa/rede de referência e LCP não foram medidos por esta repetição. O prontuário continua incluindo cabeçalho e todas as páginas da timeline. Não reduzir a operação para obter aprovação.

## Recursos e limpeza

Pico observado1.383.596.032bytes; limite superior conservador2.305.503.232bytes, ambos abaixo de5.000.000.000bytes. Monitor sem falha de amostragem e sem observações PostgreSQL ausentes. Diretório interno, pai temporário, container exato, k6 e processos próprios ausentes na conferência independente. Nenhum recurso preexistente apagado.

Proveniência/estado final em46-availability-api-retest.json; posse e conferência em47-availability-api-retest-tracking.json. Relatórios, comparação com hashes e originais compactados em `apps/backend/ops/performance/evidence/local-5gb-after-be019-base-20261211/`. Formatação deve preservar todos os valores JSON.

## Trabalho seguinte

A lentidão restante merece diagnóstico de CPU/espera em execução separada antes de modificar outra spec. As observações intermediárias e a leitura completa dos caminhos de relatório/autorização estão em49-api-retest-diagnosis.md. Não remover barreiras de consentimento, autenticação, auditoria ou reserva. O roteiro de LCP real em48-lcp-application-plan.md é outra etapa da BE-051; não houve frontend/browser rodando durante a carga.

Metas oficiais BE-051 e qualidade/capacidade BE-052 continuam parciais. O pedido antigo de armazenamento adicional não bloqueia as execuções reduzidas autorizadas; resultados locais negativos permanecem visíveis.
