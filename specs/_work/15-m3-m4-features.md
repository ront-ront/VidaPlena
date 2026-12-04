# Funcionalidades pendentes de M3 e M4

Data da conferência: 04/12/2026. Documento para apoiar a apresentação de andamento e a decisão de prioridade com o professor.

## Situação atual

M0, M1 e o escopo implementável de desenvolvimento de M2 têm conclusão local registrada. M3 e M4 têm specs redigidas e continuam pendentes: **20 specs**, sendo **11 em M3 (6 BE + 5 FE)** e **9 em M4 (5 BE + 4 FE)**. Redação de spec não significa implementação.

Fontes de estado: [ordem de implementação](../03-implementation-order.md), [matriz](../02-traceability-matrix.md) e metadados das 20 specs, todas lidas integralmente. Conferência complementar de nomes/ocorrências em `apps/backend/src` e `apps/frontend/src`, sem executar a aplicação. Não foi feita uma nova auditoria de usabilidade das telas nesta tarefa.

A fundação já oferece autenticação, agenda, vínculos, prontuário, armazenamento, notificações e escrita de auditoria. Existem também serviços de solicitações do titular. Essas bases reduzem parte do trabalho futuro, mas não equivalem ao vídeo, dashboard, relatórios ou telas administrativas de M4 concluídos.

## M3 — Teleconsulta (11 specs)

| Funcionalidade pendente | O que entrega ao usuário | Specs | Dependências/observações |
| --- | --- | --- | --- |
| Consentimento e preparação | Termo específico de teleconsulta, aceite/recusa pelo paciente ou responsável, teste de câmera/microfone/rede na confirmação online e novamente na entrada, orientação para alternativa presencial. | BE-044, FE-030 | Reutiliza consentimentos/agenda M0/M1; FE-030 depende também da sessão BE-045. Medição de banda e conectividade dependem de P-10. |
| Videochamada e salas | Sala de espera do paciente, chamada 1:1, controles de câmera/microfone/saída, reconexão e estados de conexão; profissional consulta o prontuário na mesma jornada, com adaptação de layout. | BE-045, FE-031, FE-032 | Servidor de sinalização e autorização; WebRTC P2P e reaproveitamento do prontuário M2. Conectividade entre redes diferentes ainda precisa de decisão/teste. |
| Arquivos durante a chamada | Enviar PDF/JPG/PNG, acompanhar progresso, listar/baixar anexos entre participantes; profissional pode incorporá-los explicitamente ao prontuário. | BE-046, FE-033 | Depende da sessão; reutiliza storage/limites/autorização existentes. Arquivo compartilhado não entra automaticamente no prontuário. |
| Gravação opcional, guarda e revogação | Consentimento separado, solicitação/início/parada com aviso visível, captura no navegador, envio WebM, consulta restrita ao profissional e retenção própria. Revogação interrompe captura, bloqueia acesso, descarta buffers e aciona exclusão, inclusive proteção contra reaparecimento por restore. | BE-047, BE-053, BE-054, FE-034 | Depende da chamada. Gravação é material auxiliar; evolução escrita permanece. Prazos de exclusão/backup dependem de P-03. Acesso do paciente à gravação não está habilitado no plano V1. |

Ordem principal prevista: consentimento → sessão/sinalização → preparação → salas → arquivos e ciclo de gravação. As relações completas continuam nas specs; esta é uma explicação resumida, sem alterar o plano.

O escopo aprovado usa P2P/DTLS-SRTP e mantém RNF-014 parcial; não prevê servidor de processamento de mídia nem transcrição. Infraestrutura de conectividade e método de medir banda precisam ser definidos (P-10). Isso é dependência técnica relevante para uma demonstração em computadores/redes diferentes.

## M4 — Gestão e medição (9 specs)

