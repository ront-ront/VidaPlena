# BE-051 — repetição base após a projeção BE-032

Após concluir BE-032 no commit3fe822f, repetir somente o cenário base, comparando com `local-5gb-after-be005-base-20261211/base.report.json`. Mesmo perfil local-5gb-base, seed/data,250 pacientes/30 profissionais/5000 evoluções/1000 PDFs reais/500 futuros,50 identidades,120s de aquecimento e600s estáveis. Confirmar fingerprint/política e fontes do workload iguais antes de interpretar resultados. Não executar navegador, profiler ou testes em paralelo.

Manter operação de prontuário com cabeçalho e todas as páginas; P-107 não foi respondida. Metas e critérios não mudam. A observação LCP local em83 não substitui essa operação.

Usar o runner perf:local existente, banco e diretórios novos, limite total5.000.000.000bytes e margem própria. Ferramenta k6v1.8.3 em diretório exclusivo, archive verificado por SHA256 e removido antes da carga; dependência temporária apagada no finally. PostgreSQL por digest conhecido, capacidade tmpfs limitada1.157.693.440bytes/2CPUs/2GiB de memória. Não equivaler esse laboratório a disco/rede de homologação.

O wrapper90 deriva do69 já usado, com leitura corrigida do último estágio, novos destinos/posse e baseline mais recente. Nenhuma mudança de produto ou workload nesse wrapper. Acompanhar o mesmo handle até terminal; não reiniciar por timeout de observação. Depois conferir limpeza independente do container exato, diretório interno/pai, k6 e processos próprios, preservando somente relatórios sanitizados e hashes.

Resultado negativo será preservado, sem aprovar desempenho por script/estrutura. BE-051 oficial e BE-052 continuam parciais; pico e3x não são cobertos por esta repetição isolada.
