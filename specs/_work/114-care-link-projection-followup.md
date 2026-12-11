# BE-051 — observação de código durante a repetição pós-BE-030

A repetição atual111/112 continua sem observador SQL, profiler, navegador ou testes paralelos. Houve somente leitura de código. A escolha de fase já foi otimizada/verificada no commit4f65e8c; não misturar outro complemento durante a medição.

PrismaCareLinkStore e a porta CareLinkTransaction permanecem sem diferença em relação a a1636ec (git diff --exit-code confirmou). tx.links tem apenas dois consumidores de produto encontrados no disco: ManageCareLinks.basis e a escolha do parent em grant. O adapter usa include de appointment inteiro e parent inteiro com appointment, e spreads em projectLink/projectAppointment; o encontro relacionado já seleciona apenas endedAt. CareLinkRecord/CareAppointment declaram uma projeção menor do que os objetos completos retornados por include.

Caso o resultado final ainda justifique investigação, uma candidata BE-030 separada é selecionar explicitamente os campos declarados dessas portas apenas em links, preservando todos os candidatos, parent, clinicalEndedAt, janelas, status e identidade. Manter páginas/concessões fora desse refinamento quando possível. Ajustar tipos de projectLink ao mínimo comum não permite omitir campo usado pelos consumidores. Não impor filtro ativo/LIMIT que troque a autorização vigente por um histórico incompleto.

Antes de implementar: conferir schema e todos os campos/consumidores, congelar adapter anterior, comparar projeção declarada completa e base escolhida (incluindo parent/encounter encerrado), medir SQL real de20/304 vínculos e rodar regressões. Campos extras hoje carregados podem exigir normalização explícita na comparação, mas nenhum payload HTTP pode mudar. Não afirmar causa das latências ou ganho por haver sobreleitura. Nenhum código, spec de contrato ou aceite foi alterado por esta observação; ainda é BE-051 em andamento.

## Encerramento solicitado pelo usuário

Após a coleta113, o usuário esclareceu que usará o projeto apenas localmente na apresentação da disciplina e não pretende mantê-lo. Esta hipótese não será implementada. Não iniciar novos ensaios/otimizações a partir deste registro sem novo pedido; encerramento em115-local-demo-closeout.md.
