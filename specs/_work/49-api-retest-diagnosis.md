# BE-051 — observações da repetição após BE-019

Estado inicial: diagnóstico por leitura durante a sessão39316; relatório final ainda pendente. Nenhum arquivo de produto foi alterado durante a medição. Não tratar amostra intermediária como aceite.

## Evidência intermediária

Após o aquecimento, uma amostra das durações Pino mostrou solicitação de relatório como rota mais lenta e disponibilidade com p95 menor que no ensaio anterior. Esse tempo do servidor não substitui o tempo de operação do k6 nem inclui todas as páginas do prontuário. A conclusão usa os relatórios finais.

Uma consulta somente de leitura no PostgreSQL próprio encontrou oito conexões aguardando advisory lock. Outra mostrou chave775001 com três pedidos exclusivos em espera, dois compartilhados concedidos e um compartilhado em espera. São snapshots, não prova de causa exclusiva; nenhum lock foi retirado. Essa chave protege alterações de consentimento/identidade e outras operações. Não afrouxar a barreira de autorização para melhorar um benchmark.

## Código conferido, sem mudança

- `management-indicators.ts`70linhas, `read-management-indicators.ts`134 e `management-indicator-store.ts`179: regras de projeção/supressão e agregação/capacidade em SQL. Não há cálculo de grade em loop JavaScript nesse caminho.
- `report-csv-renderer.ts`322linhas (1–200/201–322): estimativa e streaming por cursor; indicadores usam agregação. Não foi demonstrado um N+1 por paciente.
- `manage-reports.ts`284linhas (1–200/201–284) e `report-store.ts`465linhas (1–200/201–400/401–465): geração síncrona limitada, jobs/leases, conferências de autorização e invalidação. O stamp lê versão de termo/sequência agregada em uma consulta; não carrega todos os pacientes no Node.
- `audit-writer.ts`30linhas e `access-store.ts`208linhas (1–200/201–208): escrita append-only e leitura fresca da sessão. `principal` não usa automaticamente o lock exclusivo global; `withLock` o utiliza para mutações administrativas. Não atribuir a serialização a todas as leituras sem identificar o chamador.

Arquivos acima lidos da primeira à última. Nenhum ajuste de relatório, RBAC, autenticação ou auditoria foi implementado nessa investigação.

## Próximos passos condicionais

Coletar relatório final, conferir comparação de massa/política e limpeza antes de escolher outro complemento. Se persistir saturação, obter perfil de CPU e amostras de espera em execução diagnóstica separada, com carga/massa declaradas e temporários próprios, para identificar trabalho efetivo. Não mudar timeouts, reduzir páginas, remover auditoria ou aumentar limiares como substituição de correção. LCP do produto tem roteiro separado em48; não executar frontend/browser durante a carga atual.


Resultado final:50-api-after-availability-results.md. Disponibilidade atingiu meta local com1.383,45ms; demais seis operações ainda falham. Todos os temporários próprios foram removidos. A amostra de locks não foi usada para afirmar causa exclusiva nem autorizar remoção da barreira775001.
