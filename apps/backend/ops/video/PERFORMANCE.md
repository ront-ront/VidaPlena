# Ensaios de vídeo — BE-052

O harness usa o BrowserVideoSessionProvider e os serviços HTTP do frontend, sem segunda implementação de sinalização. esbuild0.28.2 gera somente um bundle efêmero da instrumentação; não executa build Next nem tsc. API, WebSocket, consentimento, vínculos, tickets, cookies CSRF e DTLS/RTP são reais; pessoas, termos, câmera e microfone são fictícios. Cada chamada usa paciente/profissional distintos, com reservas sem sobreposição. Nada é gravado por MediaRecorder.

## Executar em laboratório isolado

Usar Node22, PostgreSQL17 descartável, PlaywrightCLI0.1.25 e Chromium compatível. O binário de browser deve existir; não usar perfil pessoal. TEST_DATABASE_URL aponta para banco controle terminado em _test. O harness cria/migra outra base aleatória e a remove ao finalizar; nunca limpa a base controle ou banco clínico. Usa diretório novo/vazio e os arquivos privados têm modo0600. Sem as duas variáveis de binário, o teste de integração é skipped, não aprovado.

```bash
# Em apps/backend. Substituir por recursos próprios de ensaio.
export TEST_DATABASE_URL='<URL do banco controle descartável _test>'
export PERF_PLAYWRIGHT_CLI='/caminho/playwright-cli'
export PERF_CHROMIUM_EXECUTABLE='/caminho/chromium'
export PERF_OUTPUT_DIR='/caminho/absoluto/novo/video-smoke'
yarn perf:video
yarn test:video-performance
yarn lint src tests prisma ops/performance ops/video
```

Smoke usa um par por padrão; PERF_VIDEO_PAIRS permite diagnóstico de mais pares. Referência usa PERF_VIDEO_MODE=reference e, por padrão, perf.video_concurrent_sessions_min pares, perf.warmup_seconds de aquecimento e perf.steady_seconds de observação. Configuração Zod e metas/chaves estão em specs/shared/parameters.md. Token deve cobrir ensaio e recuperação; se não cobrir, a execução recusa, sem ampliar a política de sessão. O processo tem custo de dois contextos de browser por par, além da API e PostgreSQL: confirmar capacidade da máquina antes da referência.

video.report.json é sanitizado: falhas iniciais e da janela estável separadas, conectividade, simultaneidade mínima/máxima, p50/p95/p99 de conexão/RTT/fps/jitter, resolução, perda de pacotes, DTLS e tipo de candidato. Não contém IDs de paciente, e-mail, SDP, endereço ICE, áudio, vídeo, tokens ou certificados. sourceHash identifica o cliente de produto medido. Amostras de CPU/RSS/banco incluem orquestrador e sinalizador no mesmo processo; não incluem CPU de Chromium/TURN. Não atribuir esse consumo exclusivamente ao servidor de produção.

Depois da janela estável, o ensaio opcional injeta estimativa de banda zero apenas no getStats visto pela adaptação do cliente. Espera o heartbeat normal e verifica que vídeo pausa enquanto microfone permanece ativo. O coletor usa getStats nativo, sem essa substituição. O resultado é identificado como instrumented_estimate; não comprova comportamento de uma rede degradada real. Em seguida, um contexto fica offline e volta; verifica reconexão com autorização/ticket novos dentro da política. PERF_VIDEO_EXERCISE_RECOVERY=false desliga ambas as intervenções e registra not_run.

## Roteiro de homologação P-07/P-95

