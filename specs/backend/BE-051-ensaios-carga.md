# BE-051 - Massa reprodutível e ensaios de carga/concorrência da API

- **Software:** back
- **Milestone:** M4 Gestão
- **Status:** scripts implementados e verificados localmente; aceite de medição oficial parcial P-07
- **Depende de:** BE-020, BE-032, BE-048, BE-049
- **Requisitos cobertos:** RNF-009, RNF-010, RF-008

## 1. Objetivo
Especificar a implementação de gerador fictício, scripts de carga e relatório reproduzível para latência e colisão de agenda.

## 2. Escopo
- Inclui massa, k6/Locust, cenários base/pico/3x, métricas e evidências. NÃO inclui alterar regras de produto para mascarar resultados.

## 3. Contexto necessário
Ler DRS §4.3.1–2, Q-22, shared/performance-scenario.md, shared/parameters.md (perf.*), shared/api-contracts.md#m1/#m2/#m4 e backend/architecture.md.

## 4. Detalhamento
Gerador com semente fixa cria massas exatamente como performance-scenario.md, inclusive prontuário pesado, anexos e agenda futura; script versionado registra semente/schema/contagens. Scripts k6 ou Locust executam aquecimento/carga estável e operações buscar paciente, disponibilidade, confirmar, abrir prontuário médio/pesado, agenda e relatórios; registram p50/p95/p99, taxa de erro, throughput, CPU/RAM/banco, tempo servidor e LCP navegador separadamente. Ensaiar base, pico, carga multiplicada por perf.growth_multiplier com massa base e massa multiplicada com carga base; conferir metas por chaves perf.* e limite de degradação. Concorrência de mesma sala/profissional deve confirmar exatamente uma reserva e demais 409, sem linha parcial. Relatório versionado indica ambiente, rede, data e estados verificado/parcial/pendente de ambiente; RNF-006/007 requerem evidência operacional separada.

## 5. Critérios de aceite
- [x] Dada semente fixa, quando gerar duas vezes em base limpa, então contagens/IDs determinísticos coincidem.
- [x] Dadas requisições simultâneas ao mesmo slot, quando executar, então uma confirma e demais conflitam sem sobreposição.
- [ ] Dado cenário base/pico/3x, quando medir, então p50/p95/p99 e meta por chave perf.* constam no relatório.
- [x] Dado ensaio sem infraestrutura equivalente, quando registrar resultado, então estado é pendente de ambiente, não conformidade comprovada.

## 6. Testes esperados
Gerador determinístico, consulta de contagens, corrida real no PostgreSQL, scripts de carga e validação do relatório; lint.

## 7. Definition of Done
- [x] Evidência e scripts reproduzíveis, sem dado real; testes/lint passam, sem tsc.

## 8. Suposições e pontos em aberto
Infraestrutura e metas finais pendem P-07; exceções RNF-009/010 Q-22 documentadas.

Evidências iniciais: `../../apps/backend/ops/performance/evidence/README.md`; gerador real2/2, k6 real1/1, corrida PostgreSQL1/1 (três disputas), instrumentação LCP1/1,54/54 Node e lint471. Naquele checkpoint, massas/cargas oficiais e LCP do produto não haviam sido medidos; o LCP local foi acrescentado em 11/12/2026, conforme o registro83 abaixo. A referência de produção permanece pendente P-07.

Revisão final10/12/2026: terceiro aceite explicitamente parcial. Smoke/gerador/relatório instrumentado não comprovam execução dos cenários oficiais. O quarto aceite registra corretamente a falta de ambiente, mas não substitui o terceiro. Nenhuma meta ou massa foi reduzida; preflight exige espaço real para anexos e banco.


**P-106 — validação reduzida autorizada:** perfis local-5gb-base/data-3x e runner perf:local implementados, com ambiente Zod, identidades distintas, orçamento total por perf.local_storage_budget_bytes, PostgreSQL descartável limitado e limpeza em sucesso/falha. Planos/metas oficiais intactos. Testes Node57/57 e integração de limpeza1/1 (falhas antes/depois do seed; recusa de diretório existente). Lint do escopo e lint de código backend aprovados; formatter amplo encontra quatro artefatos de vídeo preexistentes, sem relação com este complemento. Série local completa de base/pico/carga3x/massa3x em execução, ainda sem resultados finais. Não fechar o terceiro aceite de referência por implementar este perfil; preservar relatório/limpeza reais antes de concluir P-106.


**P-106 concluída em 11/12/2026:** quatro cenários locais completos (três originais e repetição isolada de massa 3× após correção do monitor). Sete latências acima das metas em todos; erros acima da meta no pico/carga 3×. Teto respeitado: pico observado3.513.065.472bytes, limite superior4.404.285.440bytes. Todos os dados/containers/processos/ferramentas temporários próprios removidos; relatórios leves preservados. 60/60 Node e2/2 integrações; caso assíncrono final repetido1/1. Resultados/hashes/limites em `../_work/39-local5gb-results.md` e `40-local5gb-final-cleanup.json`. Os registros anteriores de execução em andamento são históricos. Terceiro aceite oficial permanece parcial, sem alterar metas, massa oficial ou BE-052.


