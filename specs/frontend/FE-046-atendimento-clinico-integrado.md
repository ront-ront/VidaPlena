# FE-046 - Atendimento clínico integrado

- **Software:** front
- **Milestone:** UX Consolidação por perfil (após M2, antes de M3)
- **Status:** implementada e verificada localmente
- **Depende de:** FE-043, FE-044, FE-021, FE-022, FE-023, FE-024, FE-025, FE-026, FE-028
- **Requisitos cobertos:** RF-016, RF-017, RF-018, RF-019, RF-020, RF-021, RF-023, RNF-004, RNF-008, UI-010, UI-012

## 1. Objetivo
Concretizar a solicitação do usuário de04/12/2026: sistema intuitivo, menos telas por jornada e separação de administração, paciente e profissional. Este complemento reorganiza funcionalidades existentes e não amplia autorização de servidor.

## 2. Escopo
- Inclui: Agenda/horários próprios e atendimento com evolução, alertas, prescrição, exames e documentos no contexto do mesmo paciente, reduzindo saídas de tela.
- NÃO inclui: Novos atos clínicos, publicação automática, mudança das janelas/permissões ou teleconsulta M3.

## 3. Contexto necessário
Ler00-constitution.md, frontend/design-system.md, frontend/screens-map.md, frontend/FE-003-shell-rotas.md, shared/access-policy.md (perfis/vínculo), specs funcionais das dependências e _work/16-ux-role-consolidation.md. Consultar docs locais Next instalado antes de código.

## 4. Detalhamento
Agenda/horários próprios e atendimento com evolução, alertas, prescrição, exames e documentos no contexto do mesmo paciente, reduzindo saídas de tela. Origem: pedido explícito do usuário e requisitos acima; proposta de organização técnica/visual Q-14. Reutilizar componentes/serviços e contratos existentes, com carregamento sob demanda de painéis. Sem dados fictícios apresentados como reais; sem esconder funções essenciais apenas para reduzir menu. Preservar recepção/gestor, links antigos e guard do servidor. Estado/painel é validado, navegação por teclado e labels; login/conta não persistem conteúdo clínico.

## 5. Critérios de aceite
- [x] Troca de ferramenta mantém identificação/alertas e texto não salvo; paciente/vínculo/troca de usuário revalidam e limpam o contexto. Finalização/adendo/hash/assinatura dev permanecem corretos; urgência é ação contextual.
- [x] Dado usuário sem papel/permissão, quando manipular rota/painel, então não vê dados/ações de outra área; APIs existentes mantêm autorização.
- [x] Dado viewport360/820/1280px, quando realizar a jornada, então controles permanecem legíveis e alcançáveis; estado loading/vazio/erro/sucesso tem próximo passo claro.

## 6. Testes esperados
Jornada profissional completa, alternância com texto não salvo, negação/expiração, estado de documentos e 360/820px. Lint para verificação estática; nunca tsc/build.

## 7. Definition of Done
- [x] Critérios e testes do escopo passam, lint aprovado, docs/matriz atualizados para entrega efetiva.
- [x] Sem regressão de consentimento, vínculo, imutabilidade ou permissões; ensaio humano de usabilidade continua distinto da verificação automatizada.

## 8. Suposições e pontos em aberto
Rótulo “profissional” preserva o escopo multiprofissional do DRS, mesmo que o usuário tenha chamado “doutor”. Separar áreas não cria perfis novos. A lista das telas que confundiram o professor não foi informada; organização proposta é verificada por jornadas e pode receber refinamentos a partir de observação posterior.

### Organização adotada (proposta de UX)

`/clinico` reúne agenda/fila e horários próprios; `/clinico/agenda` continua válido e usa o mesmo workspace. O prontuário base mantém identificação/alertas e oferece ferramentas na query `tool` (histórico/evolução, prescrição, exames, documentos). A evolução, após aberta, permanece montada e com autosave ao alternar; os demais formulários reutilizam a recuperação em memória já existente e revalidam autorização no retorno. Saídas/troca de paciente continuam exigindo confirmação quando há texto não sincronizado. Início/finalização de atendimento e operações documentais em curso bloqueiam troca/saída; Back e recarga são guardados. Autosave da evolução permanece ativo ao alternar ferramentas, pois seu editor continua montado; sair do paciente com texto não sincronizado continua exigindo confirmação. Navegação de documentos é definida uma vez no helper de ferramenta, preservando URLs antigas fora do workspace. A troca de ferramenta relê a autorização e reinicia o contexto se vínculo/atendimento mudou, inclusive depois de finalizar evolução. Não cria ou publica documentos automaticamente.


## Evidência local — 04/12/2026

15 casos próprios aprovados na fonte final; rodada focada17/17 inclui também as duas regressões antigas corrigidas (mobile/tema e revogação). Evolução não salva continua montada e com autosave nas três ferramentas; prescrição salva/emitida e documento emitido após finalização permanecem na base do prontuário. Buffer de exame, Back recusado, escrita pendente, pré-consulta, negação e resposta tardia após sair verificados. Capturas360/820/1280px e teclado revisados; lint210 aprovado.

Regressão final:173 casos distintos aprovados em execuções separadas, conferidos por arquivo+título contra os173 casos listados pelo Playwright; nenhuma lacuna. Duas execuções foram encerradas por SIGTERM após49 e19 aprovados, sem falha de teste registrada; os casos restantes foram concluídos em lotes. Não declarar uma rodada única173/173. Evidências, comandos e limites em `_work/17-ux-completion-audit.md`. APIs simuladas no navegador; backend/contratos não alterados. Homologação humana/jurídica permanece distinta. Sem commits.
