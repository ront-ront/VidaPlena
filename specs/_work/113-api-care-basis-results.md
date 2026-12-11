# BE-051 — repetição base após BE-030/P-109

Revisão 4f65e8c; mesma massa/fingerprint/schema/política/seed/data e fontes TypeScript do workload da baseline pós-BE-010.50 identidades distintas,120s de aquecimento e600s estáveis. Prontuário continua medindo cabeçalho e todas as páginas; P-107 sem resposta.

| Operação | Chave | Meta p95(ms) | Antes(ms) | Depois(ms) | Redução observada | Atingiu? |
| --- | --- | --- | --- | --- | --- | --- |
| chart | `perf.chart_p95_ms` | 2000 | 3303.00 | 3501.20 | -6.00% | não |
| heavy_chart | `perf.heavy_chart_p95_ms` | 4000 | 19001.40 | 18602.60 | 2.10% | não |
| patient_search | `perf.patient_search_p95_ms` | 1000 | 1655.65 | 1655.00 | 0.04% | não |
| availability | `perf.availability_p95_ms` | 1500 | 1117.20 | 1106.00 | 1.00% | sim |
| booking | `perf.booking_p95_ms` | 1500 | 1405.00 | 1431.00 | -1.85% | sim |
| agenda | `perf.read_p95_ms` | 1000 | 1888.55 | 1898.00 | -0.50% | não |
| report_request | `perf.write_p95_ms` | 2000 | 5489.00 | 5556.00 | -1.22% | não |

Erro inesperado 0%; k6 exit99. 5 latências ainda excedem metas: chart, heavy_chart, patient_search, agenda, report_request. Ganhos observados não demonstram causalidade isolada nem estabilidade estatística; uma execução por revisão, com ruído do laboratório.

## Recursos e limpeza

Pico observado 1397346304bytes; teto conservador do runner 2309578752bytes. Somando integralmente o overhead amostrado (inclui novamente o k6 já contado) e mais margem268.435.456bytes: 2654556160bytes <5.000.000.000. Overhead amostrado não é telemetria contínua extra. Conferência independente confirmou ausência do container/banco, diretórios interno/pai, k6 e processos próprios. Apenas relatórios/fontes auxiliares/logs compactados permanecem; nenhum recurso preexistente apagado.

## Proveniência e limites

Plano109,wrapper110,estado/prova111,tracking112. Relatórios/originais comprimidos com hashes em apps/backend/ops/performance/evidence/local-5gb-after-be030-base-20261211/. Mesma massa/política/identidades/workload. Nenhuma das duas execuções recebeu observador SQL auxiliar. Uma medição por revisão e ruído do laboratório não comprovam causalidade isolada ou estabilidade estatística.

BE-051 oficial e BE-052 continuam parciais: massa/rede/infra de referência e vídeo não comprovados; pico/3x não repetidos aqui. LCP real local já existe em83 e não substitui a operação HTTP integral. Sem código de produto novo nesta medição. Verificação funcional de 4f65e8c:165 integrações distintas em lotes,73 Node e lint549/escopo6; não repetir testes por mudança somente documental.
