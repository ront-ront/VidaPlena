# FE-034 - Controles e aviso de gravação/revogação

- **Software:** front
- **Milestone:** M3 Teleconsulta
- **Status:** implementada/verificada localmente; suporte WebM depende do navegador
- **Depende de:** FE-031, FE-032, BE-054
- **Requisitos cobertos:** RF-027, RN-011

## 1. Objetivo
Controlar MediaRecorder no cliente sob aceite específico e interromper captura imediatamente na revogação.

## 2. Escopo
- Inclui pedido de consentimento, indicador de gravação, iniciar/parar, upload e revogar. NÃO inclui servidor de mídia, transcrição ou publicação ao paciente.

## 3. Contexto necessário
Ler DRS §3.4.4, Q-11/Q-12, shared/api-contracts.md#m3 (recording e complemento P-90), shared/parameters.md (recording.*, file.recording_*), frontend/design-system.md e P-03/P-90.

## 4. Detalhamento
Layout proposto Q-14: profissional solicita gravação; paciente/responsável vê termo separado e ação Aceitar/Recusar; ambos veem aviso textual e ícone enquanto MediaRecorder captura. Só profissional que atendeu pode iniciar e enviar WebM; cliente divide/paralisa conforme file.recording_max_minutes e file.recording_max_mb. Revogação envia comando, para tracks/MediaRecorder local imediatamente, descarta buffer não enviado e limpa prévias, confirma bloqueio lógico no servidor; se offline, parar localmente e repetir revogação até confirmação, nunca retomar automaticamente. Evolução escrita FE-022 permanece. Estados de permissão negada, upload falho, revogado e exclusão pendente sem oferecer download.

## 5. Critérios de aceite
- [x] Dado aceite ausente, quando profissional clicar Gravar, então MediaRecorder não inicia.
- [x] Dada recusa/revogação, quando evento chegar, então captura para e buffer local é descartado.
- [x] Dado upload em curso na revogação, quando servidor receber, então arquivo é rejeitado ou tornado inacessível.
- [x] Dado consentimento ativo e arquivo válido, quando parar, então só profissional que atendeu pode consultar.
- [x] Dada evolução assinada, quando revogar gravação, então evolução continua.

## 6. Testes esperados
Consentimento, limite por chave, parada imediata/offline, corrida upload/revogação, acesso e limpeza local; lint.

## 7. Definition of Done
- [x] Testes/lint passam, sem tsc; gravação é material auxiliar e acesso do paciente não é habilitado.

## 8. Suposições e pontos em aberto
Prazos de expurgo/backup pendem P-03; paciente leitor P-09.

Checkpoint07/12/2026: dependência P-90 adiciona controle de captura com lease, política projetada pelo servidor e cliente HTTP/eventos. Isso ainda não conclui os critérios desta spec: MediaRecorder, controles visuais, revogação offline e testes de captura real permanecem em implementação. Evidências e próximos passos em `../_work/18-m3-implementation-progress.md`.


## Evidência local — 09/12/2026

MediaRecorder nativo mistura áudio dos dois participantes e compõe vídeo no cliente, com recursos de saída próprios. Consentimento separado/versionado, solicitação, recusa, aviso textual/ícone persistente e iniciar/parar/enviar integrados às duas salas. Lease/grant e conexão são revalidados; revogação, negativa e perda de transporte descartam buffer/abortam envio, sem reinício automático. Apenas intenção de retirada persiste por usuário para retry offline; mídia, tokens e termo não são persistidos no browser. Arquivos recebidos/download ficam exclusivos do profissional autor; evolução FE-022 não é alterada.

Quinze cenários próprios em três engines:36 execuções aprovadas e9 casos de captura explicitamente pulados no WebKit WPE sem MediaRecorder. Captura nativa Chromium/Firefox foi normalizada no cliente e aceita pelo inspector real; fixture nativo multicluster também passou upload HTTP real/cifragem/download no backend. A regressão M3 teve164 aprovações/1 falha de probe simulado/9 skips; a massa do caso foi corrigida e9/9 casos finais passaram (incluindo seis novos de mobile/erro). São171 casos de engine distintos aprovados em rodadas separadas; não uma rodada única180/180.

Backend M3:71/71 integrações e45/45 Node. Cliente HTTP/fila:23/23. Lint frontend255/backend410 e diff--check aprovados; nenhum tsc/build. Imagem360px inspecionada, foco/aceite por teclado e ausência de overflow verificados. API/sinalização dos E2E são simuladas; RTC/MediaRecorder/bytes são nativos com fontes sintéticas; autorização, revogação, guarda e preservação clínica têm integração real isolada. Auditoria e limites em `../_work/19-m3-completion-audit.md`.

P-03 continua validação jurídica/técnica pré-produção; os prazos provisórios foram aprovados somente para dev/testes. RNF-014 permanece parcial. Navegador sem suporte oferece fallback sem gravação; matriz de produtos/dispositivos/redes reais RNF-023 e qualidade BE-052 não são substituídas por engines headless.
