# FE-043 - Áreas e entrada por perfil

- **Software:** front
- **Milestone:** UX Consolidação por perfil (após M2, antes de M3)
- **Status:** implementada e verificada localmente
- **Depende de:** FE-003, FE-004, FE-005
- **Requisitos cobertos:** UI-001, UI-008, UI-011, UI-015, RNF-018, RNF-019, RNF-020

## 1. Objetivo
Concretizar a solicitação do usuário de04/12/2026: sistema intuitivo, menos telas por jornada e separação de administração, paciente e profissional. Este complemento reorganiza funcionalidades existentes e não amplia autorização de servidor.

## 2. Escopo
- Inclui: Shell, início por perfil, alternância entre áreas realmente atribuídas, navegação agrupada e saída. Mantém URLs/guards existentes.
- NÃO inclui: Agregação de formulários/admin/paciente/clínico: FE-044/045/046.

## 3. Contexto necessário
Ler00-constitution.md, frontend/design-system.md, frontend/screens-map.md, frontend/FE-003-shell-rotas.md, shared/access-policy.md (perfis/vínculo), specs funcionais das dependências e _work/16-ux-role-consolidation.md. Consultar docs locais Next instalado antes de código.

## 4. Detalhamento
Shell, início por perfil, alternância entre áreas realmente atribuídas, navegação agrupada e saída. Mantém URLs/guards existentes. Origem: pedido explícito do usuário e requisitos acima; proposta de organização técnica/visual Q-14. Reutilizar componentes/serviços e contratos existentes, com carregamento sob demanda de painéis. Sem dados fictícios apresentados como reais; sem esconder funções essenciais apenas para reduzir menu. Preservar recepção/gestor, links antigos e guard do servidor. Estado/painel é validado, navegação por teclado e labels; login/conta não persistem conteúdo clínico.

## 5. Critérios de aceite
- [x] Login sem destino leva à área correta; next local autorizado é preservado, externo/proibido recusado. Menu identifica área e somente tarefas pertinentes. Conta multipapel alterna só áreas permitidas; logout preserva aviso clínico.360px/teclado sem overflow.
- [x] Dado usuário sem papel/permissão, quando manipular rota/painel, então não vê dados/ações de outra área; APIs existentes mantêm autorização.
- [x] Dado viewport360/820/1280px, quando realizar a jornada, então controles permanecem legíveis e alcançáveis; estado loading/vazio/erro/sucesso tem próximo passo claro.

## 6. Testes esperados
Navegação por papel, login/next/IDOR visual, multipapel, logout, mobile e regressões de MFA. Lint para verificação estática; nunca tsc/build.

## 7. Definition of Done
- [x] Critérios e testes do escopo passam, lint aprovado, docs/matriz atualizados para entrega efetiva.
- [x] Sem regressão de consentimento, vínculo, imutabilidade ou permissões; ensaio humano de usabilidade continua distinto da verificação automatizada.

## 8. Suposições e pontos em aberto
Rótulo “profissional” preserva o escopo multiprofissional do DRS, mesmo que o usuário tenha chamado “doutor”. Separar áreas não cria perfis novos. A lista das telas que confundiram o professor não foi informada; organização proposta é verificada por jornadas e pode receber refinamentos a partir de observação posterior.

## Evidência local —04/12/2026

Firefox44/44 no lote áreas/MFA/prontuário/evolução;18/18 na fonte final após retirar redirecionamento duplicado do login. Lint186 arquivos aprovado. Login por quatro papéis, next autorizado/query, multipapel, logout, negação por URL e mobile360px/teclado/temas verificados. Capturas dos três perfis em360px revisadas. APIs de browser simuladas; homologação com pessoas/leitor de tela permanece distinta. A consolidação real de painéis ainda depende de FE-044/045/046.
