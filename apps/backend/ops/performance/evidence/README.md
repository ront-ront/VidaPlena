# Evidência local BE-051

O smoke mede funcionamento do roteiro; não comprova RNF-009/010 em escala de referência. CPU/rede/disco e dados usados estão no JSON. Foram10s estáveis,1VU,3 amostras/operação; nenhum aquecimento. O prontuário pesado tem300 evoluções e600 itens de timeline (atendimento+evolução). As operações chart percorrem header/todas as páginas da timeline; não baixam todos os detalhes/anexos. O prontuário médio do smoke é reduzido e não representa média20 da massa oficial.

| Operação | Amostras | p50 ms | p95 ms | p99 ms | Chave |
| --- | --- | --- | --- | --- | --- |
| chart | 3 | 131 | 274.1 | 286.82 | `perf.chart_p95_ms` |
| heavy_chart | 3 | 3038 | 3406.1 | 3438.82 | `perf.heavy_chart_p95_ms` |
| patient_search | 3 | 54 | 70.2 | 71.64 | `perf.patient_search_p95_ms` |
| availability | 3 | 63 | 72 | 72.8 | `perf.availability_p95_ms` |
| booking | 3 | 100 | 228.7 | 240.14 | `perf.booking_p95_ms` |
| agenda | 3 | 153 | 157.5 | 157.9 | `perf.read_p95_ms` |
| report_request | 3 | 168 | 263.4 | 271.88 | `perf.write_p95_ms` |

Erro inesperado0%; k6 exit0. Tempos Pino e amostras de CPU/RSS/conexões/cache/banco estão em local-smoke.json. ps informa CPU média da vida do processo, não CPU instantânea; host compartilhado não é infraestrutura de referência. Sem dado de paciente real/credenciais/connstring no relatório. Na etapa inicial, somente a instrumentação LCP em página estática havia sido verificada. A medição real local foi acrescentada em 11/12/2026, conforme a seção abaixo.

local-collision.json registra3×16 requisições HTTP concorrentes: por caso1 confirma e15 retornam409 SLOT_UNAVAILABLE, sem reserva parcial ou pares sobrepostos. Cobre mesmo profissional/sala, profissional único com salas diferentes e sala única com profissionais diferentes. Essa evidência estrutural RF-008 não comprova latência sob150 usuários.

reference-status.json conserva p50/p95/p99 como null para base/pico/carga3x/massa3x/internos até executar em ambiente equivalente. Não substituir null por métricas do smoke. RNF-006/007 e aprovação de infraestrutura/rede P-07 permanecem separados.


## LCP real do produto — 11/12/2026

`application-lcp-20261211/` contém seis coletas de prontuário, três por tipo, e prova de autenticação/dependências/limpeza. Medianas de LCP: médio 1156 ms, pesado 1124 ms. Next development/Turbopack com compilação aquecida, Chrome for Testing156, CDP50Mbps/40ms, contexto isolado novo e um usuário. Não há meta LCP específica definida; três amostras não comprovam p95/SLO nem representam distribuição de produção.

Estado/hashes/limites em [83-lcp-application-results.md](../../../../specs/_work/83-lcp-application-results.md). Todos os temporários próprios removidos; o ambiente de apoio atingiu timeout após concluir as amostras, preservado no relatório. A primeira tela no navegador não substitui a operação HTTP integral nem fecha BE-051/052 de referência.


## Repetição base após BE-032 — 11/12/2026

`local-5gb-after-be032-base-20261211/` preserva relatório integral, comparação e limpeza com originais comprimidos. Mesma massa/política,50 identidades,120s+600s. Erro0%; disponibilidade atende esta base; seis latências ainda falham. Teto conservador com overhead/margem2,66GB, temporários próprios removidos e ausência conferida. Observador auxiliar só nesta revisão limita comparação de recursos; detalhe em [93-api-timeline-results.md](../../../../../specs/_work/93-api-timeline-results.md). Sem aprovação de referência BE-051/052.


## Base após BE-010/P-108 —11/12/2026

Relatório, comparação e limpeza em local-5gb-after-be010-base-20261211/. Resultados/limites em [103-api-invitation-results.md](../../../../../specs/_work/103-api-invitation-results.md). Não equivale a homologação oficial BE-051/052.


## Base após BE-030/P-109 —11/12/2026

Relatório, comparação e limpeza em local-5gb-after-be030-base-20261211/. Resultados/limites em [113-api-care-basis-results.md](../../../../../specs/_work/113-api-care-basis-results.md). Não equivale a homologação oficial BE-051/052.
