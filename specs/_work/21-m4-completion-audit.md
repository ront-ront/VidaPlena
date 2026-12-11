# Conferência final M4 — gestão, privacidade e ensaios

Revisão11/12/2026; medições anteriores preservam suas datas. Quatro telas M4 verificadas, ensaios BE-051/BE-052 ainda parciais; não confundir entrega de código/roteiro com aprovação das metas de vídeo ou homologação clínica.

## Entregas e evidências por spec

| Spec | Entrega | Verificação já coletada | Limite |
| --- | --- | --- | --- |
| BE-048 | Indicadores agregados, filtros e supressão de grupos/famílias | 14 casos de integração distintos em duas rodadas; P-14 mínimo5 aprovado sódev/testes | Fórmulas finais, risco de inferência e liberação produtiva dependem clínica/DPO |
| BE-049 | CSV protegido, preview, fila persistente/fencing, TTL, autorização e avisos; histórico próprio P-97 | 7 integrações próprias,2 novas de histórico e regressões de auditoria (13/13 no lote P-97) | Catálogo/formatos finais e liberação P-14; dados do job pertencem ao solicitante |
| BE-050 | Consulta cronológica imutável e exportação auditada de metadados | 4 integrações, papéis PostgreSQL restritos e regressão P-97 | Retenção/operação reais dependem P-07; não concede conteúdo clínico |
| BE-051 | Gerador determinístico, k6 real, corrida de reservas, comparação3x e instrumentação LCP | Seed2/2, carga1/1, corrida1/1, instrumentação1/1 e seis navegações LCP reais | LCP local médio/pesado medido em83; cenários oficiais/massa/infraestrutura pendentes, sem homologação |
| BE-052 | Harness de vídeo, estatísticas sanitizadas e diagnóstico de falha sustentada | Funcional1/1 com um par; baseline negativo preservado; apósP-104 três pares mantidos30s | Três primeiros aceites parciais; baseline três pares falhou; apósP-102/P-104,3/3 por30s, amostras até720p e medianas29–30fps, mínimos abaixo das metas;tentativas40falharam sob cotas P-105, referência não realizada, adaptação sóinstrumentada; rede real/TURN/NAT/latência óptica/versões pendentes |
| FE-035 | /gestao/indicadores, período/fuso, filtros, cards, barras+tabelas e supressão | 15 próprios e regressões administrativas; visual360/1440, viewport820 | Sem validação humana assistiva ou aprovação produtiva P-14 |
| FE-036 | /gestao/relatorios, ciência, histórico próprio, jobs, prévia e CSV reautorizado | 17 próprios, regressões administrativas/indicadores; nonce e links expirados | Avisos portal/e-mail dependem BE-049; sem central global de mensagens |
| FE-037 | /admin/auditoria, filtros/cursor/flags, motivo e exportação protegida | 14 próprios finais+16 administração,17 relatórios na rodada anterior | Metadados apenas; nenhuma edição/exclusão/link clínico; P-08/P-14 |
| FE-038 | /privacidade/solicitacoes, resumo integral, fila, consentimentos e decisão | 15 próprios+14 auditoria na primeira rodada (29/29); complemento BE-012/P-1003/3 | Correção encaminha/nega; eliminação preserva; pacote mínimo M0, P-01/P-08 continuam |

Última regressão conjunta: 77/77 Firefox (61 M4+16 administração), reexecutados após reinicialização;3/3 integrações de privacidade e56/56 Node. Após complementos P-102/P-104:75/75 integrações M3,24/24 cliente e30 casos distintos de engine (10por engine em rodadas); lint275 frontend/486 backend, ambos aprovados. Falhas de launch WebKit preservadas em25-video-adaptation-verification.json. Nenhum tsc/build foi executado para verificação.

## Matriz de cobertura efetiva desta etapa

A matriz completa de85 requisitos permanece em [02-traceability-matrix.md](../02-traceability-matrix.md). Sua tabela principal mede cobertura documental; os registros por entrega e a tabela abaixo qualificam implementação/evidência.

