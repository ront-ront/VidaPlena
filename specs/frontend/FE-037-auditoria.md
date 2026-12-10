# FE-037 - Pesquisa e exportação de auditoria

- **Software:** front
- **Milestone:** M4 Gestão
- **Status:** implementada e verificada localmente
- **Depende de:** FE-003, BE-050
- **Requisitos cobertos:** RF-032, RNF-015

## 1. Objetivo
Dar a admin e detentor de privacy.dpo pesquisa cronológica dos eventos relevantes e exportação sem edição.

## 2. Escopo
- Inclui filtros, tabela, destaque urgência/permissão e exportação. NÃO inclui conteúdo clínico ou alteração de eventos.

## 3. Contexto necessário
Ler DRS §3.5.5/§4.4.4, Q-20, shared/api-contracts.md#m4 (audit), shared/access-policy.md, frontend/design-system.md.

## 4. Detalhamento
Layout proposto Q-14 em /admin/auditoria: filtros período/ator/paciente/evento, tabela data/hora/ator/ação/recurso/origem, destaque textual+ícone para urgência e mudança de permissão, paginação cursor, exportar com motivo e status job. Admin e privacy.dpo podem entrar conforme contrato; gestor sem permissão não. DPO jamais recebe botão para abrir evolução/anexo/gravação. Loading, vazio, 403, erro de exportação e sucesso; filtro paciente por ID autorizado sem conteúdo clínico. Consulta/exportação auditadas no servidor.

## 5. Critérios de aceite
- [x] Dado usuário sem permissão, quando abrir, então 403 e tabela limpa.
- [x] Dado DPO, quando listar, então só metadados aparecem.
- [x] Dado acesso urgente, quando filtrar, então destaque textual aparece.
- [x] Dada exportação sem motivo, quando solicitar, então erro.
- [x] Dada consulta, quando concluir, então evento de consulta é gravado.
- [x] Dado qualquer perfil, quando procurar editar/apagar, então nenhuma ação existe.

## 6. Testes esperados
Autorização, filtros/paginação, destaque acessível, exportação e auditoria de leitura; lint.

## 7. Definition of Done
- [x] Sem edição de trilha nem links clínicos; testes/lint passam, sem tsc.

## 8. Suposições e pontos em aberto
Designação formal DPO P-08.

Evidência:30/30 Firefox finais (14 próprios+16 administração),17/17 relatórios na primeira rodada,lint267 e revisão visual360/1440px;820px automatizado. Primeira rodada27/28 falhou somente no seletor do título da administração, corrigido conforme snapshot. Consulta/exportação auditadas comprovadas nas integrações BE-050/P-97 (4 casos de auditoria entre13 integrações aprovadas), sem alteração do backend nesta spec. Navegação e guard visual consideram papel+privacy.dpo; API permanece autoridade/MFA. Nenhum link clínico ou edição/exclusão; prévia técnica do job não é renderizada. Portões P-14/P-08 e ensaio humano assistivo permanecem pendentes.