| Funcionalidade pendente | O que entrega ao usuário ou à avaliação | Specs | Base/dependências |
| --- | --- | --- | --- |
| Painel de indicadores | Ocupação, faltas/absenteísmo, volume por especialidade/modalidade e produtividade; filtros por período/profissional e apresentação de dados insuficientes ou grupos pequenos protegidos. | BE-048, FE-035 | Usa dados de agenda/atendimentos existentes. Fórmulas e limite de agregação precisam de validação P-14. |
| Relatórios e exportação | Escolher tipo/período/filtros, revisar prévia e exportar CSV; volumes maiores viram processamento em segundo plano, com protocolo e aviso de conclusão. | BE-049, FE-036 | Depende dos indicadores e das bases de notificação/auditoria. Não é exportação do prontuário clínico. |
| Consulta e exportação de auditoria | Admin/DPO pesquisa eventos por período, ator, paciente e ação, identifica acessos de urgência/mudanças de permissão e exporta com motivo; eventos permanecem imutáveis. | BE-050, FE-037 | A escrita de auditoria já existe. Falta a consulta/exportação geral e sua interface; ler a própria trilha também será auditado. |
| Central de privacidade do DPO | Fila de pedidos de acesso/correção/revogação/eliminação, prazos, histórico de consentimentos e decisões auditadas; fallback para admin sem DPO designado. | FE-038 | Parte dos serviços de pedidos/consentimentos já existe em M0. A tela depende da auditoria FE-037/BE-050; não concede acesso ao conteúdo clínico. |
| Testes de desempenho da API | Massa fictícia reproduzível, carga base/pico/crescimento, medições de latência/erros e relatório; corrida de agendamento comprova ausência de dupla reserva. | BE-051 | Entrega técnica, sem nova tela de negócio. Depende também de indicadores/relatórios BE-048/049; integrações atuais não substituem carga formal. |
| Testes de qualidade/capacidade do vídeo | Medir sessões simultâneas, resolução/fps/latência, perda de rede, priorização de áudio, reconexão e compatibilidade de navegadores. | BE-052 | Entrega técnica dependente de M3, especialmente BE-045/054. Não pode ser concluída com vídeo ainda ausente. |

Pontos de decisão: fórmulas/tipos de relatório e proteção de agregados (P-14); infraestrutura/metas reais (P-07); designação do DPO (P-08). As decisões residuais permanecem em [perguntas em aberto](../04-open-questions.md).

## Avaliação de prioridade — recomendação, não alteração de escopo

O usuário relatou que o professor considerou funcionalidades existentes confusas. Sem identificar quais telas/ações causaram a dificuldade ou observar a navegação, não há base para afirmar que um fluxo específico esteja errado. A prioridade abaixo é uma proposta de trabalho baseada nesse feedback e nas dependências documentadas.

| Alternativa | Benefício para a apresentação | Esforço/risco relativo estimado |
| --- | --- | --- |
| Melhorar uma jornada atual completa | Ajuda o professor a acompanhar o problema resolvido, a ação de cada perfil e o resultado final. | Depende dos problemas concretos; precisa de diagnóstico antes de estimar. |
| Acrescentar painel de indicadores | Nova funcionalidade visual ligada a dados reais já gerados pela agenda. | Médio; exige backend, fórmulas e proteção de agregados, além da tela. |
| Acrescentar relatórios | Mostra utilidade operacional e exportação. | Médio a alto; depende de indicadores e inclui jobs/arquivos. |
| Acrescentar consulta de auditoria e central do DPO | Torna visíveis controles que hoje têm base interna. | Médio a alto; autorizações, exportação e decisões precisam ficar compreensíveis. |
| Implementar chamada de vídeo sem o ciclo de gravação | Demonstra o atendimento remoto, com um novo fluxo completo de consentimento/preparo/salas. | Alto; conectividade, navegadores e duas pessoas/dispositivos aumentam as variáveis. Não equivale a concluir M3. |
| Concluir gravação/revogação/expurgo | Completa o ciclo planejado de mídia auxiliar. | Muito alto em relação às demais opções: captura, consentimento, upload concorrente, retenção, exclusão e restore. |

As classificações são análise técnica qualitativa; não são prazos, orçamento ou requisitos novos.

Sugestão de prioridade:

