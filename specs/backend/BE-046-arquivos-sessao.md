# BE-046 - Compartilhamento de arquivos na sessão

- **Software:** back
- **Milestone:** M3 Teleconsulta
- **Status:** implementada e verificada localmente
- **Depende de:** BE-045, BE-013, BE-041
- **Requisitos cobertos:** RF-026, RN-012

## 1. Objetivo
Permitir que participantes autorizados compartilhem anexos em teleconsulta, preservando controle de acesso e origem.

## 2. Escopo
- Inclui upload/listagem/download de SharedSessionFile e ato explícito de incorporar arquivo ao prontuário. NÃO inclui processamento de mídia ou visibilidade pública.

## 3. Contexto necessário
Ler DRS §3.4.3, Q-17, shared/api-contracts.md#m3 (files), shared/data-model.md#m3, shared/parameters.md (file.*), backend/architecture.md.

## 4. Detalhamento
POST files reutiliza FileStorage/MalwareScanner BE-013, valida MIME real, limite/categoria/quantidade e sessão ativa. GET lista só ao participante autorizado; download exige sessão, permissão atual e auditoria. Visibilidade do arquivo é da sessão; incorporação ao prontuário é ato clínico separado pelo profissional e então sujeita retenção RN-012, sem ocorrer automaticamente. Revogação do consentimento de dados bloqueia portal; arquivo clínico necessário preserva-se sob política P-01.

## 5. Critérios de aceite
- [x] Dado extensão falsa, quando enviar, então 422.
- [x] Dado arquivo acima de file.attachment_max_mb ou além de file.max_per_record, quando enviar, então 422.
- [x] Dado não participante, quando listar ou baixar, então 403/404.
- [x] Dado profissional que incorpora arquivo, quando confirmar, então origem e vínculo clínico ficam auditados.
- [x] Dado link expirado, quando baixar, então acesso negado.

## 6. Testes esperados
Upload válido/falso/excedente, participante/IDOR, link expirado, auditoria e incorporação explícita; lint.

## 7. Definition of Done
- [x] Schema/contrato compartilhado respeitados; testes/lint passam, sem tsc.

## 8. Suposições e pontos em aberto
MalwareScanner dev é bloqueado em produção; DICOM futuro P-09.

## Evidência local — 06/12/2026

7/7 integrações próprias na fonte final e18/18 no lote BE-04511+BE-0467, após correção da reserva do lado durante reconexão.31 regressões de evolução/exames aprovadas;2/2 de arquivos repetidas após preparar explicitamente a base de teste legada (o primeiro lote teve38/40 por falta de migrations nesse banco descartável).35/35 Node,lint377 e diff--check aprovados. Nenhum tsc/build/banco real/commit.

Arquivo original cifrado, tipo/extensão/tamanho/quantidade, IDOR/administrativos, token expirado, download auditado, incorporação idempotente/imutável com motivo cifrado e retention/timeline atômicos, leitura clínica após fim do vídeo e compensação por falha de auditoria/revogação durante stream lento verificados. GET clínico resolve resourceId da timeline sob a mesma política; sem publicação automática ao portal nem alteração de evolução assinada. Contrato/modelo P-82; retenção dos não incorporados é pendência pré-produção explícita. Ledger `_work/18-m3-implementation-progress.md`.
