# BE-051 — repetição base após BE-010/P-108

Revisão `d7928a8`, mesma massa, fingerprint, schema, política, seed, data e fontes TypeScript do workload da baseline pós-BE-032. Foram 50 identidades distintas, 120 s de aquecimento e 600 s estáveis. Prontuário continua medindo cabeçalho e todas as páginas; P-107 sem resposta.

| Operação | Chave | Meta p95(ms) | Antes(ms) | Depois(ms) | Redução observada | Atingiu? |
| --- | --- | --- | --- | --- | --- | --- |
| chart | `perf.chart_p95_ms` | 2000 | 3231.50 | 3303.00 | -2.21% | não |
| heavy_chart | `perf.heavy_chart_p95_ms` | 4000 | 19315.90 | 19001.40 | 1.63% | não |
| patient_search | `perf.patient_search_p95_ms` | 1000 | 2125.00 | 1655.65 | 22.09% | não |
| availability | `perf.availability_p95_ms` | 1500 | 1333.75 | 1117.20 | 16.24% | sim |
| booking | `perf.booking_p95_ms` | 1500 | 1634.00 | 1405.00 | 14.01% | sim |
| agenda | `perf.read_p95_ms` | 1000 | 1900.75 | 1888.55 | 0.64% | não |
| report_request | `perf.write_p95_ms` | 2000 | 5571.00 | 5489.00 | 1.47% | não |

Erro inesperado de 0%; k6 exit99. Disponibilidade e reserva atenderam suas metas somente nesta base reduzida. O prontuário médio piorou 2,21%, resultado preservado. 5 latências ainda excedem metas: chart, heavy_chart, patient_search, agenda, report_request. Ganhos observados não demonstram causalidade isolada nem estabilidade estatística; uma execução por revisão, com ruído do laboratório.

## Recursos e limpeza

Pico observado de 1.396.588.544 bytes; teto conservador do runner de 2.309.296.128 bytes. Somando integralmente o overhead amostrado (inclui novamente o k6 já contado) e mais margem de 268.435.456 bytes: **2.654.269.440 bytes**, abaixo de 5.000.000.000. Overhead amostrado não é telemetria contínua extra. Conferência independente confirmou ausência do container/banco, diretórios interno/pai, k6 e processos próprios. Apenas relatórios/fontes auxiliares/logs compactados permanecem; nenhum recurso preexistente apagado.

## Proveniência e limites

Plano99, wrapper100, estado/prova101 e tracking102. Relatórios/originais comprimidos com hashes em apps/backend/ops/performance/evidence/local-5gb-after-be010-base-20261211/. Mesma massa/política/identidades/workload. A baseline teve observador auxiliar de metadata e um erro de sintaxe corrigido; esta execução não recebeu observador SQL. Considerar essa diferença em recursos/rollback/comparação; não atribuir causalidade por rota.

BE-051 oficial e BE-052 continuam parciais: massa/rede/infra de referência e vídeo não comprovados; pico/3x não repetidos aqui. LCP real local já existe em83 e não substitui a operação HTTP integral. Sem código de produto novo nesta medição. Verificação funcional de d7928a8: 31/31 integrações, 66 Node e lint542/escopo7; não repetir testes por mudança somente documental.
