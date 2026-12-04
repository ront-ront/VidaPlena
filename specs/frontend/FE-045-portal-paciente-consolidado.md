# FE-045 - Portal do paciente consolidado

- **Software:** front
- **Milestone:** UX Consolidação por perfil (após M2, antes de M3)
- **Status:** implementada e verificada localmente
- **Depende de:** FE-043, FE-044, FE-007, FE-008, FE-012, FE-013, FE-014, FE-017, FE-027, FE-040
- **Requisitos cobertos:** RF-004, RF-006, RF-007, RF-009, RF-010, RF-012, RF-020, RF-022, RNF-003, RNF-019

## 1. Objetivo
Concretizar a solicitação do usuário de04/12/2026: sistema intuitivo, menos telas por jornada e separação de administração, paciente e profissional. Este complemento reorganiza funcionalidades existentes e não amplia autorização de servidor.

## 2. Escopo
- Inclui: Unir consultas/agendar/espera e histórico/envio de resultados em jornadas do portal, com dados/privacidade em área própria e retorno claro.
- NÃO inclui: Vídeo M3, publicação clínica automática ou acesso a dados não publicados.

## 3. Contexto necessário
Ler00-constitution.md, frontend/design-system.md, frontend/screens-map.md, frontend/FE-003-shell-rotas.md, shared/access-policy.md (perfis/vínculo), specs funcionais das dependências e _work/16-ux-role-consolidation.md. Consultar docs locais Next instalado antes de código.

## 4. Detalhamento
Unir consultas/agendar/espera e histórico/envio de resultados em jornadas do portal, com dados/privacidade em área própria e retorno claro. Origem: pedido explícito do usuário e requisitos acima; proposta de organização técnica/visual Q-14. Reutilizar componentes/serviços e contratos existentes, com carregamento sob demanda de painéis. Sem dados fictícios apresentados como reais; sem esconder funções essenciais apenas para reduzir menu. Preservar recepção/gestor, links antigos e guard do servidor. Estado/painel é validado, navegação por teclado e labels; login/conta não persistem conteúdo clínico.

## 5. Critérios de aceite
- [x] Agendar e voltar às consultas sem procurar menu; documentos/envio de exames ficam no mesmo contexto; paciente/dependente nunca troca por ID arbitrário. Erros, revogação e recuperação continuam íntegros.
- [x] Dado usuário sem papel/permissão, quando manipular rota/painel, então não vê dados/ações de outra área; APIs existentes mantêm autorização.
- [x] Dado viewport360/820/1280px, quando realizar a jornada, então controles permanecem legíveis e alcançáveis; estado loading/vazio/erro/sucesso tem próximo passo claro.

## 6. Testes esperados
Agendamento→recibo→consultas, cancelamento/reagendamento, espera, histórico/upload/dependentes, teclado/mobile. Lint para verificação estática; nunca tsc/build.

## 7. Definition of Done
- [x] Critérios e testes do escopo passam, lint aprovado, docs/matriz atualizados para entrega efetiva.
- [x] Sem regressão de consentimento, vínculo, imutabilidade ou permissões; ensaio humano de usabilidade continua distinto da verificação automatizada.

## 8. Suposições e pontos em aberto
Rótulo “profissional” preserva o escopo multiprofissional do DRS, mesmo que o usuário tenha chamado “doutor”. Separar áreas não cria perfis novos. A lista das telas que confundiram o professor não foi informada; organização proposta é verificada por jornadas e pode receber refinamentos a partir de observação posterior.

### Organização adotada (proposta de UX)

`/paciente` reúne três grupos: consultas (lista, agendamento, espera), documentos/exames (histórico, visualização de publicação e upload) e dados/privacidade (conta existente). Apenas o painel ativo é montado; componentes de rotas anteriores são compartilhados. Publicações viram detalhe do grupo, sem opção vazia de menu. Links mantêm patientId/orderDocumentId/publicationId como pistas de contexto, nunca como autorização; componentes revalidam vínculos/servidor. Consentimento pendente apresenta a conta/termo antes das demais tarefas. Guards de formulário/arquivo/operação em curso e contexto de publicação continuam ativos.

## Evidência local —04/12/2026

72/72 Firefox na fonte final (10 próprios, agendamento/consultas/histórico/upload e áreas);lint206 aprovado. Jornada por CTAs reais: agendar dependente→recibo→consultas→cancelamento; histórico→publicação→pedido→upload→histórico do mesmo dependente. ID arbitrário, termo pendente, negação após publicação antiga e guarda de formulário/upload verificados. Capturas360/820 revisadas,1280 registrada; sem overflow. Rotas antigas preservadas e testadas. APIs simuladas no browser; autorização permanece no backend. Ensaio humano/leitor de tela continua distinto. Sem commit.
