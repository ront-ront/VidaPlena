# Objetivo revisado — validação local da M4 com até 5 GB

**Origem:** instrução do usuário em 10/12/2026 para reduzir o teste a 5 GB e liberar o espaço depois da validação.
**Estado:** validação reduzida BE-051/P-106 concluída em 11/12/2026, com quatro cenários medidos e todos os temporários próprios removidos. Metas de latência falharam; M4 integral permanece parcial. Resultado em `39-local5gb-results.md`, limpeza em `40-local5gb-final-cleanup.json`.

> Retomar a validação local da M4 com uma massa reduzida, usando no máximo 5 GB de dados temporários do ensaio. Executar os testes pertinentes, registrar resultados e limites, corrigir os problemas encontrados dentro da spec responsável e remover os arquivos e bancos criados exclusivamente pelo teste ao terminar, inclusive em caso de falha.

## Condições de execução

- Considerar 5 GB como 5.000.000.000 bytes no total: anexos, banco e artefatos temporários próprios. Planejar margem para WAL, logs e arquivos intermediários; verificar viabilidade antes de alocar. Não gerar 5 GB de anexos e somar o banco por fora.
- Criar perfil local próprio da BE-051 com massa proporcionalmente menor. Manter prontuário pesado, anexos reais, autorização, auditoria e reserva concorrente. Não substituir arquivos por vazios ou deduplicados.
- Executar cenários sequencialmente e liberar cada massa antes da próxima. Registrar tamanho máximo medido, contagens, carga, percentis e falhas. Metas de latência permanecem visíveis; resultado negativo não vira aprovação.
- Preservar somente relatórios leves e sanitizados no repositório. A limpeza deve ocorrer também em erro/interrupção e atingir apenas recursos identificados como criados pela execução; não apagar banco, volume, arquivo ou container preexistente do usuário.
- Demonstrar a limpeza por conferência dos diretórios/bancos e do espaço liberado. Não confundir limpeza de arquivos com retorno imediato de todo espaço interno de um volume PostgreSQL compartilhado; preferir recursos descartáveis próprios quando necessário.
- Atualizar README, matriz e auditoria com a diferença entre validação reduzida e massa original. A validação local não comprova os cenários originais de 20/60 GB nem homologação de produção.
- BE-052 permanece uma etapa separada: reduzir armazenamento não comprova 40 chamadas, qualidade em rede real ou a matriz restante de navegadores. Não enfraquecer essas metas silenciosamente.
- Seguir uma spec por vez; usar lint para verificação estática, nunca tsc. Criar commits ao concluir entregas, conforme autorização vigente.
