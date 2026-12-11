# BE-051 — observações exploratórias durante a repetição pós-BE-032

Não houve alteração de produto/workload durante a carga. Foram acrescentadas três amostras de pg_stat_activity, uma agregação de vínculos e uma fotografia de pg_locks, somente na base sintética exclusiva. Metadata em92. O observador não coleta query text, parâmetros, conteúdo clínico, senha ou tokens.

## Observado

- Três fotografias mostram respectivamente6,8 e1 conexões esperando advisory lock; são pontos, não percentis nem tempo acumulado de espera.
- Fotografia posterior classifica quatro ExclusiveLock aguardando a chave constante775001 e cinco ShareLock concedidos nessa chave. Nenhum bloqueio global de auditoria foi encontrado no código/migrations.
- Para o par prontuário pesado/profissional amostral, CareLink contém304 linhas,302 dentro da janela armazenada e303 originadas em consultas. Não presumir que todos esses vínculos estão expirados ou possam ser simplesmente eliminados da consulta. Não aplicar LIMIT antes de preservar a prioridade/fase da política.
- A primeira consulta auxiliar falhou por espaço ausente em ORDER BY. Foi corrigida e não era requisição da API; contadores de rollback do banco podem incluir esse erro do observador. Preservar essa limitação na comparação.

## Candidato concreto para a etapa seguinte

O workload de patient_search chama GET /onsite-patients?cpf=... . Esse GET usa ProvisionAccounts.patientInvitationStatus após a busca e auditoria. O método chama ProvisioningStore.transaction, cuja implementação Prisma adquire pg_advisory_xact_lock(775001) exclusivo. patientAccount ainda adquire lock por destinatário, embora esse caminho só consulte a elegibilidade de convite (além do touch da sessão). Já reservas e relatórios usam a variante compartilhada da chave775001.

Isso é um candidato de contenção pelo desenho, coerente com as fotografias; elas não atribuem os waiters a uma rota individual. Somente após terminar/coletar/limpar a execução atual, considerar complemento BE-007/P-67 para uma porta de leitura de metadata com lock compartilhado. Escritas, reenvio/aceite de convite, papéis/status e revogação precisam continuar serializados e revalidar regras atuais. Não remover locks ou caches de autorização por conveniência.

Antes de qualquer mudança: ler a spec/contratos do complemento por completo, medir a consulta atual, provar igualdade das respostas e concorrência entre leitores, comprovar coordenação com alterações de papel/status/consentimento e reenvio, e executar regressões. Nenhuma implementação desse candidato foi iniciada. A medição atual permanece BE-051; não misturar outra spec em andamento.

Após a conclusão BE-051/commit766f754, a leitura do escopo mostrou que o complemento pertence a BE-010/P-67 (cadastro presencial); BE-007 exclui cadastro de paciente e foi tratada como dependência do adapter. Plano95 e resultado98 registram essa delimitação.
