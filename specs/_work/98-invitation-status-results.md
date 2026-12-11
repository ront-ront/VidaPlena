# BE-010/P-108 — elegibilidade de convite sem exclusão entre leitores

O GET de busca presencial conserva a mesma projeção e elegibilidade de P-67. Apenas patientInvitationStatus usa a nova porta estreita PatientInvitationReader, em transação com lock775001 compartilhado. Nenhum mutador é entregue ao callback. A leitura mantém principal/MFA/papéis/status/consentimento atuais, sem cache, e atualiza a atividade da sessão como antes; não é SQL READ ONLY.

Reenvio, aceite, seed, alterações administrativas e consentimento continuam nos caminhos exclusivos existentes. A leitura não adquire lock de destinatário; a escrita conserva esse lock. O POST revalida tudo antes de consumir convites/enfileirar outro. Mesma sessão ainda pode serializar pela atualização de atividade; o ensaio concorrente usa atores distintos. Sem alteração de contrato HTTP, esquema, migration, política, cifragem, outbox ou auditoria.

## Verificação

- 14 cenários comparados com o adapter congelado do commit766f754: respostas/erros idênticos para invited/active/inactive/locked, papel ausente/alterado, falta de conta, falta de paciente, consentimento recusado/revogado/termo novo e ator com MFA/sessão inválidos.
- Nove testes PostgreSQL novos: dois atores leem o mesmo paciente enquanto o primeiro mantém a transação; entrega com lock de destinatário não bloqueia a leitura; status/papel do alvo/papel do ator/sessão/consentimento aguardam o leitor compartilhado e valem na consulta seguinte; reenvio permanece exclusivo/atômico; MFA fresco e atividade preservados.
- Regressão final única: **31/31 integrações**, incluindo os nove casos novos, convites de paciente/internos, cadastro, consentimento/publicação, auth, acesso e recuperação. **66/66 Node**. Lint de código backend542 arquivos e lint/formatter dos sete arquivos do escopo aprovados. Sem tsc/build.
- Primeira tentativa do benchmark falhou antes das consultas por top-level await incompatível com CommonJS; corrigido no script. Segunda tentativa concluiu benchmark e30/31 integrações; fixture antiga de cadastro usava diretório padrão, causando erro ao abrir ledger cifrado com chave aleatória. Foi isolada em diretório exclusivo; nenhum conteúdo/default foi apagado pela correção. A rodada final31/31 passou. Todos os logs negativos permanecem em96; não omitir nem somar resultados sobrepostos.

## Microensaio local — não é p95 HTTP

| Medida | Amostras por revisão | Antes | Depois |
| --- | --- | --- | --- |
| Mediana do use case sequencial | 30, após6 aquecimentos | 18,285 ms | 16,853 ms |
| Mediana do tempo total de lote com8 atores distintos | 10, após2 aquecimentos | 128,133 ms | 45,938 ms |

Ordem antes/depois alternada, mesma fixture sintética e classe anterior carregada de git766f754. O lote mede duração integral das oito chamadas, não percentil de chamadas HTTP. Valores brutos em97-invitation-comparison.json e original comprimido; metadados e hashes em96. Ganho observado não certifica metas sob carga ou estabilidade estatística. BE-051 deve medir novamente o mesmo roteiro para avaliar o efeito na API.

## Recursos e limpeza

Três ambientes próprios UUID: tentativa inicial, comparação e regressão final. PostgreSQL tmpfs limitado, sem volumes persistentes; orçamento5.000.000.000bytes. Maior teto conservador **896.286.720 bytes**, incluindo capacidade do banco e margem. Todos os containers/bancos/diretórios próprios removidos; conferências independentes retornaram listagem Docker vazia para nomes exatos e ausência dos diretórios. Grupos de processos drenados; nenhum processo do ensaio final permaneceu. Somente fontes auxiliares, logs compactados e relatório sanitizado preservados. Não houve limpeza de diretório padrão ou recurso preexistente.

## Rastreabilidade e limites

RF-001/RNF-016, complemento BE-010/P-67; BE-007 lida como dependência, sem mudar provisionamento interno. Plano95 e decisão P-108 registrados antes do código. BE-051/052 e metas oficiais M4 continuam parciais. Não interpretar esse microensaio como homologação; próxima medição deve preservar massa, identidades, duração, metas, operação integral de prontuário e teto5GB/limpeza.
