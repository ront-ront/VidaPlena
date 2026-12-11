# BE-030/P-109 — seleção da base assistencial

A escolha do vínculo conserva prioridade durante→pós→pré, expiração decrescente, filtro opcional de consulta e estabilidade nos empates. carePhaseCandidate reaproveita a classificação temporal anterior, mas não autoriza: carePhase mantém o cálculo/validação completo de careWindow antes de devolver a fase. basis ordena uma cópia dos candidatos pela fase potencial e valida com phase original até encontrar o primeiro elegível. Para todo candidato válido, fase potencial e final coincidem; candidatos inválidos continuam rejeitados, inclusive parent de shared_case.

Somente dois arquivos de produto mudaram: regra care-link e use case ManageCareLinks. Não houve cache, corte de vínculos, alteração do adapter/queries/locks, mudança de parâmetros, schema, contratos, auditoria, reconciliação, concessão ou urgência. Sessão/MFA/papéis/profissional continuam recarregados a cada chamada. Datas civis/DST continuam usando Temporal e a política atual.

## Evidência funcional

- Use case e regra de domínio da revisão a1636ec congelados em diretório exclusivo, com hashes em106. Comparação de **1.200 cenários determinísticos**, com três fusos, limites de janela, múltiplas fases/status, filtros, negações e compartilhamento: **708 autorizações e492 negações equivalentes**, incluindo vínculo/expiração/fase devolvidos e ordem do array original.
- Sete novos testes unitários com respostas esperadas explícitas: prioridade durante/pós/pré; maior expiração/empates; candidato potencial inválido; parent ausente/revogado/pré/expirado/alheio; filtro por consulta; ator/MFA/profissional removidos; limites e DST.
- **165 casos distintos de integração PostgreSQL aprovados em lotes**. Rodada inicial164/165; único erro em asserção antiga JSON.stringify de BigInt na auditoria de evolution-drafts. Substituída pelo helper databaseJson existente, sem remover campos ou a asserção de sigilo. Arquivo repetido12/12 aprovado. Não houve rodada única165/165 final nem mudança de código de produto após a primeira regressão.
- **73/73 Node** e lint de código backend549 arquivos/escopo6 aprovados. Rodada unitária inicial72/73 tinha fixture DST cuja janela armazenada começava depois da data exercitada; erro isolado reproduzido/preservado em106, fixture corrigida e suíte final73/73 passou. Primeiro stdout global foi truncado pelo tool, registrado explicitamente, sem inventar hash de log completo ausente. Nenhum tsc/build.

## Microensaio — não é p95 HTTP

| Vínculos por abertura | Mediana antes | Mediana depois | Leituras diagnósticas de timeZone antes→depois |
| --- | --- | --- | --- |
| 20 | 1,729 ms | 0,097 ms | 40→2 |
| 304 | 21,110 ms | 0,116 ms | 608→2 |

São medianas das médias de três chamadas por lote,16 lotes após dois aquecimentos, ordem antes/depois alternada. O diagnóstico timeZone usa getter separado da janela cronometrada; conta acessos à propriedade, não chamadas de phase ou tempo SQL/HTTP. Fixture pura com304 vínculos de domínio, sem I/O. Nenhuma meta M4 pode ser declarada cumprida por esses números. Dados brutos/original comprimido em107; fontes da versão antiga e logs em106.

## Recursos e limpeza

Dois ambientes PostgreSQL/diretórios próprios UUID, com capacidade limitada/margem e guard de5.000.000.000bytes. Maior teto conservador instrumentado **897.888.256 bytes**. Ambos removidos e ausência confirmada por listagens Docker exatas e diretórios ausentes; grupos de processos drenados e conferência independente final sem processo remanescente. Os testes unitários iniciais avulsos não receberam essa telemetria de pico; não atribuir a eles um pico não medido. Somente relatórios sanitizados/fontes auxiliares/logs compactados foram preservados. Nenhum recurso preexistente foi apagado.

## Rastreabilidade

RN-007/RF-016/RNF-012 em BE-030; plano105/P-109 antes do código. BE-051/052 oficiais continuam parciais; a última carga equivalente é a1636ec/resultado103. A próxima etapa deve medir novamente a mesma base, com operação integral de prontuário, mantendo fingerprint, política, workload,50 identidades,120s+600s e teto5GB com limpeza, antes de afirmar ganho na API.
