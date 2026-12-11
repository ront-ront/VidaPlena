# Complemento BE-032 — projeção dos nomes na timeline

## Evidência e decisão antes do código

A revisão23cc0b4 mantém seis latências HTTP negativas no registro72, incluindo histórico integral pesado. A leitura atual foi conferida por completo: AuditWriter30 linhas, ClinicalRecordStore264, ReadClinicalRecord211, CareLinkStore348, EmergencyAccessStore253, AuthorizeClinical83 e ManageCareLinks282. A auditoria não possui o bloqueio global inicialmente investigado; essa hipótese foi descartada pelo código/migrations. Existe lock por paciente, que não será alterado neste complemento.

Na timeline, após selecionar a página, o adaptador busca profissionais/usuários e especialidades separadamente. Medir primeiro a quantidade real de comandos em PostgreSQL, sem presumir contagem do include Prisma. Só depois consolidar a hidratação dos nomes numa projeção SQL da página limitada, se a equivalência for comprovada. Não atribuir o p95 HTTP ao trecho sem nova medição.

## Escopo autorizado

BE-032, requisitos RF-016/RF-022/RN-007/RNF-009. Fontes: contrato compartilhado M2/P-58, modelo M2/índice clínico, política de acesso, DRS §§3.3.1/3.3.7/4.3.1. Nenhuma mudança de contrato, schema, migrations, limite30, filtros, ordenação date/id/type, cursor por paciente/filtros, cifragem, projeção ou permissões. Guards, locks e auditoria por página permanecem.

Hipótese de implementação: limitar31 candidatos antes dos LEFT JOINs de profissional/usuário/especialidade e ordenar explicitamente o resultado final. Selecionar somente date/id/type para validar o cursor; não transportar seus resumos cifrados desnecessariamente. Preservar nomes de autores inativos, valores nulos e fallback existentes; não selecionar senha/e-mail ou outras colunas de User.

## Verificação

- Sondagem do adaptador em banco/migrations próprios; índice com resumos históricos sintéticos, consultas concluídas, autores/especialidades diferentes/nulos, empates de datas e mais de duas páginas. Não representa prontuário clínico válido ou cenário oficial de desempenho.
- Comparação com classe anterior congelada de23cc0b4: todas as páginas, filtros/cursor, nomes/origem/modalidade e erros equivalentes no mesmo banco. Contagem SQL sem parâmetros e lotes alternados de tempo sequencial; diagnóstico, sem aceite SLO.
- Integrações HTTP clínicas existentes verificam autorização/urgência, paginação/paciente/filtros e auditoria/rollback. Testes Node e lint, nunca tsc/build.
- Um banco Docker e diretórios novos, capacidade limitada e total abaixo de5GB. Limpar fonte legada, banco, logs de trabalho e temporários ao terminar; preservar relatórios leves e provar ausência por comandos bem-sucedidos.

P-107 continua sem resposta. A operação HTTP ainda percorre cabeçalho e todas as páginas. BE-051 oficial e BE-052 permanecem parciais, independentemente do microensaio.


## Resultados já observados

Sondagem85 anterior à alteração: quatro leituras SQL na primeira página e cinco na seguinte. Comparação87 após a projeção: uma e duas, respectivamente. Sete cenários (primeira/seguinte, tipo histórico, consultas, especialidade, intervalo e vazio), todos70 itens e erros de cursor de outro paciente/filtro iguais à classe congelada no mesmo banco. Autores inativos, labels distintas, campos nulos e empate date/id/type preservados.

Doze lotes alternados de30 páginas por variante, após dez de aquecimento: mediana das médias por página de cada lote11,623→8,461ms na primeira e13,812→10,444ms na seguinte. Os campos p50Ms/p95Ms do microrelatório são quantis das médias por lote, não percentis de latência HTTP ou de páginas individuais. Não aprovar SLO por esse ensaio.

A regressão ampliada confirmou uma falha antiga de teste ao serializar AuditEvent.sequence BigInt em alertas. Asserções equivalentes em alertas, histórico importado e resultados usam agora databaseJson, preservando todos os campos/checagem de vazamento; não alteram auditoria de produção. Repetir os três arquivos após o lote em execução, sem repetir o benchmark já válido.


Fechamento:156 casos distintos de integração aprovados em lotes, incluindo os três testes novos. Lote inicial155/156, repetição dos três arquivos com asserções BigInt38/38;66/66 Node,lint535 e sete arquivos com formatter. Três ambientes próprios removidos; conferência independente e hashes finais em86-timeline-regression-verification.json. Resultado88. Nenhum ganho HTTP afirmado nesta entrega.