| Requisito | Specs M4 | Cobertura e pendência |
| --- | --- | --- |
| RF-004 | FE-038 | Leitura auditada de metadados/versionamento/atos; aceites/revogação já existentes BE-011/FE-008; validação jurídica P-01 |
| RF-005 | FE-038; complemento BE-012 | Fila/decisão/conflito, titular/dependente e pacote cifrado; pacote ainda sóidentificação/consentimentos, sem exportação clínica integral ou exclusão efetiva P-01 |
| RF-008 | BE-051 | Corridas PostgreSQL com uma confirmação e demais409, zero reserva parcial/sobreposição; demais regras em BE-020 |
| RF-030 | BE-048,FE-035 | Indicadores/filtros/supressão implementados no escopo dev; P-14 bloqueia produção |
| RF-031 | BE-049,FE-036 | Ciência, CSV, preview, fila/aviso, histórico próprio, TTL e download autenticado |
| RF-032 | BE-050,FE-037,FE-038 | Pesquisa/exportação de metadados e fila DPO/fallback sem conteúdo clínico |
| RNF-009 | BE-051 | Instrumentação e smoke; percentis de referência ainda não comprovados |
| RNF-010 | BE-051,BE-052 | Concorrência de reservas comprovada localmente; carga oficial e capacidade de vídeo pendentes/falha local explícita |
| RNF-011 | BE-052 | Não comprovado: vídeo sintético abaixo da meta e banda real não ensaiada |
| RNF-014 | BE-052 | Parcial P-04: DTLS-SRTP em trânsito, sem comprovação E2E definida pelo DRS |
| RNF-015 | BE-049,BE-050,FE-037 | Consulta/exportação auditadas e append-only; operação/retenção reais não homologadas |
| RNF-016 | BE-048,FE-035,FE-038 | Supressão, permissão DPO, consentimentos e fila; política jurídica/produção P-01/P-14 pendente |
| RNF-021 | FE-036 | CSV e preview com contratos compartilhados; integrações operacionais continuam fora da V1 |
| UI-002 | FE-035 | Hierarquia/estados/denominadores e tabelas equivalentes verificados localmente; ensaio humano ainda necessário |

Não há requisito sem spec documental. Há requisitos com evidência parcial/ausente de operação, qualidade e validade jurídica, explicitamente relacionados acima e em 04-open-questions.md. Os demais limites anteriores (assinatura simulada, terminologias demonstrativas, retenção/backup real, notificações externas e acessibilidade humana) não foram apagados por concluir telas M4.

## Estrutura, telas e dependências

Conferência automática dos arquivos do disco:100 specs (54BE/46FE),85 IDs esperados (32RF/25RNF/12RN/16UI), todos mapeados e nenhum ID desconhecido. As100 specs têm as oito seções numeradas e metadados; não há dependência ausente nem ciclo no grafo. A matriz principal contém85 linhas com cobertura documental. O mapa de telas contém36 linhas de navegação/telas e44 ocorrências de rota (43 distintas, incluindo queries); todas têm FE existente e página Next correspondente, normalizando nomes de parâmetros dinâmicos e grupos de rota. Agenda e Prontuário, únicos layouts clínicos explicitamente detalhados nas fontes originais, permanecem cobertos pelas FE próprias.

Esta checagem não comprova que cada critério de todas as fases passou em produção. Em M4, BE-051 conserva um checkbox de medição oficial parcial e BE-052 conserva três; sete das nove specs têm todos os aceites locais fechados. O quarto aceite BE-051 (marcar ausência de ambiente) não substitui medir base/pico/3x; o terceiro foi desmarcado nesta revisão para corrigir a alegação anterior. Nenhum resultado negativo foi convertido em sucesso. As demais specs recebem aceite local somente após testes pertinentes/lint e revisão do escopo. Validação de teclado/semântica/responsividade automatizada não equivale a ensaio humano com leitor de tela ou certificação WCAG.

## Complementos necessários e escopo

P-91–P-104 em04-open-questions.md registram decisões antes do código. P-97 completou BE-049 para recuperar relatórios depois do aviso; P-100 completou BE-012 para contar toda a fila/filtrar tipo e serializar decisões concorrentes. Cada complemento foi concluído/commitado antes de iniciar a tela dependente. O schema de banco não mudou nesses dois complementos; migrations M4 de relatórios/auditoria acompanham as entregas próprias. Bibliotecas utilizadas para CSV/streaming/ensaio estão nos manifests/lockfile; nenhuma dependência de UI foi adicionada para estas quatro telas.

## Pendências materiais

