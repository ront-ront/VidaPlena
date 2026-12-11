# BE-051 — diagnóstico de CPU após a repetição base

Origem: seis metas de latência ainda falham no relatório50, apesar da melhora local da disponibilidade. Somente diagnóstico da BE-051; nenhum arquivo de produto será alterado durante a coleta.

## Execução

- Nova fixture local-5gb-base,50 identidades e workload existente, com autorização/auditoria/constraints mantidas.
- 120s de aquecimento e60s estáveis, com profiler habilitado. A janela estável é curta exclusivamente para diagnóstico; não substitui o ensaio oficial de600s nem serve para aprovar SLO, pico ou crescimento. Metas não são modificadas.
- Node22.22.0 verificado diretamente: `--cpu-prof`, `--cpu-prof-dir` e `--cpu-prof-name` são aceitos em NODE_OPTIONS. Não generalizar o resultado do Node20 padrão do shell.
- Usar NODE_OPTIONS somente nos processos próprios, com diretório privado novo. Identificar o PID exato do servidor pelo módulo ops/performance/server.ts; analisar seu perfil, sem confundir com Yarn, seed, Prisma CLI ou coordenador.
- Orçamento total5GB com reserva dos tmpfs PostgreSQL e margem; monitorar também os perfis externos ao diretório interno do runner. Interromper/limpar em excesso ou falha.
- Guardar revisão, políticas efetivas, duração, hashes e resultado sanitizado. Distinguir tempo ativo, idle e GC; amostras do profiler são indicativas, não duração por endpoint.
- Remover bancos, arquivos, containers, ferramentas e perfis temporários ao terminar. Preservar somente resumo e, se pequeno e sem conteúdo sensível, perfil API compactado para inspeção reproduzível.

## Decisão posterior

Escolher correção somente depois de identificar trabalho dominante. Locks observados em49 não autorizam enfraquecer consentimento ou autorização. Uma eventual correção de produto será registrada e implementada na spec correspondente, depois de concluir esta coleta. LCP do produto permanece outra etapa da BE-051, conforme48.


Conferência durante a coleta: o Node também gera perfis de workers (threads1/2). A seleção inicial por PID único do wrapper é insuficiente. Captura auxiliar48222 preserva o arquivo completo do PID da API/thread0 via inotify, sem mover/modificar perfis ou reiniciar a carga. A análise pode ser concluída offline sobre esse artefato caso a seleção original falhe. Formato/saída no encerramento conferidos na [documentação Node22.22.0](https://nodejs.org/download/release/v22.22.0/docs/api/cli.html#--cpu-prof); Node usado verificado no executável.
