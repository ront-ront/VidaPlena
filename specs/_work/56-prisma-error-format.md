# Complemento BE-002 — formatação de erros no cliente Prisma

Origem: diagnóstico BE-051/55;43,08% das amostras ativas em frames próprios Prisma e4,69% no construtor de callsite Hn. O runtime instalado aloca Error nessa implementação; errorFormat=minimal escolhe o callsite sem captura. A [referência oficial Prisma ORM7](https://www.prisma.io/docs/orm/v7/reference/prisma-client-reference#errorformat) documenta a opção. Não foi comprovado ganho HTTP para esse ajuste.

## Decisão antes do código

Configurar errorFormat=minimal na factory createPrismaClient, sem alterar adapter, pool, consultas, esquema, migrations ou regras de autorização. É configuração interna do adaptador BE-002. Os erros HTTP continuam traduzidos/sanitizados pela camada existente; não remover códigos, metadados ou causas usados no mapeamento de conflitos.

Não adicionar parâmetro de ambiente, cache de permissões, feature preview de joins ou SQL novo. Nenhuma mudança de modelo exige migration porque não há DDL alterado.

## Verificação

- Benchmark em PostgreSQL descartável: comparar colorless (comportamento observado anteriormente) e a factory com minimal. Alternar ordem, aquecer, registrar igualdade integral das respostas e códigos/metadados de erros únicos/FK/registro ausente. Esse benchmark não aprova SLO HTTP.
- Regressões de identidade, autenticação/autorização, auditoria, reservas/consulta, evolução e relatórios; testes Node e lint pertinentes, sem tsc/build.
- Remover container, banco, arquivos e logs privados próprios; preservar somente resultado sanitizado. Manter teto5GB, evitando os problemas do wrapper du anterior.
- Atualizar matriz e registrar commit da entrega antes de voltar à BE-051 e à medição HTTP. Pergunta P-107 não bloqueia essa melhoria equivalente; definição integral atual permanece.

Estado: implementação/verificação em andamento; nenhum ganho ou aceite adicional declarado.


Primeira regressão48casos:42 aprovados, seis falhas. Cinco decorrem de banco-base novo sem migrations (os testes antigos de identidade/auditoria usam diretamente TEST_DATABASE_URL); preparar migrations no controle descartável antes da repetição. A sexta é fixture auth antiga sem FILE_STORAGE_PATH/EMAIL_MAILBOX_PATH próprios: tentou inicializar ledger compartilhado com chave de teste diferente e recebeu erro de autenticação da cifra. Corrigir somente o fixture para diretório temporário exclusivo; não ler, limpar ou alterar o armazenamento preexistente. Fonte auth283linhas lida integralmente. O resultado negativo58 será preservado e os três arquivos afetados serão repetidos.


## Resultado final

Factory configura minimal; mudança de produção de uma linha, sem DDL/contrato novo. O benchmark preservou todas as respostas e os códigos/metadados P2002/P2003/P2025.12batches de50 consultas por variante, dez aquecimentos e ordem alternada. Medianas observadas:5,2526ms colorless e5,0552ms minimal (razão1,039). A variação entre batches é ampla; esse resultado não comprova melhora HTTP nem fecha SLO. Fonte/hashes/resultados em57-prisma-format-benchmark.json.

Regressão:42/48 inicialmente; banco-base sem migrations e fixture auth fora do diretório descartável corrigidos. Repetição dos três arquivos:8/8. Os48 casos distintos passaram em lotes, sem alegar nova rodada única48/48.66/66 Node, lint de código518arquivos e lint/formatter do escopo3arquivos passaram. Evidências58/59 preservam também a rodada negativa. Auth agora usa mkdtemp próprio para arquivos/e-mails e remove esse diretório; armazenamento preexistente não foi lido nem limpo na repetição.

Dois containers/diretórios próprios removidos e ausência conferida por comandos Docker bem-sucedidos. Logs privados próprios compactados/sanitizados e removidos de /tmp. Pico conservador medido na primeira execução1.164.525.568bytes, abaixo5GB. O fixture do benchmark foi descartado após a comparação.

Reprodução do benchmark (apps/backend, Node22 e TEST_DATABASE_URL de controle descartável _test):

```bash
DOTENV_CONFIG_PATH=/dev/null node --import tsx tests/benchmarks/prisma-error-format.ts /caminho/absoluto/novo/resultado.json
```

A saída usa criação exclusiva. O helper cria banco próprio/migrations e o remove; o controle também deve ser dedicado ao ensaio. Próxima etapa pode investigar consolidação equivalente das leituras de autorização, que continuam consumindo chamadas ao Prisma/driver, antes de repetir medições HTTP. Isso pertence a complemento BE-005 separado; ainda não implementado. P-107 permanece sem resposta e a medição integral do prontuário não foi reduzida.
