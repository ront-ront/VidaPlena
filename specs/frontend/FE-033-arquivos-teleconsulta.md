# FE-033 - Compartilhamento de arquivos em teleconsulta

- **Software:** front
- **Milestone:** M3 Teleconsulta
- **Status:** implementada/verificada localmente; RNF-014 permanece parcial para vídeo
- **Depende de:** FE-031, FE-032, BE-046
- **Requisitos cobertos:** RF-026, RNF-014

## 1. Objetivo
Permitir upload e consulta de anexos durante a sessão para participantes autorizados.

## 2. Escopo
- Inclui lista, envio, progresso, falha e download. NÃO inclui gravação ou inclusão automática no prontuário.

## 3. Contexto necessário
Ler DRS §3.4.3, Q-17, shared/api-contracts.md#m3 (files), shared/parameters.md (file.*), frontend/design-system.md.

## 4. Detalhamento
Layout proposto Q-14 como painel recolhível na sala FE-031/032: anexos por autor/data, seletor PDF/JPG/PNG, progresso e aviso de visibilidade para o outro participante. Validar formato/tamanho no cliente para feedback, mas BE-013 valida conteúdo real e limite. Link de download curto autenticado e auditado; profissional pode escolher incorporação explícita ao prontuário. Loading, lista vazia, arquivo recusado, falha de upload e sessão encerrada sem dados antigos.

## 5. Critérios de aceite
- [x] Dado formato permitido dentro de file.attachment_max_mb, quando enviar, então o outro participante vê metadados.
- [x] Dado extensão falsificada, quando API rejeitar, então erro claro e nenhum item aparece.
- [x] Dado usuário fora da sessão, quando abrir URL, então download é negado.
- [x] Dado link expirado, quando baixar, então novo link autorizado é exigido e evento é auditado.

## 6. Testes esperados
Arquivo válido/falso/excedido, sessão/IDOR, link expirado, incorporação e estados; lint.

## 7. Definition of Done
- [x] Testes/lint passam, sem tsc; RNF-014 continua parcial para vídeo.

## 8. Suposições e pontos em aberto
DICOM e limites finais P-09.

Verificação em07/12/2026:10/10 Firefox próprios e132/132 na regressão M3 Chromium/Firefox/WebKit (inclui preparo, salas, arquivos e transporte HTTP nativo de Blob/multipart), seguidos por3/3 do ajuste de limpeza da seleção em negativa/restauração.47/47 integrações backend M3 com guard, tipo/extensão real, limite, link expirado, incorporação imutável e expurgo;43/43 Node,13/13 clienteHTTP/probe e lint243 frontend/409 fontes backend. Nenhum teste usa banco de usuário. Imagem360px inspecionada, sem overflow.

Policy de arquivos vem da listagem; UI não fabrica defaults nem percentuais. Autor/data, leitura via link novo, abort/cleanup, negativa sem conteúdo anterior e incorporação com justificativa estão integrados. Timeline aceita session_file e abre `/prontuarios/[patientId]/arquivos-sessao/[id]`, conferindo recordId e renovando autorização por download. APIs do browser são simuladas nos fluxos; transporte de bytes/RTC e regras do backend são exercitados separadamente, com dados sintéticos. Homologações produtivas/criptografia plena permanecem nos portões originais.