- P-95 preserva a falha medida original. Complemento BE-0450e20a87 retirou exclusão global de sinais não terminais sem enfraquecer autorização;75/75 integrações e nova medição3/3 em5s (baseline0/3). Não comprova40pares/qualidade. Câmera20fps do harness corrigida P-103; adaptação corrigida separadamente FE-032/P-104 (8d49c7e),30 casos de engine aprovados em rodadas. Nova medição3/3 por30s e recuperação3037ms; qualidade mínima ainda falha. P-105 tentou40pares sob cotas do laboratório: A sem relatório por OOM, B/C/E0/40 com falhas de captura/rede/HTTP; controle somenteHTTP80/80grants201. Não substitui referência distribuída ou rede real; análise29-video40-lab-diagnosis.md.
- P-07 exige ambiente/armazenamento suficientes e cenários oficiais. O preflight recusou massa oficial no disco atual; não simular20GB/60GB de anexos com arquivos vazios/deduplicação.
- P-14 exige confirmação de fórmulas, mínimo, risco de reidentificação e tipos de relatório antes da produção. Mínimo5 é decisão aprovada somente para desenvolvimento/testes.
- P-01/P-08 preservam revisão jurídica/canal assistido e designação formal. Pacote de exercício de direitos M0 não equivale a exportar todos os módulos clínicos.
- P-02/P-03/P-04/P-13 e demais portões anteriores continuam vigentes. DevSignatureProvider/DevMalwareScanner e catálogos sintéticos não se tornam serviços clínicos válidos por existir a M4.

Container próprio vidaplena-m4-test-20261209 parado após os ensaios; fixtures finais removidas pelo harness e quatro bases órfãs da primeira rodada falha limpas somente nesse container, sem sessões ativas. Scripts privados/estado CLI dos três diretórios próprios removidos; relatórios sanitizados preservados. Evidências persistidas em22–29; auditoria estrutural reproduzível por python3 specs/_work/check-structure.py e saída27-m4-structure-verification.json. Sem push/deploy; objetivo permanece incompleto. O impedimento externo foi confirmado em três revalidações; após retomada explícita, o espaço livre aumentou e permitiu o complemento de compatibilidade abaixo. Auditoria do novo ciclo em31-m4-environment-blocker.json; BE-051/052/P-07/P-95 continuam parciais.

## Compatibilidade adicional após retomada

99/99 casos existentes FE-030/031/032 passaram em Chrome 159 e Edge 157/158 Stable oficiais: 33 por versão, sem retries/skips. Pacotes/binários identificados por hash; perfis temporários próprios, API/WS simulados e tracks sintéticos, peers nativos nos casos existentes. Nenhuma fonte de produto mudou. Plano 32-browser-compatibility.md e dados 33-vendor-browser-verification.json. RNF-023 recebe evidência funcional dessas três versões; segunda Chrome e duas Firefox/Safari de distribuição continuam pendentes. Não comprova integração real/rede, capacidade ou qualidade; sete das nove specs M4 continuam com todos os aceites locais e quatro checkboxes de referência permanecem parciais.


## Validação reduzida com teto de 5 GB — P-106

Quatro cenários completos medidos, após corrigir e repetir somente a tentativa inválida de massa 3×. O pico observado foi 3,51 GB e o limite superior conservador 4,40 GB. Dados, bancos, containers, processos, k6 e logs de trabalho próprios removidos; cerca de 1,9 MB de relatórios sanitizados preservados. Resultado [39-local5gb-results.md](39-local5gb-results.md), limpeza [40-local5gb-final-cleanup.json](40-local5gb-final-cleanup.json), proveniência em35/38. 60/60 testes Node,2/2 integrações e1/1 repetição do caso final passaram; lint de código aprovado.

As sete operações ultrapassaram metas p95 em todos os cenários; pico/carga 3× também excederam a taxa de erro. Há medição negativa real, sem aprovação de desempenho. O terceiro aceite BE-051 permanece parcial quanto à massa/rede de referência e o LCP do produto continua pendente. Sete das nove specs M4 conservam todos os aceites locais; BE-051/BE-052 e quatro checkboxes de referência continuam parciais. O pedido antigo de volume adicional não bloqueia mais o ensaio reduzido, já concluído. A investigação de disponibilidade em36 é candidata a complemento BE-019 separado; nenhum código de produção mudou nesta série.


**BE-051 — repetição base após BE-019 (11/12/2026):** mesmo fingerprint/política,50 identidades,120s+600s. Disponibilidade p95=1383,45ms (antes2655,75ms; redução observada47,91%), atingindo perf.availability_p95_ms somente neste cenário reduzido. Erro0%; seis operações ainda acima das metas, k6 exit99. Pico observado1,38GB/limite superior2,31GB, todos os temporários próprios/k6 removidos e ausência independente conferida. Comparação integral/hashes em `50-api-after-availability-results.md`, registros46/47. Aceites oficiais BE-019/051 e BE-052 permanecem parciais; próxima ação é diagnóstico separado das latências restantes e LCP real, sem enfraquecer controles.