1. Registrar as ações em que o professor se perdeu e escolher uma jornada principal para simplificar e demonstrar.
2. Conferir essa jornada do início ao resultado com dados fictícios: paciente/cadastro e acesso → agendamento → recepção/check-in → atendimento/evolução → documento disponibilizado ao paciente. Melhorias devem preservar regras de acesso/consentimento.
3. Se houver espaço para uma nova entrega, considerar BE-048 + FE-035 (indicadores), cuja dependência principal já está em M1/M2. Antecipar esse par não exige concluir M3; precisa ser combinado como prioridade, sem declarar M4 completo.
4. Priorizar teleconsulta se ela for central à avaliação da disciplina, resolvendo P-10 antes de começar. Adiar gravação ou outra parte requer um corte de escopo explícito acordado com o professor/usuário; as specs continuam pendentes até essa decisão.

Uma forma factual de apresentar o andamento: “A base, a agenda e o prontuário têm implementação local. Restam teleconsulta e os módulos de gestão/medição. O próximo passo será definido entre melhorar a usabilidade dos fluxos atuais e concluir novas funcionalidades, conforme o retorno da avaliação.”

## Registro de leitura integral

Leitura confirmada da primeira à última linha de cada arquivo abaixo. Arquivos longos foram percorridos sequencialmente; o trecho de perguntas que sofreu truncamento foi relido em blocos menores. As contagens são do estado do disco na conferência.

| Arquivo | Linhas | Leitura |
| --- | --- | --- |
| `specs/00-constitution.md` | 48 | Integral, da primeira à última |
| `specs/01-overview.md` | 47 | Integral, da primeira à última |
| `specs/03-implementation-order.md` | 201 | Integral, da primeira à última |
| `specs/02-traceability-matrix.md` | 340 | Integral, da primeira à última |
| `specs/04-open-questions.md` | 539 | Integral, da primeira à última |
| `apps/frontend/src/lib/navigation.ts` | 124 | Integral, da primeira à última |
| `specs/backend/BE-044-consentimento-teleconsulta.md` | 35 | Integral, da primeira à última |
| `specs/backend/BE-045-sinalizacao-video.md` | 35 | Integral, da primeira à última |
| `specs/backend/BE-046-arquivos-sessao.md` | 35 | Integral, da primeira à última |
| `specs/backend/BE-047-consentimento-gravacao.md` | 36 | Integral, da primeira à última |
| `specs/backend/BE-048-indicadores-agregados.md` | 34 | Integral, da primeira à última |
| `specs/backend/BE-049-relatorios-exportacao.md` | 35 | Integral, da primeira à última |
| `specs/backend/BE-050-consulta-auditoria.md` | 35 | Integral, da primeira à última |
| `specs/backend/BE-051-ensaios-carga.md` | 34 | Integral, da primeira à última |
| `specs/backend/BE-052-ensaios-video.md` | 34 | Integral, da primeira à última |
| `specs/backend/BE-053-upload-gravacao.md` | 37 | Integral, da primeira à última |
| `specs/backend/BE-054-revogacao-gravacao.md` | 37 | Integral, da primeira à última |
| `specs/frontend/FE-030-preparo-teleconsulta.md` | 35 | Integral, da primeira à última |
| `specs/frontend/FE-031-sala-paciente.md` | 35 | Integral, da primeira à última |
| `specs/frontend/FE-032-sala-profissional.md` | 35 | Integral, da primeira à última |
| `specs/frontend/FE-033-arquivos-teleconsulta.md` | 34 | Integral, da primeira à última |
| `specs/frontend/FE-034-gravacao-revogacao.md` | 35 | Integral, da primeira à última |
| `specs/frontend/FE-035-painel-indicadores.md` | 35 | Integral, da primeira à última |
| `specs/frontend/FE-036-relatorios.md` | 34 | Integral, da primeira à última |
| `specs/frontend/FE-037-auditoria.md` | 36 | Integral, da primeira à última |
| `specs/frontend/FE-038-fila-dpo.md` | 35 | Integral, da primeira à última |
