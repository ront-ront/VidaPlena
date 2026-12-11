# BE-051 — preparação do LCP real

A primeira compilação da cópia isolada respondeu500: worker gerado fisicamente em /dev/shm não resolveu next/dist/compiled/loader-runner. Não houve coleta LCP dessa tentativa. Criada ligação node_modules somente no cache exclusivo para dependências existentes; require.resolve no diretório do worker confirmou a resolução. Tocada next.config.ts SOMENTE da cópia (bytes iguais) para aplicar reinício normal do worker Next. Frontend permaneceu Turbopack16.3.6; /login passou a200 e setup chegou a ready. Nenhuma fonte de produto/cache preexistente alterada. A ligação foi incorporada ao helper74 para reprodução.

Conta profissional fictícia será autenticada na UI com TOTP. Cada amostra terá novo login/estado, sem reaproveitar cookie de refresh já consumido por outra sessão de browser. Nenhum teste k6/vídeo/profiler em paralelo.


Execução concluída: seis amostras application, seis sessões com MFA e eventos de login/MFA confirmados na base própria antes de sua remoção. A conferência de dependências precisou tratar tw-animate-css como pacote de export CSS (manifesto), em vez de tentar require de entrada JavaScript. Todas as dependências corresponderam à instalação do frontend. O helper de apoio terminou com UI_PREPARATION_TIMEOUT após as amostras; cleanup automático e conferência independente concluídos em75/82. Não repetir a massa para substituir esse timeout por exit0.
