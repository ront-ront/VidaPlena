# FE-026 - Emissão e consulta de documentos clínicos

- **Software:** front
- **Milestone:** M2 Prontuário
- **Status:** implementada localmente (dev; 04/12/2026)
- **Depende de:** FE-021, BE-042
- **Requisitos cobertos:** RF-021, RN-009

## 1. Objetivo
Permitir ao profissional criar atestado, declaração, relatório ou encaminhamento e consultar o documento emitido com seu nível real de assinatura.

## 2. Escopo
- Inclui formulário por tipo, rascunho, emissão, anulação e download. NÃO inclui prescrição/pedido de exame (FE-024/025) nem configuração do catálogo (FE-041).

## 3. Contexto necessário
Ler DRS §3.3.6, Q-10, specs/shared/api-contracts.md#m2 (documents), specs/shared/data-model.md#m2, specs/frontend/design-system.md e specs/frontend/screens-map.md.

## 4. Detalhamento
Layout proposto Q-14 em /prontuarios/[patientId]/documentos: header clínico FE-021, seletor de tipo, campos do modelo, prévia, ação salvar/emitir, lista de versões e estado de assinatura. Mostrar nível exigido recebido do catálogo; emissão por DevSignatureProvider mostra selo “sem validade jurídica” e nunca aparência de documento ICP-Brasil. Anulação exige motivo e não altera original; download passa por endpoint autenticado/auditado. Loading, vazio, erro de validação/provider e sucesso com foco acessível; texto e ícone além de cor.

## 5. Critérios de aceite
- [x] Dado tipo que exige qualificada, quando só houver provider dev, então a prévia e emissão ficam marcadas sem validade jurídica.
- [x] Dado provider indisponível, quando emitir, então rascunho persiste e não há documento emitido.
- [x] Dado documento emitido, quando anular com motivo, então original segue consultável como anulado e novo evento é auditado.
- [x] Dado usuário sem vínculo, quando acessar URL direta, então nenhum conteúdo é mostrado.

## 6. Testes esperados
Validar formulário por tipo, rascunho, estado dev, falha de assinatura, anulação/versionamento, autorização de download e acessibilidade; lint.

## 7. Definition of Done
- [x] Contrato e nível do catálogo respeitados; critérios/testes e lint pertinentes passam, sem tsc; sem emissão real presumida.

## 8. Suposições e pontos em aberto
P-02 exige validação jurídica dos níveis e provider real antes de produção.

## Evidência local

Quatro tipos com seleção explícita de atendimento próprio durante/pós, modelo vazio, corpo/período, rascunho/conflito/recuperação, prévia/emissão, PDF autenticado, anulação e cópia/substituição preservando o original. Anulação verifica elegibilidade do atendimento independentemente da disponibilidade do modelo atual. P-75 define a consulta paginada compartilhada.

94/94 Firefox FE-021–026; após ajuste da conferência de substituição, 21/21 FE-026. 12/12 HTTP/arquivos, lint frontend148; dependência P-75:75/75 integrações documentais,31/31 Node,2/2 Vitest,lint354 versionados. Nova asserção de anulação com modelo indisponível:12/12 BE-042. Ver `_work/12-m2-implementation-progress.md`. Validade jurídica/modelos reais e homologação humana permanecem pendentes; publicação FE-027 não é automática.


**Auditoria final M2 —04/12/2026:** regressão global303/304 teve1 falha de strict mode em seletor sem escopo durante fechamento do modal de substituição. Teste agora aguarda o diálogo fechar e verifica o alerta no main, mantendo conferência do original/substituto.21/21 FE-026 depois da primeira correção e2/2 casos finais após alinhar o segundo seletor; lint179 aprovado. Sem alteração de produção e sem alegar nova rodada global304/304. Auditoria em `../_work/14-m2-completion-audit.md`.
