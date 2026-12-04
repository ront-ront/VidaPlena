# FE-023 - Alertas clínicos e condições críticas

- **Software:** front
- **Milestone:** M2 Prontuário
- **Status:** implementada localmente; integração FE-024 concluída; ensaio manual com leitor de tela pendente
- **Depende de:** FE-021, BE-037
- **Requisitos cobertos:** RF-018, UI-010, UI-012

## 1. Objetivo
Exibir e manter alergias/condições críticas com destaque constante, autoria, confirmação e histórico de desativação.

## 2. Escopo
- Inclui: seção de alertas no prontuário, formulário por tipo, estado relatado/confirmado e desativação justificada.
- NÃO inclui: verificador de prescrição (BE-039/FE-024) ou acesso administrativo a alerta clínico.

## 3. Contexto necessário
Ler Design System §§18.1/21/32, `specs/frontend/design-system.md`, `specs/shared/api-contracts.md#m2` (alerts), DRS §3.3.3 e RN-007.

## 4. Detalhamento
- Header FE-021 mantém alerta crítico textual/ícone visível; seção detalhada lista tipo, termo, confirmação, autor e data. Formulário de criação usa labels persistentes, opção Relatado/Confirmado e substância quando conhecida. Evitar vermelho como único sinal; usar status semântico e hierarquia.
- Desativar abre diálogo com motivo obrigatório e explica que histórico será mantido. Lista inclui ativo/inativo com trilha, não remove visualmente o passado sem acesso. Falha de API conserva formulário; loading/vazio/erro/sucesso são explícitos.
- Ação de prescrever navega FE-024, que recebe alerta da API; não calcular compatibilidade só no cliente.

## 5. Critérios de aceite
- [x] Dado alerta ativo, quando abrir qualquer atendimento autorizado, então header o mostra com texto/ícone e dados de autoria.
- [x] Dado relato ainda não confirmado, quando exibir, então rótulo impede confusão com alerta validado.
- [x] Dada desativação sem motivo, quando tentar, então formulário bloqueia envio; após sucesso, histórico ainda mostra evento anterior.
- [ ] Dado leitor de tela/escala de cinza, quando ler alerta, então severidade/estado continuam compreensíveis.

## 6. Testes esperados
Header, CRUD sem delete, relato/confirmado, motivo, autorização, contraste/teclado e estados; lint.

## 7. Definition of Done
- [x] UI preserva informação crítica sem depender de cor/hover e usa FE-002.
- [x] Testes/lint passam; sem `tsc`.

## 8. Suposições e pontos em aberto
Vocabulário/associação de substância com medicamentos dependem P-13; alerta textual sem código continua visível.

### Evidência local —03/12/2026

13/13 Firefox específicas e39/39 no lote com FE-021/022, revisão visual1/1 e lint114 aprovados. APIs simuladas; contrato/autorização/persistência de alertas têm evidência separada de BE-037. Casos cobrem criação com header/autoria/relato, manutenção de texto da evolução durante renovação, confirmação explícita, motivo obrigatório/sem DELETE, histórico preservado, resposta perdida sem reenvio,400/retry/409/versionamento, pré/pós/urgência sem escrita, filtros/paginação, negativa sem dados anteriores e falha de renovar resumo sem perder formulário.

360px em tema escuro/escala de cinza, estados por texto/ícone, foco e nomes acessíveis verificados; screenshots de viewport, pois filtro CSS no HTML causa captura full-page truncada no Firefox. O quarto aceite permanece aberto para ensaio manual com leitor de tela, sem declarar WCAG integral por automação. Ligação ao fluxo de prescrição integra FE-024 depois da rota existir; nada de compatibilidade farmacológica só no cliente.


Integração FE-024 concluída em04/12/2026: navegação para prescrições, conferência/ciência de alergias no servidor e regressão clínica55/55 Firefox. Ensaio manual com leitor de tela permanece aberto.