**BE-051 — diagnóstico CPU em11/12/2026:** carga diagnóstica interrompida por corrida do wrapper du, sem relatório HTTP final/aceite. Perfil exato API/thread0 preservado e analisado offline:172.561amostras,43,08% das ativas em frames próprios Prisma. Limpeza dos recursos próprios confirmada após concluir remoção do pai temporário; nenhum excesso5GB demonstrado. Estado/evidências52–55, resultado `55-cpu-diagnostic-results.md`. Nenhuma alteração de produto/contrato ou aceite novo; P-107 solicita esclarecimento da unidade de abertura, mantendo critério atual até resposta.


**Complemento BE-005 —11/12/2026:** leitura de sessão/conta/grants em um SELECT parametrizado, sem cache ou mudança de política. Contagem4→1 (5→2 com touch), mediana sequencial5,420→2,181ms /4,939→2,162ms; respostas equivalentes, sem ganho HTTP/SLO presumido.125 casos distintos de integração aprovados em lotes,66/66 Node,lint520 e sete arquivos com formatter. Registros iniciais preservam falhas de teste (BigInt e escolha de evento de desconexão); não houve rodada única125/125. Cinco ambientes próprios (incluindo sondagem) removidos; teto conservador das verificações <0,90GB. Plano/resultados60–67 e `61-principal-snapshot-plan.md`. Aceites M4/BE-051/052 permanecem parciais; próxima medição mantém workload e metas.


**BE-051 — repetição base após BE-002/BE-005 (11/12/2026):** revisão1073266, mesma massa/fingerprint/schema/política/fontes do workload,50 identidades e120s+600s. Erro0%; disponibilidade p95=1249,50ms atende esta base. Seis outras latências ainda falham: prontuário3358,10ms,pesado20244,90ms,busca2182ms,reserva1656ms,agenda1983ms,relatório5788ms. Busca piorou4,09%; não atribuir causalidade isolada dos ajustes. k6 exit99 preservado. Pico observado1,39GB/conservador2,31GB, overhead amostrado/margem ainda abaixo de5GB; banco, arquivos, k6 e processos próprios removidos com prova independente. Plano68,proveniência69–71 e resultado `72-api-principal-results.md`. Sem novo código de produto; aceites oficiais BE-051/052 e LCP do produto permanecem parciais/pendentes.


**BE-051 — LCP real local (11/12/2026):** seis navegações autenticadas do prontuário médio/pesado, três de cada. Medianas 1156/1124 ms; Next16.3.6 development/Turbopack aquecido, Chromium156, viewport1365×768, CDP50Mbps/40ms, um usuário e contexto novo por amostra. Mesmos220 arquivos src/public e dependências; seis logins UI/TOTP auditados. Primeira tela real com histórico não vazio, sem alterar a medição HTTP integral/P-107. Não existe meta LCP definida; sem p95/SLO ou homologação. Limite conservador2.773.512.192bytes <5GB; banco, fonte/cache, ferramentas e estado privado removidos e ausência conferida. Apoio terminou por timeout depois das coletas, sem apagar esse resultado negativo do encerramento. Evidências73–83 em `83-lcp-application-results.md`. Aceites oficiais BE-051/052, seis latências HTTP e qualidade/capacidade de vídeo continuam parciais.


**Complemento BE-032 — 11/12/2026:** projeção SQL da página com nomes de profissional/usuário e especialidade; cursor lê somente ID/tipo/data. Leituras SQL4→1 na primeira página e5→2 com cursor, resposta dos70 itens e erros de paciente/filtros iguais à classe anterior. Microensaio de médias por lote11,623→8,461ms /13,812→10,444ms, sem ganho HTTP/SLO presumido.156 integrações distintas aprovadas em lotes (155/156 inicial com uma asserção BigInt antiga; repetição dos três arquivos afetados38/38),66 Node e lint535/escopo7. Três containers/diretórios próprios removidos; teto conservador máximo897.028.096bytes. Plano/provas84–87 e resultado `88-timeline-projection-results.md`. Contrato, autorização, locks e auditoria inalterados; próxima etapa mede o mesmo cenário BE-051, mantendo P-107/aceites oficiais parciais.


**BE-051 — repetição base após BE-032 (11/12/2026):** revisão3fe822f, mesma massa/fingerprint/política/workload,50 identidades e120s+600s. Erro0%; disponibilidade p95=1333,75ms ainda atende somente esta base, mas piorou6,74%. Prontuário médio3231,50ms/pesado19315,90ms, busca2125ms,reserva1634ms,agenda1900,75ms,relatório5571ms: seis metas falham, k6 exit99. Melhoras observadas sem inferir causalidade/estabilidade. Pico observado1.389.395.968bytes, teto conservador2.306.248.704; overhead amostrado mais margem resulta2.651.222.016bytes <5GB. Container/banco/diretórios/k6/processos próprios removidos com prova independente. Observador auxiliar de locks/vínculos explicitado, inclusive erro de sintaxe e limitação da comparação. Plano/provas89–92 e resultado `93-api-timeline-results.md`. BE-051/052 oficiais e P-107 continuam parciais; LCP real local já documentado em83.


