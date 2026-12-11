# BE-032 — projeção da timeline com menos leituras

A revisão foi limitada ao adaptador ClinicalRecordStore. Os nomes de profissional/usuário e especialidade passam a compor a consulta da página, limitada antes dos LEFT JOINs. A validação de cursor lê apenas ID, tipo e data. Contrato, campos da resposta, guard, locks, auditoria, filtros, cursor por paciente/filtro e páginas de30 permanecem iguais. Nenhuma mudança de schema, migração ou cache.

| Página | Leituras SQL antes → depois | Mediana das médias por lote antes → depois | Redução observada |
| --- | --- | --- | --- |
| first | 4 → 1 | 11.623 → 8.461 ms | 27.20% |
| next | 5 → 2 | 13.812 → 10.444 ms | 24.38% |

## Evidência e limites

A sondagem85 foi feita antes do código. A comparação87 usa a classe congelada de23cc0b4 no mesmo banco sintético e doze lotes alternados de30 leituras por variante, após dez de aquecimento. Sete cenários e70 itens equivalentes, incluindo datas/IDs/tipos empatados, nulos, autores inativos, nomes distintos, origem cifrada, filtros, vazio e erros de cursor. Os quantis do microensaio resumem médias por lote; não são p95 HTTP ou de chamadas individuais.

Novos testes de projeção verificam ordenação/cardinalidade/nomes e fronteiras de data/cursor. Regressão ampliada:155/156 inicialmente; única falha foi JSON.stringify de BigInt de auditoria em teste antigo de alertas. Asserções equivalentes de alertas/importação/resultados foram ajustadas para databaseJson, sem descartar campos; três arquivos repetidos38/38. São156 casos distintos aprovados em lotes, sem alegação de rodada única156/156.66/66 Node, lint de código535 e formatter/lint de sete arquivos aprovados. Sem tsc/build.

## Limpeza e continuidade

Três containers/diretórios próprios removidos; processos dos grupos exclusivos drenados antes da remoção. Conferência independente em86-timeline-regression-verification.json. Maior limite conservador observado 897028096 bytes, incluindo toda capacidade dos tmpfs PostgreSQL e margem, abaixo de5.000.000.000 bytes. Fonte legada, banco, dados e logs de trabalho removidos; apenas relatórios leves/fontes de ensaio/logs compactados permanecem.

A hipótese inicial de auditoria com bloqueio global foi descartada pelo código/migrations, sem alteração. O lock existente por paciente continua intacto. A próxima etapa BE-051 deve repetir o mesmo cenário HTTP; não atribuir ganho HTTP antes dessa coleta. P-107 segue sem resposta e o prontuário do teste k6 ainda inclui cabeçalho e todas as páginas. BE-051/052 oficiais e as latências negativas anteriores continuam parciais.

Proveniência: plano84, sondagem85, helper/logs/provas86 e comparação87. Nenhuma fonte de outro módulo de produção foi modificada.
