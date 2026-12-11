# Complemento BE-019 — custo da geração de disponibilidade

## Origem e limite

RF-006/RN-003/RNF-009, BE-019 e resultados negativos da BE-051/P-106. A série reduzida e sua limpeza terminaram no commit d894819; agora é tratado somente o cálculo de disponibilidade. Não alterar contratos, políticas, transações, autenticação, reserva atômica ou metas de desempenho.

## Decisão anterior ao código

- Converter cada combinação de data civil, horário e fuso uma vez por execução. Preservar `localInstant` e rejeição de horários inexistentes/ambíguos; nunca avançar no calendário usando aritmética UTC como substituição.
- Agrupar o snapshot de ocupação por profissional e por sala. A ocupação de uma sala por profissional de outra especialidade continua relevante. Intervalos permanecem semiabertos; remoto não exige sala.
- Converter bloqueios uma vez por execução. Nenhum resultado de disponibilidade ou estado de autorização é compartilhado entre requisições; cada execução chama o store novamente.
- Não modificar o adaptador Prisma, o snapshot RepeatableRead, filtros, ordenação, antecedência, duração, próxima data ou confirmação BE-020/021.

## Verificação planejada

Testes objetivos de fusos/datas distintos, DST inexistente/ambíguo, fechamento24:00, salas ocupadas por outro profissional, modalidade remota e atualização de snapshot entre chamadas. Regressões existentes e lint, sem tsc/build.

Benchmark reproduzível do use case completo com store em memória, comparando a versão d894819 e a nova versão, dados determinísticos e igualdade integral de respostas. Registrar revisões/hashes, contagens, ordem alternada, tempos e limites. Esse resultado mede CPU do use case; não substitui o ensaio HTTP/BE-051 nem fecha meta de referência.

Estado inicial: implementação pendente. Nenhum ganho de endpoint comprovado. Perguntas clínicas/jurídicas existentes não são alteradas por esta otimização interna.


Primeira medição42: respostas integrais idênticas; medianas presencial233,05→112,65ms e remoto125,01→24,15ms. A disponibilidade global de salas no mesmo intervalo ainda é reavaliada por profissional. Próximo ajuste interno: memorizar esse booleano por início/fim apenas no mesmo snapshot, incluindo resultados false, sem compartilhar entre requisições. Manter a primeira medição e executar nova comparação antes de fechar o complemento.


Regressão ampliada encontrou erro preexistente no teste BE-029: JSON.stringify de AuditEvent agora inclui sequência BigInt e falha antes da asserção de sigilo. Ajuste somente no teste, usando replacer BigInt→string para manter a inspeção de todos os campos; nenhuma lógica de importação ou auditoria será alterada. O primeiro resultado negativo será preservado e o arquivo afetado repetido. PostgreSQL descartável da regressão usa WAL max128MiB/min32MiB para respeitar o tmpfs512MiB; configuração restrita a esse container de testes.


## Resultado do complemento

Implementação concluída: cálculos de calendário e disponibilidade global das salas reutilizados somente dentro da requisição; índices de ocupação por profissional/sala e bloqueios convertidos uma vez. Nenhum estado compartilhado entre requisições e nenhuma alteração em contratos, Prisma, autenticação, auditoria ou reserva transacional.

| Modalidade | Mediana anterior (ms) | Mediana atual (ms) | Razão anterior/atual |
| --- | --- | --- | --- |
| onsite | 267.34 | 33.46 | 7.99× |
| remote | 123.91 | 25.52 | 4.85× |

Benchmark44:12 amostras por variante/modalidade, três aquecimentos, ordem alternada,30 profissionais/5 salas/1500 intervalos;900 slots presenciais e1150 remotos. Todas as respostas iguais à revisão d894819; fonte/benchmark identificados por hash. Mede somente o use case com store em memória, sem alegação de p95 HTTP ou referência. Primeira medição42 preservada.

66/66 testes Node, nove de disponibilidade incluindo seis novos casos, passaram sem skips. Lint de código510 arquivos e lint/formatter dos quatro arquivos alterados passaram. Regressão ampliada:73/74 inicialmente; falha exclusiva de serialização BigInt no teste de importação foi corrigida e o arquivo repetido14/14. Os74 casos distintos passaram em lotes; nenhuma alegação de nova rodada única74/74. Resultado original43 e repetição45 preservados. Dois containers/diretórios próprios removidos com ausência confirmada, sem tocar recursos preexistentes; dois logs temporários unit/lint arquivados e removidos.

Próximo passo: retomar BE-051 e medir a API com o mesmo cenário local base, workload, metas e teto5GB, removendo novamente os temporários ao fim. Metas p95 e BE-051/052 continuam parciais até evidência apropriada.


Reprodução do benchmark (Node22, diretório apps/backend):

```bash
node --import tsx tests/benchmarks/availability.ts d894819 /caminho/absoluto/novo/benchmark.json
```

A saída usa criação exclusiva, sem sobrescrever relatório existente. O fonte antigo é lido do Git, apenas seus imports são resolvidos para o workspace e a cópia temporária é removida em finally. Não usa banco, credenciais ou dados reais.
