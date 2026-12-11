# Diagnóstico inicial do ensaio local reduzido

## Evidência disponível

O cenário base local terminou com 50 identidades distintas, 120 s de aquecimento e 600 s de carga estável. Sete operações têm p50/p95/p99 completos; k6 retornou 99 por metas não atingidas. A taxa de erro das operações foi 0.1045%, dentro da meta configurada. Isso não aprova latência. Fonte integral: apps/backend/ops/performance/evidence/local-5gb-20261210/base.report.json.

| Operação | p95 observado (ms) | Chave da meta | Meta usada (ms) | Atingida |
| --- | --- | --- | --- | --- |
| chart | 6938.05 | perf.chart_p95_ms | 2000 | não |
| heavy_chart | 30150.30 | perf.heavy_chart_p95_ms | 4000 | não |
| patient_search | 3422.00 | perf.patient_search_p95_ms | 1000 | não |
| availability | 2655.75 | perf.availability_p95_ms | 1500 | não |
| booking | 2521.25 | perf.booking_p95_ms | 1500 | não |
| agenda | 3496.00 | perf.read_p95_ms | 1000 | não |
| report_request | 8844.75 | perf.write_p95_ms | 2000 | não |

Prontuário mede cabeçalho e todas as páginas da timeline, conforme P-94; não reduzir silenciosamente a operação à primeira página. LCP permanece separado e pendente. A instância de API terminou com média de CPU de 93% acumulada desde o início do processo (aproximadamente um núcleo, não 93% da máquina de 16 CPUs), RSS 675094528 bytes. PostgreSQL em tmpfs, limitado a 2 CPUs; 11 conexões na amostra final, sem deadlocks. Não há prova de causa única ou equivalência de produção.

O snapshot intermediário base.interim-errors.json preserva nove respostas 500 em /availability, concentradas perto de 125 s após o primeiro HTTP. É snapshot, não substitui a janela/relatório finais. Conteúdo clínico, IDs de pacientes, credenciais e logs privados não foram preservados.

## Investigação por leitura de código, sem alterar a série viva

FindAvailability.execute faz conversões localInstant por regra/slot/profissional e varreduras de data.occupied para profissional e salas. Com 30 profissionais, mesmas datas/regras repetem conversões de calendário; a ocupação carregada cobre a janela de busca e lookahead. Isso é candidato a custo de CPU, não causa comprovada por perfil de execução. PrismaAvailabilityStore usa transação RepeatableRead para o snapshot e libera-a antes de gerar slots. PrismaIndicatorStore já agrega em PostgreSQL: não atribuir o problema a carregar todas as evoluções no Node sem evidência.

Arquivos lidos da primeira à última: find-availability.ts (207 linhas, 1–200/201–207), availability-store.ts (129), porta availability.ts (34), management-indicator-store.ts (179) e client.ts (8). Nenhum arquivo de produto foi modificado durante a série.

## Próximo passo condicionado ao fim da BE-051/P-106

Concluir os quatro cenários, conferir limite/limpeza e persistir resultados negativos antes de qualquer otimização. Depois, se a evidência confirmar custo na disponibilidade, tratar complemento coeso BE-019 separadamente: medir geração de slots com massa sintética representativa e avaliar memoização somente dentro da requisição para cálculos puros de calendário e índices locais de ocupação por profissional/sala. Preservar consentimento/autorização, leitura fresca, DST, bloqueios, encaixe e reserva atômica. Não aumentar timeouts, reduzir usuários, remover páginas ou afrouxar metas para aparentar aprovação. Registrar decisão antes de código e repetir medição comparável depois de testes relevantes. Isso ainda não é autorização para implementar outra spec enquanto P-106 estiver em execução.


## Pico medido

Pico com150 identidades terminou com k6 exit99 e métricas completas. Taxa de erro das operações 3.1485%, acima da meta; as sete latências também falharam. Pico de armazenamento observado1.342GB e limite superior2.231GB, sem guard acionado. Root /dev/shm/vidaplena-perf5gb-A9oOYP removido e ausência do container ded4fc9e-dbc6-4909-8445-1db852b56527 comprovada por consulta Docker bem-sucedida. Relatório completo preservado; terceiro cenário segue no mesmo processo.

O primeiro protótipo de calendário não executou: o guard detectou que a carga HTTP já havia começado. Nenhum resultado foi inventado. Diagnóstico71717/PID196002 aguarda especificamente o seed de data-3x e só então executará quatro pares de medições do helper puro com1200 chamadas repetindo40 horários. Não é prova de melhoria de endpoint; source/workload permanecem iguais.


## Carga 3× e diagnóstico isolado

Carga3× com150 identidades terminou exit99, erro de operações 2.6142% e sete latências acima das metas. Dados removidos e ausência de container/diretório conferida com sucesso. O quarto cenário está em andamento; não fechar P-106 antes de verificar sua limpeza.

71717 terminou0 durante o seed data-3x. Quatro pares do helper localInstant produziram hashes de timestamps idênticos:1200 chamadas originais,40 cálculos distintos no protótipo. Medianas 100.085ms e 3.007ms (razão 33.29). Resultado em37-local5gb-calendar-micro.json. É evidência sobre repetição de cálculo puro para uma data normal, não medição de endpoint, validação DST ou prova de causa exclusiva. Nenhum código de produto mudou.


## Fechamento da série reduzida

A tentativa original data-3x não gerou relatório válido por classificação incorreta de falha de amostragem; foi limpa. Repetição0bb8138 terminou com erro0,1038% dentro da meta e sete latências acima dos limites, sem falha do monitor. Os quatro relatórios completos e a limpeza final estão em39-local5gb-results.md/40-local5gb-final-cleanup.json. Os trechos anteriores descrevem checkpoints históricos. Nenhum código de produto foi otimizado por esta investigação.
