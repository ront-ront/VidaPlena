# BE-052 — diagnóstico de quarenta pares no laboratório local

Execuções em 10/12/2026, com o código de produto de `323226f`, sem alteração de fontes, permissões, limites de mensagens, TTLs ou metas. [Dados e hashes](28-video40-lab-verification.json) preservam os resultados negativos, as restrições e a instrumentação inválida.

## O que foi executado

Cada tentativa de vídeo preparou quarenta consultas fictícias elegíveis, com pacientes/profissionais distintos, consentimentos e vínculos reais. O harness usou oitenta contextos isolados do Chromium e o cliente HTTP/WebRTC do produto. O banco era descartável, em container próprio, limitado a 1 GiB e duas CPUs. Nenhum banco ou container de outra aplicação foi usado.

| Perfil | Limites do gerador + sinalizador | Resultado observado |
| --- | --- | --- |
| A | 5 GiB RAM, sem swap, quatro CPUs, 4.096 threads | O escopo atingiu 5 GiB e foi encerrado por OOM antes do relatório. Não há resultado de capacidade. |
| B | 6 GiB RAM, 2 GiB swap, quatro CPUs, 4.096 threads | Relatório válido: 0/40 pares conectados/sustentados. Teto de threads atingido; 34 endpoints com NotReadableError e dez com HTTP 500. |
| C | 6 GiB RAM, 2 GiB swap, quatro CPUs, 8.192 threads | Relatório válido: 0/40. Sem teto de threads atingido, mas pressão de memória/CPU; 32 endpoints com NotReadableError e oito com HTTP 500. |
| E | 6,5 GiB RAM, 2 GiB swap, oito CPUs, 8.192 threads | Relatório válido: 0/40. Sem teto de threads atingido; 41 endpoints com NotReadableError e um com HTTP 500. |

B/C/E observaram quinze amostras estáveis, sem aquecimento, após a tentativa de entrada. Esses perfis são smoke, não a referência de dois minutos de aquecimento e dez de carga. Retornar uma medição de rede não significa passar no pré-teste: respectivamente 21, 24 e 22 endpoints ficaram abaixo de pelo menos um mínimo vigente, sem reduzir `video.min_upload_mbps` ou `video.min_download_mbps` para autorizar a entrada.

Os limites protegem a estação compartilhada e também restringem o gerador. Não se pode atribuir toda a falha ao backend, ao Chromium ou a uma causa única. Uma câmera sintética, oitenta contextos e o sinalizador na mesma máquina não representam oitenta dispositivos independentes em laboratório distribuído. A causa específica dos NotReadableError não foi estabelecida; não se inventou um limite do navegador para explicá-los.

## Diagnóstico HTTP separado

Para isolar o caminho de criação de salas, outro processo, sem navegador, mídia ou sonda real, enviou oitenta pedidos concorrentes de entrada nas mesmas condições de elegibilidade de quarenta consultas. Informou capacidades declaradas, portanto não comprova captura nem banda.

- Oitenta respostas 201, quarenta salas criadas e nenhuma falha transacional observada.
- Instrumentação via mesma cadeia CJS observou efetivamente 81 transações; o contador positivo evita interpretar instrumentação ausente como sucesso.
- p95 de aproximadamente 3,90 s mede o HTTP completo desse burst local, não somente tempo de servidor nem aprovação de meta de desempenho.
- A tentativa anterior de interceptação via ESM, durante C, observou zero chamadas apesar dos grants auditados. Foi classificada como inválida; seu objeto de erros vazio não prova ausência de erros.

Esse diagnóstico não substitui o ensaio de quarenta vídeos. Ele mostra que os HTTP 500 das rodadas com navegador não se reproduziram no diagnóstico separado; não estabelece sua causa única.

## Reprodução e recursos

O comando de vídeo é o existente em [PERFORMANCE.md](../../apps/backend/ops/video/PERFORMANCE.md), com `PERF_VIDEO_PAIRS=40`, `PERF_SMOKE_SECONDS=15` e `PERF_VIDEO_EXERCISE_RECOVERY=false`, dentro de um scope próprio criado por `systemd-run --user --scope`. Os perfis e as propriedades efetivas estão no JSON, inclusive o escopo de recursos que exclui PostgreSQL/TURN.

O coletor [sample-lab-resources.py](sample-lab-resources.py) lê somente métricas numéricas e propriedades do scope `vp-m4-*.scope` explicitamente informado; não lê ambiente, linha de comando ou conteúdo de outros processos. Também registra MemAvailable e SwapFree globais do host, sem atribuí-los à API. Usar saída nova:

```bash
python3 specs/_work/sample-lab-resources.py \
  '<scope próprio vp-m4-*.scope>' '<novo-arquivo.jsonl>'
```

`memory.peak` do cgroup e o snapshot final `MemoryPeak` do manager divergiram em A; ambos foram preservados. As amostras podem perder os últimos contadores quando o scope deixa de existir. Não atribuir consumo agregado dos clientes ao sinalizador isolado.

## Estado dos aceites

Nenhum checkbox adicional foi fechado. Não houve quarenta salas de vídeo conectadas/autorizadas na janela requerida, nem banda UDP controlada, latência óptica, TURN/NAT ou matriz de produtos/versões. Os resultados de três pares mantidos por trinta segundos continuam válidos no seu escopo anterior; não foram extrapolados para quarenta.

O próximo ensaio de referência requer separar geradores, sinalizador e banco, com recursos suficientes e rede documentada. A BE-051 também continua sem volume para os anexos da massa oficial. O pedido de ambiente/armazenamento permanece sem resposta. Repetir esses mesmos perfis locais não produz a evidência que falta; não alterar regras do produto para fazer o relatório passar.
