# FE-035 - Painel gerencial de indicadores

- **Software:** front
- **Milestone:** M4 Gestão
- **Status:** implementada e verificada localmente
- **Depende de:** FE-003, BE-048
- **Requisitos cobertos:** RF-030, RNF-016, UI-002

## 1. Objetivo
Mostrar métricas agregadas da clínica com filtros e estados honestos para falta/supressão de dados.

## 2. Escopo
- Inclui ocupação, absenteísmo, especialidades, modalidade e produtividade. NÃO inclui detalhe de paciente ou exportação (FE-036).

## 3. Contexto necessário
Ler DRS §3.5.3, Q-14, shared/api-contracts.md#m4 (indicators), frontend/design-system.md, frontend/screens-map.md e P-14.

## 4. Detalhamento
Layout proposto Q-14 em /gestao/indicadores: período e filtros no topo, cards de ocupação/absenteísmo, gráfico simples de volume por especialidade/modalidade e tabela de produtividade. Cada valor exibe denominador/intervalo; insufficientData mostra explicação, suppressed mostra “dados insuficientes para exibição” sem contagem. Loading skeleton, erro com retry, vazio e sucesso; não mostrar CPF/nome de paciente. Respeitar tokens, foco, leitor de tela e texto alternativo/tabela para gráfico; UI-002 pede visão rápida sem informação enganosa.

## 5. Critérios de aceite
- [x] Dado período sem dados, quando abrir, então não aparece 0% enganoso.
- [x] Dado grupo suprimido, quando filtrar, então valor e contagem exata não são mostrados.
- [x] Dado recepção, quando acessar URL, então 403 e dados anteriores somem.
- [x] Dado gestor, quando mudar filtro, então período e denominador atualizados aparecem.
- [x] Dado leitor de tela, quando navegar gráfico, então tabela equivalente é acessível.

## 6. Testes esperados
Estados de dados, supressão, autorização, filtros, gráfico acessível e responsividade; lint.

## 7. Definition of Done
- [x] Sem dado clínico identificável; testes/lint passam, sem tsc.

## 8. Suposições e pontos em aberto
Mínimo5 aprovado somente para dev/test. Fórmulas e liberação produtiva aguardam P-14.

Evidência:31/31 Firefox (15 próprios e16 regressões da administração),lint253; revisão visual1440/360px e verificação de viewport820px. APIs simuladas validadas pelo schema Zod do backend; não é homologação ponta a ponta em produção nem ensaio humano com leitor de tela. Tabelas semânticas equivalentes e navegação por teclado verificadas. Relatório de progresso em `_work/20-m4-implementation-progress.md`.
