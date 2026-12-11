# BE-051 — repetição base após BE-002/BE-005

Revisão de produto1073266, após factory Prisma minimal (ff2f7cb) e snapshot de autorização. Comparar com a base anterior pós-BE-019, sem profiler ou navegador simultâneo. Nenhuma mudança de workload, metas, duração, mix, identidades ou política. Prontuário mantém cabeçalho e todas as páginas; P-107 não respondida.

Usar runner perf:local existente, somente base, perfil local-5gb-base:250 pacientes,30 profissionais,5000 evoluções/históricos,1000 anexos PDF reais,500 futuros,50 identidades,120s aquecimento/600s estáveis. Data futura gerada pelo runner; registrar fingerprint e política e conferir igualdade com o relatório anterior antes de interpretar a comparação. Resultado negativo não é falha do procedimento nem aceite positivo.

Teto5.000.000.000bytes e margem do runner preservados. PostgreSQL17 por digest já presente, filesystem temporário limitado1.157.693.440bytes,2CPUs/2GiB. Diretório novo em /dev/shm, banco novo; sem equivalência de disco/rede de homologação. Binário k6v1.8.3 temporário, archive SHA256 c4f9525c6fbd544a27e9bd72edbb318627ecdb16a4b9cd0ffd8b6ea1006bd8a3 verificado e archive removido antes da carga. Sem tocar .env, base ou cache da clínica.

Preservar relatórios sanitizados pequenos no repositório; retirar anexos, banco/container, binário e diretórios próprios em finally. Wrapper externo não percorre arquivos mutáveis para medir tamanho: guard existente cobre o ensaio e binário, overhead mínimo do wrapper cabe na margem. Após runner terminal, conferir processos pelo caminho exclusivo e container pelo nome/label capturado da configuração sintética própria. Só então remover o pai temporário; guardar prova positiva de ausência. Não interpretar falha de Docker como ausência.

BE-051 oficial e BE-052 continuam parciais, mesmo se esta base reduzida cumprir metas. LCP do produto é outra execução, ainda pendente.