1. Documentar hardware/SO, banco, versão/commit do cliente/API, localização, rede, certificados e relógios; separar os recursos de navegador, sinalizador e TURN. Confirmar os padrões com o responsável por RNF-010/011. Executar referência com o número de pares definido pela chave, preservando a janela estável e verificando simultaneidade mínima, não apenas total de chamadas abertas durante o dia.
2. Usar coturn próprio conforme README.md e configurar PERF_VIDEO_ICE_URLS/PERF_VIDEO_TURN_SECRET somente com os valores do TURN de laboratório. PERF_VIDEO_FORCE_RELAY=true força iceTransportPolicy=relay apenas no harness. Verificar candidateTypes=relay, autenticação temporária e ausência de rota direta. Registrar CPU/memória/tráfego/portas do container dedicado por ferramenta operacional e anexar artefato sanitizado. O JSON automático mantém esses recursos como pendentes até haver evidência externa.
3. Repetir entre dispositivos/redes com NAT distintos. Loopback, câmera sintética e relay na mesma máquina não comprovam travessia de NAT. Registrar falhas de alocação, expiração/reconexão, indisponibilidade do TURN, tentativa nova e alternativa presencial. Não registrar endereço de peer, ticket ou segredo.
4. Aplicar o perfil perf.video_bandwidth_mbps à **mídia**, em interfaces/VMs dedicadas de laboratório. CDP emula HTTP e não limita UDP WebRTC. Usar equipamento ou tc/netem em namespace/VM isolado; não alterar a rede compartilhada da estação de trabalho. Registrar direção, perda/jitter introduzidos, duração, medições e rollback da regra pelo operador. Repetir com instabilidade; confirmar áudio audível, vídeo reduzido e recuperação sem perder evolução escrita.
5. Comparar resolução e fps reais às respectivas chaves, sem substituir métrica ausente por zero/sucesso. O cliente atual prioriza áudio abaixo de video.min_upload_mbps; a diferença entre o pré-teste e RNF-011 está registrada em P-95. Uma pausa de vídeo em1,5Mbps é falha da meta de vídeo, mesmo com áudio preservado.
6. Medir captura até exibição por método óptico/relógios sincronizados validado pelo responsável técnico, incluindo erro da medição. Registrar p50/p95/p99 e comparar à chave de latência exclusiva. RTT ICE, RTT/2, tempo de sinalização e renderização local não substituem essa medição. O campo endToEndLatency permanece null até obter evidência adequada.
7. Executar o fluxo real de preparo/sala/controles/reconexão/arquivos/gravação nas duas versões recentes instaladas de Chrome, Edge, Firefox e Safari, com dispositivo/SO/versão/data. Registrar cada célula como verificada/falhou/pendente, incluindo falta de MediaRecorder/WebM e fallback. Os testes anteriores por engine não homologam automaticamente esses produtos. Não mudar nomes de engines para declarar Safari ou Edge testados.
8. Em HTTPS/WSS/TURN apropriado, documentar TLS e DTLS-SRTP sem persistir material criptográfico. RNF-014 continua **parcial**, P-04: não há garantia E2E plena/Insertable Streams/chaves de gravação. Backup, restauração, revogação e scanner possuem seus portões próprios; qualidade de vídeo não os libera.

Somente relatórios sanitizados entram no Git. Scripts privados/estado de browser/diagnóstico ficam no diretório do ensaio e podem conter credenciais temporárias da fixture; nunca publicar esses arquivos. Recursos próprios são encerrados em finally; uma falha de cleanup deve ser investigada antes de outra rodada.

Fontes técnicas: [MDN getStats](https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/getStats), [estatísticas RTP](https://developer.mozilla.org/en-US/docs/Web/API/RTCInboundRtpStreamStats), [esbuild API](https://esbuild.github.io/api/), coturn e limites documentados em README.md. Essas referências descrevem ferramentas, não comprovam metas do projeto.


O CLI retorna1 para falha de conexão/capacidade sustentada/adaptação/reconexão,99 quando as métricas locais de resolução/fps não atingem as metas, e0 somente para roteiro local sem essas falhas. Zero não certifica infraestrutura/E2E. A integração funcional usa um par; o diagnóstico de três pares revelou message_limit/authorization_or_state e perda de capacidade sustentada. Esses resultados ficam versionados e pendentes de investigação P-95; não reduzir o requisito de quarenta sessões para declarar sucesso.

P-103: a câmera fictícia Chromium tem20fps por padrão. O harness agora passa fps=perf.video_fps_min explicitamente (intervalo nativo5–60), registra syntheticVideoFps no ambiente e continua comparando stats observados às mesmas metas. Isso corrige a capacidade de captura do dispositivo de teste; não força resolução/fps nos resultados nem equivale a câmera/rede reais. Fonte Chromium: https://raw.githubusercontent.com/chromium/chromium/main/media/capture/video/fake_video_capture_device_factory.cc . Preservar as execuções antigas20fps como evidência histórica, sem atribuir sua limitação inteira ao produto.
