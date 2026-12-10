# FE-038 - Fila do DPO e revisão de consentimentos

- **Software:** front
- **Milestone:** M4 Gestão
- **Status:** implementada e verificada localmente
- **Depende de:** FE-008, FE-037, BE-012, BE-050
- **Requisitos cobertos:** RF-004, RF-005, RF-032, RNF-016

## 1. Objetivo
Permitir ao detentor de privacy.dpo revisar pedidos dos titulares, consentimentos e revogações sem ler conteúdo clínico.

## 2. Escopo
- Inclui fila por status/prazo, histórico de aceite/revogação e decisão auditada; fallback de admin se não houver DPO. NÃO inclui acesso a evolução/anexo/gravação.

## 3. Contexto necessário
Ler DRS §§3.1.4–5/§3.5.5, Q-20, shared/api-contracts.md#m0 (privacy), shared/access-policy.md e frontend/design-system.md.

## 4. Detalhamento
Layout proposto Q-14 em /privacidade/solicitacoes: cards de pendente/vencendo, filtros de tipo/status, tabela de protocolo/paciente/data/prazo, painel de metadados de consentimento/versão e formulário de decisão/explicação. Permissão privacy.dpo revalidada pela API; sem DPO, admin vê fila limitada com aviso de ausência de designação. Nada de conteúdo clínico; pedido formal de acesso/exportação é processado pelo fluxo BE-012 com revisão legal P-01. Loading, vazio, 403, conflito de decisão e sucesso auditado; navegação por teclado.

## 5. Critérios de aceite
- [x] Dado gestor sem privacy.dpo, quando abrir, então 403.
- [x] Dado DPO, quando consultar, então vê consentimentos/metadados sem prontuário.
- [x] Dado nenhum DPO designado, quando admin abrir, então alerta e fila de fallback aparecem.
- [x] Dado pedido resolvido por outro ator, quando decidir, então conflito evita dupla decisão.
- [x] Dada decisão, quando salvar, então responsável/tempo/motivo são auditados.

## 6. Testes esperados
Permissão/fallback, metadados, conflito, auditoria, revogação e acessibilidade; lint.

## 7. Definition of Done
- [x] Sem acesso clínico por privacy.dpo; testes/lint passam, sem tsc.

## 8. Suposições e pontos em aberto
P-01 valida fluxos jurídicos; P-08 designação formal.

Evidência local10/12/2026:15 próprios e rodada conjunta77/77 Firefox (61 das quatro telas M4+16 administração),3/3 integrações de privacidade/concorrência,56/56 Node e lint274/484. Mocks validados pelos schemas compartilhados, sem alegar homologação produtiva. Listagem e decisão conferidas visualmente360/1440px;820px automatizado. Cards usam resumo completo do servidor P-100 (pendentes/vencidos, sem inventar limiar de vencendo). Conflito ou resposta incerta atualiza fila antes de nova tentativa; pacote continua cadastro/consentimentos e eliminação preserva dados até P-01. Ver `_work/22-m4-verification.json` e `_work/21-m4-completion-audit.md`.
