# FE-025 - Solicitação de exames e resultados

- **Software:** front
- **Milestone:** M2 Prontuário
- **Status:** implementada localmente; upload FE-040/publicação FE-027 e validações P-02/P-13 seguem seus escopos
- **Depende de:** FE-021, BE-040, BE-041
- **Requisitos cobertos:** RF-020, RNF-021

## 1. Objetivo
Dar ao profissional uma vista de pedidos/resultados, emissão de novo pedido e pendências sem resultado, com status de assinatura fiel.

## 2. Escopo
- Inclui: `/prontuarios/[patientId]/exames`, seleção TUSS, indicação, pedido/draft/assinatura, lista de resultados e alertas pendentes.
- NÃO inclui: upload assistido pelo paciente/recepção (FE-040), guia TISS ou integração laboratorial.

## 3. Contexto necessário
Ler `specs/frontend/screens-map.md` (exames), `specs/frontend/design-system.md`, `specs/shared/api-contracts.md#m2` (TUSS/documents/exam-results), `specs/shared/parameters.md` (`exam.pending_result_alert_days`), DRS §3.3.5 e Q-08/Q-10.

## 4. Detalhamento
- Layout proposto Q-14: header FE-021, seção Novo pedido com busca TUSS código+descrição e indicação clínica, lista de pedidos com status de assinatura/resultado e seção de arquivos associados/externos. Atendimento particular pode omitir TUSS; texto de erro explica código inválido e campo a corrigir.
- Emissão usa BE-038/040 e exibe `issued_dev` com selo sem validade; sem provider mantém draft. Resultado associado mostra origem/data/profissional e download autenticado/auditado; pendência após `exam.pending_result_alert_days` aparece como alerta próprio, sem inventar resultado.
- Loading/vazio/erro de assinatura/arquivo e sucesso; tabela/card responsivo em tablet e teclado, alerta por texto/ícone além de cor.

## 5. Critérios de aceite
- [x] Dado pedido particular sem TUSS, quando salvar, então não bloqueia; código informado inválido mostra erro.
- [x] Dado provider ausente, quando emitir, então pedido permanece draft e nenhum estado válido aparece.
- [x] Dado pedido sem resultado além de `exam.pending_result_alert_days`, quando abrir, então pendência aparece; após anexo válido, status atualiza.
- [x] Dado resultado externo, quando listar, então origem externa é visível e download exige sessão/autorização.

## 6. Testes esperados
TUSS opcional, draft/assinatura dev, pendência por chave, resultado externo, autorização/download e estados; lint.

## 7. Definition of Done
- [x] UI não inventa pedido válido nem guia TISS; FE-040 cobre upload de terceiros.
- [x] Testes/lint passam, sem `tsc`.

## 8. Suposições e pontos em aberto
Catálogo TUSS e assinatura real pendem P-13/P-02; ausência de laboratório integrado é escopo Q-08.


### Evidência local —04/12/2026

18/18 Firefox específicas e73/73 no lote FE-021–025, processo78568 saída0 (`/tmp/vidaplena-fe025-clinical-regression.log`);12/12 HTTP/arquivos e lint141 aprovados. A rodada inicial16/16 precede as duas verificações adicionais de PDF/anulação e revogação do buffer, sem somar conjuntos sobrepostos. Dependência P-74 verificada em72/72 integrações documentais HTTP/PostgreSQL,31/31 Node,2/2 Vitest e lint354 dos arquivos backend versionados.

Pedido particular exige declaração explícita; TUSS busca código/descrição na tabela local, indicação por exame e snapshots resolvidos no servidor. Erros preservam campos,409 exige comparar/escolher,503 mantém draft e emissão incerta é reconciliada por GET. Selo/status jurídico e recebimento vêm do contrato; PDF e anulação preservam original/código. Lista de resultados separa origem externa, solicitante e usuário de envio; filtros/cursor são do servidor. Download/preview pessoal conferem MIME/tamanho/hash; imagem de Blob local usa Next Image unoptimized, sem remeter clínica ao otimizador. Pendência usa `exam.pending_result_alert_days` por thresholdDays/asOf da API, também na agenda própria; após resultado válido, sai da fila e o primeiro recebimento permanece.

820/360px escuros, labels/teclado/foco e ausência de overflow revisados. Browser usa APIs simuladas; backend prova persistência/imutabilidade/acesso separadamente. Upload do paciente/recepção será FE-040 e disponibilização no portal depende de publicação FE-027; sem guia TISS/laboratório, validade jurídica, catálogo oficial ou conformidade clínica alegadas. Sem tsc/build/DB real/push/deploy; ensaio manual com pessoas/leitor de tela continua nas pendências transversais.