**BE-051 — repetição base após BE-019 (11/12/2026):** mesmo fingerprint/política,50 identidades,120s+600s. Disponibilidade p95=1383,45ms (antes2655,75ms; redução observada47,91%), atingindo perf.availability_p95_ms somente neste cenário reduzido. Erro0%; seis operações ainda acima das metas, k6 exit99. Pico observado1,38GB/limite superior2,31GB, todos os temporários próprios/k6 removidos e ausência independente conferida. Comparação integral/hashes em `../_work/50-api-after-availability-results.md`, registros46/47. Aceites oficiais BE-019/051 e BE-052 permanecem parciais; próxima ação é diagnóstico separado das latências restantes e LCP real, sem enfraquecer controles.


**BE-051 — repetição base após BE-002/BE-005 (11/12/2026):** revisão1073266, mesma massa/fingerprint/schema/política/fontes do workload,50 identidades e120s+600s. Erro0%; disponibilidade p95=1249,50ms atende esta base. Seis outras latências ainda falham: prontuário3358,10ms,pesado20244,90ms,busca2182ms,reserva1656ms,agenda1983ms,relatório5788ms. Busca piorou4,09%; não atribuir causalidade isolada dos ajustes. k6 exit99 preservado. Pico observado1,39GB/conservador2,31GB, overhead amostrado/margem ainda abaixo de5GB; banco, arquivos, k6 e processos próprios removidos com prova independente. Plano68,proveniência69–71 e resultado `../_work/72-api-principal-results.md`. Sem novo código de produto; aceites oficiais BE-051/052 e LCP do produto permanecem parciais/pendentes.


**BE-051 — LCP real local (11/12/2026):** seis navegações autenticadas do prontuário médio/pesado, três de cada. Medianas 1156/1124 ms; Next16.3.6 development/Turbopack aquecido, Chromium156, viewport1365×768, CDP50Mbps/40ms, um usuário e contexto novo por amostra. Mesmos220 arquivos src/public e dependências; seis logins UI/TOTP auditados. Primeira tela real com histórico não vazio, sem alterar a medição HTTP integral/P-107. Não existe meta LCP definida; sem p95/SLO ou homologação. Limite conservador2.773.512.192bytes <5GB; banco, fonte/cache, ferramentas e estado privado removidos e ausência conferida. Apoio terminou por timeout depois das coletas, sem apagar esse resultado negativo do encerramento. Evidências73–83 em `../_work/83-lcp-application-results.md`. Aceites oficiais BE-051/052, seis latências HTTP e qualidade/capacidade de vídeo continuam parciais.


**BE-051 — repetição base após BE-032 (11/12/2026):** revisão3fe822f, mesma massa/fingerprint/política/workload,50 identidades e120s+600s. Erro0%; disponibilidade p95=1333,75ms ainda atende somente esta base, mas piorou6,74%. Prontuário médio3231,50ms/pesado19315,90ms, busca2125ms,reserva1634ms,agenda1900,75ms,relatório5571ms: seis metas falham, k6 exit99. Melhoras observadas sem inferir causalidade/estabilidade. Pico observado1.389.395.968bytes, teto conservador2.306.248.704; overhead amostrado mais margem resulta2.651.222.016bytes <5GB. Container/banco/diretórios/k6/processos próprios removidos com prova independente. Observador auxiliar de locks/vínculos explicitado, inclusive erro de sintaxe e limitação da comparação. Plano/provas89–92 e resultado `../_work/93-api-timeline-results.md`. BE-051/052 oficiais e P-107 continuam parciais; LCP real local já documentado em83.


**BE-051 — base após BE-010/P-108 (11/12/2026):** revisão d7928a8, mesma massa, fingerprint, política e workload; 50 identidades, 120 s de aquecimento e 600 s estáveis. Erro 0%; disponibilidade p95 de 1117,20 ms e reserva de 1405 ms atendem apenas esta base reduzida. Busca de pacientes caiu 22,09% para 1655,65 ms, ainda acima da meta; prontuário médio piorou 2,21%. Cinco metas de latência falham, k6 exit99. Pico observado 1.396.588.544 bytes; teto conservador com overhead/margem de 2.654.269.440 bytes, abaixo de 5 GB. Dados, container, diretórios, k6 e processos próprios removidos com conferência independente. Plano/provas99–102 e resultado `../_work/103-api-invitation-results.md`. Comparação explicita observador auxiliar só na baseline; sem causalidade isolada presumida. BE-051/052 oficiais e P-107 permanecem parciais.


**BE-051 — base após BE-030/P-109 (11/12/2026):** revisão 4f65e8c, mesma massa/fingerprint/política/workload,50 identidades,120s+600s. Erro 0%; 5 metas de latência ainda falham; k6 exit99. Pico observado 1397346304bytes; teto conservador com overhead/margem 2654556160bytes <5GB. Dados/container/diretórios/k6/processos próprios removidos e ausência conferida independentemente. Plano/provas109–112 e resultado `../_work/113-api-care-basis-results.md`. Comparação sem observador SQL auxiliar em ambas as execuções; não inferir causalidade isolada. BE-051/052 oficiais e P-107 permanecem parciais.
