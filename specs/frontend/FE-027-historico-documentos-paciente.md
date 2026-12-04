# FE-027 - Histórico e documentos do paciente

- **Software:** front
- **Milestone:** M2 Prontuário
- **Status:** implementada localmente (dev;04/12/2026)
- **Depende de:** FE-008, BE-043
- **Requisitos cobertos:** RF-022, RNF-003, RNF-019

## 1. Objetivo
Exibir ao paciente ou responsável sua projeção publicada de histórico, resultados, prescrições, documentos e orientações.

## 2. Escopo
- Inclui /meu-historico, troca de dependente e download publicado. NÃO inclui evolução integral, hipótese, rascunho ou pedido formal de acesso RF-005.

## 3. Contexto necessário
Ler DRS §3.3.7, Q-03/Q-05/Q-09, specs/shared/access-policy.md (projeção), specs/shared/api-contracts.md#m2 (me/clinical-history), specs/frontend/design-system.md.

## 4. Detalhamento
Layout proposto Q-14: título e seletor de pessoa autorizada, resumo temporal, filtros por tipo/período, cards de consulta e lista de documentos/resultados publicados; cada item exibe origem, data e status dev/anulado. Dados clínicos recebidos só da allowlist BE-043; URLs de download autenticadas. Loading skeleton, vazio com explicação, erro sem dados anteriores, paginação e layout móvel a partir de 360 px, teclado e texto acessível.

## 5. Critérios de aceite
- [x] Dado documento não publicado, quando carregar histórico, então ele não aparece nem via URL direta.
- [x] Dado dependente sem GuardianLink, quando alternar ID, então acesso é negado e dados anteriores somem.
- [x] Dado consentimento revogado, quando abrir rota, então portal permanece bloqueado.
- [x] Dado documento dev, quando exibir, então selo sem validade jurídica e status são claros.
- [x] Dado histórico extenso, quando paginar, então só o bloco solicitado é carregado.

## 6. Testes esperados
Teste de projeção, IDOR/dependente, revogação, selo dev, paginação, estados e responsividade; lint.

## 7. Definition of Done
- [x] Não mostrar conteúdo clínico interno; critérios/testes e lint passam, sem tsc.

## 8. Suposições e pontos em aberto
Exceções de sigilo para menor e fluxo formal após revogação pendem P-01.

## Evidência local

`/meu-historico` e `/meu-historico/documentos/[publicationId]` usam exclusivamente a projeção BE-043. Troca de sujeito/filtro desmonta o bloco anterior; datas são dias no fuso da clínica e paginação substitui o bloco solicitado. Cada visualização/download renova detalhe publicado e link pessoal, confere MIME/tamanho/SHA-256 e limpa conteúdo na negativa. Documentos dev/anulados permanecem identificados; textos internos não são renderizados. Publicação é explícita pela API BE-043, nunca automática pela emissão/upload.

12/12 Firefox próprios,9/9 consultas existentes na rodada de regressão e lint154. Rodadas anteriores com falha de seletor/link não contam como aprovação integral; detalhes em `_work/12-m2-implementation-progress.md`. API/publicação/autorização já verificadas separadamente na dependência BE-043; não presumir homologação clínica, leitor de tela humano ou aprovação jurídica P-01.
