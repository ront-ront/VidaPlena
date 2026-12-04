# FE-024 - Prescrição e assinatura de desenvolvimento

- **Software:** front
- **Milestone:** M2 Prontuário
- **Status:** implementada localmente para simulação; P-02/P-13 e homologações clínicas permanecem antes de produção
- **Depende de:** FE-021, FE-023, BE-039
- **Requisitos cobertos:** RF-019, RN-009

## 1. Objetivo
Permitir prescrição estruturada no atendimento, mostrando alergias e o nível jurídico real da assinatura/arquivo emitido.

## 2. Escopo
- Inclui: formulário de medicamento/posologia, busca/reuso, ciência de alergia, draft, emitir/anular e selo dev.
- NÃO inclui: prescrição válida com ICP-Brasil sem provider, dispensação ou fluxo de controlados ainda não aprovado.

## 3. Contexto necessário
Ler `specs/frontend/screens-map.md` (prescrição), `specs/frontend/design-system.md`, `specs/shared/api-contracts.md#m2` (medications/documents), DRS §3.3.4, Q-10 e P-02/P-13.

## 4. Detalhamento
- Layout proposto Q-14 em `/prontuarios/[patientId]/prescricao`: cabeçalho do paciente/atendimento FE-021, busca local de medicamento, linhas de dose/via/frequência/quantidade/orientações, botão Reusar como novo draft, painel de alergias e ação Emitir. Unidades e labels sempre visíveis; erros por campo não limpam linhas válidas.
- Alerta de alergia interrompe emissão até ciência explícita registrada no servidor; conteúdo ainda é draft. Provider indisponível deixa draft e explica próximo passo. Em dev, resultado `issued_dev` mostra selo **“sem validade jurídica”** em lista, prévia e download; não usar aparência de receita válida.
- Documento emitido tem código de verificação, data/autoria, status/anulação; correção inicia novo draft e anula anterior com motivo. Loading/erro/sucesso, tablet/teclado e contraste clínico.

## 5. Critérios de aceite
- [x] Dada alergia associada, quando profissional tentar emitir sem ciência, então UI exige confirmação e API não emite.
- [x] Dado provider exigido ausente, quando emitir, então documento fica draft e mensagem não declara validade.
- [x] Dado `issued_dev`, quando visualizar/baixar, então selo sem validade aparece; documento anulado mantém histórico/código.
- [x] Dada prescrição anterior reutilizada, quando editar cópia, então original permanece imutável.

## 6. Testes esperados
Busca, campos, reuso, alerta/ciência, provider ausente, selo dev/anulação, teclado/tablet e contrato; lint.

## 7. Definition of Done
- [x] Nível de assinatura e status vêm do contrato, não texto hardcoded de validade.
- [x] Testes/lint passam; P-02/P-13 visíveis, sem `tsc`.

## 8. Suposições e pontos em aberto
Fonte de medicamentos/controlados P-13 e lista final de assinatura P-02 bloqueiam uso clínico válido; esta tela acadêmica não promete prescrição utilizável em produção.


### Evidência local —04/12/2026

Código preservado no commit c14713d. Rascunho explícito, catálogo sintético sem sugestão de dose, labels/unidades, validação por campo e retomada após recarga; conflito409 compara servidor/local e exige escolha. Ciência de alergia usa o endpoint BE-039, revalidada na emissão; alerta novo exige nova ciência.503 mantém draft; resposta perdida é reconciliada por GET, sem repetir POST. Reuso cria cópia independente; anulação/substituição explícitas preservam original/código. Lista/metadados e evidência jurídica vêm do servidor; issued_dev permanece sem validade jurídica em lista, diálogo e arquivo.

55/55 Firefox aprovados (16 FE-024+39 FE-021/022/023), processo78994 saída0, `/tmp/vidaplena-fe024-final-clinical.log`;12/12 cliente HTTP/arquivos e lint132 aprovados. Recuperação em memória exige nova autorização do paciente e versão persistida; revogação durante navegação não revela o buffer. Testes não presumem quantidade fixa de GET em Next dev: verificam nova leitura após o retorno. PDFs fictícios válidos usam pdf-lib, já adotada no backend; download/preview obtêm autorização pessoal por operação e validam MIME/tamanho/hash. Prévia usa visualizador nativo, com download autenticado como alternativa quando indisponível.820/360px revisados, foco/sem overflow/sem sobreposição entre busca e botão.

APIs de browser são simuladas; persistência, imutabilidade, auditoria e alergias têm evidência separada em BE-038/039. Não declarar ICP-Brasil, conformidade farmacológica, ensaio com participantes/leitor de tela ou homologação de produção. Sem tsc/build, DB/.env/caixa reais, push ou deploy.
