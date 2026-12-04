# FE-029 - Entrada e conferência de histórico importado

- **Software:** front
- **Milestone:** M2 Prontuário
- **Status:** implementada localmente (dev;04/12/2026)
- **Depende de:** FE-021, BE-033
- **Requisitos cobertos:** RF-016, RF-022, RNF-005

## 1. Objetivo
Dar entrada identificada a histórico manual legado e permitir conferência clínica, sem confundi-lo com evolução assinada.

## 2. Escopo
- Inclui metadados, arquivo, prévia, conferência pelo profissional e adendo de correção. NÃO inclui migração em massa/OCR ou edição do original.

## 3. Contexto necessário
Ler DRS §2.6/§3.3.1/§4.2.1, Q-19, specs/shared/api-contracts.md#m2 (imported-history), specs/shared/access-policy.md e P-11 em specs/04-open-questions.md.

## 4. Detalhamento
Layout proposto Q-14 em /importacoes/historico: identificação do paciente, origem/data/autor anterior/importador, anexo, resumo de conferência, indicador Histórico importado e ação Registrar. Admin/gestor só podem executar o fluxo após P-11 definir conteúdo permitido; sem isso a ação clínica permanece bloqueada. Profissional vinculado vê item e marca Conferido por mim, com data; correção por adendo justificado. Loading, vazio, erro de arquivo/autorização e sucesso.

## 5. Critérios de aceite
- [x] Dada P-11 aprovada como entrada cega, quando admin/gestor enviar, então recebe somente protocolo/metadados; sem política válida a interface bloqueia envio e nunca oferece prévia/download administrativo.
- [x] Dado item importado, quando profissional o abrir, então origem/importador e natureza não assinada aparecem.
- [x] Dado correção, quando salvar, então adendo é exibido junto e original permanece.
- [x] Dado paciente importado sem consentimento, quando abrir portal, então acesso digital é negado.

## 6. Testes esperados
Bloqueio P-11, importado imutável, conferência, adendo, permissão, arquivo e estados; lint.

## 7. Definition of Done
- [x] Fluxo segue contrato BE-033 e não concede leitura clínica por papel administrativo; testes/lint passam, sem tsc.

## 8. Suposições e pontos em aberto
P-11 resolvida pelo usuário: entrada cega. P-77 concretiza identificação/política de upload/integridade. Data de corte/fonte real e validação clínica permanecem P-07.

## Evidência local

Entrada cega administrativa em /importacoes/historico; leitura em /prontuarios/[patientId]/historico-importado/[historyId] pela timeline. Política/candidato P-77, multipart, validação de limites e recibo; troca de identificação limpa arquivo/metadados. Profissional com vínculo consulta original autenticado, conferência única e adendos justificados; urgência só lê, pré-consulta não consulta conteúdo. Texto não enviado fica na memória da aba, recuperado somente após nova autorização; nada clínico em armazenamento persistente do browser.

17/17 Firefox próprios na fonte final;42/42 na regressão anterior (16 próprios+26 FE-021/022), após a qual foi acrescentada a correção de contexto de entrada.28/28 integrações P-77/BE-033 e lint166/354 versionados. Selo não assinado, original imutável e recibo sem download administrativo verificados. Bloqueio de portal sem consentimento permanece na FE-027/BE-043, já verificado separadamente. P-07/validação clínica/dados reais e ensaios humanos continuam pendentes. Ver `_work/12-m2-implementation-progress.md`.
