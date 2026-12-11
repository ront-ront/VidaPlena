# Complemento BE-005 — leitura consolidada da autorização

## Evidência e escopo

A sondagem anterior ao código (`60-principal-query-count.json`, revisão ff2f7cb) observou quatro SELECTs por leitura interna: sessão, usuário, papéis e permissões. Com atualização da atividade, cinco comandos. Banco e diretório próprios foram removidos e a ausência verificada.

Consolidar somente esses quatro SELECTs em um SELECT parametrizado no adaptador Prisma, retornando os campos consumidos por readPrincipal. Não alterar contratos, migrations, política, locks de mutações, consentimento, MFA, limites de inatividade ou atualização condicional da atividade. Não introduzir cache entre requisições. O SELECT único oferece um snapshot para sessão/conta/grants; os demais guards e revalidações transacionais continuam existentes.

O Prisma ORM7 documenta `$queryRaw` com tagged template e parâmetros vinculados: https://www.prisma.io/docs/orm/v7/prisma-client/using-raw-sql/raw-queries . Os nomes de tabela/coluna são literais do adaptador, nunca entrada dinâmica. PostgreSQL é o banco definido na arquitetura. Sem preview feature ou biblioteca adicional; TypedSQL exigiria geração/configuração adicional para uma consulta estática curta.

## Verificação antes de aceitar

- Integração real: sessão ausente/de outro usuário, conta inativa, expiração, MFA, corte exato de inatividade, grants/revogações frescos, consentimento pendente/ativo/revogado, chamada transacional e atualização condicional da atividade.
- Comparação com função anterior congelada de ff2f7cb, mesma massa sintética e Prisma minimal; igualdade do principal, contagem SQL e doze lotes alternados por variante. Sem inferir p95 HTTP a partir de microbenchmark.
- Regressão dos consumidores de autorização (identidade, acesso, login, consentimento, agenda, clínica, relatórios e vídeo), testes Node e lint; nunca tsc/build.
- Banco Docker e diretório temporário exclusivos; capacidade de arquivos PostgreSQL limitada, total conservador abaixo de5GB. Logs compactados e relatório pequeno preservados; apagar fonte temporária, massa, container e diretório ao concluir, com prova de ausência. Não acessar .env ou dados da clínica.

## Limites

A meta integral do prontuário permanece igual enquanto P-107 não for respondida. Este complemento não encerra os aceites oficiais BE-051/052. Ganho HTTP só pode ser afirmado após novo ensaio do mesmo workload.

## Resultado da medição isolada

`62-principal-snapshot-benchmark.json`: mesma resposta de principal e grant, baseline congelada de ff2f7cb com imports relativos resolvidos para caminhos absolutos no arquivo temporário. Prisma instalado7.10.0/Node22.22.0. Doze lotes alternados de50 leituras por variante, após dez de aquecimento. Nenhum parâmetro SQL ou segredo gravado nos eventos de contagem.

| Modo | Comandos antes → depois | Mediana antes → depois | Razão observada |
| --- | --- | --- | --- |
| Sem touch |4→1 |5,420→2,181ms |2,486× |
| Com touch |5→2 |4,939→2,162ms |2,284× |

As duas modalidades usam dados e janelas iguais dentro de cada comparação. A diferença entre as medianas dos dois modos não mede custo marginal do touch: foram fases distintas, com ruído do ambiente. O resultado é diagnóstico sequencial em banco pequeno, sem aceite HTTP/SLO.

Primeira execução específica:5/6 passaram; a falha foi apenas a asserção /^SELECT/ ignorar o espaço/quebra inicial da tagged template. Log/prova63 preservados; banco/diretório removidos. Após trimStart na asserção,6/6 passaram, incluindo grants frescos, revogação concorrente antes do touch e consentimento. A regressão ampliada e limpeza final da repetição serão registradas em65 antes de aceitar o complemento.


## Fechamento do complemento

- Regressão65:116/119; três testes antigos tentavam JSON.stringify de AuditEvent.sequence BigInt. Replacer decimal adicionado somente às asserções; a checagem contra vazamento de conteúdo clínico permanece integral.
- Regressão66 após isso:118/119; falhou a expectativa exclusiva de video.participant_disconnected. O código existente também registra video.connection_recovered/transport_lost se o reconciliador observar a perda primeiro (ManageVideoSessions.reconcile). A prova antiga não preservou a linha alternativa do banco, portanto essa corrida é a explicação pelo código, não um dump confirmado da falha.
- Asserção final exige evento de perda para o MESMO participante, aceitando somente os dois caminhos já auditados; a recuperação exige reasonCode=transport_lost. Arquivo vídeo completo67:11/11 e evento observado video.participant_disconnected. Nenhuma implementação BE-045 modificada.
- Seis casos específicos +119 consumidores distintos aprovados em lotes;66/66 Node,lint520 sem formatter nos quatro JSONs históricos congelados, e formatter/lint dos sete arquivos de código alterados aprovados. Não afirmar rodada única125/125.
- Sondagem60 e quatro verificações63/65/66/67: todos os containers e diretórios exclusivos ausentes na conferência independente. Maior teto conservador896.942.080bytes (<5.000.000.000); fonte legada, massa e logs de trabalho removidos. Apenas código, relatórios leves e logs compactados permanecem.

A alteração de produção continua limitada ao adaptador BE-005. Próxima etapa é BE-051, com ensaio HTTP equivalente após o commit; não alterar P-107/metas para obter resultado favorável.
