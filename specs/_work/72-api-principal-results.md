# BE-051 — repetição base após BE-002/BE-005

Revisão1073266; mesma massa/fingerprint/schema/política/seed/data e fontes TypeScript do workload pós-b4222d7.50 identidades distintas,120s de aquecimento e600s estáveis. Comparação com o ensaio pós-BE-019; nenhuma operação/meta reduzida. P-107 continua sem resposta, mantendo cabeçalho e todas as páginas da timeline.

| Operação | Meta p95(ms) | Antes(ms) | Depois(ms) | Redução observada | Atingiu? |
| --- | --- | --- | --- | --- | --- |
| chart | 2000 | 3866.85 | 3358.10 | 13.16% | não |
| heavy_chart | 4000 | 21487.50 | 20244.90 | 5.78% | não |
| patient_search | 1000 | 2096.35 | 2182.00 | -4.09% | não |
| availability | 1500 | 1383.45 | 1249.50 | 9.68% | sim |
| booking | 1500 | 1731.90 | 1656.00 | 4.38% | não |
| agenda | 1000 | 2048.00 | 1983.00 | 3.17% | não |
| report_request | 2000 | 6302.20 | 5788.00 | 8.16% | não |

Erro0%,k6 exit99 pelas seis latências acima das metas. Disponibilidade continua atendendo somente esta base reduzida. A busca piorou4,09% enquanto o throughput subiu; preservar esse resultado. Melhoras observadas nas demais operações não demonstram causalidade isolada dos dois ajustes nem estabilidade estatística: houve uma medição por revisão, com ruído do laboratório.

## Recursos e limpeza

Pico observado do runner1.387.802.624bytes; teto conservador2.305.941.504bytes. A amostra de overhead externo foi76.537.856bytes, incluindo novamente o k6 já contado; acrescentá-la integralmente e ainda a margem268.435.456 resulta em2.650.914.816bytes, abaixo de5GB. É uma conta conservadora de margem/overhead amostrado, não telemetria contínua adicional. Guard principal sem excesso/falha de medição ou observação PostgreSQL ausente.

Core cleanup e conferência independente comprovaram ausência do container exato, diretório interno/pai, binário e processos próprios. Apenas relatórios sanitizados pequenos, fontes auxiliares e logs compactados permanecem. Nenhum dado/volume/cache preexistente apagado.

## Proveniência e limites

Plano68,wrapper69,estado/prova70,tracking71. Relatórios/comparação e originais comprimidos em `apps/backend/ops/performance/evidence/local-5gb-after-be005-base-20261211/`. O stdout externo repetiu eventos antigos de seed/load por leitura cumulativa do log; houve uma única massa/carga. O log do runner preservado70 é a fonte do avanço real, sem reinício ou alteração de duração.

BE-051 oficial e BE-052 continuam parciais; pico/3x não repetidos e LCP do produto ainda pendente (roteiro48). Não fechar o terceiro aceite oficial nem alterar critérios por este resultado. Código do produto não mudou desde1073266;125 integrações distintas em lotes,66 Node e lint520/escopo7 daquele complemento continuam como verificação funcional, sem repetir testes por mudança apenas documental.

Após o terminal, o replay cumulativo de estágios do wrapper foi corrigido para emitir somente a última etapa nova. Não houve repetição da carga. Fonte realmente executada preservada em69-api-principal-wrapper-executed.py.gz, com hash em71; a correção afeta somente diagnóstico stdout.
