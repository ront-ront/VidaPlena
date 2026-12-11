# BE-030/P-109 — seleção equivalente da base assistencial

O turno anterior teve progresso concreto: commits766f754/d7928a8/a1636ec, regressão31/31,66 Node, novas medições e limpeza independente. Não é reiteração de bloqueio. Worktree limpo em a1636ec. Goal M4 permanece ativo: última base com cinco latências acima das metas, referência BE-051/052 ainda parcial.

Escopo único agora: BE-030, somente cálculo da melhor base no use case. O adapter Prisma, consulta de todos os vínculos, políticas, locks, auditoria, contratos, schema, reconciliação, concessão e urgência não mudam. Referências: BE-030 integral46 linhas; ManageCareLinks integral282; regra care-link60 e porta57; política de acesso46; seções M2 de contratos/modelo e access.link_* em parameters. Lidos do disco, arquivos maiores em blocos sequenciais, primeira à última linha.

## Problema e alternativa

basis avalia phase/careWindow de todos os vínculos antes de ordenar. No prontuário pesado houve304 candidatos (92), muitos válidos; não remover/limitar arbitrariamente. Cada página conserva nova autorização, sem cache entre requests.

Extrair a classificação temporal sem janela já existente em carePhase para carePhaseCandidate: completed/no_show→post; antes de startsAt→pre; in_service→during; antes de endsAt→during, depois→post. O helper não autoriza e não substitui careWindow. carePhase mantém o cálculo e validação de janela atual e só então retorna a mesma classificação.

Ordenar uma cópia dos candidatos pela fase potencial, expiração decrescente e estabilidade do array; filtro opcional por appointmentId antes. Validar cada candidato nessa ordem com phase original até o primeiro não nulo. Para todo vínculo válido, fase potencial é igual à fase final; inválidos podem ficar antes, mas continuam rejeitados pela validação completa. Filtrar inválidos depois de ordenar preserva exatamente a ordem dos válidos. Mesmos empates preservam o primeiro da ordem original. shared_case/substitution têm fase potencial post; parent ainda precisa ser validado, sem favorecer compartilhamento na pré-consulta.

## Verificação antes do fechamento

1. Congelar use case e regra de domínio do commit a1636ec fora da árvore de produção. Comparar resultado/erro e vínculo escolhido em fases misturadas, empates, filtro de consulta, negações, limites de janela/DST, parent inválido/pré/pós, revogação e múltiplos candidatos. Corpus determinístico adicional.
2. Testes unitários explícitos de prioridade/expiração/empate e negações; não substituir resposta esperada por mera comparação à nova implementação.
3. Microensaio de304 vínculos reais de domínio, ordem antes/depois alternada, com contagem diagnóstica das leituras da propriedade timeZone por getter (não confundir com latência HTTP ou número de chamadas de phase). Regra antiga congelada evita medir a versão nova como baseline.
4. Regressões PostgreSQL de vínculos, urgência, prontuário/evolução/publicação e consumidores de vídeo/arquivos; Node/lint, nunca tsc/build. Banco/diretório UUID próprios, limite5GB e finally; prova independente de limpeza.
5. Atualizar matriz, arquitetura, BE-030 e resultado. Commit por entregável. Somente depois, BE-051 repete o roteiro integral com mesmo perfil/metas/identidades/durações e limpeza. Não declarar ganho HTTP antes disso nem fechar referência/vídeo por microensaio.

## Conferência durante a execução

Teste existente de integração care-links533 linhas lido integralmente em blocos1–180,181–360 e361–533. A rodada unitária inicial teve72/73, com fixture DST usando janela armazenada iniciada depois da data do teste. Falha reproduzida de forma isolada e preservada em106; fixture corrigida sem alterar regra de domínio por esse erro. O benchmark comparou1200 casos (708 aceitos/492 negados) com use case e regra antiga congelados, sem divergência. Resultado final de regressão/limpeza ainda pendente neste checkpoint.

Fechamento do complemento:165 casos de integração distintos aprovados em lotes,73 Node e lint; dois ambientes instrumentados removidos. Estado final e limites em108-care-basis-results.md. A medição BE-051 seguinte ainda não começou neste checkpoint.
