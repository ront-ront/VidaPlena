# FE-028 - Solicitação de acesso de urgência

- **Software:** front
- **Milestone:** M2 Prontuário
- **Status:** implementada localmente (dev;04/12/2026)
- **Depende de:** FE-021, BE-031
- **Requisitos cobertos:** RF-023, RNF-015

## 1. Objetivo
Permitir que profissional solicite acesso excepcional justificado e veja prazo/escopo enquanto o vínculo de urgência estiver ativo.

## 2. Escopo
- Inclui formulário, confirmação, indicador de expiração e encerramento. NÃO inclui autorização permanente ou acesso por recepção.

## 3. Contexto necessário
Ler DRS §3.3.8/§4.4.4, Q-21, specs/shared/access-policy.md, specs/shared/api-contracts.md#m2 (emergency), specs/shared/parameters.md (emergency_access.duration_minutes).

## 4. Detalhamento
Layout proposto Q-14 em /prontuarios/acesso-urgente: identificação mínima do paciente, justificativa obrigatória, aviso de auditoria/notificação e prazo lido da configuração, botão explícito Solicitar. Após concessão, faixa persistente com base de acesso, expiração, ação encerrar e ida ao prontuário FE-021. Loading, 403, expirada e falha de notificação com estados distinguíveis; teclado/foco.

## 5. Critérios de aceite
- [x] Dado ausência de vínculo e justificativa vazia, quando solicitar, então erro de campo e nenhuma concessão.
- [x] Dada justificativa válida, quando conceder, então duração segue emergency_access.duration_minutes, responsável é notificado e auditoria reforçada registra evento.
- [x] Dado acesso expirado, quando navegar no prontuário, então conteúdo é limpo e leitura negada.
- [x] Dado recepcionista, quando abrir rota, então 403.

## 6. Testes esperados
Validação, concessão/expiração, notificação, auditoria e negação por papel; lint.

## 7. Definition of Done
- [x] Sem caminho de urgência sem justificativa; critérios/testes e lint passam, sem tsc.

## 8. Suposições e pontos em aberto
Prazo é provisório Q-16; revisão operacional da concessão segue BE-031.

## Evidência local

P-76 concretiza contexto mínimo/prazo e encerramento próprio. Identificação exata, justificativa, confirmação, duração configurada/relógio do servidor, estado ativo/expirado/revogado/encerrado e ida ao prontuário somente leitura. Header integrado permite encerrar e remove conteúdo na expiração/negativa. Concessão201 confirma aviso enfileirado atomicamente; transporte externo usa retry existente, sem promessa de entrega imediata. Encerramento preserva revisão posterior.

13/13 próprias dentro da regressão101/101 Firefox;18/18 exames em rodada separada após mudança do header; lint159. Backend P-76:14/14 específicas e63/63 regressão HTTP/PostgreSQL.360px revisado. Evidências em `_work/12-m2-implementation-progress.md`. Responsabilidade operacional de revisão e validação humana continuam pendentes P-08, sem fila administrativa M4 neste lote.
