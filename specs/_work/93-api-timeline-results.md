# BE-051 — repetição base após BE-032

Revisão `3fe822f`, mesma massa/fingerprint/schema/política/seed/data e fontes TypeScript do workload da baseline pós-BE-005. Foram 50 identidades distintas, 120 s de aquecimento e 600 s estáveis. A operação de prontuário continua medindo cabeçalho e todas as páginas da timeline; P-107 permanece sem resposta.

| Operação | Chave da meta | Meta p95 (ms) | Antes (ms) | Depois (ms) | Redução observada | Atingiu? |
| --- | --- | --- | --- | --- | --- | --- |
| chart | `perf.chart_p95_ms` | 2000 | 3358.10 | 3231.50 | 3.77% | não |
| heavy_chart | `perf.heavy_chart_p95_ms` | 4000 | 20244.90 | 19315.90 | 4.59% | não |
| patient_search | `perf.patient_search_p95_ms` | 1000 | 2182.00 | 2125.00 | 2.61% | não |
| availability | `perf.availability_p95_ms` | 1500 | 1249.50 | 1333.75 | -6.74% | sim |
| booking | `perf.booking_p95_ms` | 1500 | 1656.00 | 1634.00 | 1.33% | não |
| agenda | `perf.read_p95_ms` | 1000 | 1983.00 | 1900.75 | 4.15% | não |
| report_request | `perf.write_p95_ms` | 2000 | 5788.00 | 5571.00 | 3.75% | não |

Erro inesperado de 0%; k6 terminou com exit99 pelas seis latências acima das metas. Disponibilidade continua atendendo somente esta base reduzida, embora tenha piorado 6,74%. Melhoras observadas nas demais operações não demonstram causalidade isolada nem estabilidade estatística: uma execução por revisão e ruído do laboratório. O microensaio BE-032 não se converteu em aprovação de p95 HTTP.

## Recursos e limpeza

Pico observado pelo runner: 1,389,395,968 bytes. Limite superior conservador do runner: 2,306,248,704 bytes. Somando integralmente a amostra de overhead externo (76,537,856 bytes, que inclui novamente o k6 já contabilizado) e mais margem de 268.435.456 bytes: **2,651,222,016 bytes**, abaixo de 5.000.000.000. A conta de overhead é amostrada/conservadora, não telemetria contínua adicional. Guard sem excesso, sem falha de medição e sem amostras PostgreSQL ausentes.

Limpeza do core, wrapper e conferência independente confirmaram ausência do container exato, banco descartável, diretório interno/pai, k6 e processos próprios. Nenhum volume, cache ou dado preexistente foi removido. Apenas fontes auxiliares, relatórios sanitizados e logs compactados permanecem.

## Proveniência e observação exploratória

Plano89, wrapper90, estado/prova91 e tracking92. Relatórios e originais comprimidos, com hashes, em `apps/backend/ops/performance/evidence/local-5gb-after-be032-base-20261211/`. A fonte do workload TypeScript não mudou entre as revisões. O stdout do core registra uma etapa seed e uma etapa load; nenhuma carga reiniciada.

Este ensaio recebeu um observador auxiliar somente na base fictícia própria: três fotografias de atividade, uma agregação de vínculos e uma fotografia de locks. A baseline não recebeu esse observador; considerar essa diferença ao comparar. A primeira consulta auxiliar falhou por erro de sintaxe e foi corrigida, sem alterar a carga da API; contadores de rollback do banco podem incluir esse erro. Nenhum texto SQL/argumento/conteúdo clínico/token foi capturado no relatório. Observações e candidato de investigação em94-api-contention-followup.md; não provam causa por rota.

## Estado dos aceites

BE-051 oficial e BE-052 continuam parciais. Esta repetição não cobre pico/3x nem infraestrutura/rede de referência. O LCP real local já existe em83, com seus limites próprios, e não substitui a operação HTTP integral. Não fechar o terceiro aceite oficial, alterar metas ou atribuir conformidade ao resultado negativo. Código do produto não mudou desde3fe822f; suas156 integrações distintas em lotes,66 Node e lint535/escopo7 continuam a evidência funcional, sem repetir testes por alteração somente de relatórios.
