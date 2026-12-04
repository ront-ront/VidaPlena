# FE-044 - Administração consolidada

- **Software:** front
- **Milestone:** UX Consolidação por perfil (após M2, antes de M3)
- **Status:** implementada e verificada localmente
- **Depende de:** FE-043, FE-009, FE-010, FE-011, FE-015, FE-017, FE-019, FE-020, FE-029, FE-039, FE-041, FE-042
- **Requisitos cobertos:** RF-001, RF-004, RF-028, RF-029, UI-001, UI-008

## 1. Objetivo
Concretizar a solicitação do usuário de04/12/2026: sistema intuitivo, menos telas por jornada e separação de administração, paciente e profissional. Este complemento reorganiza funcionalidades existentes e não amplia autorização de servidor.

## 2. Escopo
- Inclui: Agrupar cadastros, agenda/oferta/grade, importações e configurações em áreas administrativas com painéis internos, mantendo permissões de admin/gestor.
- NÃO inclui: Novas permissões, backend, indicadores M4 e leitura clínica administrativa.

## 3. Contexto necessário
Ler00-constitution.md, frontend/design-system.md, frontend/screens-map.md, frontend/FE-003-shell-rotas.md, shared/access-policy.md (perfis/vínculo), specs funcionais das dependências e _work/16-ux-role-consolidation.md. Consultar docs locais Next instalado antes de código.

## 4. Detalhamento
Agrupar cadastros, agenda/oferta/grade, importações e configurações em áreas administrativas com painéis internos, mantendo permissões de admin/gestor. Origem: pedido explícito do usuário e requisitos acima; proposta de organização técnica/visual Q-14. Reutilizar componentes/serviços e contratos existentes, com carregamento sob demanda de painéis. Sem dados fictícios apresentados como reais; sem esconder funções essenciais apenas para reduzir menu. Preservar recepção/gestor, links antigos e guard do servidor. Estado/painel é validado, navegação por teclado e labels; login/conta não persistem conteúdo clínico.

## 5. Critérios de aceite
- [x] Admin realiza cadastro/configuração nas seções da mesma área. Gestor só vê controles que já possui. Rotas antigas continuam válidas. Troca de seção avisa sobre formulário sujo e limpa contexto quando necessário.
- [x] Dado usuário sem papel/permissão, quando manipular rota/painel, então não vê dados/ações de outra área; APIs existentes mantêm autorização.
- [x] Dado viewport360/820/1280px, quando realizar a jornada, então controles permanecem legíveis e alcançáveis; estado loading/vazio/erro/sucesso tem próximo passo claro.

## 6. Testes esperados
Jornadas administrativas reais com API simulada, criação/convites/oferta/grade, permissões e responsividade. Lint para verificação estática; nunca tsc/build.

## 7. Definition of Done
- [x] Critérios e testes do escopo passam, lint aprovado, docs/matriz atualizados para entrega efetiva.
- [x] Sem regressão de consentimento, vínculo, imutabilidade ou permissões; ensaio humano de usabilidade continua distinto da verificação automatizada.

## 8. Suposições e pontos em aberto
Rótulo “profissional” preserva o escopo multiprofissional do DRS, mesmo que o usuário tenha chamado “doutor”. Separar áreas não cria perfis novos. A lista das telas que confundiram o professor não foi informada; organização proposta é verificada por jornadas e pode receber refinamentos a partir de observação posterior.

### Organização adotada (proposta de UX)

Uma área `/administracao`, com quatro grupos: equipe e serviços (contas/convites, catálogo, horários), agenda (dia, espera/encaixe, CSV), pacientes (cadastro/localização apenas admin, CSV, entrada cega) e configurações (termos/assinaturas apenas admin). Painéis usam `?section=` validado e preservam parâmetros de contexto (date/professionalId). Somente o painel ativo é montado; componentes funcionais existentes são reutilizados por rotas antigas e workspace, sem duplicar regras. Mudança de painel, links, logout/área, retorno do navegador e recarga são protegidos para formulários alterados/operações em curso. Não antecipar indicadores/auditoria M4.

## Evidência local —04/12/2026

16/16 testes da administração na fonte final, dentro da regressão148/148 Firefox dos componentes administrativos/agenda/importação/consentimento. Rodada anterior33/33 incluiu MFA e áreas; não somar conjuntos sobrepostos. Lint199 aprovado após o último ajuste. Jornadas convite→perfil→grade e termo→cadastro verificadas na mesma área, recusa/aceite da saída com rascunho, operação pendente, Back para query e outra rota, negação de seções por gestor e links legados com contexto. Capturas360/820/1280px revisadas; sem overflow. APIs simuladas no browser; backend/autorização não alterados. Testes humanos/leitor de tela permanecem distintos. Sem commit.