**Complemento BE-010/P-108 — 11/12/2026:** consulta de elegibilidade do convite usa porta estreita e lock775001 compartilhado, mantendo sessão/MFA/papéis/status/consentimento frescos. Escritas/reenvio seguem exclusivos e revalidam regras; sem mudança HTTP/schema/política.14 cenários iguais ao adapter766f754; nove testes novos de barreira PostgreSQL. Regressão final31/31 integrações,66/66 Node,lint542 e escopo7 aprovados. Microensaio sequencial18,285→16,853ms e lote8atores128,133→45,938ms; não é p95 HTTP. Duas tentativas anteriores preservam falhas do script/fixture, corrigidas; três ambientes próprios removidos com prova independente, teto máximo896.286.720bytes <5GB. Plano/provas95–97 e resultado `98-invitation-status-results.md`. BE-051/052 oficiais continuam parciais, aguardando nova medição equivalente.


**BE-051 — base após BE-010/P-108 (11/12/2026):** revisão d7928a8, mesma massa, fingerprint, política e workload; 50 identidades, 120 s de aquecimento e 600 s estáveis. Erro 0%; disponibilidade p95 de 1117,20 ms e reserva de 1405 ms atendem apenas esta base reduzida. Busca de pacientes caiu 22,09% para 1655,65 ms, ainda acima da meta; prontuário médio piorou 2,21%. Cinco metas de latência falham, k6 exit99. Pico observado 1.396.588.544 bytes; teto conservador com overhead/margem de 2.654.269.440 bytes, abaixo de 5 GB. Dados, container, diretórios, k6 e processos próprios removidos com conferência independente. Plano/provas99–102 e resultado `103-api-invitation-results.md`. Comparação explicita observador auxiliar só na baseline; sem causalidade isolada presumida. BE-051/052 oficiais e P-107 permanecem parciais.


**Complemento BE-030/P-109 — 11/12/2026:** seleção por prioridade potencial e expiração estável, com validação integral do primeiro candidato elegível; sem cache, mudança de política, corte de vínculos, query, lock ou auditoria. Use case/regra antiga a1636ec: 1.200 cenários equivalentes,708 autorizações/492 negações.165 integrações distintas aprovadas em lotes (164/165 inicial; asserção BigInt antiga corrigida e arquivo12/12),73/73 Node,lint549 e escopo6. Microensaio20 vínculos1,729→0,097ms;304 vínculos21,110→0,116ms, medianas de médias por lote, sem ganho HTTP/SLO presumido. Dois ambientes próprios removidos com prova independente; teto máximo instrumentado897.888.256bytes <5GB. Plano/provas105–107 e resultado `108-care-basis-results.md`. BE-051/052 oficiais continuam parciais; próxima etapa mede a mesma base integral.


**BE-051 — base após BE-030/P-109 (11/12/2026):** revisão 4f65e8c, mesma massa/fingerprint/política/workload,50 identidades,120s+600s. Erro 0%; 5 metas de latência ainda falham; k6 exit99. Pico observado 1397346304bytes; teto conservador com overhead/margem 2654556160bytes <5GB. Dados/container/diretórios/k6/processos próprios removidos e ausência conferida independentemente. Plano/provas109–112 e resultado `113-api-care-basis-results.md`. Comparação sem observador SQL auxiliar em ambas as execuções; não inferir causalidade isolada. BE-051/052 oficiais e P-107 permanecem parciais.


## Encerramento para apresentação local — 11/12/2026

Usuário definiu finalidade exclusiva de apresentação acadêmica local e pediu esclarecimento sobre a necessidade dos ensaios. As nove specs M4 têm código; sete fecham aceites locais, e BE-051/052 conservam resultados/aceites de referência parciais. Encerrar a sequência de medições/otimizações para esse uso, sem iniciar o candidato114. Funcionalidades da M4 entregues para demonstração; nenhuma meta original foi declarada aprovada por esta decisão. Último ensaio coletado e todos os recursos próprios removidos, teto conservador2,65GB. Estado final e evidências em `115-local-demo-closeout.md`. Não retomar novos ensaios sem novo pedido.
