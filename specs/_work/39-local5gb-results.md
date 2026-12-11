# BE-051/P-106 — resultado local com limite de 5 GB

Concluído em 11/12/2026: quatro cenários locais medidos, limite de armazenamento respeitado e todos os temporários próprios removidos. As metas de latência falharam; M4 integral permanece parcial.

## Escopo executado

- Limite total: 5.000.000.000 bytes. Cenários sequenciais, com PostgreSQL e diretórios próprios por execução.
- Massa base: 250 pacientes, 30 profissionais, 5.000 evoluções, 500 agendamentos futuros e 1.000 anexos reais de 1 MiB.
- Massa 3×: 750 pacientes, 30 profissionais, 15.000 evoluções, 1.500 agendamentos futuros e 3.000 anexos reais de 1 MiB.
- Prontuário pesado com 300 evoluções; anexos cifrados, autorização, auditoria e constraints de reserva mantidos.
- Aquecimento de 120 s e janela estável de 600 s por cenário; 50 identidades distintas na base/massa 3×, 150 no pico/carga 3×. Metas e política efetivas estão nos relatórios integrais.
- Node 22.22.0, k6 1.8.3, PostgreSQL 17.11 em tmpfs com limite de memória de 2 GiB e cota de duas CPUs. Host compartilhado, API e gerador locais, rede loopback sem simular 50 Mbps/40 ms.

## Resultados disponíveis

| Cenário | Identidades | Erros de operação | Latências p95 | Estado |
| --- | --- | --- | --- | --- |
| Base | 50 | 0,1045% | Sete operações acima das metas | Medido; metas de latência falharam |
| Pico | 150 | 3,1485% | Sete operações acima das metas | Medido; erro e latências falharam |
| Carga 3× | 150 | 2,6142% | Sete operações acima das metas | Medido; erro e latências falharam |
| Massa 3× | 50 | 0,1038% | Sete operações acima das metas | Medido; metas de latência falharam |

Os quatro relatórios válidos retornaram código 99 do k6 por limites não atingidos. São medições concluídas com resultado negativo. O LCP do produto não foi medido por esta carga HTTP. Prontuário inclui cabeçalho e todas as páginas da timeline; solicitação de relatório não representa a conclusão do worker.

## Latências p95 finais (ms)

| Operação | Chave da meta | Meta usada | Base | Pico | Carga 3× | Massa 3× |
| --- | --- | --- | --- | --- | --- | --- |
| chart | perf.chart_p95_ms | 2000 | 6938.05 | 14899.60 | 15049.05 | 6785.65 |
| heavy_chart | perf.heavy_chart_p95_ms | 4000 | 30150.30 | 97459.25 | 91389.40 | 35812.80 |
| patient_search | perf.patient_search_p95_ms | 1000 | 3422.00 | 7887.70 | 8169.60 | 3543.25 |
| availability | perf.availability_p95_ms | 1500 | 2655.75 | 6756.30 | 6144.15 | 2782.05 |
| booking | perf.booking_p95_ms | 1500 | 2521.25 | 6037.90 | 6064.00 | 2799.20 |
| agenda | perf.read_p95_ms | 1000 | 3496.00 | 7940.00 | 6788.00 | 3573.30 |
| report_request | perf.write_p95_ms | 2000 | 8844.75 | 28434.60 | 28001.00 | 9718.50 |

Comparação combinada em `apps/backend/ops/performance/evidence/local-5gb-data3x-retry-20261211/combined-growth.json`: ambas as comparações são mensuráveis e falharam nas metas. O arquivo identifica e verifica por hash as três fontes, incluindo a repetição separada. Os relatórios originais e a primeira tentativa inválida foram preservados.

## Correção da instrumentação e rastreabilidade

A primeira tentativa de massa 3× foi interrompida por erro do monitor: uma falha de amostragem foi classificada como excesso de orçamento. O maior limite superior registrado era 4.335.894.528 bytes, abaixo do ponto de interrupção de 4.731.564.544 bytes. A exceção original não foi preservada e sua causa específica permanece desconhecida. A tentativa foi limpa e não produziu relatório válido.

A correção distingue falha de medição de excesso real, repete falhas transitórias do `du` e mede os tmpfs do PostgreSQL por contadores `df`. Reserva explicitamente as quatro capacidades, inclusive `/dev/shm`, sem aumentar o teto. Apenas massa 3× foi repetida. A API e o workload não mudaram entre as medições.

- Revisão original: `ae10aa0`; repetição: `0bb8138`.
- Relatórios originais: `apps/backend/ops/performance/evidence/local-5gb-20261210/`.
- Relatório da repetição: `apps/backend/ops/performance/evidence/local-5gb-data3x-retry-20261211/`.
- Proveniência, hashes e recursos próprios: `35-local5gb-implementation-verification.json` e `38-local5gb-monitor-fix.json`.
- Diagnóstico de desempenho: `36-local5gb-performance-diagnosis.md`; microensaio do calendário em `37-local5gb-calendar-micro.json`, sem alegação de ganho no endpoint.

## Verificação e limpeza

60/60 testes Node passaram, sem skips. Dois testes de integração verificaram falhas controladas antes/depois do seed, recusa de diretório preexistente e falha assíncrona de medição; o último caso foi reexecutado após o ajuste de capacidade e passou 1/1. Lint de código backend passou; quatro JSONs de vídeo preexistentes continuam fora da aprovação de formatter amplo, com hashes preservados.

Os quatro conjuntos da primeira série e o conjunto da repetição foram removidos. Consultas Docker bem-sucedidas confirmaram ausência dos containers; diretórios de massa e processos próprios também estavam ausentes. A cópia temporária do k6 (72.351.744 bytes alocados), seu ponteiro e os 17 logs de trabalho foram removidos. Restaram cerca de 1,9 MB de evidências sanitizadas no repositório. Nenhum recurso preexistente foi apagado. Conferência reproduzida em `40-local5gb-final-cleanup.json`.

Na repetição, pico observado de 3.513.065.472 bytes e limite superior conservador de 4.404.285.440 bytes, ambos abaixo do teto. Nenhuma falha de medição nem amostra PostgreSQL ausente foi registrada. O limite superior inclui toda a capacidade dos tmpfs PostgreSQL e o k6, em vez de contar somente o banco ocupado. As evidências leves anteriores e os pequenos logs de trabalho cabem na margem de 268.435.456 bytes; não foram excluídos recursos do usuário para obter espaço. A variação do espaço livre global não é atribuída integralmente ao ensaio, pois o host é compartilhado.

## Pendências preservadas

A redução autorizada atende ao limite local de armazenamento e não comprova a massa original de 5.000/15.000 pacientes, rede/infraestrutura de referência, LCP do produto ou capacidade/qualidade de 40 chamadas. BE-051 e BE-052 permanecem parciais nesses critérios. Os resultados negativos indicam necessidade de investigação e correções nas specs responsáveis, sem alterar metas ou controles para obter aprovação aparente.
