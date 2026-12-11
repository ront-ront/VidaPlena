# BE-051 — LCP real do prontuário em laboratório

Foram concluídas seis navegações reais na revisão `0c82d82`, três no prontuário médio e três no pesado. A nova fixture `local-5gb-base` continha 250 pacientes, 30 profissionais, 5.000 evoluções e 1.000 anexos PDF reais. O prontuário pesado tem 300 evoluções. A medição no navegador aguarda identificação e timeline não vazia na primeira tela; a operação HTTP que percorre todas as páginas permanece inalterada.

| Prontuário | Amostras LCP (ms) | Mediana (ms) | Intervalo (ms) | Mediana FCP (ms) | Mediana TTFB da navegação (ms) |
| --- | --- | --- | --- | --- | --- |
| Médio | 1192, 1156, 1092 | 1156 | 1092–1192 | 252 | 117,90 |
| Pesado | 1064, 1392, 1124 | 1124 | 1064–1392 | 212 | 104,60 |

Condições: Next 16.3.6 em development/Turbopack, compilação aquecida, Chrome for Testing 156.0.8078.4, Playwright CLI 0.1.25 e web-vitals 6.2.3. Cada coleta usou contexto novo, viewport de 1365×768, rede CDP de 50 Mbps/40 ms, um usuário e 1500 ms de observação após o primeiro registro visível. Não existe meta específica de LCP nas specs. Três amostras não comprovam p95/SLO; o TTFB da navegação também não representa a latência da API.

## Fidelidade e autenticação

Os 220 arquivos de `src/public` coincidiram por hash antes e depois. As dependências resolveram para os mesmos pacotes; `tw-animate-css`, que exporta CSS, foi conferido pelo manifesto. A validação registra seis sessões com MFA, seis eventos `auth.login_succeeded` e seis `auth.mfa_succeeded`, sem senha, token ou chave no relatório.

Cada amostra recebeu novo login pela UI com TOTP e estado privado. Cookies de refresh já consumidos não foram reutilizados. Não houve mocks, interceptação de API, carga k6, vídeo ou profiler simultâneo.

## Preparação, encerramento e limpeza

O erro inicial de resolução do worker no cache físico isolado foi corrigido por uma ligação de dependências apenas nesse cache e reinício normal do dev server da cópia. Nenhuma métrica foi coletada das respostas 500 de preparação. Os arquivos 73–81 preservam o procedimento.

O ambiente de apoio terminou com `exit 1 / UI_PREPARATION_TIMEOUT` às 06:20:52 UTC, depois das coletas (05:53:49–05:56:43 UTC) e da validação. O marcador `CLOSE` não foi enviado antes do limite de segurança. Esse timeout permanece registrado; as amostras já concluídas continuam válidas como observação local.

O `finally` executou a limpeza. A conferência independente comprovou a ausência do container, banco, processos, cópia/cache, npm/CLI, perfis, cookies, chave/QR de MFA e snapshots privados. O binário Chromium preexistente foi preservado por hash.

O limite era de 5.000.000.000 bytes. O maior limite conservador amostrado foi de 2.773.512.192 bytes, incluindo capacidade dos tmpfs PostgreSQL e margem de 268.435.456 bytes. Uma amostragem transitória de `du` foi repetida com sucesso; não houve excesso nem falha persistente. Permanecem apenas relatórios sanitizados, metadata e logs técnicos compactados.

## Estado da M4

O LCP local do produto foi medido nestas duas rotas. Distribuição de produção, massa/rede de referência, seis latências HTTP negativas do registro 72 e os aceites oficiais BE-051/052 continuam parciais. P-107 segue sem resposta: medir a primeira tela no navegador não altera o critério HTTP integral.

Provas em `75-lcp-environment.json`, `80-lcp-samples-progress.json`, `82-lcp-artifact-review.json` e `apps/backend/ops/performance/evidence/application-lcp-20261211/`. Nenhuma fonte de produto foi modificada neste complemento.
