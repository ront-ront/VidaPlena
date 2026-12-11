# BE-051 — diagnóstico CPU preservado e limpeza conferida

## Resultado e limites

Captura da API exata, PID522538/thread0, na revisão146c7b6. Perfil de187,83s com172.561amostras:119.947ativas e52.614idle. Contadores por frame conservam todas as amostras; percentuais abaixo usam contagem de amostras ativas, não duração de endpoint. Inclui startup, aquecimento e carga interrompida. Não substitui ensaio completo nem aprova SLO.

| Categoria de execução própria | Amostras | % das amostras ativas |
| --- | --- | --- |
| Prisma | 51679 | 43.08% |
| native/other | 26505 | 22.10% |
| Node internals | 11978 | 9.99% |
| PostgreSQL driver | 10265 | 8.56% |
| application | 6885 | 5.74% |
| Temporal | 6236 | 5.20% |
| GC | 5375 | 4.48% |
| WASM | 1024 | 0.85% |

As categorias são determinadas pela URL do frame próprio. Prisma43,08% não é tempo de SQL no PostgreSQL; latências de banco e espera por locks requerem evidência separada. Há um delta de tempo negativo de3µs no perfil V8; a análise principal conta amostras e não depende de normalizá-lo. Posições são as do runtime transformado, sem validação de source maps.

## Interrupção do coletor e preservação

O wrapper Python adicional usou du sem repetir falha transitória e encontrou um arquivo de caixa de e-mail renomeado/removido. A carga foi interrompida; o runner registrou INTERRUPTED, guard de espaço false e nenhum relatório HTTP final válido. A medição original completa146c7b6 permanece intacta. O limite superior registrado pelo wrapper foi2.296.041.472bytes, abaixo do teto5GB; nenhum excesso de orçamento foi demonstrado.

A seleção inicial por PID também não distinguia threads. A captura auxiliar48222 preservou o arquivo exato da API/thread0 por evento de fechamento antes da remoção dos temporários, sem mover/modificar perfis e sem repetir a carga. O perfil original compactado tem816.395bytes; hash original e do arquivo estão em54-cpu-main-profile-capture.json. Análise offline usa esse mesmo arquivo.

A primeira remoção do diretório externo concorreu com o finally de um descendente e falhou com ENOENT. Após confirmar término dos PIDs próprios e ausência do container exato por comando Docker bem-sucedido, o restante do diretório próprio foi removido, tolerando entradas já removidas. Diretórios interno/externo, container, ferramentas e processos próprios foram conferidos ausentes. Nenhum recurso preexistente foi apagado.

Lição para próxima execução: reutilizar o medidor com retry já validado na BE-051, contabilizar todo o diretório externo e aguardar efetivamente os descendentes antes de remover o pai. Não interpretar falha do du como excesso de espaço nem falha de coleta como morte presumida do processo.

## Próxima correção candidata, ainda não implementada

No perfil, o construtor Hn do runtime Prisma representa4,69% das amostras ativas. O código instalado mostra alocação de Error para capturar callsite; o factory de errorFormat=minimal seleciona a implementação sem esse callsite. createPrismaClient atualmente configura apenas adapter e usa o formato padrão. Isso sugere avaliar a opção suportada errorFormat=minimal em complemento coeso BE-002, com regressões de códigos/metadados de erros, autenticação, reservas e auditoria. Nenhum ganho foi comprovado para essa opção e nenhum arquivo de produto foi alterado neste diagnóstico.

Context7 skill consultada, mas nenhuma ferramenta Context7 está exposta nesta sessão; fonte alternativa: [referência oficial Prisma ORM7/errorFormat](https://www.prisma.io/docs/orm/v7/reference/prisma-client-reference#errorformat). A documentação confirma a opção, não afirma ganho de desempenho. A evidência do callsite vem do código/runtime instalado e do perfil local. Estratégia de joins não foi alterada; não habilitar feature preview global para tentar obter aprovação.

## Evidências e pendências

Artefatos em `apps/backend/ops/performance/evidence/diagnostic-cpu-20261211/`: perfil API compactado, cpu-summary.json, cleanup/growth parciais do runner e log sanitizado. Estado final52, posse/handles53 e captura54. Ambos os handles70574/48222 estão terminais/coletados; não reiniciar por causa do antigo phase=running do arquivo interrompido.

Pergunta P-107 em04-open-questions.md pede ao usuário esclarecer se abertura de prontuário inclui todas as páginas ou a primeira tela pronta. Até resposta explícita, permanecem as métricas integrais atuais. A investigação de custo da infraestrutura e o LCP real em48 podem continuar sem depender dessa resposta. BE-051/052 e objetivo M4 permanecem parciais.
